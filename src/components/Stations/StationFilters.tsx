import { Filter } from 'lucide-react';
import type { Station, StationEvaluation, StationFilterState } from '../../types';

interface StationFiltersProps {
  filters: StationFilterState;
  stations: Station[];
  evaluations: StationEvaluation[];
  recommendedStationId: string | null;
  pinnedStationId: string | null;
  onChangeFilters: (next: StationFilterState) => void;
  onSelectStation: (station: Station) => void;
}

export default function StationFilters({
  filters,
  stations,
  evaluations,
  recommendedStationId,
  pinnedStationId,
  onChangeFilters,
  onSelectStation,
}: StationFiltersProps) {
  const evalMap = new Map(evaluations.map((e) => [e.station.id, e]));

  const toggle = (key: keyof StationFilterState) => {
    onChangeFilters({ ...filters, [key]: !filters[key] });
  };

  return (
    <div className="space-y-3">
      {/* Filter Checkboxes */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-emerald-400" />
          Station Filters ({stations.length} shown)
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          {[
            { key: 'batterySwap' as const, label: '🔋 Battery Swap' },
            { key: 'fastCharging' as const, label: '⚡ Fast Charging' },
            { key: 'normalCharging' as const, label: '🔌 Normal Charging' },
            { key: 'availableOnly' as const, label: '🟢 Available Only' },
            { key: 'compatible2W' as const, label: '2W Compatible' },
            { key: 'compatible3W' as const, label: '3W Compatible' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center gap-2 bg-slate-950/70 border border-slate-800 rounded-xl px-2.5 py-1.5 cursor-pointer hover:border-slate-700"
            >
              <input
                type="checkbox"
                checked={filters[item.key]}
                onChange={() => toggle(item.key)}
                className="accent-emerald-500 rounded"
              />
              <span className="text-[11px] text-slate-200">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Station List */}
      <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
        {stations.map((st) => {
          const ev = evalMap.get(st.id);
          const isRec = st.id === recommendedStationId;
          const isPinned = st.id === pinnedStationId;
          const statusDot =
            st.availability === 'available'
              ? '🟢'
              : st.availability === 'limited'
                ? '🟡'
                : '🔴';

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStation(st)}
              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                isPinned || isRec
                  ? 'bg-emerald-500/15 border-emerald-500/60'
                  : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-bold text-white leading-snug">
                  {st.category === 'Battery Swap'
                    ? '🔋'
                    : st.category === 'Fast Charging'
                      ? '⚡'
                      : '🔌'}{' '}
                  {st.name}
                </div>
                <span className="text-xs shrink-0">{statusDot}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400 mt-1">
                <span>{st.category}</span>
                <span>•</span>
                <span>
                  {st.availableUnits}/{st.totalUnits} ready
                </span>
                <span>•</span>
                <span>{st.queueMinutes}m queue</span>
                {ev && (
                  <>
                    <span>•</span>
                    <span className="text-cyan-300">+{ev.detourKm} km detour</span>
                  </>
                )}
              </div>
              {(isRec || isPinned) && (
                <div className="mt-1.5 inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                  {isPinned ? 'PINNED ON ROUTE' : 'AI RECOMMENDED STOP'}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
