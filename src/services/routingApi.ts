import {
  BENGALURU_NODES,
  SAVED_LOCATIONS,
  STATIONS,
} from '../data/bengaluruData';
import {
  evaluateRouteWithPhysics,
  type RawRoadRouteInput,
} from './energyEngine';
import type {
  EvaluatedRoute,
  LatLngTuple,
  LocationPoint,
  NavigationStep,
  OptimizationWeights,
  RoutePlanResponse,
  Station,
  TrafficLevel,
  VehicleSpec,
} from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

const osrmCache = new Map<string, RawRoadRouteInput[]>();
const geocodeCache = new Map<string, LocationPoint[]>();

function formatOsrmStep(step: {
  maneuver?: { type?: string; modifier?: string; location?: [number, number] };
  name?: string;
  distance: number;
  duration: number;
}): NavigationStep {
  const type = step.maneuver?.type ?? 'continue';
  const mod = step.maneuver?.modifier ? ` ${step.maneuver.modifier}` : '';
  const roadName = step.name?.trim() || 'Local Road';
  let instruction = `${type.charAt(0).toUpperCase() + type.slice(1)}${mod} onto ${roadName}`;
  if (type === 'depart') instruction = `Depart via ${roadName}`;
  if (type === 'arrive') instruction = 'Arrive at destination';

  const loc = step.maneuver?.location;
  const coordinate: LatLngTuple = loc ? [loc[1], loc[0]] : [12.9352, 77.6245];

  return {
    instruction,
    roadName,
    distanceKm: Number((step.distance / 1000).toFixed(2)),
    durationMin: Number((step.duration / 60).toFixed(1)),
    coordinate,
  };
}

/**
 * Parses direct "lat, lng" coordinate strings if the user typed them.
 */
export function parseLatLngInput(query: string): LocationPoint | null {
  const match = query
    .trim()
    .match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return {
    id: `coords-${lat.toFixed(4)}-${lng.toFixed(4)}`,
    label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    subLabel: 'Custom GPS Coordinates',
    lat,
    lng,
    source: 'coords',
  };
}

/**
 * Geocoding autocomplete combining saved Bengaluru presets, coordinate parsing,
 * and live OpenStreetMap Nominatim search with caching.
 */
