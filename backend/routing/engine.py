from datetime import datetime
from typing import List, Tuple
import httpx

from backend.energy.physics import TRAFFIC_MULTIPLIERS, VEHICLES, compute_segment_energy, haversine_km
from backend.models.schemas import OptimizeRouteRequest
from backend.stations.optimizer import evaluate_stations_for_route


async def fetch_osrm_routes(origin: Tuple[float, float], destination: Tuple[float, float]) -> List[dict]:
    url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{origin[1]:.6f},{origin[0]:.6f};{destination[1]:.6f},{destination[0]:.6f}"
        f"?overview=full&geometries=geojson&alternatives=true&steps=true"
    )
    async with httpx.AsyncClient(timeout=8.0) as client:
        res = await client.get(url)
        res.raise_for_status()
        data = res.json()
        return data.get("routes", [])[:3]


async def fetch_elevation_samples(coords: List[Tuple[float, float]]) -> Tuple[List[float], bool]:
    if len(coords) < 2:
        return [], False
    sample_count = 16
    sampled = [coords[round((i / (sample_count - 1)) * (len(coords) - 1))] for i in range(sample_count)]
    lats = ",".join(f"{c[0]:.5f}" for c in sampled)
    lngs = ",".join(f"{c[1]:.5f}" for c in sampled)
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            res = await client.get(f"https://api.open-meteo.com/v1/elevation?latitude={lats}&longitude={lngs}")
            if res.status_code != 200:
                return [], False
            elevs = res.json().get("elevation", [])
            return (elevs, True) if len(elevs) >= 2 else ([], False)
    except Exception:
        return [], False


def _elev_at(elevs: List[float], frac: float, fallback: float = 900.0) -> float:
    if not elevs:
        return fallback
    if len(elevs) == 1:
        return float(elevs[0])
    exact = max(0.0, min(1.0, frac)) * (len(elevs) - 1)
    idx = int(exact)
    nxt = min(len(elevs) - 1, idx + 1)
    t = exact - idx
    return float(elevs[idx] + (elevs[nxt] - elevs[idx]) * t)


