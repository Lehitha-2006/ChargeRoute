import math
from typing import Dict, List, Tuple

TRAFFIC_MULTIPLIERS: Dict[str, float] = {
    "low": 0.90,
    "moderate": 1.15,
    "heavy": 1.42,
    "severe": 1.72,
}

VEHICLES: Dict[str, dict] = {
    "2W": {
        "id": "2W",
        "name": "2W Commercial EV",
        "models": "Ather 450X / Ola S1 Pro / Yulu DeX",
        "kerbWeightKg": 112,
        "riderWeightKg": 72,
        "maxPayloadKg": 150,
        "batteryCapacityWh": 3700,
        "baseWhPerKm": 34,
        "dragFactor": 0.28,
        "regenEfficiency": 0.56,
        "drivetrainEfficiency": 0.85,
        "batteryEfficiency": 0.94,
        "iceEquivalentCostPerKm": 2.85,
        "supportsSwap": True,
    },
    "3W": {
        "id": "3W",
        "name": "3W Commercial EV",
        "models": "Mahindra Treo Zor / Piaggio Ape E-Xtra",
        "kerbWeightKg": 380,
        "riderWeightKg": 75,
        "maxPayloadKg": 500,
        "batteryCapacityWh": 7370,
        "baseWhPerKm": 78,
        "dragFactor": 0.55,
        "regenEfficiency": 0.60,
        "drivetrainEfficiency": 0.84,
        "batteryEfficiency": 0.93,
        "iceEquivalentCostPerKm": 4.90,
        "supportsSwap": True,
    },
}


def haversine_km(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    lat1, lon1 = math.radians(a[0]), math.radians(a[1])
    lat2, lon2 = math.radians(b[0]), math.radians(b[1])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * 6371.0 * math.asin(min(1.0, math.sqrt(h)))


def compute_segment_energy(
    dist_km: float,
    delta_h: float,
    vehicle: dict,
    payload_kg: float,
    traffic_mult: float,
) -> Tuple[float, float, float, float]:
    """Returns (net_wh, rolling_aero_wh, stop_go_wh, gravity_wh)."""
    clamped_payload = max(0.0, min(float(vehicle["maxPayloadKg"]), payload_kg))
    base_mass = vehicle["kerbWeightKg"] + vehicle["riderWeightKg"]
    total_mass = base_mass + clamped_payload
    mass_ratio = total_mass / base_mass

    rolling_aero_wh = (
        dist_km
        * vehicle["baseWhPerKm"]
        * (0.62 + 0.38 * mass_ratio)
        * (0.84 + 0.16 * traffic_mult)
    ) / vehicle["batteryEfficiency"]

    stop_go_wh = dist_km * max(0.0, traffic_mult - 0.9) * 15.0 * mass_ratio

    g = 9.81
    potential_wh = (total_mass * g * delta_h) / 3600.0
    if delta_h >= 0:
        gravity_wh = potential_wh / vehicle["drivetrainEfficiency"]
    else:
        gravity_wh = potential_wh * vehicle["regenEfficiency"]

    net_wh = max(dist_km * 8.0, rolling_aero_wh + stop_go_wh + gravity_wh)
    return net_wh, rolling_aero_wh, stop_go_wh, gravity_wh
