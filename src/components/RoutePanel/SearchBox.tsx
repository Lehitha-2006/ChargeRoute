import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Compass,
  Loader2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { DEMO_SCENARIOS } from '../../data/bengaluruData';
import { reverseGeocodePoint, searchLocations } from '../../services/routingApi';
import type { DemoScenario, LocationPoint } from '../../types';

interface SearchBoxProps {
  origin: LocationPoint | null;
  destination: LocationPoint | null;
  pickMode: 'origin' | 'destination' | null;
  activeScenarioId: string | null;
  onChangeOrigin: (loc: LocationPoint) => void;
  onChangeDestination: (loc: LocationPoint) => void;
  onSwap: () => void;
  onSetPickMode: (mode: 'origin' | 'destination' | null) => void;
  onSelectScenario: (scenario: DemoScenario) => void;
}

export default function SearchBox({
  origin,
  destination,
  pickMode,
  activeScenarioId,
  onChangeOrigin,
  onChangeDestination,
  onSwap,
  onSetPickMode,
  onSelectScenario,
}: SearchBoxProps) {
  const [fromDraft, setFromDraft] = useState(origin?.label ?? '');
  const [toDraft, setToDraft] = useState(destination?.label ?? '');
  const [fromList, setFromList] = useState<LocationPoint[]>([]);
  const [toList, setToList] = useState<LocationPoint[]>([]);
  const [openField, setOpenField] = useState<'from' | 'to' | null>(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);

  const fromText = openField === 'from' ? fromDraft : (origin?.label ?? fromDraft);
  const toText = openField === 'to' ? toDraft : (destination?.label ?? toDraft);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenField(null);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (!openField) return;
    const query = openField === 'from' ? fromText : toText;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const hits = await searchLocations(query, controller.signal);
      if (openField === 'from') setFromList(hits);
      else setToList(hits);
      setSearching(false);
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [openField, fromText, toText]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const pt = await reverseGeocodePoint(pos.coords.latitude, pos.coords.longitude, 'gps');
        onChangeOrigin(pt);
        setOpenField(null);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  return (
    <div ref={wrapRef} className="space-y-3">
      {/* Demo Scenario Quick Pills */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-emerald-400" />
          Bengaluru Demo Corridors
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScenario(sc)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                activeScenarioId === sc.id
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* From / To Navigation Inputs */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2.5 relative">
        {/* FROM */}
        <div className="relative">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              From
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locating}
                className="text-[10px] font-semibold text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
              >
                <Compass className="w-3 h-3" />
                {locating ? 'Locating…' : 'Current GPS'}
              </button>
              <button
                type="button"
                onClick={() => onSetPickMode(pickMode === 'origin' ? null : 'origin')}
                className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                  pickMode === 'origin'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                Map Click
              </button>
            </div>
          </div>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={fromText}
              onFocus={() => {
                setFromDraft(origin?.label ?? '');
                setOpenField('from');
              }}
              onChange={(e) => {
                setFromDraft(e.target.value);
                setOpenField('from');
              }}
              placeholder="Search start or enter lat, lng..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          {openField === 'from' && (
            <SuggestionsMenu
              items={fromList}
              searching={searching}
              onPick={(pt) => {
                onChangeOrigin(pt);
                setOpenField(null);
              }}
            />
          )}
        </div>

        {/* SWAP BUTTON */}
        <div className="flex justify-end -my-1">
          <button
            type="button"
            onClick={onSwap}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
          >
            <ArrowUpDown className="w-3 h-3 text-emerald-400" />
            Swap
          </button>
        </div>

        {/* TO */}
        <div className="relative">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
              To
            </span>
            <button
              type="button"
              onClick={() => onSetPickMode(pickMode === 'destination' ? null : 'destination')}
              className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                pickMode === 'destination'
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              Map Click
            </button>
          </div>
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-rose-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={toText}
              onFocus={() => {
                setToDraft(destination?.label ?? '');
                setOpenField('to');
              }}
              onChange={(e) => {
                setToDraft(e.target.value);
                setOpenField('to');
              }}
              placeholder="Search destination or enter lat, lng..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          {openField === 'to' && (
            <SuggestionsMenu
              items={toList}
              searching={searching}
              onPick={(pt) => {
                onChangeDestination(pt);
                setOpenField(null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function SuggestionsMenu({
  items,
  searching,
  onPick,
}: {
  items: LocationPoint[];
  searching: boolean;
  onPick: (pt: LocationPoint) => void;
}) {
  return (
    <div className="absolute left-0 right-0 top-full mt-1 z-[600] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-52 overflow-y-auto">
      {searching ? (
        <div className="px-3 py-2 text-xs text-slate-400 flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
          Searching OpenStreetMap…
        </div>
      ) : items.length === 0 ? (
        <div className="px-3 py-2 text-xs text-slate-400">No locations found</div>
      ) : (
        items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPick(item)}
            className="w-full text-left px-3 py-2 hover:bg-slate-800 border-b last:border-b-0 border-slate-800 cursor-pointer"
          >
            <div className="text-xs font-semibold text-white truncate">{item.label}</div>
            <div className="text-[10px] text-slate-400 truncate">{item.subLabel}</div>
          </button>
        ))
      )}
    </div>
  );
}
