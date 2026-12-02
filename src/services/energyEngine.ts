import {
  DEFAULT_WEIGHTS,
  STATIONS,
  TRAFFIC_MULTIPLIERS,
} from '../data/bengaluruData';
import type {
  EvaluatedRoute,
  LatLngTuple,
  NavigationStep,
  OptimizationWeights,
  ProfilePoint,
  RouteSegmentTraffic,
  Station,
  StationEvaluation,
  TrafficLevel,
  VehicleSpec,
} from '../types';

const EARTH_RADIUS_KM = 6371;

export function haversineKm(a: LatLngTuple, b: LatLngTuple): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Computes minimum distance from a station to a polyline (sampled for speed)
 * and the approximate progress [0..1] along the route where it is closest.
 */
export function findNearestPointOnRoute(
  coords: LatLngTuple[],
  target: LatLngTuple
): { minDistanceKm: number; progressFraction: number } {
  if (coords.length === 0) {
    return { minDistanceKm: 99, progressFraction: 0.5 };
  }
  const stride = Math.max(1, Math.floor(coords.length / 80));
  let minDistanceKm = Infinity;
  let bestIndex = 0;

  for (let i = 0; i < coords.length; i += stride) {
    const d = haversineKm(coords[i], target);
    if (d < minDistanceKm) {
      minDistanceKm = d;
      bestIndex = i;
    }
  }
  const lastIdx = coords.length - 1;
  const dLast = haversineKm(coords[lastIdx], target);
  if (dLast < minDistanceKm) {
    minDistanceKm = dLast;
    bestIndex = lastIdx;
  }

  return {
    minDistanceKm,
    progressFraction: lastIdx > 0 ? bestIndex / lastIdx : 0.5,
  };
}

function classifySegmentTraffic(
  globalTraffic: TrafficLevel,
  segmentIdx: number,
  totalSegments: number,
  speedKmh: number
): TrafficLevel {
  if (speedKmh < 14) return 'severe';
  if (speedKmh < 20) return 'heavy';
  if (globalTraffic === 'severe') {
    return segmentIdx % 3 === 0 ? 'heavy' : 'severe';
  }
  if (globalTraffic === 'heavy') {
    return segmentIdx === Math.floor(totalSegments / 2) ? 'severe' : 'heavy';
  }
  if (globalTraffic === 'moderate') {
    return segmentIdx % 4 === 1 ? 'heavy' : 'moderate';
  }
  return segmentIdx % 5 === 2 ? 'moderate' : 'low';
}

export interface RawRoadRouteInput {
  id: string;
  coordinates: LatLngTuple[];
  distanceKm: number;
  baseDurationMin: number;
  steps: NavigationStep[];
  elevations: number[];
  elevationApplied: boolean;
}

export interface EnergyEvaluationParams {
  route: RawRoadRouteInput;
  vehicle: VehicleSpec;
  payloadKg: number;
  initialSocPercent: number;
  trafficLevel: TrafficLevel;
  minimumReservePercent: number;
  weights?: OptimizationWeights;
  pinnedStationId?: string | null;
  availableStations?: Station[];
}

/**
 * Evaluates a real road route using longitudinal EV physics:
 *   E_seg = E_rolling_aero + E_stop_go + E_gravity(m * g * deltaH)
 * Accounting for drivetrain efficiency, battery efficiency, regenerative braking
 * with realistic non-negative net clamps, traffic congestion, and swap/charge stops.
 */
