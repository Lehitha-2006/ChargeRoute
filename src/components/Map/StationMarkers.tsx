import { memo, useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup, useMap } from 'react-leaflet';
import type { Station, StationEvaluation, VehicleClass } from '../../types';

interface StationMarkersProps {
  stations: Station[];
  evaluationsById: Map<string, StationEvaluation>;
  recommendedStationId: string | null;
  pinnedStationId: string | null;
  selectedStationId: string | null;
  vehicleType: VehicleClass;
  zoomLevel: number;
  onSelectStation: (station: Station) => void;
}

function getCategoryGlyph(category: Station['category']): string {
  if (category === 'Battery Swap') return '🔋';
  if (category === 'Fast Charging') return '⚡';
  return '🔌';
}

function getAvailabilityDot(availability: Station['availability']): {
  color: string;
  label: string;
} {
  if (availability === 'available') return { color: '#10b981', label: 'Available' };
  if (availability === 'limited') return { color: '#f59e0b', label: 'Limited' };
  return { color: '#ef4444', label: 'Unavailable' };
}

function createStationDivIcon(
  station: Station,
  isRecommended: boolean,
  isPinned: boolean,
  isSelected: boolean
): L.DivIcon {
  const glyph = getCategoryGlyph(station.category);
  const avail = getAvailabilityDot(station.availability);
  const bg =
    isPinned || isRecommended
      ? '#059669'
      : station.category === 'Battery Swap'
        ? '#0f172a'
        : station.category === 'Fast Charging'
          ? '#1e40af'
          : '#334155';
  const borderColor = isSelected ? '#22d3ee' : isRecommended || isPinned ? '#a7f3d0' : '#ffffff';
  const size = isRecommended || isPinned || isSelected ? 34 : 28;
  const ringHalo =
    isRecommended || isPinned
      ? 'box-shadow:0 0 0 5px rgba(16,185,129,0.28),0 4px 12px rgba(15,23,42,0.35);'
      : 'box-shadow:0 3px 10px rgba(15,23,42,0.28);';

  return L.divIcon({
    className: 'cr-div-icon',
    iconSize: [size + 8, size + 8],
    iconAnchor: [(size + 8) / 2, (size + 8) / 2],
    popupAnchor: [0, -size / 2],
    html: `
      <div style="position:relative;width:${size + 8}px;height:${size + 8}px;display:flex;align-items:center;justify-content:center;">
        <div style="width:${size}px;height:${size}px;border-radius:999px;background:${bg};border:2.5px solid ${borderColor};display:flex;align-items:center;justify-content:center;font-size:${isRecommended ? 15 : 13}px;${ringHalo}">
          ${glyph}
        </div>
        <span style="position:absolute;top:1px;right:1px;width:10px;height:10px;border-radius:999px;background:${avail.color};border:2px solid #fff;"></span>
      </div>
    `,
  });
}

function createClusterDivIcon(count: number): L.DivIcon {
  return L.divIcon({
    className: 'cr-div-icon',
    iconSize: [52, 32],
    iconAnchor: [26, 16],
    html: `
      <div style="background:#0f172a;color:#fff;border:2px solid #10b981;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:4px;box-shadow:0 4px 12px rgba(15,23,42,0.35);">
        <span>🔋</span>
        <span>${count}</span>
      </div>
    `,
  });
}

