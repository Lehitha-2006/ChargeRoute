import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BatteryCharging,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Code2,
  Cpu,
  Gauge,
  Navigation,
  Route,
  Sliders,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_STATION_FILTERS,
  DEFAULT_WEIGHTS,
  DEMO_SCENARIOS,
  STATIONS,
  TRAFFIC_LABELS,
  VEHICLES,
} from './data/bengaluruData';
import {
  fetchStationsCatalog,
  planOptimalEvRoute,
  reverseGeocodePoint,
} from './services/routingApi';
import type {
  DemoScenario,
  EvaluatedRoute,
  LocationPoint,
  OptimizationWeights,
  RoutePlanResponse,
  Station,
  StationFilterState,
  TrafficLevel,
  VehicleClass,
} from './types';

import SearchBox from './components/RoutePanel/SearchBox';
import RouteSummary from './components/RoutePanel/RouteSummary';
import RouteAlternatives from './components/RoutePanel/RouteAlternatives';
import NavigationCard from './components/RoutePanel/NavigationCard';
import BatteryStatus from './components/EV/BatteryStatus';
import PayloadControl from './components/EV/PayloadControl';
import VehicleSelector from './components/EV/VehicleSelector';
import StationFilters from './components/Stations/StationFilters';
import StationDetailPanel from './components/Stations/StationDetailPanel';
import ElevationChart from './components/Analytics/ElevationChart';

// Lazy-load heavy Leaflet map bundle for snappy initial load
const MapView = lazy(() => import('./components/Map/MapView'));

type PanelTab = 'route' | 'ev' | 'stations' | 'analytics';