export async function searchLocations(
  query: string,
  signal?: AbortSignal
): Promise<LocationPoint[]> {
  const trimmed = query.trim();
  const parsedCoords = parseLatLngInput(trimmed);
  if (parsedCoords) return [parsedCoords];

  const lower = trimmed.toLowerCase();
  const presetMatches: LocationPoint[] = [
    ...SAVED_LOCATIONS,
    ...Object.values(BENGALURU_NODES).map((n) => ({
      id: `preset-${n.id}`,
      label: n.name,
      subLabel: `Bengaluru ${n.zone} • ${n.elevation}m ASL`,
      lat: n.lat,
      lng: n.lng,
      source: 'preset' as const,
    })),
  ]
    .filter(
      (item, idx, arr) =>
        arr.findIndex((x) => Math.abs(x.lat - item.lat) < 0.001 && Math.abs(x.lng - item.lng) < 0.001) === idx
    )
    .filter(
      (item) =>
        !lower ||
        item.label.toLowerCase().includes(lower) ||
        item.subLabel.toLowerCase().includes(lower)
    )
    .slice(0, 5);

  if (trimmed.length < 2) {
    return presetMatches;
  }

  const cacheKey = lower;
  const cached = geocodeCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=${encodeURIComponent(
        trimmed
      )}`,
      { signal, headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return presetMatches;
    const rows = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      lat: string;
      lon: string;
      type?: string;
    }>;

    const osmMatches: LocationPoint[] = rows
      .map((r): LocationPoint | null => {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const parts = r.display_name.split(',').map((p) => p.trim());
        return {
          id: `osm-${r.place_id}`,
          label: parts.slice(0, 2).join(', ') || r.display_name,
          subLabel: parts.slice(2, 5).join(', ') || r.type || 'OpenStreetMap',
          lat,
          lng,
          source: 'osm',
        };
      })
      .filter((x): x is LocationPoint => x !== null);

    const combined = [...presetMatches, ...osmMatches].slice(0, 7);
    geocodeCache.set(cacheKey, combined);
    return combined;
  } catch {
    return presetMatches;
  }
}

export async function reverseGeocodePoint(
  lat: number,
  lng: number,
  source: 'gps' | 'map' = 'map'
): Promise<LocationPoint> {
  const fallback: LocationPoint = {
    id: `${source}-${lat.toFixed(5)}-${lng.toFixed(5)}`,
    label: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    subLabel: source === 'gps' ? 'Detected GPS Position' : 'Selected on Map',
    lat,
    lng,
    source,
  };

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as { display_name?: string };
    if (!data.display_name) return fallback;
    const parts = data.display_name.split(',').map((s) => s.trim());
    return {
      ...fallback,
      label: parts.slice(0, 2).join(', ') || data.display_name,
      subLabel: parts.slice(2, 5).join(', ') || fallback.subLabel,
    };
  } catch {
    return fallback;
  }
}

async function fetchElevationSamples(
  coords: LatLngTuple[]
): Promise<{ elevations: number[]; applied: boolean }> {
  if (coords.length < 2) return { elevations: [], applied: false };
  const sampleCount = 16;
  const sampled: LatLngTuple[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const idx = Math.round((i / (sampleCount - 1)) * (coords.length - 1));
    sampled.push(coords[idx]);
  }

  try {
    const lats = sampled.map((c) => c[0].toFixed(5)).join(',');
    const lngs = sampled.map((c) => c[1].toFixed(5)).join(',');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (!res.ok) return { elevations: [], applied: false };
    const data = (await res.json()) as { elevation?: number[] };
    if (!Array.isArray(data.elevation) || data.elevation.length < 2) {
      return { elevations: [], applied: false };
    }
    return { elevations: data.elevation, applied: true };
  } catch {
    return { elevations: [], applied: false };
  }
}

async function fetchOsrmRoadRoutes(
  origin: LocationPoint,
  destination: LocationPoint,
  signal?: AbortSignal
): Promise<RawRoadRouteInput[]> {
  const cacheKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(
    4
  )},${destination.lng.toFixed(4)}`;
  const cached = osrmCache.get(cacheKey);
  if (cached) return cached;

  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng.toFixed(
    6
  )},${origin.lat.toFixed(6)};${destination.lng.toFixed(6)},${destination.lat.toFixed(
    6
  )}?overview=full&geometries=geojson&alternatives=true&steps=true`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Routing service returned HTTP ${res.status}.`);
  }
  const data = (await res.json()) as {
    code?: string;
    message?: string;
    routes?: Array<{
      distance: number;
      duration: number;
      geometry?: { coordinates?: [number, number][] };
      legs?: Array<{
        steps?: Array<{
          distance: number;
          duration: number;
          name?: string;
          maneuver?: { type?: string; modifier?: string; location?: [number, number] };
        }>;
      }>;
    }>;
  };

  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    throw new Error(data.message || 'Unable to find a route between these locations.');
  }

  const rawRoutes = await Promise.all(
    data.routes.slice(0, 3).map(async (r, index) => {
      const coords: LatLngTuple[] = (r.geometry?.coordinates ?? []).map(([lng, lat]) => [
        lat,
        lng,
      ]);
      const { elevations, applied } = await fetchElevationSamples(coords);
      const steps = (r.legs?.[0]?.steps ?? [])
        .filter((s) => s.distance >= 25 || s.maneuver?.type === 'arrive')
        .map(formatOsrmStep);

      return {
        id: `route-${index + 1}`,
        coordinates: coords,
        distanceKm: Number((r.distance / 1000).toFixed(2)),
        baseDurationMin: Math.max(1, Math.round(r.duration / 60)),
        steps,
        elevations,
        elevationApplied: applied,
      };
    })
  );

  osrmCache.set(cacheKey, rawRoutes);
  return rawRoutes;
}

/**
 * Queries FastAPI backend `/api/v1/stations` when running, falling back to local Bengaluru stations.
 */
export async function fetchStationsCatalog(): Promise<Station[]> {
  if (!API_BASE_URL) return STATIONS;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1400);
    const res = await fetch(`${API_BASE_URL}/api/v1/stations`, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return STATIONS;
    const data = (await res.json()) as { stations?: Station[] };
    return Array.isArray(data.stations) && data.stations.length > 0 ? data.stations : STATIONS;
  } catch {
    return STATIONS;
  }
}

export interface PlanOptimalRouteRequest {
  origin: LocationPoint;
  destination: LocationPoint;
  vehicle: VehicleSpec;
  payloadKg: number;
  initialSocPercent: number;
  trafficLevel: TrafficLevel;
  minimumReservePercent: number;
  weights: OptimizationWeights;
  pinnedStationId?: string | null;
  stations?: Station[];
  signal?: AbortSignal;
}

/**
 * Primary route planner:
 * 1) Attempts FastAPI `/api/v1/optimize-route` if configured and reachable.
 * 2) Falls back seamlessly to OSRM + Open-Meteo Elevation + client ChargeRoute physics engine.
 */
