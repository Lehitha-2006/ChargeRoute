// ============================================================================
// ChargeRoute Core Domain Types & API Contracts
// ============================================================================

export type LatLngTuple = [number, number];

export type VehicleClass = '2W' | '3W';

export type TrafficLevel = 'low' | 'moderate' | 'heavy' | 'severe';

export type StationCategory = 'Battery Swap' | 'Fast Charging' | 'Normal Charging';

export type StationAvailability = 'available' | 'limited' | 'unavailable';

export interface GeoNode {
  id: string;
  name: string;
  shortName: string;
  type: 'hub' | 'destination' | 'waypoint';
  lat: number;
  lng: number;
  elevation: number;
  zone: string;
}

export interface LocationPoint {
  id: string;
  label: string;
  subLabel: string;
  lat: number;
  lng: number;
  source: 'preset' | 'osm' | 'gps' | 'map' | 'coords' | 'saved';
}

export interface Station {
  id: string;
  name: string;
  operator: string;
  category: StationCategory;
  availability: StationAvailability;
  lat: number;
  lng: number;
  elevation: number;
  availableUnits: number;
  totalUnits: number;
  queueMinutes: number;
  serviceMinutes: number; // Swap time or fast/normal top-up duration
  costPerKwh: number;
  supports2W: boolean;
  supports3W: boolean;
  nodeId?: string;
  area: string;
}

export interface StationFilterState {
  batterySwap: boolean;
  fastCharging: boolean;
  normalCharging: boolean;
  availableOnly: boolean;
  compatible2W: boolean;
  compatible3W: boolean;
}

export interface StationEvaluation {
  station: Station;
  distanceFromRouteKm: number;
  detourKm: number;
  energyToReachKwh: number;
  socAtArrivalPercent: number;
  expectedSocAfterStopPercent: number;
  estimatedStopCostInr: number;
  totalDelayMin: number;
  compatible: boolean;
  reachable: boolean;
  recommendedScore: number;
  reasons: string[];
}

export interface RoadEdge {
  from: string;
  to: string;
  distKm: number;
  baseTraffic: number;
  roadName: string;
}

export interface VehicleSpec {
  id: VehicleClass;
  name: string;
  models: string;
  kerbWeightKg: number;
  riderWeightKg: number;
  maxPayloadKg: number;
  batteryCapacityWh: number;
  baseWhPerKm: number;
  dragFactor: number;
  regenEfficiency: number;
  drivetrainEfficiency: number;
  batteryEfficiency: number;
  iceEquivalentCostPerKm: number;
  supportsSwap: boolean;
}

export interface DemoScenario {
  id: string;
  label: string;
  origin: LocationPoint;
  destination: LocationPoint;
  description: string;
  recommendedPayloadKg: number;
  recommendedSoc: number;
  recommendedTraffic: TrafficLevel;
}

export interface OptimizationWeights {
  time: number;
  energy: number;
  queue: number;
  cost: number;
  safety: number;
}

export interface RouteSegmentTraffic {
  coordinates: LatLngTuple[];
  traffic: TrafficLevel;
  speedKmh: number;
  distanceKm: number;
  elevationStartM: number;
  elevationEndM: number;
  gradientPercent: number;
  energyWh: number;
}

export interface NavigationStep {
  instruction: string;
  roadName: string;
  distanceKm: number;
  durationMin: number;
  coordinate: LatLngTuple;
}

export interface ProfilePoint {
  distKm: number;
  elevation: number;
  socPercent: number;
  label: string;
  isStop: boolean;
  gradientPercent: number;
  energyWhCumulative: number;
}

export interface EvaluatedRoute {
  id: string;
  name: string;
  tag: 'recommended' | 'fastest' | 'shortest' | 'alternative';
  coordinates: LatLngTuple[];
  segments: RouteSegmentTraffic[];
  steps: NavigationStep[];
  profilePoints: ProfilePoint[];
  distanceKm: number;
  driveTimeMin: number;
  stopDelayMin: number;
  totalTimeMin: number;
  energyRequiredKwh: number;
  whPerKm: number;
  rollingAeroKwh: number;
  stopGoPenaltyKwh: number;
  elevationImpactKwh: number;
  elevationGainM: number;
  elevationLossM: number;
  elevationApplied: boolean;
  initialSocPercent: number;
  arrivalSocPercent: number;
  minSocReachedPercent: number;
  batteryUsedPercent: number;
  operatingCostInr: number;
  iceSavingsInr: number;
  safetyReserveMet: boolean;
  strandingRisk: boolean;
  recommendedStop: StationEvaluation | null;
  totalScore: number;
  reasons: string[];
}

export interface RoutePlanResponse {
  origin: LocationPoint;
  destination: LocationPoint;
  routes: EvaluatedRoute[];
  recommendedRouteId: string;
  normalBaselineRouteId: string;
  candidateStations: StationEvaluation[];
  backendSource: 'fastapi' | 'osm-client';
  strandingWarning: string | null;
  evaluatedAt: string;
}
