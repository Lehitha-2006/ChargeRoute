from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class CoordPoint(BaseModel):
    lat: float
    lng: float
    label: Optional[str] = None


class WeightsConfig(BaseModel):
    time: float = 1.4
    energy: float = 18.0
    queue: float = 1.6
    cost: float = 0.25
    safety: float = 40.0


class OptimizeRouteRequest(BaseModel):
    origin: CoordPoint
    destination: CoordPoint
    vehicle_type: Literal["2W", "3W"] = "2W"
    payload_kg: float = Field(default=60.0, ge=0.0, le=600.0)
    initial_soc: float = Field(default=78.0, ge=1.0, le=100.0)
    traffic_level: Literal["low", "moderate", "heavy", "severe"] = "moderate"
    minimum_reserve_soc: float = Field(default=15.0, ge=5.0, le=40.0)
    pinned_station_id: Optional[str] = None
    weights: WeightsConfig = WeightsConfig()


class SimulateRequest(BaseModel):
    origin: CoordPoint
    destination: CoordPoint
    vehicle_type: Literal["2W", "3W"] = "2W"
    payload_kg: float = 60.0
    initial_soc: float = 78.0
    traffic_level: Literal["low", "moderate", "heavy", "severe"] = "moderate"
    progress: float = Field(default=0.5, ge=0.0, le=1.0)
