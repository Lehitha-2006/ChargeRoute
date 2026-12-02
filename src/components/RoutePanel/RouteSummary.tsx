import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Navigation,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { TRAFFIC_LABELS } from '../../data/bengaluruData';
import type { EvaluatedRoute, LocationPoint, TrafficLevel } from '../../types';

interface RouteSummaryProps {
  origin: LocationPoint | null;
  destination: LocationPoint | null;
  route: EvaluatedRoute;
  trafficLevel: TrafficLevel;
  minimumReservePercent: number;
  isNavigating: boolean;
  onStartNavigation: () => void;
  onInspectStation: (stationId: string) => void;
}

function formatTime(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export default function RouteSummary({
  origin,
  destination,
  route,
  trafficLevel,
  minimumReservePercent,
  isNavigating,
  onStartNavigation,
  onInspectStation,
}: RouteSummaryProps) {
  const stop = route.recommendedStop;

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3 shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
            {route.tag === 'recommended' ? 'ChargeRoute Recommended' : route.name}
          </span>
          <h3 className="text-sm font-bold text-white mt-1.5 leading-snug">
            {origin?.label.split(',')[0] ?? 'Start'} →{' '}
            {destination?.label.split(',')[0] ?? 'Destination'}
          </h3>
        </div>
        <div className="text-right shrink-0">
          <div className="text-lg font-extrabold text-emerald-400">
            {formatTime(route.totalTimeMin)}
          </div>
          <div className="text-xs font-mono text-slate-300">{route.distanceKm} km</div>
        </div>
      </div>

      {/* Stranding Protection Alert */}
      {!route.safetyReserveMet && (
        <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-rose-100">Charging / Safety Reserve Alert</div>
            <div className="text-[11px] mt-0.5">
              Arrival SoC ({route.arrivalSocPercent}%) is below {minimumReservePercent}% reserve.
              {stop
                ? ` Use ${stop.station.name} for safe completion.`
                : ' No reachable station satisfies the safety reserve.'}
            </div>
          </div>
        </div>
      )}

      {/* Key Trip Metrics Grid */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <BatteryCharging className="w-3 h-3 text-emerald-400" />
            Battery Prediction
          </div>
          <div className="font-bold text-white mt-0.5">
            {route.initialSocPercent}% →{' '}
            <span
              className={
                route.arrivalSocPercent < minimumReservePercent
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }
            >
              {route.arrivalSocPercent}%
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            {route.batteryUsedPercent}% drain ({route.energyRequiredKwh} kWh)
          </div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-cyan-400" />
            Reserve &amp; Cost
          </div>
          <div className="font-bold text-white mt-0.5">
            {route.arrivalSocPercent}% / {minimumReservePercent}% min
          </div>
          <div className="text-[10px] text-emerald-300">
            OpEx ₹{route.operatingCostInr} (Saves ₹{route.iceSavingsInr})
          </div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-400" />
            Traffic
          </div>
          <div className="font-bold text-white mt-0.5">{TRAFFIC_LABELS[trafficLevel]}</div>
          <div className="text-[10px] text-slate-400">{route.whPerKm} Wh/km avg</div>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-300" />
            Elevation
          </div>
          <div className="font-bold text-white mt-0.5">
            +{route.elevationGainM}m / -{route.elevationLossM}m
          </div>
          <div className="text-[10px] text-slate-400">
            {route.elevationApplied ? 'Live DEM applied' : 'Flat fallback'}
          </div>
        </div>
      </div>

      {/* Recommended Swap / Charging Stop Timeline */}
      {stop ? (
        <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
              <span>{stop.station.category === 'Battery Swap' ? '🔋' : '⚡'}</span>
              Recommended {stop.station.category}
            </span>
            <button
              type="button"
              onClick={() => onInspectStation(stop.station.id)}
              className="text-[10px] font-semibold text-cyan-300 hover:underline cursor-pointer"
            >
              View Details
            </button>
          </div>
          <div className="text-xs font-bold text-white">{stop.station.name}</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300">
            <span>Detour: +{stop.detourKm} km</span>
            <span>Queue: {stop.station.queueMinutes} min</span>
            <span>Stop: {stop.station.serviceMinutes} min</span>
            <span className="text-emerald-300 font-semibold">
              Post-stop SoC: {stop.expectedSocAfterStopPercent}%
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {stop.reasons.slice(0, 3).map((r, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 text-[10px] text-emerald-200 bg-emerald-500/15 px-2 py-0.5 rounded-full"
              >
                <CheckCircle2 className="w-2.5 h-2.5" />
                {r}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2 text-[11px] text-slate-300 flex items-center justify-between">
          <span>Charging / Swap Stop</span>
          <span className="font-semibold text-emerald-400">No stop required</span>
        </div>
      )}

      {/* Primary Action: START NAVIGATION */}
      <button
        type="button"
        onClick={onStartNavigation}
        className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg ${
          isNavigating
            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/25'
        }`}
      >
        <Navigation className="w-4 h-4" />
        <span>{isNavigating ? 'NAVIGATION ACTIVE (PAUSE)' : 'START NAVIGATION'}</span>
      </button>
    </div>
  );
}
