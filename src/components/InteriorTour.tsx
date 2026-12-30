import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Columns2,
  Compass,
  MoveHorizontal,
  Mountain,
  Sparkles,
  X,
} from 'lucide-react';
import { INTERIOR_HOTSPOTS, type FacadeUnit, type ProjectInfo } from '../data/eskisehirData';

interface InteriorTourProps {
  project: ProjectInfo;
  selectedUnit: FacadeUnit;
  initialMode?: 'tour' | 'compare' | 'balcony';
  onBackToFacade: () => void;
}

const FLOOR_VIEWS = [
  { floor: 2, label: '2. Kat', altitude: '7.5 m', scale: 1.24, yShift: 10, note: 'Ağaç hizası, peyzaj & bulvar görünümü' },
  { floor: 4, label: '4. Kat', altitude: '14 m', scale: 1.13, yShift: 4, note: 'Park, ESTRAM aksı ve geniş şehir ufku' },
  { floor: 5, label: '5. Kat', altitude: '17.5 m', scale: 1.06, yShift: -1, note: 'Açık Güney-Batı panoraması & gün batımı' },
  { floor: 6, label: '6. Kat (Teras)', altitude: '21 m', scale: 1.0, yShift: -6, note: 'Kesintisiz Eskişehir & Porsuk vadisi panoraması' },
];

