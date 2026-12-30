import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calculator,
  Check,
  ChevronRight,
  Layers,
  MapPin,
  Share2,
  Sparkles,
  Video,
  Compass,
  Mountain,
} from 'lucide-react';
import {
  ESKISEHIR_POIS,
  FACADE_UNITS,
  PROJECTS,
  formatTRY,
  type FacadeUnit,
  type PoiItem,
  type ProjectInfo,
} from './data/eskisehirData';
import { CityMap3D, type MapOverlayState } from './components/CityMap3D';
import { FacadeExplorer } from './components/FacadeExplorer';
import { InteriorTour } from './components/InteriorTour';
import { LiveTourModal, PipelineModal } from './components/AppModals';

type ActiveLayer = 1 | 2 | 3;
type UnitFilter = 'all' | 'available' | '3+1' | '4+1' | 'Ticari';

const STATUS_BADGE = {
  available: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  reserved: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  sold: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

const STATUS_LABEL = {
  available: 'Satılık',
  reserved: 'Rezerve',
  sold: 'Satıldı',
};

export function App() {
  // Parse deep-link URL params on boot (?proje=porsuk-vadi&katman=1&daire=u14)
  const initialParams = useMemo(() => {
    const sp = new URLSearchParams(window.location.search);
    const pId = sp.get('proje');
    const layerNum = Number(sp.get('katman'));
    const uId = sp.get('daire');
    return {
      project: PROJECTS.find((p) => p.id === pId) || PROJECTS[0],
      layer: (layerNum === 2 || layerNum === 3 ? layerNum : 1) as ActiveLayer,
      unit: FACADE_UNITS.find((u) => u.id === uId) || FACADE_UNITS[1], // Default: 5. Kat No 14
    };
  }, []);

  const [layer, setLayer] = useState<ActiveLayer>(initialParams.layer);
  const [selectedProject, setSelectedProject] = useState<ProjectInfo>(initialParams.project);
  const [focusLandmark, setFocusLandmark] = useState<PoiItem | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<FacadeUnit>(initialParams.unit);
  const [unitFilter, setUnitFilter] = useState<UnitFilter>('all');
  const [interiorInitialMode, setInteriorInitialMode] = useState<'tour' | 'compare' | 'balcony'>('tour');

  // Map overlay toggles
  const [overlays, setOverlays] = useState<MapOverlayState>({
    parcels: true,
    tram: true,
    trams3d: true,
    landmarks: true,
    eduHealth: true,
    ev: false,
    isochrone: true,
  });

  // Payment calculator state (Layer 3)
  const [downPct, setDownPct] = useState<number>(35);
  const [months, setMonths] = useState<number>(36);

  // Modals & share feedback
  const [tourModalOpen, setTourModalOpen] = useState(false);
  const [pipelineModalOpen, setPipelineModalOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  // Keep URL query synchronized for shareable deep links
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('proje', selectedProject.id);
    url.searchParams.set('katman', String(layer));
    url.searchParams.set('daire', selectedUnit.id);
    window.history.replaceState({}, '', url.toString());
  }, [selectedProject.id, layer, selectedUnit.id]);

  const filteredUnits = useMemo(() => {
    return FACADE_UNITS.filter((u) => {
      if (unitFilter === 'all') return true;
      if (unitFilter === 'available') return u.status === 'available';
      return u.type === unitFilter;
    });
  }, [unitFilter]);

  const toggleOverlay = (key: keyof MapOverlayState) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // Payment math
  const downPayment = Math.round((selectedUnit.price * downPct) / 100);
  const remaining = selectedUnit.price - downPayment;
  const monthlyPayment = Math.round(remaining / months);
  const pricePerM2 = Math.round(selectedUnit.price / selectedUnit.netM2);

  return (
    <div className="h-full w-full flex flex-col bg-[#090d16] text-slate-100 overflow-hidden">
      {/* TOP NAVIGATION HEADER */}
      <header className="shrink-0 z-30 bg-[#0b1222]/95 border-b border-white/10 px-3 sm:px-4 py-2 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
              E360
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-extrabold text-sm sm:text-base text-white truncate">
                  Eskişehir 360°
                </span>
                <span className="hidden md:inline-flex px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                  CANLI 3D HARİTA
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-slate-400 truncate">
                Gerçek 3D Şehir · ESTRAM · Ada/Parsel & Fotogerçekçi Konut Platformu
              </p>
            </div>
          </div>

          {/* Desktop 3-Layer Switcher */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#090d16] border border-white/10 rounded-xl p-1">
            {[
              { id: 1 as ActiveLayer, label: '1. 3D Şehir & ESTRAM' },
              { id: 2 as ActiveLayer, label: '2. Bina & Kat Seçici' },
              { id: 3 as ActiveLayer, label: '3. Daire İçi & Manzara' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setLayer(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  layer === tab.id
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-md shadow-amber-500/25'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={handleShareLink}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
              title="Bu proje ve daire görünümünün direkt linkini kopyala"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline text-emerald-300">Kopyalandı</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-slate-300" />
                  <span className="hidden sm:inline">Paylaş</span>
                </>
              )}
            </button>

            <button
              onClick={() => setTourModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Canlı Tur</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet 3-Column Tab Strip (zero clipping on 390px) */}
        <nav className="lg:hidden grid grid-cols-3 gap-1.5 mt-2">
          {[
            { id: 1 as ActiveLayer, label: '1. 3D Şehir' },
            { id: 2 as ActiveLayer, label: '2. Bina & Kat' },
            { id: 3 as ActiveLayer, label: '3. Daire İçi' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setLayer(tab.id)}
              className={`py-1.5 rounded-lg text-[11px] font-bold text-center border transition cursor-pointer ${
                layer === tab.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                  : 'bg-[#090d16] text-slate-300 border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* MAIN WORKSPACE: Stage (Left/Top) + Inspector Drawer (Right/Bottom) */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* INTERACTIVE VISUAL STAGE */}
        <section className="relative h-[52vh] sm:h-[56vh] lg:h-full lg:flex-1 min-w-0 bg-[#090d16]">
          {/* Layer 1 stays mounted so 3D WebGL map & animated trams never reload when switching tabs! */}
          <div className={`absolute inset-0 ${layer === 1 ? 'visible z-10' : 'invisible pointer-events-none z-0'}`}>
            <CityMap3D
              active={layer === 1}
              selectedProject={selectedProject}
              focusLandmark={focusLandmark}
              onSelectProject={(proj) => setSelectedProject(proj)}
              onEnterBuilding={(proj) => {
                setSelectedProject(proj);
                setLayer(2);
              }}
              overlays={overlays}
              onToggleOverlay={toggleOverlay}
            />
          </div>

          {layer === 2 && (
            <div className="absolute inset-0 z-20">
              <FacadeExplorer
                project={selectedProject}
                selectedUnit={selectedUnit}
                onSelectUnit={setSelectedUnit}
                onBackToMap={() => setLayer(1)}
                onOpenInterior={(mode) => {
                  setInteriorInitialMode(mode);
                  setLayer(3);
                }}
              />
            </div>
          )}

          {layer === 3 && (
            <div className="absolute inset-0 z-20">
              <InteriorTour
                project={selectedProject}
                selectedUnit={selectedUnit}
                initialMode={interiorInitialMode}
                onBackToFacade={() => setLayer(2)}
              />
            </div>
          )}
        </section>

        {/* RIGHT INSPECTOR SIDEBAR (Desktop 390px / Mobile scrollable lower half) */}
        <aside className="flex-1 lg:flex-none lg:w-[390px] xl:w-[410px] min-h-0 flex flex-col bg-[#0c1220] border-t lg:border-t-0 lg:border-l border-white/10">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 space-y-4">
            {/* ==================== SIDEBAR FOR LAYER 1: 3D CITY ==================== */}
            {layer === 1 && (
              <>
                {/* Selected Parcel Header Card */}
                <div className="rounded-2xl bg-[#11192c] border border-white/10 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Seçili 3D Proje & Parsel
                      </div>
                      <h2 className="font-display text-lg font-extrabold text-white mt-0.5 leading-tight">
                        {selectedProject.name}
                      </h2>
                      <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{selectedProject.district}</span>
                      </p>
                      <p className="text-[11px] text-amber-300/90 font-semibold mt-0.5">
                        {selectedProject.adaParsel} · {selectedProject.developer}
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                      {selectedProject.status}
                    </span>
                  </div>

                  {/* Key Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2.5 mt-3.5">
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2.5">
                      <div className="text-[10px] text-slate-400">Başlangıç Fiyatı</div>
                      <div className="text-sm font-extrabold text-white mt-0.5">
                        {formatTRY(selectedProject.startPrice)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2.5">
                      <div className="text-[10px] text-slate-400">Teslim & Açık Stok</div>
                      <div className="text-sm font-extrabold text-emerald-400 mt-0.5">
                        {selectedProject.delivery} · {selectedProject.availableUnits}/{selectedProject.totalUnits}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2.5">
                      <div className="text-[10px] text-slate-400">Ünite Tipleri</div>
                      <div className="text-xs font-bold text-slate-200 mt-0.5">
                        {selectedProject.unitSummary}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2.5">
                      <div className="text-[10px] text-slate-400">3D Üretim Kaynağı</div>
                      <div className="text-xs font-bold text-amber-300 mt-0.5">
                        {selectedProject.sourcePipeline}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setLayer(2)}
                    className="mt-3.5 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Fotogerçekçi Binayı & Katları İncele</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Real Proximity Distances */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Çevre & ESTRAM Ulaşım Mesafeleri
                  </h3>
                  <div className="rounded-2xl bg-[#11192c]/70 border border-white/8 divide-y divide-white/8">
                    {selectedProject.distances.map((d) => (
                      <div key={d.label} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-slate-300">{d.label}</span>
                        <span className="font-bold text-white">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* All Featured 3D Projects Switcher */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Eskişehir 3D Pilot Projeleri ({PROJECTS.length})
                    </h3>
                    <span className="text-[10px] text-emerald-400 font-semibold">Canlı 3D Modelli</span>
                  </div>
                  <div className="space-y-2">
                    {PROJECTS.map((proj) => {
                      const active = proj.id === selectedProject.id;
                      return (
                        <button
                          key={proj.id}
                          onClick={() => setSelectedProject(proj)}
                          className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                            active
                              ? 'bg-amber-500/12 border-amber-400/60 shadow-lg shadow-amber-500/5'
                              : 'bg-[#11192c]/60 border-white/8 hover:border-white/20 hover:bg-[#11192c]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ background: proj.accentColor }}
                              />
                              <span className="text-xs font-bold text-white truncate">{proj.name}</span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                              {proj.districtShort}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1.5 text-[11px]">
                            <span className="text-slate-400 truncate">{proj.adaParsel}</span>
                            <span className="font-bold text-amber-300 shrink-0">
                              {formatTRY(proj.startPrice)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Real-Photo Eskişehir Landmarks (OMM, Porsuk, Odunpazarı, Sazova, YHT, Anadolu) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Eskişehir Simge Yapılar (Gerçek Fotoğraf)
                    </h3>
                    <span className="text-[10px] text-sky-400 font-semibold">3D Haritada Gör</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ESKISEHIR_POIS.filter((p) => p.photo && ['omm', 'adalar', 'odunpazari', 'sazova', 'yht', 'anadolu'].includes(p.id)).map((lm) => (
                      <button
                        key={lm.id}
                        onClick={() => setFocusLandmark({ ...lm })}
                        className="group relative rounded-xl overflow-hidden border border-white/10 hover:border-sky-400/60 bg-[#11192c] text-left transition cursor-pointer"
                      >
                        <div className="h-20 w-full overflow-hidden bg-slate-900">
                          <img
                            src={`${import.meta.env.BASE_URL}${lm.photo}`}
                            alt={lm.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="p-2">
                          <div className="text-[11px] font-bold text-white leading-tight line-clamp-1">
                            {lm.name.replace('Odunpazarı Modern Müze (OMM)', 'OMM Modern Müze')}
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5 line-clamp-1">
                            Haritada uç & incele →
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ==================== SIDEBAR FOR LAYER 2: FACADE & UNITS ==================== */}
            {layer === 2 && (
              <>
                <div className="rounded-2xl bg-[#11192c] border border-white/10 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-slate-400 font-semibold">
                        A Blok · {selectedUnit.floorLabel} · Daire {selectedUnit.no}
                      </div>
                      <h2 className="font-display text-base font-extrabold text-white mt-0.5">
                        {selectedUnit.title}
                      </h2>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${STATUS_BADGE[selectedUnit.status]}`}
                    >
                      {STATUS_LABEL[selectedUnit.status]}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between mt-3">
                    <div className="text-2xl font-extrabold text-white tracking-tight">
                      {formatTRY(selectedUnit.price)}
                    </div>
                    <div className="text-xs text-slate-400 font-semibold">
                      {formatTRY(pricePerM2)} / m²
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3.5 text-center">
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2">
                      <div className="text-[10px] text-slate-400">Net / Brüt</div>
                      <div className="text-xs font-bold text-white mt-0.5">{selectedUnit.area}</div>
                    </div>
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2">
                      <div className="text-[10px] text-slate-400">Cephe</div>
                      <div className="text-xs font-bold text-white mt-0.5">{selectedUnit.facing}</div>
                    </div>
                    <div className="rounded-xl bg-[#090d16] border border-white/8 p-2">
                      <div className="text-[10px] text-slate-400">Balkon</div>
                      <div className="text-xs font-bold text-white mt-0.5">{selectedUnit.balcony}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-3.5">
                    <button
                      onClick={() => {
                        setInteriorInitialMode('tour');
                        setLayer(3);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Daire İçini Gez</span>
                    </button>
                    <button
                      onClick={() => {
                        setInteriorInitialMode('balcony');
                        setLayer(3);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Mountain className="w-3.5 h-3.5 text-sky-400" />
                      <span>Kattan Manzara</span>
                    </button>
                  </div>
                </div>

                {/* Facade Unit List */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Cephe Ünite Listesi
                    </h3>
                    <span className="text-[11px] text-slate-400">{filteredUnits.length} ünite</span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
                    {(
                      [
                        { id: 'all', label: 'Tümü' },
                        { id: 'available', label: 'Sadece Satılık' },
                        { id: '3+1', label: '3+1' },
                        { id: '4+1', label: '4+1 Teras' },
                        { id: 'Ticari', label: 'Ticari' },
                      ] as { id: UnitFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setUnitFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                          unitFilter === f.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-[#11192c] text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 mt-1">
                    {filteredUnits.map((unit) => {
                      const active = unit.id === selectedUnit.id;
                      return (
                        <button
                          key={unit.id}
                          onClick={() => setSelectedUnit(unit)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-amber-500/12 border-amber-400/60'
                              : 'bg-[#11192c]/60 border-white/8 hover:border-white/20'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  unit.status === 'available'
                                    ? 'bg-emerald-400'
                                    : unit.status === 'reserved'
                                      ? 'bg-amber-400'
                                      : 'bg-slate-500'
                                }`}
                              />
                              <span>
                                {unit.floorLabel} · No {unit.no}
                              </span>
                              <span className="text-slate-400 font-medium">{unit.type}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {unit.area} · {unit.facing}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs font-extrabold text-white">
                              {(unit.price / 1_000_000).toFixed(2)}M ₺
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {STATUS_LABEL[unit.status]}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ==================== SIDEBAR FOR LAYER 3: INTERIOR & CALCULATOR ==================== */}
            {layer === 3 && (
              <>
                <div className="rounded-2xl bg-[#11192c] border border-white/10 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      İncelenen Daire
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_BADGE[selectedUnit.status]}`}
                    >
                      {STATUS_LABEL[selectedUnit.status]}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-extrabold text-white mt-1">
                    {selectedUnit.floorLabel} · No {selectedUnit.no} ({selectedUnit.type})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedProject.name} · {selectedUnit.area} · {selectedUnit.facing}
                  </p>
                  <div className="text-2xl font-extrabold text-white mt-3">
                    {formatTRY(selectedUnit.price)}
                  </div>
                </div>

                {/* Instant Payment Calculator */}
                <div className="rounded-2xl bg-[#11192c] border border-white/10 p-4 space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      Firma İçi Ödeme Planı Hesaplayıcı
                    </h3>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Peşinat Oranı</span>
                      <span className="font-bold text-amber-300">
                        %{downPct} ({formatTRY(downPayment)})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={65}
                      step={5}
                      value={downPct}
                      onChange={(e) => setDownPct(Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-400">Vade Seçeneği (0 Faiz Kampanya)</span>
                      <span className="font-bold text-white">{months} Ay</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[12, 24, 36, 48].map((m) => (
                        <button
                          key={m}
                          onClick={() => setMonths(m)}
                          className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                            months === m
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#090d16] text-slate-300 border border-white/10 hover:border-white/25'
                          }`}
                        >
                          {m} Ay
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#090d16] border border-amber-400/30 p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-400">Tahmini Aylık Taksit</div>
                      <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                        {formatTRY(monthlyPayment)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400">Kalan Anapara</div>
                      <div className="text-xs font-bold text-white mt-0.5">{formatTRY(remaining)}</div>
                    </div>
                  </div>
                </div>

                {/* Technical Highlights */}
                <div className="rounded-2xl bg-[#11192c]/70 border border-white/8 p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                    Standart Teslimat & Mimari Özellikler
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-200">
                    <li className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>C35 Hazır Beton, Radye Temel & Deprem Yönetmeliği 2018</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Rehau Yerden Isıtma + Oda Bazlı Akıllı Termostat</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Her Daireye 2 Araçlık Kapalı Otopark & EV Şarj Altyapısı</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Franke 4’lü Ankastre Set & Tam Boy Isıcam Sürgü</span>
                    </li>
                  </ul>
                </div>
              </>
            )}
          </div>

          {/* STICKY SIDEBAR FOOTER CTA */}
          <div className="shrink-0 p-3 bg-[#0b1222] border-t border-white/10 flex items-center gap-2">
            <button
              onClick={() => setTourModalOpen(true)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              Satış Temsilcisiyle Canlı Tur
            </button>
            <button
              onClick={() => setPipelineModalOpen(true)}
              className="px-3 py-2.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition cursor-pointer"
              title="Revit / 3ds Max / DWG Entegrasyon Süreci"
            >
              <Layers className="w-3.5 h-3.5 text-violet-300" />
              <span>DWG → 3D</span>
            </button>
          </div>
        </aside>
      </main>

      {/* MODALS */}
      {tourModalOpen && (
        <LiveTourModal
          project={selectedProject}
          unit={selectedUnit}
          onClose={() => setTourModalOpen(false)}
        />
      )}
      {pipelineModalOpen && <PipelineModal onClose={() => setPipelineModalOpen(false)} />}
    </div>
  );
}

export default App;