async def optimize_ev_route(req: OptimizeRouteRequest) -> dict:
    vehicle = VEHICLES[req.vehicle_type]
    traffic_mult = TRAFFIC_MULTIPLIERS[req.traffic_level]
    weights = req.weights.model_dump()
    raw_routes = await fetch_osrm_routes(
        (req.origin.lat, req.origin.lng),
        (req.destination.lat, req.destination.lng),
    )

    evaluated_routes = []
    first_station_evals = []

    for r_idx, raw in enumerate(raw_routes):
        coords: List[Tuple[float, float]] = [(pt[1], pt[0]) for pt in raw["geometry"]["coordinates"]]
        dist_km = round(raw["distance"] / 1000.0, 2)
        base_dur_min = max(1, round(raw["duration"] / 60.0))
        elevs, elev_applied = await fetch_elevation_samples(coords)

        seg_count = min(16, max(1, len(coords) - 1))
        step_size = (len(coords) - 1) / seg_count
        start_elev = float(elevs[0]) if elev_applied and elevs else 900.0

        segments = []
        profile_points = [{
            "distKm": 0.0,
            "elevation": round(start_elev),
            "socPercent": req.initial_soc,
            "label": "Start",
            "isStop": False,
            "gradientPercent": 0.0,
            "energyWhCumulative": 0,
        }]

        rolling_total = 0.0
        stop_go_total = 0.0
        gravity_total = 0.0
        gain_m = 0.0
        loss_m = 0.0
        drive_min = 0.0
        cum_dist = 0.0
        cum_wh = 0.0
        min_soc = req.initial_soc

        for i in range(seg_count):
            s_i = int(i * step_size)
            e_i = len(coords) - 1 if i == seg_count - 1 else int((i + 1) * step_size)
            seg_coords = coords[s_i:e_i + 1]
            if len(seg_coords) < 2:
                continue

            seg_dist = max(0.05, dist_km / seg_count)
            elev_start = _elev_at(elevs, i / seg_count, start_elev)
            elev_end = _elev_at(elevs, (i + 1) / seg_count, start_elev)
            delta_h = elev_end - elev_start if elev_applied else 0.0
            grad_pct = (delta_h / (seg_dist * 1000.0)) * 100.0

            base_speed = (dist_km / max(1, base_dur_min)) * 60.0
            eff_speed = max(9.0, base_speed / traffic_mult)
            seg_time = (seg_dist / eff_speed) * 60.0

            seg_wh, roll_wh, sg_wh, grav_wh = compute_segment_energy(
                seg_dist, delta_h, vehicle, req.payload_kg, traffic_mult
            )

            if delta_h > 0:
                gain_m += delta_h
            else:
                loss_m += abs(delta_h)

            rolling_total += roll_wh
            stop_go_total += sg_wh
            gravity_total += grav_wh
            drive_min += seg_time
            cum_dist += seg_dist
            cum_wh += seg_wh
            cur_soc = max(0.0, req.initial_soc - (cum_wh / vehicle["batteryCapacityWh"]) * 100.0)
            min_soc = min(min_soc, cur_soc)

            seg_traffic = "severe" if eff_speed < 14 else "heavy" if eff_speed < 20 else req.traffic_level
            segments.append({
                "coordinates": seg_coords,
                "traffic": seg_traffic,
                "speedKmh": round(eff_speed),
                "distanceKm": round(seg_dist, 2),
                "elevationStartM": round(elev_start),
                "elevationEndM": round(elev_end),
                "gradientPercent": round(grad_pct, 1),
                "energyWh": round(seg_wh),
            })
            profile_points.append({
                "distKm": round(cum_dist, 2),
                "elevation": round(elev_end),
                "socPercent": round(cur_soc, 1),
                "label": "Destination" if i == seg_count - 1 else "",
                "isStop": False,
                "gradientPercent": round(grad_pct, 1),
                "energyWhCumulative": round(cum_wh),
            })

        total_kwh = round(cum_wh / 1000.0, 2)
        battery_used = round(min(100.0, (cum_wh / vehicle["batteryCapacityWh"]) * 100.0), 1)
        arrival_soc = round(max(0.0, req.initial_soc - battery_used), 1)

        st_evals = evaluate_stations_for_route(
            coords, total_kwh, vehicle, req.initial_soc, req.minimum_reserve_soc, traffic_mult, weights
        )
        if r_idx == 0:
            first_station_evals = st_evals

        selected_stop = None
        if req.pinned_station_id:
            selected_stop = next((s for s in st_evals if s["station"]["id"] == req.pinned_station_id), None)
        elif arrival_soc < req.minimum_reserve_soc:
            selected_stop = next(
                (s for s in st_evals if s["compatible"] and s["reachable"] and s["station"]["availability"] != "unavailable"),
                None,
            )

        final_dist = dist_km
        stop_delay = 0
        op_cost = max(8.0, total_kwh * 8.5)
        if selected_stop:
            final_dist = round(dist_km + selected_stop["detourKm"], 2)
            stop_delay = selected_stop["totalDelayMin"]
            rem_ratio = max(0.0, 1.0 - selected_stop["energyToReachKwh"] / max(0.1, total_kwh))
            arrival_soc = round(max(0.0, selected_stop["expectedSocAfterStopPercent"] - battery_used * rem_ratio), 1)
            op_cost += selected_stop["estimatedStopCostInr"]

        total_time = round(drive_min + stop_delay)
        reserve_met = arrival_soc >= req.minimum_reserve_soc
        stranding_risk = arrival_soc <= 0 or (not reserve_met and selected_stop is None)
        score = round(
            weights["time"] * total_time
            + weights["energy"] * total_kwh
            + weights["queue"] * (selected_stop["station"]["queueMinutes"] if selected_stop else 0)
            + weights["cost"] * op_cost
            + (0 if reserve_met else (req.minimum_reserve_soc - arrival_soc) * weights["safety"]),
            2,
        )

        steps = []
        legs = raw.get("legs", [])
        if legs:
            for st in legs[0].get("steps", []):
                if st["distance"] >= 25 or st.get("maneuver", {}).get("type") == "arrive":
                    loc = st.get("maneuver", {}).get("location", [req.origin.lng, req.origin.lat])
                    road_name = st.get("name") or "Local Road"
                    mtype = st.get("maneuver", {}).get("type", "continue")
                    steps.append({
                        "instruction": f"{mtype.capitalize()} onto {road_name}" if mtype != "arrive" else "Arrive at destination",
                        "roadName": road_name,
                        "distanceKm": round(st["distance"] / 1000.0, 2),
                        "durationMin": round(st["duration"] / 60.0, 1),
                        "coordinate": [loc[1], loc[0]],
                    })

        evaluated_routes.append({
            "id": f"route-{r_idx + 1}",
            "name": f"Route {r_idx + 1}",
            "tag": "alternative",
            "coordinates": coords,
            "segments": segments,
            "steps": steps,
            "profilePoints": profile_points,
            "distanceKm": round(final_dist, 1),
            "driveTimeMin": round(drive_min),
            "stopDelayMin": round(stop_delay),
            "totalTimeMin": total_time,
            "energyRequiredKwh": total_kwh,
            "whPerKm": round((total_kwh * 1000.0) / max(0.1, dist_km)),
            "rollingAeroKwh": round(rolling_total / 1000.0, 2),
            "stopGoPenaltyKwh": round(stop_go_total / 1000.0, 2),
            "elevationImpactKwh": round(gravity_total / 1000.0, 2),
            "elevationGainM": round(gain_m),
            "elevationLossM": round(loss_m),
            "elevationApplied": elev_applied,
            "initialSocPercent": req.initial_soc,
            "arrivalSocPercent": arrival_soc,
            "minSocReachedPercent": round(min_soc, 1),
            "batteryUsedPercent": battery_used,
            "operatingCostInr": round(op_cost),
            "iceSavingsInr": max(0, round(final_dist * vehicle["iceEquivalentCostPerKm"] - op_cost)),
            "safetyReserveMet": reserve_met,
            "strandingRisk": stranding_risk,
            "recommendedStop": selected_stop,
            "totalScore": score,
            "reasons": [
                f"Maintains {arrival_soc}% arrival SoC" if reserve_met else "Reserve protection active",
                f"Includes {selected_stop['station']['operator']} stop" if selected_stop else "Direct trip with zero stop delay",
            ],
        })

    recommended = min(evaluated_routes, key=lambda r: r["totalScore"])
    shortest = min(evaluated_routes, key=lambda r: r["distanceKm"])
    fastest = min(evaluated_routes, key=lambda r: r["totalTimeMin"])

    for r in evaluated_routes:
        if r["id"] == recommended["id"]:
            r["tag"] = "recommended"
            r["name"] = "ChargeRoute Recommended"
        elif r["id"] == fastest["id"]:
            r["tag"] = "fastest"
            r["name"] = "Fastest Road Option"
        elif r["id"] == shortest["id"]:
            r["tag"] = "shortest"
            r["name"] = "Shortest Distance"

    evaluated_routes.sort(key=lambda r: (0 if r["id"] == recommended["id"] else 1, r["totalScore"]))

    return {
        "origin": {
            "id": "origin",
            "label": req.origin.label or f"{req.origin.lat:.4f}, {req.origin.lng:.4f}",
            "subLabel": "FastAPI Backend Route",
            "lat": req.origin.lat,
            "lng": req.origin.lng,
            "source": "osm",
        },
        "destination": {
            "id": "destination",
            "label": req.destination.label or f"{req.destination.lat:.4f}, {req.destination.lng:.4f}",
            "subLabel": "FastAPI Backend Route",
            "lat": req.destination.lat,
            "lng": req.destination.lng,
            "source": "osm",
        },
        "routes": evaluated_routes,
        "recommendedRouteId": recommended["id"],
        "normalBaselineRouteId": shortest["id"],
        "candidateStations": first_station_evals,
        "backendSource": "fastapi",
        "strandingWarning": None if recommended["safetyReserveMet"] else "Battery safety reserve protection active.",
        "evaluatedAt": datetime.now().strftime("%H:%M:%S"),
    }