export async function planOptimalEvRoute(
  req: PlanOptimalRouteRequest
): Promise<RoutePlanResponse> {
  if (
    Math.abs(req.origin.lat - req.destination.lat) < 0.0002 &&
    Math.abs(req.origin.lng - req.destination.lng) < 0.0002
  ) {
    throw new Error('Starting location and destination cannot be the same.');
  }

  // Try FastAPI backend first when reachable
  if (API_BASE_URL) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 1800);
      const res = await fetch(`${API_BASE_URL}/api/v1/optimize-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          origin: { lat: req.origin.lat, lng: req.origin.lng, label: req.origin.label },
          destination: {
            lat: req.destination.lat,
            lng: req.destination.lng,
            label: req.destination.label,
          },
          vehicle_type: req.vehicle.id,
          payload_kg: req.payloadKg,
          initial_soc: req.initialSocPercent,
          traffic_level: req.trafficLevel,
          minimum_reserve_soc: req.minimumReservePercent,
          pinned_station_id: req.pinnedStationId ?? null,
          weights: req.weights,
        }),
      });
      window.clearTimeout(timer);
      if (res.ok) {
        const backendPlan = (await res.json()) as RoutePlanResponse;
        if (backendPlan && Array.isArray(backendPlan.routes) && backendPlan.routes.length > 0) {
          return { ...backendPlan, backendSource: 'fastapi' };
        }
      }
    } catch {
      // Backend offline — transparently use OpenStreetMap + local physics engine
    }
  }

  // Client-side OpenStreetMap + Elevation + ChargeRoute Physics Engine
  const rawRoutes = await fetchOsrmRoadRoutes(req.origin, req.destination, req.signal);
  const stationCatalog = req.stations ?? STATIONS;

  const evaluatedPairs = rawRoutes.map((raw) =>
    evaluateRouteWithPhysics({
      route: raw,
      vehicle: req.vehicle,
      payloadKg: req.payloadKg,
      initialSocPercent: req.initialSocPercent,
      trafficLevel: req.trafficLevel,
      minimumReservePercent: req.minimumReservePercent,
      weights: req.weights,
      pinnedStationId: req.pinnedStationId,
      availableStations: stationCatalog,
    })
  );

  // Rank routes by multi-objective ChargeRoute score
  const routes: EvaluatedRoute[] = evaluatedPairs.map((p) => p.evaluated);
  let recommended = routes[0];
  let fastest = routes[0];
  let shortest = routes[0];

  for (const r of routes) {
    if (r.totalScore < recommended.totalScore) recommended = r;
    if (r.totalTimeMin < fastest.totalTimeMin) fastest = r;
    if (r.distanceKm < shortest.distanceKm) shortest = r;
  }

  // Also compute a normal "Shortest-Distance without ChargeRoute optimization" baseline
  const normalBaseline = shortest;

  const taggedRoutes: EvaluatedRoute[] = routes.map((r) => {
    if (r.id === recommended.id) {
      return { ...r, name: 'ChargeRoute Recommended', tag: 'recommended' };
    }
    if (r.id === fastest.id) {
      return { ...r, name: 'Fastest Road Option', tag: 'fastest' };
    }
    if (r.id === shortest.id) {
      return { ...r, name: 'Shortest Distance', tag: 'shortest' };
    }
    return { ...r, name: `Alternative ${r.id}`, tag: 'alternative' };
  });

  // Sort recommended route first
  taggedRoutes.sort((a, b) => (a.id === recommended.id ? -1 : b.id === recommended.id ? 1 : a.totalScore - b.totalScore));

  const bestEvaluated = taggedRoutes[0];
  const candidateStations = (evaluatedPairs[0]?.stationEvaluations ?? [])
    .slice()
    .sort((a, b) => a.recommendedScore - b.recommendedScore);

  let strandingWarning: string | null = null;
  if (bestEvaluated.strandingRisk) {
    strandingWarning = bestEvaluated.recommendedStop
      ? `Battery drops below ${req.minimumReservePercent}% reserve. Recommended stop: ${bestEvaluated.recommendedStop.station.name}.`
      : 'No safe charging route available within current battery reserve.';
  } else if (bestEvaluated.recommendedStop) {
    strandingWarning = `Charging/Swap stop inserted at ${bestEvaluated.recommendedStop.station.name} to protect ${req.minimumReservePercent}% safety reserve.`;
  }

  return {
    origin: req.origin,
    destination: req.destination,
    routes: taggedRoutes,
    recommendedRouteId: bestEvaluated.id,
    normalBaselineRouteId: normalBaseline.id,
    candidateStations,
    backendSource: 'osm-client',
    strandingWarning,
    evaluatedAt: new Date().toLocaleTimeString(),
  };
}
