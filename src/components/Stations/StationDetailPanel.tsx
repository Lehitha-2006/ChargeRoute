import { X } from 'lucide-react';
import type { Station, StationEvaluation } from '../../types';

interface StationDetailPanelProps {
  station: Station;
  evaluation?: StationEvaluation;
  isPinned: boolean;
  onTogglePin: (stationId: string) => void;
  onClose: () => void;
}

export default function StationDetailPanel({
  station,
  evaluation,
  isPinned,
  onTogglePin,
  onClose,
}: StationDetailPanelProps) {
  const statusLabel =
    station.availability === 'available'
      ? '🟢 Available'
      : station.availability === 'limited'
        ? '🟡 Limited'
        : '🔴 Unavailable';

  return (
    <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl p-4 shadow-2xl w-full max-w-xs space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
            {station.category}
          </div>
          <h4 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
            {station.name}
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl p-2.5">
        <div>
          <div className="text-[10px] text-slate-500">Status</div>
          <div className="font-semibold">{statusLabel}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Queue</div>
          <div className="font-bold">{station.queueMinutes} min</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">
            {station.category === 'Battery Swap' ? 'Batteries' : 'Chargers'}
          </div>
          <div className="font-bold">
            {station.availableUnits}/{station.totalUnits} available
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Supported</div>
          <div className="font-semibold">
            2W {station.supports2W ? '✓' : '✕'} • 3W {station.supports3W ? '✓' : '✕'}
          </div>
        </div>
        {evaluation && (
          <>
            <div>
              <div className="text-[10px] text-slate-500">Est. Detour</div>
              <div className="font-bold text-sky-700">+{evaluation.detourKm} km</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Expected Stop</div>
              <div className="font-bold">{evaluation.totalDelayMin} min</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Est. Cost</div>
              <div className="font-bold text-emerald-700">₹{evaluation.estimatedStopCostInr}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Post-Stop SoC</div>
              <div className="font-bold text-emerald-700">
                {evaluation.expectedSocAfterStopPercent}%
              </div>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        disabled={station.availability === 'unavailable'}
        onClick={() => onTogglePin(station.id)}
        className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isPinned
            ? 'bg-slate-900 text-white hover:bg-slate-800'
            : 'bg-emerald-600 text-white hover:bg-emerald-500'
        }`}
      >
        {isPinned ? 'REMOVE STATION FROM ROUTE' : 'SELECT STATION FOR ROUTE'}
      </button>
    </div>
  );
}