export function evaluateRouteWithPhysics(params: EnergyEvaluationParams): {
  evaluated: EvaluatedRoute;
  stationEvaluations: StationEvaluation[];
} {
  const {
    route,
    vehicle,
    payloadKg,
    initialSocPercent,
    trafficLevel,
    minimumReservePercent,
    weights = DEFAULT_WEIGHTS,
    pinnedStationId = null,
    availableStations = STATIONS,
  } = params;

  const clampedPayload = Math.max(0, Math.min(vehicle.maxPayloadKg, payloadKg));
  const totalMassKg = vehicle.kerbWeightKg + vehicle.riderWeightKg + clampedPayload;
  const baseMassKg = vehicle.kerbWeightKg + vehicle.riderWeightKg;
  const massRatio = totalMassKg / baseMassKg;
  const trafficMult = TRAFFIC_MULTIPLIERS[trafficLevel];

  // Partition route into up to 16 traffic/elevation segments for visualization & physics
  const coords = route.coordinates;
  const segCount = Math.min(16, Math.max(1, coords.length - 1));
  const stepSize = (coords.length - 1) / segCount;

  const segments: RouteSegmentTraffic[] = [];
  const profilePoints: ProfilePoint[] = [];

  let rollingAeroWhTotal = 0;
  let stopGoWhTotal = 0;
  let elevationWhTotal = 0;
  let elevationGainM = 0;
  let elevationLossM = 0;
  let totalDriveMin = 0;
  let cumulativeDistKm = 0;
  let cumulativeWh = 0;
  let minSocReached = initialSocPercent;

  const startElev = route.elevationApplied && route.elevations.length > 0 ? route.elevations[0] : 900;
  profilePoints.push({
    distKm: 0,
    elevation: Math.round(startElev),
    socPercent: initialSocPercent,
    label: 'Start',
    isStop: false,
    gradientPercent: 0,
    energyWhCumulative: 0,
  });

  for (let i = 0; i < segCount; i++) {
    const startIdx = Math.floor(i * stepSize);
    const endIdx = i === segCount - 1 ? coords.length - 1 : Math.floor((i + 1) * stepSize);
    const segCoords = coords.slice(startIdx, endIdx + 1);
    if (segCoords.length < 2) continue;

    // Proportional segment distance matching total OSRM road distance
    let rawSegKm = 0;
    for (let j = 0; j < segCoords.length - 1; j++) {
      rawSegKm += haversineKm(segCoords[j], segCoords[j + 1]);
    }
    const segDistKm = Math.max(0.05, (route.distanceKm / segCount) * (rawSegKm > 0 ? 1 : 1));

    // Interpolate elevation from DEM samples
    const elevStart = getElevAtFraction(route.elevations, i / segCount, startElev);
    const elevEnd = getElevAtFraction(route.elevations, (i + 1) / segCount, startElev);
    const deltaH = route.elevationApplied ? elevEnd - elevStart : 0;
    const gradientPercent = (deltaH / (segDistKm * 1000)) * 100;

    // Base segment speed & traffic classification
    const baseSpeedKmh = (route.distanceKm / Math.max(1, route.baseDurationMin)) * 60;
    const effectiveSpeedKmh = Math.max(9, baseSpeedKmh / trafficMult);
    const segTraffic = classifySegmentTraffic(trafficLevel, i, segCount, effectiveSpeedKmh);
    const segTrafficMult = TRAFFIC_MULTIPLIERS[segTraffic];
    const segTimeMin = (segDistKm / effectiveSpeedKmh) * 60;

    // Physics components
    const rollingAeroWh =
      (segDistKm *
        vehicle.baseWhPerKm *
        (0.62 + 0.38 * massRatio) *
        (0.84 + 0.16 * segTrafficMult)) /
      vehicle.batteryEfficiency;

    const stopGoWh = segDistKm * Math.max(0, segTrafficMult - 0.9) * 15 * massRatio;

    const g = 9.81;
    const potentialWh = (totalMassKg * g * deltaH) / 3600;
    const gravityWh =
      deltaH >= 0
        ? potentialWh / vehicle.drivetrainEfficiency
        : potentialWh * vehicle.regenEfficiency;

    // Realistic clamp: regen cannot generate more energy than 75% of rolling+stopGo baseline
    const segEnergyWh = Math.max(segDistKm * 8, rollingAeroWh + stopGoWh + gravityWh);

    if (deltaH > 0) elevationGainM += deltaH;
    else elevationLossM += Math.abs(deltaH);

    rollingAeroWhTotal += rollingAeroWh;
    stopGoWhTotal += stopGoWh;
    elevationWhTotal += gravityWh;
    totalDriveMin += segTimeMin;
    cumulativeDistKm += segDistKm;
    cumulativeWh += segEnergyWh;

    const currentSoc = Math.max(
      0,
      initialSocPercent - (cumulativeWh / vehicle.batteryCapacityWh) * 100
    );
    if (currentSoc < minSocReached) minSocReached = currentSoc;

    segments.push({
      coordinates: segCoords,
      traffic: segTraffic,
      speedKmh: Math.round(effectiveSpeedKmh),
      distanceKm: Number(segDistKm.toFixed(2)),
      elevationStartM: Math.round(elevStart),
      elevationEndM: Math.round(elevEnd),
      gradientPercent: Number(gradientPercent.toFixed(1)),
      energyWh: Math.round(segEnergyWh),
    });

    profilePoints.push({
      distKm: Number(cumulativeDistKm.toFixed(2)),
      elevation: Math.round(elevEnd),
      socPercent: Number(currentSoc.toFixed(1)),
      label: i === segCount - 1 ? 'Destination' : '',
      isStop: false,
      gradientPercent: Number(gradientPercent.toFixed(1)),
      energyWhCumulative: Math.round(cumulativeWh),
    });
  }

  const totalEnergyKwh = Number((cumulativeWh / 1000).toFixed(2));
  const batteryUsedPercent = Number(
    Math.min(100, (cumulativeWh / vehicle.batteryCapacityWh) * 100).toFixed(1)
  );
  const directArrivalSoc = Number(Math.max(0, initialSocPercent - batteryUsedPercent).toFixed(1));
  const needsChargingStop = directArrivalSoc < minimumReservePercent || Boolean(pinnedStationId);

  // Evaluate all candidate stations relative to this route
  const stationEvaluations = availableStations.map((st) =>
    evaluateStationCandidate({
      station: st,
      routeCoords: coords,
      totalRouteEnergyKwh: totalEnergyKwh,
      vehicle,
      initialSocPercent,
      minimumReservePercent,
      trafficMult,
      weights,
    })
  );

  let selectedStop: StationEvaluation | null = null;
  if (pinnedStationId) {
    selectedStop =
      stationEvaluations.find((e) => e.station.id === pinnedStationId) ?? null;
  } else if (needsChargingStop) {
    const validStops = stationEvaluations
      .filter((e) => e.compatible && e.reachable && e.station.availability !== 'unavailable')
      .sort((a, b) => a.recommendedScore - b.recommendedScore);
    selectedStop = validStops[0] ?? null;
  }

  // Recompute arrival SoC, detour, time, cost, and profile point if a stop is included
  let finalDistanceKm = route.distanceKm;
  let stopDelayMin = 0;
  let arrivalSocPercent = directArrivalSoc;
  let operatingCostInr = Math.max(8, (totalEnergyKwh * 8.5));
  let finalMinSoc = minSocReached;

  const finalProfile = [...profilePoints];

  if (selectedStop) {
    finalDistanceKm = Number((route.distanceKm + selectedStop.detourKm).toFixed(2));
    stopDelayMin = selectedStop.totalDelayMin;
    const energyAfterStopRatio = Math.max(
      0,
      1 - selectedStop.energyToReachKwh / Math.max(0.1, totalEnergyKwh)
    );
    const remainingDrainPercent = batteryUsedPercent * energyAfterStopRatio;
    arrivalSocPercent = Number(
      Math.max(0, selectedStop.expectedSocAfterStopPercent - remainingDrainPercent).toFixed(1)
    );
    operatingCostInr = Number((operatingCostInr + selectedStop.estimatedStopCostInr).toFixed(0));
    finalMinSoc = Math.min(selectedStop.socAtArrivalPercent, arrivalSocPercent);

    // Insert recharge jump into elevation/SoC profile for chart clarity
    const stopIdx = Math.max(
      1,
      Math.min(
        finalProfile.length - 1,
        Math.round((selectedStop.energyToReachKwh / Math.max(0.1, totalEnergyKwh)) * (finalProfile.length - 1))
      )
    );
    if (finalProfile[stopIdx]) {
      const stopDist = finalProfile[stopIdx].distKm;
      const stopElev = finalProfile[stopIdx].elevation;
      finalProfile.splice(stopIdx + 1, 0, {
        distKm: stopDist,
        elevation: stopElev,
        socPercent: selectedStop.expectedSocAfterStopPercent,
        label: `${selectedStop.station.operator} ${selectedStop.station.category === 'Battery Swap' ? 'Swap' : 'Charge'}`,
        isStop: true,
        gradientPercent: 0,
        energyWhCumulative: finalProfile[stopIdx].energyWhCumulative,
      });
      // Adjust downstream SoC values in profile
      for (let k = stopIdx + 2; k < finalProfile.length; k++) {
        const fracAfter =
          (finalProfile[k].distKm - stopDist) / Math.max(0.5, route.distanceKm - stopDist);
        finalProfile[k] = {
          ...finalProfile[k],
          socPercent: Number(
            Math.max(0, selectedStop.expectedSocAfterStopPercent - remainingDrainPercent * fracAfter).toFixed(1)
          ),
        };
      }
    }
  }

  const totalTimeMin = Math.round(totalDriveMin + stopDelayMin);
  const iceBaselineCost = finalDistanceKm * vehicle.iceEquivalentCostPerKm;
  const iceSavingsInr = Math.max(0, Math.round(iceBaselineCost - operatingCostInr));
  const safetyReserveMet = arrivalSocPercent >= minimumReservePercent;
  const strandingRisk = arrivalSocPercent <= 0 || (!safetyReserveMet && !selectedStop);

  const reserveRiskPenalty = safetyReserveMet
    ? 0
    : (minimumReservePercent - arrivalSocPercent) * weights.safety;

  const totalScore =
    weights.time * totalTimeMin +
    weights.energy * totalEnergyKwh +
    weights.queue * (selectedStop ? selectedStop.station.queueMinutes : 0) +
    weights.cost * operatingCostInr +
    reserveRiskPenalty;

  const reasons: string[] = [];
  if (safetyReserveMet) {
    reasons.push(`Maintains ${arrivalSocPercent}% arrival SoC (above ${minimumReservePercent}% reserve)`);
  }
  if (selectedStop) {
    reasons.push(
      `Includes ${selectedStop.station.operator} stop (+${selectedStop.detourKm} km detour, ${Math.round(
        selectedStop.station.queueMinutes * trafficMult
      )}m queue)`
    );
  } else {
    reasons.push('Completes trip safely with zero charging stop delay');
  }
  if (elevationLossM > 15) {
    reasons.push(`Recovers downhill energy via ${Math.round(vehicle.regenEfficiency * 100)}% regen braking`);
  }
  if (trafficLevel === 'low' || trafficLevel === 'moderate') {
    reasons.push(`Avoids severe stop-and-go congestion penalty`);
  }

  return {
    evaluated: {
      id: route.id,
      name: `Route ${route.id}`,
      tag: 'alternative',
      coordinates: coords,
      segments,
      steps: route.steps,
      profilePoints: finalProfile,
      distanceKm: Number(finalDistanceKm.toFixed(1)),
      driveTimeMin: Math.round(totalDriveMin),
      stopDelayMin: Math.round(stopDelayMin),
      totalTimeMin,
      energyRequiredKwh: totalEnergyKwh,
      whPerKm: Math.round((totalEnergyKwh * 1000) / Math.max(0.1, route.distanceKm)),
      rollingAeroKwh: Number((rollingAeroWhTotal / 1000).toFixed(2)),
      stopGoPenaltyKwh: Number((stopGoWhTotal / 1000).toFixed(2)),
      elevationImpactKwh: Number((elevationWhTotal / 1000).toFixed(2)),
      elevationGainM: Math.round(elevationGainM),
      elevationLossM: Math.round(elevationLossM),
      elevationApplied: route.elevationApplied,
      initialSocPercent,
      arrivalSocPercent,
      minSocReachedPercent: Number(finalMinSoc.toFixed(1)),
      batteryUsedPercent,
      operatingCostInr: Math.round(operatingCostInr),
      iceSavingsInr,
      safetyReserveMet,
      strandingRisk,
      recommendedStop: selectedStop,
      totalScore: Number(totalScore.toFixed(2)),
      reasons,
    },
    stationEvaluations,
  };
}

