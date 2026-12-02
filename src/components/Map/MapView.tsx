import { memo, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Crosshair,
  Loader2,
  LocateFixed,
  Maximize2,
  Minimize2,
  Navigation,
  TrafficCone,
} from 'lucide-react';
import StationMarkers from './StationMarkers';
import type {
  EvaluatedRoute,
  LatLngTuple,
  LocationPoint,
  Station,
  StationEvaluation,
  TrafficLevel,
  VehicleClass,
} from '../../types';

export interface MapViewProps {
  origin: LocationPoint | null;
  destination: LocationPoint | null;
  routes: EvaluatedRoute[];
  activeRoute: EvaluatedRoute | null;
  stations: Station[];
  stationEvaluations: StationEvaluation[];
  recommendedStationId: string | null;
  pinnedStationId: string | null;
  selectedStationId: string | null;
  vehicleType: VehicleClass;
  isCalculating: boolean;
  showTrafficColors: boolean;
  pickMode: 'origin' | 'destination' | null;
  simProgress: number;
  isNavigating: boolean;
  isFullscreen: boolean;
  onToggleTrafficColors: () => void;
  onToggleFullscreen: () => void;
  onSelectRoute: (routeId: string) => void;
  onSelectStation: (station: Station) => void;
  onMapPick: (lat: number, lng: number) => void;
  onAutoLocateSuccess?: (lat: number, lng: number) => void;
}

const TRAFFIC_COLORS: Record<TrafficLevel, string> = {
  low: '#16a34a',
  moderate: '#eab308',
  heavy: '#f97316',
  severe: '#dc2626',
};

function interpolateAlongRoute(
  coords: LatLngTuple[],
  progress: number
): { position: LatLngTuple; headingDeg: number } {
  if (coords.length === 0) return { position: [12.9352, 77.6245], headingDeg: 0 };
  if (coords.length === 1 || progress <= 0) {
    const h =
      coords.length >= 2
        ? (Math.atan2(coords[1][1] - coords[0][1], coords[1][0] - coords[0][0]) * 180) / Math.PI
        : 0;
    return { position: coords[0], headingDeg: h };
  }
  if (progress >= 1) {
    const last = coords[coords.length - 1];
    const prev = coords[coords.length - 2];
    const h = (Math.atan2(last[1] - prev[1], last[0] - prev[0]) * 180) / Math.PI;
    return { position: last, headingDeg: h };
  }

  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const len = Math.hypot(coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1]);
    segLens.push(len);
    total += len;
  }

  let rem = progress * total;
  for (let i = 0; i < segLens.length; i++) {
    if (rem <= segLens[i]) {
      const t = segLens[i] === 0 ? 0 : rem / segLens[i];
      const lat = coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t;
      const lng = coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t;
      const h =
        (Math.atan2(coords[i + 1][1] - coords[i][1], coords[i + 1][0] - coords[i][0]) * 180) /
        Math.PI;
      return { position: [lat, lng], headingDeg: h };
    }
    rem -= segLens[i];
  }

  return { position: coords[coords.length - 1], headingDeg: 0 };
}

function createPinIcon(role: 'start' | 'end', label: string): L.DivIcon {
  const bg = role === 'start' ? '#16a34a' : '#dc2626';
  const badge = role === 'start' ? 'START' : 'DEST';
  const shortLabel = label.length > 22 ? `${label.slice(0, 20)}…` : label;

  return L.divIcon({
    className: 'cr-div-icon',
    iconSize: [140, 48],
    iconAnchor: [70, 24],
    popupAnchor: [0, -20],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <span style="background:${bg};color:#fff;font-size:9px;font-weight:800;padding:1px 6px;border-radius:999px;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.28);margin-bottom:2px;">
          ${badge}
        </span>
        <div style="width:16px;height:16px;border-radius:999px;background:${bg};border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);"></div>
        <span style="margin-top:2px;background:rgba(255,255,255,0.95);color:#0f172a;font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;border:1px solid #cbd5e1;white-space:nowrap;box-shadow:0 1px 4px rgba(15,23,42,0.14);">
          ${shortLabel}
        </span>
      </div>
    `,
  });
}

function createVehicleIcon(vehicleType: VehicleClass, headingDeg: number): L.DivIcon {
  return L.divIcon({
    className: 'cr-div-icon',
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    html: `
      <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:0;border-radius:999px;background:rgba(16,185,129,0.28);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <div style="position:relative;width:28px;height:28px;border-radius:999px;background:#0f172a;border:2.5px solid #10b981;color:#34d399;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(15,23,42,0.4);">
          <span>${vehicleType}</span>
          <span style="position:absolute;top:-7px;left:50%;transform:translateX(-50%) rotate(${headingDeg}deg);font-size:9px;color:#10b981;">▲</span>
        </div>
      </div>
    `,
  });
}

function createGpsIcon(): L.DivIcon {
  return L.divIcon({
    className: 'cr-div-icon',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:18px;height:18px;border-radius:999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 5px rgba(37,99,235,0.24);"></div>`,
  });
}