export const InteriorTour: React.FC<InteriorTourProps> = ({
  project,
  selectedUnit,
  initialMode = 'tour',
  onBackToFacade,
}) => {
  const [mode, setMode] = useState<'tour' | 'compare' | 'balcony'>(initialMode);
  const [splitPct, setSplitPct] = useState<number>(52);
  const [panX, setPanX] = useState<number>(0); // -12% to +12% panoramic look-around
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);
  const [balconyFloor, setBalconyFloor] = useState<number>(
    selectedUnit.floor >= 2 ? selectedUnit.floor : 5
  );

  const draggingPanRef = useRef(false);
  const draggingSplitRef = useRef(false);
  const lastXRef = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (mode === 'compare') {
      draggingSplitRef.current = true;
      updateSplitFromClientX(e.clientX);
    } else if (mode === 'tour') {
      draggingPanRef.current = true;
      lastXRef.current = e.clientX;
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (draggingSplitRef.current && mode === 'compare') {
      updateSplitFromClientX(e.clientX);
    } else if (draggingPanRef.current && mode === 'tour') {
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      setPanX((prev) => Math.max(-10, Math.min(10, prev + dx * 0.045)));
    }
  };

  const handlePointerUp = () => {
    draggingPanRef.current = false;
    draggingSplitRef.current = false;
  };

  const updateSplitFromClientX = (clientX: number) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, pct)));
  };

  const currentFloorMeta =
    FLOOR_VIEWS.find((f) => f.floor === balconyFloor) || FLOOR_VIEWS[2];

  const hotspotObj = INTERIOR_HOTSPOTS.find((h) => h.id === activeHotspot);

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`relative w-full h-full bg-[#090d16] overflow-hidden select-none ${
        mode === 'tour' ? 'cursor-grab active:cursor-grabbing' : mode === 'compare' ? 'cursor-ew-resize' : ''
      }`}
    >
      {/* MODE 1: Panoramic Furnished 360° Interior Tour */}
      {mode === 'tour' && (
        <div
          className="absolute inset-0 transition-transform duration-75"
          style={{
            transform: `scale(1.16) translateX(${panX}%)`,
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}renders/interior-furnished.jpg`}
            alt="3+1 Salon ve Açık Mutfak 360° Görünüm"
            className="w-full h-full object-cover pointer-events-none"
          />

          {/* Interactive Room Hotspots */}
          {INTERIOR_HOTSPOTS.map((hs) => (
            <button
              key={hs.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveHotspot((prev) => (prev === hs.id ? null : hs.id));
              }}
              style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 group flex items-center gap-2 cursor-pointer z-10"
            >
              <span className="relative w-7 h-7 rounded-full bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shadow-xl border-2 border-white marker-pulse">
                +
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#0b1222]/90 text-white text-[11px] font-semibold border border-white/15 backdrop-blur-md shadow-lg whitespace-nowrap group-hover:bg-amber-500 group-hover:text-slate-950 transition">
                {hs.label}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* MODE 2: Pixel-Aligned Furnished vs Empty (Boş Teslim) Split Curtain */}
      {mode === 'compare' && (
        <div className="absolute inset-0">
          {/* Right / Base: Empty Delivery */}
          <img
            src={`${import.meta.env.BASE_URL}renders/interior-empty.jpg`}
            alt="Boş Teslim Daire İçi"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
          {/* Left / Clipped: Furnished */}
          <img
            src={`${import.meta.env.BASE_URL}renders/interior-furnished.jpg`}
            alt="Eşyalı Dekorasyonlu Daire İçi"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
          />

          {/* Vertical Divider Handle */}
          <div
            style={{ left: `${splitPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_20px_rgba(255,255,255,0.9)] z-10 pointer-events-none"
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-amber-500 border-2 border-white text-slate-950 flex items-center justify-center shadow-2xl">
              <MoveHorizontal className="w-5 h-5" />
            </div>
          </div>

          {/* Labels */}
          <div className="absolute top-16 left-4 z-10 px-3 py-1 rounded-lg bg-[#0b1222]/85 border border-amber-400/40 text-amber-300 text-xs font-bold backdrop-blur-md">
            Eşyalı Örnek Dekorasyon
          </div>
          <div className="absolute top-16 right-4 z-10 px-3 py-1 rounded-lg bg-[#0b1222]/85 border border-white/20 text-white text-xs font-bold backdrop-blur-md">
            Anahtar Teslim (Boş)
          </div>
        </div>
      )}

      {/* MODE 3: Real Floor-Altitude Eskişehir Drone Balcony View */}
      {mode === 'balcony' && (
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={`${import.meta.env.BASE_URL}renders/balcony-view.jpg`}
            alt="Balkondan Eskişehir Drone Manzarası"
            className="w-full h-full object-cover transition-transform duration-500 ease-out"
            style={{
              transform: `scale(${currentFloorMeta.scale}) translateY(${currentFloorMeta.yShift}%)`,
            }}
          />

          {/* Altitude Telemetry Pill */}
          <div className="absolute top-16 left-4 z-10 px-3.5 py-2 rounded-xl bg-[#0b1222]/88 border border-sky-400/35 backdrop-blur-md shadow-xl">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Mountain className="w-3.5 h-3.5 text-sky-400" />
              {currentFloorMeta.label} Balkon Kotu · Drone İrtifası {currentFloorMeta.altitude}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">{currentFloorMeta.note}</div>
          </div>
        </div>
      )}

      {/* Hotspot Detail Popover */}
      {mode === 'tour' && hotspotObj && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-20 left-4 z-30 max-w-sm bg-[#0b1222]/94 border border-amber-400/40 rounded-2xl p-4 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-amber-300">{hotspotObj.title}</h4>
            <button
              onClick={() => setActiveHotspot(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">{hotspotObj.body}</p>
        </div>
      )}

      {/* TOP BAR */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2">
          <button
            onClick={onBackToFacade}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b1222]/88 hover:bg-[#0b1222] text-white text-xs font-semibold border border-white/15 backdrop-blur-md shadow-xl transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <span>Bina Cephesi</span>
          </button>
          <div className="hidden sm:block px-3.5 py-2 rounded-xl bg-[#0b1222]/84 border border-white/12 backdrop-blur-md text-xs text-white font-semibold shadow-xl">
            {project.name} · <span className="text-amber-300">{selectedUnit.floorLabel} · No {selectedUnit.no}</span>
          </div>
        </div>

        {/* 3 Interior View Mode Tabs */}
        <div className="flex items-center gap-1 bg-[#0b1222]/90 border border-white/15 backdrop-blur-md rounded-xl p-1 shadow-xl">
          <button
            onClick={() => setMode('tour')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'tour' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>360° Salon</span>
          </button>
          <button
            onClick={() => setMode('compare')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'compare' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Eşyalı / Boş</span>
          </button>
          <button
            onClick={() => setMode('balcony')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'balcony' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Mountain className="w-3.5 h-3.5" />
            <span>Kattan Manzara</span>
          </button>
        </div>
      </div>

      {/* BOTTOM BAR: Context Hint or Balcony Floor Switcher */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2"
      >
        {mode === 'balcony' ? (
          <div className="flex items-center gap-1.5 bg-[#0b1222]/90 border border-white/15 backdrop-blur-md rounded-xl p-1.5 shadow-2xl">
            <span className="text-[11px] font-semibold text-slate-400 px-2 hidden sm:inline">
              Kat İrtifası Seç:
            </span>
            {FLOOR_VIEWS.map((fv) => (
              <button
                key={fv.floor}
                onClick={() => setBalconyFloor(fv.floor)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  balconyFloor === fv.floor
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {fv.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0b1222]/88 border border-white/12 backdrop-blur-md text-[11px] text-slate-200 shadow-xl">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {mode === 'tour'
                ? 'Sürükleyerek odada etrafa bakın · Detaylar için turuncu (+) noktalara tıklayın'
                : 'Ortadaki perdeyi sağa sola kaydırarak boş teslim ve dekorasyonlu hali karşılaştırın'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