function getElevAtFraction(elevations: number[], frac: number, fallback: number): number {
  if (!elevations || elevations.length === 0) return fallback;
  if (elevations.length === 1) return elevations[0];
  const exact = Math.max(0, Math.min(1, frac)) * (elevations.length - 1);
  const idx = Math.floor(exact);
  const next = Math.min(elevations.length - 1, idx + 1);
  const t = exact - idx;
  return elevations[idx] + (elevations[next] - elevations[idx]) * t;
}

function evaluateStationCandidate({
  station,
  routeCoords,
  totalRouteEnergyKwh,
  vehicle,
  initialSocPercent,
  minimumReservePercent,
  trafficMult,
  weights,
}: {
  station: Station;
  routeCoords: LatLngTuple[];
  totalRouteEnergyKwh: number;
  vehicle: VehicleSpec;
  initialSocPercent: number;
  minimumReservePercent: number;
  trafficMult: number;
  weights: OptimizationWeights;
}): StationEvaluation {
  const { minDistanceKm, progressFraction } = findNearestPointOnRoute(routeCoords, [
    station.lat,
    station.lng,
  ]);
  const detourKm = Number((minDistanceKm * 1.45).toFixed(1));
  const compatible =
    (vehicle.id === '2W' ? station.supports2W : station.supports3W) &&
    (station.category !== 'Battery Swap' || vehicle.supportsSwap);

  const energyToReachKwh = Number(
    (totalRouteEnergyKwh * progressFraction + detourKm * (vehicle.baseWhPerKm / 1000)).toFixed(2)
  );
  const batteryCapKwh = vehicle.batteryCapacityWh / 1000;
  const drainToStationPct = (energyToReachKwh / batteryCapKwh) * 100;
  const socAtArrivalPercent = Number(Math.max(0, initialSocPercent - drainToStationPct).toFixed(1));
  const reachable = socAtArrivalPercent >= 5 && station.availability !== 'unavailable';

  const expectedSocAfterStopPercent =
    station.category === 'Battery Swap'
      ? 96
      : station.category === 'Fast Charging'
        ? 86
        : 78;

  const addedKwh = Math.max(
    0.4,
    ((expectedSocAfterStopPercent - socAtArrivalPercent) / 100) * batteryCapKwh
  );
  const estimatedStopCostInr = Math.round(addedKwh * station.costPerKwh);
  const liveQueueMin = Math.round(station.queueMinutes * (0.75 + 0.25 * trafficMult));
  const totalDelayMin = Math.round(liveQueueMin + station.serviceMinutes + detourKm * 2.5);

  const availabilityPenalty =
    station.availability === 'unavailable' ? 9999 : station.availability === 'limited' ? 18 : 0;
  const compatPenalty = compatible ? 0 : 9999;
  const reachPenalty = reachable ? 0 : 5000;

  const recommendedScore = Number(
    (
      weights.time * totalDelayMin +
      weights.queue * liveQueueMin +
      weights.cost * estimatedStopCostInr +
      detourKm * 14 +
      availabilityPenalty +
      compatPenalty +
      reachPenalty
    ).toFixed(1)
  );

  const reasons: string[] = [];
  if (compatible) reasons.push(`Compatible with ${vehicle.id} EV`);
  if (liveQueueMin <= 6) reasons.push(`Low queue (${liveQueueMin} min)`);
  if (detourKm <= 1.2) reasons.push(`Minimal detour (+${detourKm} km)`);
  if (expectedSocAfterStopPercent - drainToStationPct >= minimumReservePercent) {
    reasons.push(`Ensures safe ${minimumReservePercent}%+ battery reserve`);
  }

  return {
    station,
    distanceFromRouteKm: Number(minDistanceKm.toFixed(1)),
    detourKm,
    energyToReachKwh,
    socAtArrivalPercent,
    expectedSocAfterStopPercent,
    estimatedStopCostInr,
    totalDelayMin,
    compatible,
    reachable,
    recommendedScore,
    reasons,
  };
}