function MapViewportSync({
  boundsKey,
  boundsPoints,
  fitTrigger,
  userGps,
  locateTrigger,
  onZoomChange,
  pickMode,
  onMapPick,
}: {
  boundsKey: string;
  boundsPoints: LatLngTuple[];
  fitTrigger: number;
  userGps: LatLngTuple | null;
  locateTrigger: number;
  onZoomChange: (zoom: number) => void;
  pickMode: 'origin' | 'destination' | null;
  onMapPick: (lat: number, lng: number) => void;
}) {
  const map = useMap();
  const containerRef = useRef<HTMLElement | null>(null);

  useMapEvents({
    zoomend: () => onZoomChange(map.getZoom()),
    click: (e) => {
      if (pickMode) {
        onMapPick(e.latlng.lat, e.latlng.lng);
      }
    },
  });

  useEffect(() => {
    containerRef.current = map.getContainer();
    const t = window.setTimeout(() => map.invalidateSize(), 100);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(containerRef.current);
    }
    return () => {
      window.clearTimeout(t);
      observer?.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [56, 56],
        maxZoom: 15,
        animate: true,
      });
    } else if (boundsPoints.length === 1) {
      map.flyTo(boundsPoints[0], 14, { duration: 0.7 });
    }
  }, [map, boundsKey, fitTrigger]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!userGps || locateTrigger === 0) return;
    map.flyTo(userGps, 14, { duration: 0.8 });
  }, [map, userGps, locateTrigger]);

  return null;
}

