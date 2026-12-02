import { Sliders } from 'lucide-react';
import { VEHICLES } from '../../data/bengaluruData';
import type { OptimizationWeights, VehicleClass } from '../../types';

interface VehicleSelectorProps {
  vehicleType: VehicleClass;
  minimumReserve: number;
  weights: OptimizationWeights;
  onSelectVehicle: (type: VehicleClass) => void;
  onChangeReserve: (pct: number) => void;
  onChangeWeights: (weights: OptimizationWeights) => void;
}

export default function VehicleSelector({
  vehicleType,
  minimumReserve,
  weights,
  onSelectVehicle,
  onChangeReserve,
  onChangeWeights,
}: VehicleSelectorProps) {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Commercial EV Fleet Class
        </span>
        <span className="text-[10px] font-mono text-cyan-400">
          {VEHICLES[vehicleType].kerbWeightKg + VEHICLES[vehicleType].riderWeightKg} kg base
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(['2W', '3W'] as const).map((type) => {
          const spec = VEHICLES[type];
          const active = vehicleType === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() => onSelectVehicle(type)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-500/15 border-emerald-500 text-white'
                  : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{spec.name}</span>
                <span className="text-[10px] font-mono text-emerald-400">
                  {(spec.batteryCapacityWh / 1000).toFixed(1)} kWh
                </span>
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">{spec.models}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {spec.baseWhPerKm} Wh/km • Regen {Math.round(spec.regenEfficiency * 100)}%
              </div>
            </button>
          );
        })}
      </div>

      {/* Safety Reserve Threshold */}
      <div className="space-y-1 pt-1 border-t border-slate-800">
        <div className="flex justify-between text-xs">
          <span className="text-slate-300">Minimum Safety Reserve</span>
          <span className="font-mono font-bold text-amber-300">{minimumReserve}%</span>
        </div>
        <input
          type="range"
          min={5}
          max={35}
          step={1}
          value={minimumReserve}
          onChange={(e) => onChangeReserve(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Multi-Objective Cost Function Weights */}
      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Sliders className="w-3 h-3 text-cyan-400" />
          Optimizer Weights
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <label className="space-y-0.5">
            <span className="text-slate-400 flex justify-between">
              <span>Time</span>
              <span className="font-mono text-white">{weights.time.toFixed(1)}</span>
            </span>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={weights.time}
              onChange={(e) => onChangeWeights({ ...weights, time: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 flex justify-between">
              <span>Energy</span>
              <span className="font-mono text-white">{weights.energy}</span>
            </span>
            <input
              type="range"
              min={5}
              max={35}
              step={1}
              value={weights.energy}
              onChange={(e) => onChangeWeights({ ...weights, energy: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 flex justify-between">
              <span>Queue</span>
              <span className="font-mono text-white">{weights.queue.toFixed(1)}</span>
            </span>
            <input
              type="range"
              min={0.5}
              max={3.0}
              step={0.1}
              value={weights.queue}
              onChange={(e) => onChangeWeights({ ...weights, queue: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400 flex justify-between">
              <span>Cost</span>
              <span className="font-mono text-white">{weights.cost.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.05}
              max={1.0}
              step={0.05}
              value={weights.cost}
              onChange={(e) => onChangeWeights({ ...weights, cost: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