const StationMarkers = memo(function StationMarkers({
  stations,
  evaluationsById,
  recommendedStationId,
  pinnedStationId,
  selectedStationId,
  vehicleType,
  zoomLevel,
  onSelectStation,
}: StationMarkersProps) {
  const map = useMap();

  // Cluster stations cleanly when zoomed out (zoom <= 11)
  const clusters = useMemo(() => {
    if (zoomLevel > 11 || stations.length <= 4) return null;
    const grid = new Map<string, { latSum: number; lngSum: number; items: Station[] }>();
    for (const st of stations) {
      const key = `${Math.round(st.lat * 20)}:${Math.round(st.lng * 20)}`;
      const entry = grid.get(key) ?? { latSum: 0, lngSum: 0, items: [] };
      entry.latSum += st.lat;
      entry.lngSum += st.lng;
      entry.items.push(st);
      grid.set(key, entry);
    }
    return Array.from(grid.entries()).map(([key, val]) => ({
      key,
      center: [val.latSum / val.items.length, val.lngSum / val.items.length] as [number, number],
      items: val.items,
    }));
  }, [zoomLevel, stations]);

  if (clusters) {
    return (
      <>
        {clusters.map((cluster) =>
          cluster.items.length === 1 ? (
            <SingleStationMarker
              key={cluster.items[0].id}
              station={cluster.items[0]}
              evaluation={evaluationsById.get(cluster.items[0].id)}
              isRecommended={cluster.items[0].id === recommendedStationId}
              isPinned={cluster.items[0].id === pinnedStationId}
              isSelected={cluster.items[0].id === selectedStationId}
              vehicleType={vehicleType}
              onSelectStation={onSelectStation}
            />
          ) : (
            <Marker
              key={cluster.key}
              position={cluster.center}
              icon={createClusterDivIcon(cluster.items.length)}
              eventHandlers={{
                click: () => {
                  map.flyTo(cluster.center, 13, { duration: 0.6 });
                },
              }}
            />
          )
        )}
      </>
    );
  }

  return (
    <>
      {stations.map((st) => (
        <SingleStationMarker
          key={st.id}
          station={st}
          evaluation={evaluationsById.get(st.id)}
          isRecommended={st.id === recommendedStationId}
          isPinned={st.id === pinnedStationId}
          isSelected={st.id === selectedStationId}
          vehicleType={vehicleType}
          onSelectStation={onSelectStation}
        />
      ))}
    </>
  );
});

function SingleStationMarker({
  station,
  evaluation,
  isRecommended,
  isPinned,
  isSelected,
  vehicleType,
  onSelectStation,
}: {
  station: Station;
  evaluation?: StationEvaluation;
  isRecommended: boolean;
  isPinned: boolean;
  isSelected: boolean;
  vehicleType: VehicleClass;
  onSelectStation: (station: Station) => void;
}) {
  const avail = getAvailabilityDot(station.availability);
  const icon = useMemo(
    () => createStationDivIcon(station, isRecommended, isPinned, isSelected),
    [station, isRecommended, isPinned, isSelected]
  );

  return (
    <Marker
      position={[station.lat, station.lng]}
      icon={icon}
      zIndexOffset={isRecommended || isPinned ? 520 : 320}
      eventHandlers={{
        click: () => onSelectStation(station),
      }}
    >
      <Popup>
        <div className="text-xs min-w-[210px] space-y-1.5 text-slate-800">
          <div className="flex items-start justify-between gap-2">
            <div className="font-bold text-slate-900 leading-tight">
              {getCategoryGlyph(station.category)} {station.name}
            </div>
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white shrink-0"
              style={{ backgroundColor: avail.color }}
            >
              {avail.label}
            </span>
          </div>
          <div className="text-[11px] text-slate-600">
            {station.category} • {station.availableUnits}/{station.totalUnits}{' '}
            {station.category === 'Battery Swap' ? 'batteries' : 'chargers'}
          </div>
          <div className="grid grid-cols-2 gap-1 text-[11px] bg-slate-50 rounded-lg p-1.5 border border-slate-200">
            <span>Queue: <strong>{station.queueMinutes} min</strong></span>
            <span>Stop: <strong>{station.serviceMinutes} min</strong></span>
            <span>Cost: <strong>₹{station.costPerKwh}/kWh</strong></span>
            <span>
              Detour:{' '}
              <strong>
                {evaluation ? `+${evaluation.detourKm} km` : 'Near corridor'}
              </strong>
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] pt-0.5">
            <span>
              2W: {station.supports2W ? '✓' : '✕'} • 3W: {station.supports3W ? '✓' : '✕'}
            </span>
            <span className="font-semibold text-emerald-700">
              {vehicleType} {isRecommended ? '★ Recommended' : ''}
            </span>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export default StationMarkers;
