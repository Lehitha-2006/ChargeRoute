from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from backend.energy.physics import VEHICLES
from backend.models.schemas import OptimizeRouteRequest, SimulateRequest
from backend.routing.engine import fetch_elevation_samples, optimize_ev_route
from backend.stations.optimizer import STATIONS

app = FastAPI(
    title="ChargeRoute EV Physics & Swap Routing API",
    version="2.5.0",
    description="Elevation, payload, traffic, and swap-queue-aware EV routing backend",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "chargeroute-api"}


@app.post("/api/v1/route")
async def calculate_route(req: OptimizeRouteRequest):
    return await optimize_ev_route(req)


@app.post("/api/v1/optimize-route")
async def optimize_route(req: OptimizeRouteRequest):
    return await optimize_ev_route(req)


@app.get("/api/v1/stations")
def list_stations():
    return {"stations": STATIONS, "count": len(STATIONS)}


@app.get("/api/v1/stations/{station_id}")
def get_station(station_id: str):
    station = next((s for s in STATIONS if s["id"] == station_id), None)
    if not station:
        raise HTTPException(status_code=404, detail="Station not found")
    return station


@app.get("/api/v1/vehicles")
def list_vehicles():
    return {"vehicles": list(VEHICLES.values())}


@app.get("/api/v1/elevation")
async def get_elevation(
    lat1: float = Query(...),
    lng1: float = Query(...),
    lat2: float = Query(...),
    lng2: float = Query(...),
):
    elevs, applied = await fetch_elevation_samples([(lat1, lng1), (lat2, lng2)])
    return {"elevations": elevs, "applied": applied}


@app.post("/api/v1/simulate")
async def simulate_trip(req: SimulateRequest):
    opt_req = OptimizeRouteRequest(
        origin=req.origin,
        destination=req.destination,
        vehicle_type=req.vehicle_type,
        payload_kg=req.payload_kg,
        initial_soc=req.initial_soc,
        traffic_level=req.traffic_level,
    )
    plan = await optimize_ev_route(opt_req)
    rec = plan["routes"][0]
    pts = rec["profilePoints"]
    idx = min(len(pts) - 1, max(0, int(req.progress * (len(pts) - 1))))
    return {
        "progress": req.progress,
        "telemetry": pts[idx],
        "recommendedRouteId": plan["recommendedRouteId"],
    }