const MapView = memo(function MapView({
  origin,
  destination,
  routes,
  activeRoute,
  stations,
  stationEvaluations,
  recommendedStationId,
  pinnedStationId,
  selectedStationId,
  vehicleType,
  isCalculating,
  showTrafficColors,
  pickMode,
  simProgress,
  isNavigating,
  isFullscreen,
  onToggleTrafficColors,
  onToggleFullscreen,
  onSelectRoute,
  onSelectStation,
  onMapPick,
  onAutoLocateSuccess,
}: MapViewProps) {
  const [zoomLevel, setZoomLevel] = useState<number>(13);
  const [fitTrigger, setFitTrigger] = useState<number>(0);
  const [locateTrigger, setLocateTrigger] = useState<number>(0);
  const [userGps, setUserGps] = useState<LatLngTuple | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);

  const evalMap = useMemo(() => {
    const map = new Map<string, StationEvaluation>();
    for (const ev of stationEvaluations) {
      map.set(ev.station.id, ev);
    }
    return map;
  }, [stationEvaluations]);

  const initialCenter: LatLngTuple = origin
    ? [origin.lat, origin.lng]
    : [12.9352, 77.6245];

  const boundsPoints = useMemo<LatLngTuple[]>(() => {
    if (activeRoute && activeRoute.coordinates.length >= 2) {
      const pts = [...activeRoute.coordinates];
      if (origin) pts.push([origin.lat, origin.lng]);
      if (destination) pts.push([destination.lat, destination.lng]);
      return pts;
    }
    const endpoints: LatLngTuple[] = [];
    if (origin) endpoints.push([origin.lat, origin.lng]);
    if (destination) endpoints.push([destination.lat, destination.lng]);
    return endpoints;
  }, [activeRoute, origin, destination]);

  const boundsKey = useMemo(() => {
    const o = origin ? `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}` : '';
    const d = destination ? `${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}` : '';
    const r = activeRoute ? `${activeRoute.id}:${activeRoute.coordinates.length}` : '';
    return `${o}|${d}|${r}`;
  }, [origin, destination, activeRoute]);

  const vehicleInfo = useMemo(() => {
    if (!activeRoute || activeRoute.coordinates.length < 2) return null;
    if (!isNavigating && simProgress <= 0 && origin) {
      return { position: [origin.lat, origin.lng] as LatLngTuple, headingDeg: 0 };
    }
    return interpolateAlongRoute(activeRoute.coordinates, simProgress);
  }, [activeRoute, isNavigating, simProgress, origin]);

  const alternativeRoutes = useMemo(
    () => routes.filter((r) => r.id !== activeRoute?.id),
    [routes, activeRoute?.id]
  );

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLngTuple = [pos.coords.latitude, pos.coords.longitude];
        setUserGps(coords);
        setLocateTrigger((c) => c + 1);
        setIsLocating(false);
        onAutoLocateSuccess?.(coords[0], coords[1]);
      },
      () => {
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  return (
    <div
      className={`relative w-full h-full bg-slate-200 overflow-hidden ${
        pickMode ? 'cursor-crosshair' : ''
      }`}
    >
      {/* Floating Top-Right Map Toolbar */}
      <div className="absolute top-3 right-3 z-[450] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleTrafficColors}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-md border backdrop-blur-md cursor-pointer transition-all ${
            showTrafficColors
              ? 'bg-slate-900/95 text-white border-slate-700'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-white'
          }`}
          title="Toggle live traffic road colors"
        >
          <TrafficCone className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Traffic</span>
        </button>

        <button
          type="button"
          onClick={() => setFitTrigger((c) => c + 1)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-800 border border-slate-200 text-xs font-semibold shadow-md backdrop-blur-md cursor-pointer"
          title="Fit complete route & markers"
        >
          <Crosshair className="w-3.5 h-3.5 text-emerald-600" />
          <span>Fit Route</span>
        </button>

        <button
          type="button"
          onClick={handleLocateMe}
          disabled={isLocating}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-800 border border-slate-200 text-xs font-semibold shadow-md backdrop-blur-md cursor-pointer disabled:opacity-60"
          title="Locate current position"
        >
          <LocateFixed className="w-3.5 h-3.5 text-sky-600" />
          <span className="hidden sm:inline">{isLocating ? 'Locating…' : 'My Location'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="p-2 rounded-xl bg-white/95 hover:bg-white text-slate-800 border border-slate-200 shadow-md backdrop-blur-md cursor-pointer"
          title={isFullscreen ? 'Exit Fullscreen Map' : 'Fullscreen Map'}
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Calculating Overlay */}
      {isCalculating && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[460] bg-slate-950/90 text-white px-4 py-2 rounded-full border border-emerald-500/40 shadow-xl flex items-center gap-2 text-xs font-semibold">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
          <span>Calculating optimal EV route…</span>
        </div>
      )}

      {/* Map Pick Prompt */}
      {pickMode && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[460] bg-emerald-600 text-white px-4 py-1.5 rounded-full shadow-xl text-xs font-semibold flex items-center gap-2">
          <Navigation className="w-3.5 h-3.5" />
          <span>
            Click anywhere on the map to set{' '}
            {pickMode === 'origin' ? 'Starting Location' : 'Destination'}
          </span>
        </div>
      )}

      {/* Bottom-Left Traffic & Route Legend Pill */}
      <div className="hidden sm:flex absolute bottom-4 left-4 z-[450] items-center gap-3 bg-white/95 backdrop-blur-md border border-slate-200 px-3.5 py-2 rounded-xl shadow-lg text-[11px] text-slate-700">
        {showTrafficColors ? (
          <>
            <span className="font-bold text-slate-900">Traffic:</span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-green-600" /> Low
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" /> Moderate
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> Heavy
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Severe
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 font-semibold text-emerald-700">
              <span className="w-4 h-1 rounded-full bg-emerald-600" />
              Recommended Route
            </span>
            {alternativeRoutes.length > 0 && (
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-400" />
                Alternatives
              </span>
            )}
          </>
        )}
      </div>

      <MapContainer
        center={initialCenter}
        zoom={13}
        scrollWheelZoom={true}
        zoomControl={true}
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        <MapViewportSync
          boundsKey={boundsKey}
          boundsPoints={boundsPoints}
          fitTrigger={fitTrigger}
          userGps={userGps}
          locateTrigger={locateTrigger}
          onZoomChange={setZoomLevel}
          pickMode={pickMode}
          onMapPick={onMapPick}
        />

        {/* Subtle Range / Proximity Circle around Origin */}
        {origin && (
          <Circle
            center={[origin.lat, origin.lng]}
            radius={2200}
            pathOptions={{
              color: '#2563eb',
              weight: 1.5,
              dashArray: '6 6',
              fillColor: '#3b82f6',
              fillOpacity: 0.06,
            }}
          />
        )}

        {/* Alternative Routes (muted clickable polylines) */}
        {alternativeRoutes.map((alt) => (
          <Polyline
            key={alt.id}
            positions={alt.coordinates}
            pathOptions={{
              color: '#64748b',
              weight: 5,
              dashArray: '8 7',
              opacity: 0.65,
            }}
            eventHandlers={{
              click: () => onSelectRoute(alt.id),
            }}
          />
        ))}

        {/* Active / Recommended Route */}
        {activeRoute && activeRoute.coordinates.length >= 2 && (
          <>
            {/* Outer crisp road casing */}
            <Polyline
              positions={activeRoute.coordinates}
              pathOptions={{
                color: '#064e3b',
                weight: 10,
                opacity: 0.22,
              }}
            />
            {showTrafficColors && activeRoute.segments.length > 0 ? (
              activeRoute.segments.map((seg, idx) => (
                <Polyline
                  key={idx}
                  positions={seg.coordinates}
                  pathOptions={{
                    color: TRAFFIC_COLORS[seg.traffic],
                    weight: 6,
                    opacity: 0.95,
                  }}
                />
              ))
            ) : (
              <Polyline
                positions={activeRoute.coordinates}
                pathOptions={{
                  color: '#059669',
                  weight: 6,
                  opacity: 0.95,
                }}
              />
            )}
          </>
        )}

        {/* Charging & Battery-Swap Station Markers (with Zoom Clustering) */}
        <StationMarkers
          stations={stations}
          evaluationsById={evalMap}
          recommendedStationId={recommendedStationId}
          pinnedStationId={pinnedStationId}
          selectedStationId={selectedStationId}
          vehicleType={vehicleType}
          zoomLevel={zoomLevel}
          onSelectStation={onSelectStation}
        />

        {/* Start & Destination Pins */}
        {origin && (
          <Marker
            position={[origin.lat, origin.lng]}
            icon={createPinIcon('start', origin.label)}
            zIndexOffset={600}
          >
            <Popup>
              <div className="text-xs">
                <div className="font-bold text-green-700">Starting Location</div>
                <div className="font-semibold text-slate-900">{origin.label}</div>
                <div className="text-slate-500">{origin.subLabel}</div>
              </div>
            </Popup>
          </Marker>
        )}

        {destination && (
          <Marker
            position={[destination.lat, destination.lng]}
            icon={createPinIcon('end', destination.label)}
            zIndexOffset={600}
          >
            <Popup>
              <div className="text-xs">
                <div className="font-bold text-rose-700">Destination</div>
                <div className="font-semibold text-slate-900">{destination.label}</div>
                <div className="text-slate-500">{destination.subLabel}</div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Current User GPS Dot */}
        {userGps && (
          <Marker position={userGps} icon={createGpsIcon()} zIndexOffset={620} />
        )}

        {/* Live EV Vehicle Marker with Heading */}
        {vehicleInfo && (
          <Marker
            position={vehicleInfo.position}
            icon={createVehicleIcon(vehicleType, vehicleInfo.headingDeg)}
            zIndexOffset={700}
          />
        )}
      </MapContainer>
    </div>
  );
});

export default MapView;