export default function App() {
  const defaultScenario = DEMO_SCENARIOS[0];

  // Route & Location State
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(defaultScenario.id);
  const [origin, setOrigin] = useState<LocationPoint | null>(defaultScenario.origin);
  const [destination, setDestination] = useState<LocationPoint | null>(defaultScenario.destination);
  const [pickMode, setPickMode] = useState<'origin' | 'destination' | null>(null);

  // EV, Payload, Traffic & Optimizer State
  const [vehicleType, setVehicleType] = useState<VehicleClass>('2W');
  const [payloadKg, setPayloadKg] = useState<number>(defaultScenario.recommendedPayloadKg);
  const [initialSoc, setInitialSoc] = useState<number>(defaultScenario.recommendedSoc);
  const [trafficLevel, setTrafficLevel] = useState<TrafficLevel>(defaultScenario.recommendedTraffic);
  const [minimumReserve, setMinimumReserve] = useState<number>(15);
  const [weights, setWeights] = useState<OptimizationWeights>(DEFAULT_WEIGHTS);

  // Stations & Filtering State
  const [stationsCatalog, setStationsCatalog] = useState<Station[]>(STATIONS);
  const [stationFilters, setStationFilters] = useState<StationFilterState>(DEFAULT_STATION_FILTERS);
  const [pinnedStationId, setPinnedStationId] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);

  // Route Plan & UI State
  const [plan, setPlan] = useState<RoutePlanResponse | null>(null);
  const [activeRouteId, setActiveRouteId] = useState<string>('');
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Layout & Navigation Simulation State
  const [panelTab, setPanelTab] = useState<PanelTab>('route');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);
  const [isFullscreenMap, setIsFullscreenMap] = useState<boolean>(false);
  const [showTrafficColors, setShowTrafficColors] = useState<boolean>(true);
  const [showApiModal, setShowApiModal] = useState<boolean>(false);

  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [isSimulatingDrive, setIsSimulatingDrive] = useState<boolean>(false);
  const [simProgress, setSimProgress] = useState<number>(0);

  const vehicle = VEHICLES[vehicleType];

  // Fetch stations catalog from FastAPI backend if running (fallback to local catalog)
  useEffect(() => {
    fetchStationsCatalog().then(setStationsCatalog).catch(() => {});
  }, []);

  // Debounced asynchronous route optimization with request cancellation
  useEffect(() => {
    if (!origin || !destination) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsCalculating(true);
      setRouteError(null);
      try {
        const result = await planOptimalEvRoute({
          origin,
          destination,
          vehicle,
          payloadKg,
          initialSocPercent: initialSoc,
          trafficLevel,
          minimumReservePercent: minimumReserve,
          weights,
          pinnedStationId,
          stations: stationsCatalog,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setPlan(result);
          setActiveRouteId(result.recommendedRouteId);
          setIsCalculating(false);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setRouteError(
          err instanceof Error
            ? err.message
            : 'Routing service temporarily unavailable.'
        );
        setIsCalculating(false);
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    origin,
    destination,
    vehicle,
    payloadKg,
    initialSoc,
    trafficLevel,
    minimumReserve,
    weights,
    pinnedStationId,
    stationsCatalog,
  ]);

  // Live vehicle drive animation loop
  useEffect(() => {
    if (!isSimulatingDrive) return;
    const id = window.setInterval(() => {
      setSimProgress((prev) => {
        if (prev >= 1) {
          setIsSimulatingDrive(false);
          return 1;
        }
        return Math.min(1, prev + 0.008);
      });
    }, 35);
    return () => window.clearInterval(id);
  }, [isSimulatingDrive]);

  const activeRoute = useMemo<EvaluatedRoute | null>(() => {
    if (!plan || plan.routes.length === 0) return null;
    return plan.routes.find((r) => r.id === activeRouteId) ?? plan.routes[0];
  }, [plan, activeRouteId]);

  const filteredStations = useMemo(() => {
    return stationsCatalog.filter((st) => {
      if (st.category === 'Battery Swap' && !stationFilters.batterySwap) return false;
      if (st.category === 'Fast Charging' && !stationFilters.fastCharging) return false;
      if (st.category === 'Normal Charging' && !stationFilters.normalCharging) return false;
      if (stationFilters.availableOnly && st.availability === 'unavailable') return false;
      if (!stationFilters.compatible2W && !stationFilters.compatible3W) return false;
      const matches2W = stationFilters.compatible2W && st.supports2W;
      const matches3W = stationFilters.compatible3W && st.supports3W;
      if (!matches2W && !matches3W) return false;
      return true;
    });
  }, [stationsCatalog, stationFilters]);

  const selectedStationEval = useMemo(() => {
    if (!selectedStation || !plan) return undefined;
    return plan.candidateStations.find((e) => e.station.id === selectedStation.id);
  }, [selectedStation, plan]);

  const handleSelectVehicle = useCallback(
    (type: VehicleClass) => {
      setVehicleType(type);
      const maxP = VEHICLES[type].maxPayloadKg;
      if (payloadKg > maxP) {
        setPayloadKg(Math.min(maxP, 120));
      }
    },
    [payloadKg]
  );

  const handleSelectScenario = useCallback((sc: DemoScenario) => {
    setActiveScenarioId(sc.id);
    setOrigin(sc.origin);
    setDestination(sc.destination);
    setPayloadKg(sc.recommendedPayloadKg);
    setInitialSoc(sc.recommendedSoc);
    setTrafficLevel(sc.recommendedTraffic);
    setPinnedStationId(null);
    setSimProgress(0);
    setIsSimulatingDrive(false);
  }, []);

  const handleSwapLocations = useCallback(() => {
    if (!origin || !destination) return;
    setActiveScenarioId(null);
    setOrigin(destination);
    setDestination(origin);
    setSimProgress(0);
    setIsSimulatingDrive(false);
  }, [origin, destination]);

  const handleMapPick = useCallback(
    async (lat: number, lng: number) => {
      if (!pickMode) return;
      const target = pickMode;
      setPickMode(null);
      setActiveScenarioId(null);
      const pt = await reverseGeocodePoint(lat, lng, 'map');
      if (target === 'origin') setOrigin(pt);
      else setDestination(pt);
    },
    [pickMode]
  );

  const handleInspectStationById = useCallback(
    (stationId: string) => {
      const found = stationsCatalog.find((s) => s.id === stationId) ?? null;
      setSelectedStation(found);
    },
    [stationsCatalog]
  );

  const handleToggleNavigation = useCallback(() => {
    if (isNavigating) {
      setIsNavigating(false);
      setIsSimulatingDrive(false);
    } else {
      setIsNavigating(true);
      if (simProgress >= 1) setSimProgress(0);
      setIsSimulatingDrive(true);
    }
  }, [isNavigating, simProgress]);

  const panelTabs: Array<{ id: PanelTab; label: string; icon: typeof Route }> = [
    { id: 'route', label: 'Route', icon: Route },
    { id: 'ev', label: 'EV & Load', icon: Gauge },
    { id: 'stations', label: 'Stations', icon: Zap },
    { id: 'analytics', label: 'Profile', icon: TrendingUp },
  ];

  const renderPanelContent = () => (
    <div className="space-y-3.5">
      {panelTab === 'route' && (
        <>
          <SearchBox
            origin={origin}
            destination={destination}
            pickMode={pickMode}
            activeScenarioId={activeScenarioId}
            onChangeOrigin={(pt) => {
              setActiveScenarioId(null);
              setOrigin(pt);
            }}
            onChangeDestination={(pt) => {
              setActiveScenarioId(null);
              setDestination(pt);
            }}
            onSwap={handleSwapLocations}
            onSetPickMode={setPickMode}
            onSelectScenario={handleSelectScenario}
          />

          {routeError && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{routeError}</span>
            </div>
          )}

          {activeRoute && (
            <RouteSummary
              origin={origin}
              destination={destination}
              route={activeRoute}
              trafficLevel={trafficLevel}
              minimumReservePercent={minimumReserve}
              isNavigating={isNavigating}
              onStartNavigation={handleToggleNavigation}
              onInspectStation={handleInspectStationById}
            />
          )}

          {plan && activeRoute && (
            <RouteAlternatives
              routes={plan.routes}
              activeRouteId={activeRoute.id}
              normalBaselineRouteId={plan.normalBaselineRouteId}
              onSelectRoute={(id) => {
                setActiveRouteId(id);
                setSimProgress(0);
                setIsSimulatingDrive(false);
              }}
            />
          )}
        </>
      )}

      {panelTab === 'ev' && (
        <>
          <BatteryStatus
            initialSoc={initialSoc}
            minimumReserve={minimumReserve}
            vehicle={vehicle}
            route={activeRoute}
          />
          <PayloadControl
            vehicle={vehicle}
            payloadKg={payloadKg}
            initialSoc={initialSoc}
            trafficLevel={trafficLevel}
            onChangePayload={setPayloadKg}
            onChangeSoc={setInitialSoc}
            onChangeTraffic={setTrafficLevel}
          />
          <VehicleSelector
            vehicleType={vehicleType}
            minimumReserve={minimumReserve}
            weights={weights}
            onSelectVehicle={handleSelectVehicle}
            onChangeReserve={setMinimumReserve}
            onChangeWeights={setWeights}
          />
        </>
      )}

      {panelTab === 'stations' && (
        <StationFilters
          filters={stationFilters}
          stations={filteredStations}
          evaluations={plan?.candidateStations ?? []}
          recommendedStationId={activeRoute?.recommendedStop?.station.id ?? null}
          pinnedStationId={pinnedStationId}
          onChangeFilters={setStationFilters}
          onSelectStation={(st) => setSelectedStation(st)}
        />
      )}

      {panelTab === 'analytics' &&
        (activeRoute ? (
          <ElevationChart route={activeRoute} simProgress={simProgress} />
        ) : (
          <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">
            Select an origin and destination to inspect elevation and energy analytics.
          </div>
        ))}
    </div>
  );

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Compact Top Navigation Header */}
      {!isFullscreenMap && (
        <header className="h-14 shrink-0 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-[1px] shrink-0">
              <div className="w-full h-full bg-slate-950 rounded-[11px] flex items-center justify-center">
                <BatteryCharging className="w-4 h-4 text-emerald-400" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-white truncate">
                  ChargeRoute
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  EV Route Planner
                </span>
              </div>
            </div>
          </div>

          {/* Live Telemetry Summary Strip */}
          <div className="hidden lg:flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-full px-3 py-1 text-[11px]">
            <span className="font-semibold text-emerald-300">{vehicleType} EV</span>
            <span className="text-slate-700">•</span>
            <span className="text-amber-300 font-mono">{payloadKg} kg load</span>
            <span className="text-slate-700">•</span>
            <span className="text-emerald-400 font-mono">{initialSoc}% SoC</span>
            <span className="text-slate-700">•</span>
            <span className="text-slate-300">{TRAFFIC_LABELS[trafficLevel]} Traffic</span>
            <span className="text-slate-700">•</span>
            <span className="text-cyan-300 flex items-center gap-1">
              <Cpu className="w-3 h-3" />
              {plan?.backendSource === 'fastapi' ? 'FastAPI Engine' : 'OSM + Physics Engine'}
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPanelTab('ev')}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              <span>EV Config</span>
            </button>

            <button
              type="button"
              onClick={() => setShowApiModal(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-cyan-300 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">API Contract</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Navigation Workspace */}
      <div className="flex-1 relative flex overflow-hidden">
        {/* DESKTOP LEFT COLLAPSIBLE PANEL */}
        {!isFullscreenMap && (
          <aside
            className={`hidden md:flex flex-col bg-slate-950 border-r border-slate-800/90 transition-all duration-200 relative z-20 ${
              isSidebarCollapsed ? 'w-0 overflow-hidden border-r-0' : 'w-[390px] lg:w-[420px]'
            }`}
          >
            {/* Panel Tabs */}
            <div className="grid grid-cols-4 gap-1 p-2 border-b border-slate-800/90 bg-slate-950 shrink-0">
              {panelTabs.map((t) => {
                const Icon = t.icon;
                const active = panelTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPanelTab(t.id)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-slate-400 hover:text-white hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Panel Content */}
            <div className="flex-1 overflow-y-auto p-3.5 custom-scrollbar">
              {renderPanelContent()}
            </div>
          </aside>
        )}

        {/* Sidebar Collapse/Expand Handle (Desktop) */}
        {!isFullscreenMap && (
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((c) => !c)}
            className="hidden md:flex absolute top-1/2 -translate-y-1/2 z-[470] items-center justify-center w-6 h-12 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-r-xl shadow-lg cursor-pointer transition-all"
            style={{
              left: isSidebarCollapsed ? '0px' : undefined,
            }}
            title={isSidebarCollapsed ? 'Expand Route Panel' : 'Collapse Route Panel'}
          >
            <span className="sr-only">Toggle Panel</span>
            {isSidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}

        {/* PRIMARY INTERACTIVE OPENSTREETMAP CANVAS */}
        <main className="flex-1 relative h-full">
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center bg-slate-900 text-xs text-slate-300">
                Loading interactive OpenStreetMap…
              </div>
            }
          >
            <MapView
              origin={origin}
              destination={destination}
              routes={plan?.routes ?? []}
              activeRoute={activeRoute}
              stations={filteredStations}
              stationEvaluations={plan?.candidateStations ?? []}
              recommendedStationId={activeRoute?.recommendedStop?.station.id ?? null}
              pinnedStationId={pinnedStationId}
              selectedStationId={selectedStation?.id ?? null}
              vehicleType={vehicleType}
              isCalculating={isCalculating}
              showTrafficColors={showTrafficColors}
              pickMode={pickMode}
              simProgress={simProgress}
              isNavigating={isNavigating}
              isFullscreen={isFullscreenMap}
              onToggleTrafficColors={() => setShowTrafficColors((v) => !v)}
              onToggleFullscreen={() => setIsFullscreenMap((v) => !v)}
              onSelectRoute={(id) => {
                setActiveRouteId(id);
                setSimProgress(0);
                setIsSimulatingDrive(false);
              }}
              onSelectStation={(st) => setSelectedStation(st)}
              onMapPick={handleMapPick}
            />
          </Suspense>

          {/* Floating Station Detail Card */}
          {selectedStation && (
            <div className="absolute bottom-4 right-4 z-[470] max-w-[92vw]">
              <StationDetailPanel
                station={selectedStation}
                evaluation={selectedStationEval}
                isPinned={pinnedStationId === selectedStation.id}
                onTogglePin={(id) =>
                  setPinnedStationId((prev) => (prev === id ? null : id))
                }
                onClose={() => setSelectedStation(null)}
              />
            </div>
          )}

          {/* Floating Active Navigation HUD */}
          {isNavigating && activeRoute && (
            <div className="absolute top-16 left-4 z-[470] max-w-[92vw]">
              <NavigationCard
                route={activeRoute}
                simProgress={simProgress}
                isSimulating={isSimulatingDrive}
                onTogglePlay={() => {
                  if (simProgress >= 1) setSimProgress(0);
                  setIsSimulatingDrive((v) => !v);
                }}
                onReset={() => {
                  setIsSimulatingDrive(false);
                  setSimProgress(0);
                }}
                onClose={() => {
                  setIsNavigating(false);
                  setIsSimulatingDrive(false);
                }}
              />
            </div>
          )}
        </main>

        {/* MOBILE BOTTOM SHEET */}
        {!isFullscreenMap && (
          <div
            className={`md:hidden fixed inset-x-0 bottom-0 z-[500] bg-slate-950 border-t border-slate-800 rounded-t-2xl shadow-2xl flex flex-col transition-all duration-200 ${
              isMobileSheetOpen ? 'h-[78vh]' : 'h-24'
            }`}
          >
            <button
              type="button"
              onClick={() => setIsMobileSheetOpen((o) => !o)}
              className="w-full px-4 py-2.5 flex items-center justify-between border-b border-slate-800/80 cursor-pointer shrink-0"
            >
              <div className="text-left min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {activeRoute
                    ? `${activeRoute.distanceKm} km • ${activeRoute.totalTimeMin} min • Arrival ${activeRoute.arrivalSocPercent}%`
                    : 'ChargeRoute EV Planner'}
                </div>
                <div className="text-[10px] text-emerald-400 truncate">
                  {activeRoute?.recommendedStop
                    ? `Swap/Charge @ ${activeRoute.recommendedStop.station.name}`
                    : 'Tap to configure route, payload & stations'}
                </div>
              </div>
              {isMobileSheetOpen ? (
                <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
              ) : (
                <ChevronUp className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
            </button>

            {isMobileSheetOpen && (
              <>
                <div className="grid grid-cols-4 gap-1 p-2 border-b border-slate-800 shrink-0">
                  {panelTabs.map((t) => {
                    const Icon = t.icon;
                    const active = panelTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPanelTab(t.id)}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                          active ? 'bg-emerald-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex-1 overflow-y-auto p-3.5">{renderPanelContent()}</div>
              </>
            )}
          </div>
        )}
      </div>

      {/* API Contract & Live Telemetry Inspector Modal */}
      {showApiModal && (
        <div className="fixed inset-0 z-[700] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  FastAPI Backend &amp; Live Route Telemetry
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowApiModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto font-mono text-xs text-slate-300 space-y-3">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div className="text-emerald-400 font-bold mb-1">FastAPI Endpoints (backend/main.py)</div>
                <div>POST /api/v1/optimize-route</div>
                <div>POST /api/v1/route</div>
                <div>GET  /api/v1/stations</div>
                <div>GET  /api/v1/vehicles</div>
                <div>GET  /api/v1/elevation</div>
                <div>POST /api/v1/simulate</div>
              </div>
              <pre className="bg-slate-950 border border-slate-800 rounded-xl p-3 whitespace-pre-wrap">
                {JSON.stringify(
                  {
                    engine: plan?.backendSource ?? 'osm-client',
                    origin: origin?.label,
                    destination: destination?.label,
                    vehicle_type: vehicleType,
                    payload_kg: payloadKg,
                    initial_soc: initialSoc,
                    traffic_level: trafficLevel,
                    minimum_reserve_soc: minimumReserve,
                    recommended_route: activeRoute
                      ? {
                          distance_km: activeRoute.distanceKm,
                          total_time_min: activeRoute.totalTimeMin,
                          energy_kwh: activeRoute.energyRequiredKwh,
                          arrival_soc: activeRoute.arrivalSocPercent,
                          recommended_stop: activeRoute.recommendedStop?.station.name ?? null,
                        }
                      : null,
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
