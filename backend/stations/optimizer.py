from typing import List, Tuple
from backend.energy.physics import haversine_km

STATIONS: List[dict] = [
    {
        "id": "STN_SUN_HSR",
        "name": "SUN Mobility QuickSwap — HSR BDA",
        "operator": "SUN Mobility",
        "category": "Battery Swap",
        "availability": "available",
        "nodeId": "HSR_LAYOUT",
        "area": "HSR Layout",
        "lat": 12.9135,
        "lng": 77.6410,
        "elevation": 895,
        "availableUnits": 9,
        "totalUnits": 12,
        "queueMinutes": 3,
        "serviceMinutes": 2.5,
        "costPerKwh": 14.5,
        "supports2W": True,
        "supports3W": True,
    },
    {
        "id": "STN_BSMART_BELLANDUR",
        "name": "Battery Smart Hub — Bellandur ORR",
        "operator": "Battery Smart",
        "category": "Battery Swap",
        "availability": "limited",
        "nodeId": "BELLANDUR",
        "area": "Bellandur",
        "lat": 12.9278,
        "lng": 77.6745,
        "elevation": 922,
        "availableUnits": 2,
        "totalUnits": 14,
        "queueMinutes": 24,
        "serviceMinutes": 3.0,
        "costPerKwh": 15.0,
        "supports2W": True,
        "supports3W": True,
    },
    {
        "id": "STN_YULU_DOMLUR",
        "name": "Yuma Energy Max — Domlur Flyover",
        "operator": "Yuma Energy",
        "category": "Battery Swap",
        "availability": "available",
        "nodeId": "DOMLUR",
        "area": "Domlur",
        "lat": 12.9615,
        "lng": 77.6365,
        "elevation": 903,
        "availableUnits": 11,
        "totalUnits": 12,
        "queueMinutes": 2,
        "serviceMinutes": 2.0,
        "costPerKwh": 13.8,
        "supports2W": True,
        "supports3W": False,
    },
    {
        "id": "STN_KAZAM_HAL",
        "name": "Kazam / Bolt Fast DC — HAL Rd",
        "operator": "Kazam EV",
        "category": "Fast Charging",
        "availability": "available",
        "nodeId": "HAL_AIRPORT",
        "area": "HAL Old Airport Rd",
        "lat": 12.9602,
        "lng": 77.6672,
        "elevation": 913,
        "availableUnits": 5,
        "totalUnits": 8,
        "queueMinutes": 4,
        "serviceMinutes": 14.0,
        "costPerKwh": 12.0,
        "supports2W": True,
        "supports3W": True,
    },
    {
        "id": "STN_SUN_MARATHAHALLI",
        "name": "SUN Mobility — Marathahalli Jn",
        "operator": "SUN Mobility",
        "category": "Battery Swap",
        "availability": "unavailable",
        "nodeId": "MARATHAHALLI",
        "area": "Marathahalli",
        "lat": 12.9570,
        "lng": 77.6990,
        "elevation": 941,
        "availableUnits": 0,
        "totalUnits": 10,
        "queueMinutes": 34,
        "serviceMinutes": 3.0,
        "costPerKwh": 15.5,
        "supports2W": True,
        "supports3W": True,
    },
    {
        "id": "STN_BSMART_EJIPURA",
        "name": "Battery Smart — Koramangala Inner Ring",
        "operator": "Battery Smart",
        "category": "Battery Swap",
        "availability": "available",
        "nodeId": "EJIPURA",
        "area": "Koramangala / Ejipura",
        "lat": 12.9430,
        "lng": 77.6282,
        "elevation": 897,
        "availableUnits": 8,
        "totalUnits": 10,
        "queueMinutes": 3,
        "serviceMinutes": 2.5,
        "costPerKwh": 14.0,
        "supports2W": True,
        "supports3W": True,
    },
]


def evaluate_stations_for_route(
    coords: List[Tuple[float, float]],
    total_energy_kwh: float,
    vehicle: dict,
    initial_soc: float,
    min_reserve: float,
    traffic_mult: float,
    weights: dict,
) -> List[dict]:
    cap_kwh = vehicle["batteryCapacityWh"] / 1000.0
    evaluations = []
    stride = max(1, len(coords) // 80)

    for st in STATIONS:
        min_d = 99.0
        best_idx = 0
        for idx in range(0, len(coords), stride):
            d = haversine_km(coords[idx], (st["lat"], st["lng"]))
            if d < min_d:
                min_d = d
                best_idx = idx
        prog = best_idx / max(1, len(coords) - 1)
        detour_km = round(min_d * 1.45, 1)
        compatible = bool(st["supports2W"] if vehicle["id"] == "2W" else st["supports3W"])
        energy_to_reach = round(total_energy_kwh * prog + detour_km * (vehicle["baseWhPerKm"] / 1000.0), 2)
        soc_arrival = round(max(0.0, initial_soc - (energy_to_reach / cap_kwh) * 100.0), 1)
        reachable = soc_arrival >= 5.0 and st["availability"] != "unavailable"
        expected_after = 96 if st["category"] == "Battery Swap" else 86 if st["category"] == "Fast Charging" else 78
        added_kwh = max(0.4, ((expected_after - soc_arrival) / 100.0) * cap_kwh)
        stop_cost = round(added_kwh * st["costPerKwh"])
        live_queue = round(st["queueMinutes"] * (0.75 + 0.25 * traffic_mult))
        delay_min = round(live_queue + st["serviceMinutes"] + detour_km * 2.5)

        avail_penalty = 9999 if st["availability"] == "unavailable" else 18 if st["availability"] == "limited" else 0
        score = round(
            weights["time"] * delay_min
            + weights["queue"] * live_queue
            + weights["cost"] * stop_cost
            + detour_km * 14.0
            + avail_penalty
            + (0 if compatible else 9999)
            + (0 if reachable else 5000),
            1,
        )

        reasons = []
        if compatible:
            reasons.append(f"Compatible with {vehicle['id']} EV")
        if live_queue <= 6:
            reasons.append(f"Low queue ({live_queue} min)")
        if detour_km <= 1.2:
            reasons.append(f"Minimal detour (+{detour_km} km)")
        if expected_after >= min_reserve + 10:
            reasons.append(f"Ensures safe {int(min_reserve)}%+ battery reserve")

        evaluations.append({
            "station": st,
            "distanceFromRouteKm": round(min_d, 1),
            "detourKm": detour_km,
            "energyToReachKwh": energy_to_reach,
            "socAtArrivalPercent": soc_arrival,
            "expectedSocAfterStopPercent": expected_after,
            "estimatedStopCostInr": stop_cost,
            "totalDelayMin": delay_min,
            "compatible": compatible,
            "reachable": reachable,
            "recommendedScore": score,
            "reasons": reasons,
        })

    evaluations.sort(key=lambda x: x["recommendedScore"])
    return evaluations
