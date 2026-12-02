import { BatteryCharging } from 'lucide-react';
import type { EvaluatedRoute, VehicleSpec } from '../../types';

interface BatteryStatusProps {
  initialSoc: number;
  minimumReserve: number;
  vehicle: VehicleSpec;
  route: EvaluatedRoute | null;
}

export default function BatteryStatus({
  initialSoc,
  minimumReserve,
  vehicle,
  route,
}: BatteryStatusProps) {
  const capKwh = Number((vehicle.batteryCapacityWh / 1000).toFixed(2));
  const availableKwh = Number(((initialSoc / 100) * capKwh).toFixed(2));
  const arrivalSoc = route?.arrivalSocPercent ?? initialSoc;
  const energyRequired = route?.energyRequiredKwh ?? 0;
  const filledBlocks = Math.round((initialSoc / 100) * 16);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          Battery SoC Telemetry
        </span>
        <span className="text-xs font-mono font-bold text-emerald-400">{initialSoc}%</span>
      </div>

      {/* Visual Segmented Battery Bar */}
      <div className="grid grid-cols-16 gap-0.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
        {Array.from({ length: 16 }).map((_, idx) => {
          const active = idx < filledBlocks;
          const color =
            initialSoc < 25
              ? 'bg-rose-500'
              : initialSoc < 50
                ? 'bg-amber-400'
                : 'bg-emerald-400';
          return (
            <div
              key={idx}
              className={`h-2.5 rounded-xs ${active ? color : 'bg-slate-800'}`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-slate-400">Current SoC:</span>
          <span className="font-mono font-bold text-white">{initialSoc}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Est. Arrival:</span>
          <span
            className={`font-mono font-bold ${
              arrivalSoc < minimumReserve ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {arrivalSoc}%
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Available:</span>
          <span className="font-mono text-slate-200">{availableKwh} kWh</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Required:</span>
          <span className="font-mono text-cyan-300">{energyRequired} kWh</span>
        </div>
        <div className="flex justify-between col-span-2 pt-1 border-t border-slate-800">
          <span className="text-slate-400">Configured Safety Reserve:</span>
          <span className="font-mono font-bold text-amber-300">{minimumReserve}%</span>
        </div>
      </div>
    </div>
  );
}
