import { useCallback, useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import type { EvaluatedRoute, ProfilePoint } from '../../types';

interface ElevationChartProps {
  route: EvaluatedRoute;
  simProgress: number;
}

export default function ElevationChart({ route, simProgress }: ElevationChartProps) {
  const points: ProfilePoint[] = route.profilePoints;
  const width = 640;
  const height = 185;
  const padLeft = 40;
  const padRight = 42;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxDist = Math.max(1, points[points.length - 1]?.distKm || 1);
  const elevValues = points.map((p) => p.elevation);
  const minElev = Math.min(...elevValues, 880) - 5;
  const maxElev = Math.max(...elevValues, 940) + 5;

  const xScale = useCallback((d: number) => padLeft + (d / maxDist) * plotW, [maxDist, plotW]);
  const ySocScale = useCallback((soc: number) => padTop + plotH - (soc / 100) * plotH, [plotH]);
  const yElevScale = useCallback(
    (elev: number) =>
      padTop + plotH - ((elev - minElev) / Math.max(1, maxElev - minElev)) * plotH,
    [plotH, minElev, maxElev]
  );

  const elevAreaPath = useMemo(() => {
    if (!points.length) return '';
    const coords = points.map(
      (p) => `${xScale(p.distKm).toFixed(1)},${yElevScale(p.elevation).toFixed(1)}`
    );
    const firstX = xScale(points[0].distKm).toFixed(1);
    const lastX = xScale(points[points.length - 1].distKm).toFixed(1);
    const baseY = (padTop + plotH).toFixed(1);
    return `M ${firstX},${baseY} L ${coords.join(' L ')} L ${lastX},${baseY} Z`;
  }, [points, xScale, yElevScale, plotH]);

  const socPath = useMemo(
    () =>
      points
        .map(
          (p, i) =>
            `${i === 0 ? 'M' : 'L'} ${xScale(p.distKm).toFixed(1)},${ySocScale(
              p.socPercent
            ).toFixed(1)}`
        )
        .join(' '),
    [points, xScale, ySocScale]
  );

  const stopPoint = points.find((p) => p.isStop);

  return (
    <div className="space-y-3">
      {/* Analytics Metrics Cards */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400">Elevation Gain / Loss</div>
          <div className="font-bold text-white mt-0.5">
            +{route.elevationGainM}m / -{route.elevationLossM}m
          </div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400">Specific Consumption</div>
          <div className="font-bold text-cyan-300 mt-0.5">{route.whPerKm} Wh/km</div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400">Rolling &amp; Traffic</div>
          <div className="font-bold text-white mt-0.5">
            {(route.rollingAeroKwh + route.stopGoPenaltyKwh).toFixed(2)} kWh
          </div>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
          <div className="text-[10px] text-slate-400">Operating Cost</div>
          <div className="font-bold text-emerald-300 mt-0.5">₹{route.operatingCostInr}</div>
        </div>
      </div>

      {/* Elevation & SoC Chart */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-200 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            Elevation &amp; SoC Profile
          </span>
          <span className="text-amber-300 text-[10px]">
            {route.elevationApplied ? 'DEM Terrain' : 'Flat Fallback'}
          </span>
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[175px]">
          <defs>
            <linearGradient id="crElevFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.03" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((soc) => {
            const y = ySocScale(soc);
            return (
              <g key={soc}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#34d399"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {soc}%
                </text>
              </g>
            );
          })}

          <path d={elevAreaPath} fill="url(#crElevFill)" />
          <path
            d={socPath}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {stopPoint && (
            <circle
              cx={xScale(stopPoint.distKm)}
              cy={ySocScale(stopPoint.socPercent)}
              r="5"
              fill="#22d3ee"
              stroke="#020617"
              strokeWidth="2"
            />
          )}

          {simProgress > 0 && (
            <line
              x1={padLeft + simProgress * plotW}
              y1={padTop}
              x2={padLeft + simProgress * plotW}
              y2={padTop + plotH}
              stroke="#22d3ee"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}

          {[0, 0.5, 1].map((frac, idx) => (
            <text
              key={idx}
              x={padLeft + frac * plotW}
              y={height - 8}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
            >
              {(frac * maxDist).toFixed(1)} km
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
