import { CheckCircle2, Route } from 'lucide-react';
import type { EvaluatedRoute } from '../../types';

interface RouteAlternativesProps {
  routes: EvaluatedRoute[];
  activeRouteId: string;
  normalBaselineRouteId: string;
  onSelectRoute: (routeId: string) => void;
}

export default function RouteAlternatives({
  routes,
  activeRouteId,
  normalBaselineRouteId,
  onSelectRoute,
}: RouteAlternativesProps) {
  const recommended = routes[0];
  const normalRoute =
    routes.find((r) => r.id === normalBaselineRouteId) ?? routes[routes.length - 1];

  return (
    <div className="space-y-3">
      {/* Selectable Route Cards */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Route className="w-3.5 h-3.5 text-emerald-400" />
            Route Options ({routes.length})
          </h3>
          <span className="text-[10px] text-slate-500">Click to preview on map</span>
        </div>

        <div className="space-y-2">
          {routes.map((r) => {
            const active = r.id === activeRouteId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onSelectRoute(r.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/60'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-bold ${
                      r.tag === 'recommended' ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {r.name}
                  </span>
                  <span className="text-xs font-mono font-bold text-white">
                    {r.distanceKm} km • {r.totalTimeMin}m
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>
                    {r.batteryUsedPercent}% battery ({r.energyRequiredKwh} kWh)
                  </span>
                  <span className={r.safetyReserveMet ? 'text-emerald-400' : 'text-rose-400'}>
                    Arrival {r.arrivalSocPercent}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Why ChargeRoute Selected This Route */}
      {recommended && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Why ChargeRoute Selected This Route
          </h4>
          <ul className="space-y-1">
            {recommended.reasons.map((reason, idx) => (
              <li key={idx} className="text-xs text-slate-300 flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Normal Route vs ChargeRoute Comparison Table */}
      {recommended && normalRoute && routes.length > 1 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Shortest/Normal Route vs ChargeRoute
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-1 font-medium">Metric</th>
                  <th className="py-1 font-medium text-right">Normal</th>
                  <th className="py-1 font-semibold text-emerald-400 text-right">ChargeRoute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300 font-mono">
                <tr>
                  <td className="py-1 font-sans">Distance</td>
                  <td className="py-1 text-right">{normalRoute.distanceKm} km</td>
                  <td className="py-1 text-right text-white font-bold">{recommended.distanceKm} km</td>
                </tr>
                <tr>
                  <td className="py-1 font-sans">Time</td>
                  <td className="py-1 text-right">{normalRoute.totalTimeMin}m</td>
                  <td className="py-1 text-right text-white font-bold">{recommended.totalTimeMin}m</td>
                </tr>
                <tr>
                  <td className="py-1 font-sans">Energy</td>
                  <td className="py-1 text-right">{normalRoute.energyRequiredKwh} kWh</td>
                  <td className="py-1 text-right text-emerald-300 font-bold">
                    {recommended.energyRequiredKwh} kWh
                  </td>
                </tr>
                <tr>
                  <td className="py-1 font-sans">Queue</td>
                  <td className="py-1 text-right">{normalRoute.stopDelayMin}m</td>
                  <td className="py-1 text-right">{recommended.stopDelayMin}m</td>
                </tr>
                <tr>
                  <td className="py-1 font-sans">Cost</td>
                  <td className="py-1 text-right">₹{normalRoute.operatingCostInr}</td>
                  <td className="py-1 text-right text-emerald-300 font-bold">
                    ₹{recommended.operatingCostInr}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 font-sans">Arrival SoC</td>
                  <td className="py-1 text-right">{normalRoute.arrivalSocPercent}%</td>
                  <td className="py-1 text-right text-emerald-300 font-bold">
                    {recommended.arrivalSocPercent}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
