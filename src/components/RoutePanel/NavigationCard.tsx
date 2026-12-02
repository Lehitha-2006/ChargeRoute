import { useState } from 'react';
import { BatteryCharging, Navigation, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { EvaluatedRoute } from '../../types';

interface NavigationCardProps {
  route: EvaluatedRoute;
  simProgress: number;
  isSimulating: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onClose: () => void;
}

export default function NavigationCard({
  route,
  simProgress,
  isSimulating,
  onTogglePlay,
  onReset,
  onClose,
}: NavigationCardProps) {
  const [navStartMs] = useState<number>(() => Date.now());

  const stepIdx =
    route.steps.length > 0
      ? Math.min(route.steps.length - 1, Math.floor(simProgress * route.steps.length))
      : 0;
  const currentStep = route.steps[stepIdx];

  const remainingKm = Math.max(0, Number((route.distanceKm * (1 - simProgress)).toFixed(1)));
  const remainingMin = Math.max(0, Math.round(route.totalTimeMin * (1 - simProgress)));
  const currentSoc = Math.round(
    route.initialSocPercent - (route.initialSocPercent - route.arrivalSocPercent) * simProgress
  );

  const etaDate = new Date(navStartMs + route.totalTimeMin * 60000);
  const etaStr = etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="bg-slate-950/95 backdrop-blur-md border border-emerald-500/50 rounded-2xl p-3.5 shadow-2xl text-white w-full max-w-sm space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Live Navigation Active
            </div>
            <div className="text-xs font-bold leading-snug">
              {currentStep ? currentStep.instruction : 'Follow highlighted route'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          title="Exit Navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 bg-slate-900/90 border border-slate-800 rounded-xl p-2 text-center text-xs">
        <div>
          <div className="text-[10px] text-slate-400">ETA ({remainingMin}m)</div>
          <div className="font-bold text-white">{etaStr}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Remaining</div>
          <div className="font-bold text-cyan-300">{remainingKm} km</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400">Battery</div>
          <div className="font-bold text-emerald-400 flex items-center justify-center gap-1">
            <BatteryCharging className="w-3 h-3" />
            {currentSoc}%
          </div>
        </div>
      </div>

      {route.recommendedStop && (
        <div className="text-[11px] bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5 text-emerald-200">
          Next stop: <strong>{route.recommendedStop.station.name}</strong> (
          {route.recommendedStop.station.queueMinutes}m queue)
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className="flex-1 py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isSimulating ? 'Pause' : simProgress >= 1 ? 'Replay' : 'Drive'}</span>
        </button>
        <button
          type="button"
          onClick={onReset}
          className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          title="Reset position"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
