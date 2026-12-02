import { Activity, BatteryCharging, Package } from 'lucide-react';
import { TRAFFIC_LABELS } from '../../data/bengaluruData';
import type { TrafficLevel, VehicleSpec } from '../../types';

interface PayloadControlProps {
  vehicle: VehicleSpec;
  payloadKg: number;
  initialSoc: number;
  trafficLevel: TrafficLevel;
  onChangePayload: (kg: number) => void;
  onChangeSoc: (soc: number) => void;
  onChangeTraffic: (level: TrafficLevel) => void;
}

const TRAFFIC_OPTIONS: TrafficLevel[] = ['low', 'moderate', 'heavy', 'severe'];

export default function PayloadControl({
  vehicle,
  payloadKg,
  initialSoc,
  trafficLevel,
  onChangePayload,
  onChangeSoc,
  onChangeTraffic,
}: PayloadControlProps) {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3.5">
      {/* Payload Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 flex items-center gap-1.5 font-medium">
            <Package className="w-3.5 h-3.5 text-amber-400" />
            Payload
          </span>
          <span className="font-mono font-bold text-amber-300">
            {payloadKg} kg <span className="text-slate-500 font-normal">/ {vehicle.maxPayloadKg} kg</span>
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={vehicle.maxPayloadKg}
          step={5}
          value={payloadKg}
          onChange={(e) => onChangePayload(Number(e.target.value))}
          className="w-full range-amber"
        />
      </div>

      {/* Initial Battery Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 flex items-center gap-1.5 font-medium">
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
            Initial Battery SoC
          </span>
          <span className="font-mono font-bold text-emerald-300">{initialSoc}%</span>
        </div>
        <input
          type="range"
          min={5}
          max={100}
          step={1}
          value={initialSoc}
          onChange={(e) => onChangeSoc(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Traffic Level */}
      <div className="space-y-1.5">
        <div className="text-xs text-slate-300 flex items-center gap-1.5 font-medium">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          Traffic Condition
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {TRAFFIC_OPTIONS.map((lvl) => {
            const active = trafficLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeTraffic(lvl)}
                className={`py-1.5 px-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                  active
                    ? lvl === 'severe'
                      ? 'bg-rose-500/20 border-rose-500 text-rose-200'
                      : lvl === 'heavy'
                        ? 'bg-orange-500/20 border-orange-500 text-orange-200'
                        : 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                {TRAFFIC_LABELS[lvl]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
