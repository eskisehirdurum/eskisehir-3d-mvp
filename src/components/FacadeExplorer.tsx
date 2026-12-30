import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Sun, Sunset, Moon } from 'lucide-react';
import { FACADE_UNITS, type FacadeUnit, type ProjectInfo } from '../data/eskisehirData';

interface FacadeExplorerProps {
  project: ProjectInfo;
  selectedUnit: FacadeUnit;
  onSelectUnit: (unit: FacadeUnit) => void;
  onBackToMap: () => void;
  onOpenInterior: (mode: 'tour' | 'balcony') => void;
}

const STATUS_STYLE = {
  available: { fill: '#10b981', stroke: '#34d399', label: 'Satılık' },
  reserved: { fill: '#f59e0b', stroke: '#fbbf24', label: 'Rezerve' },
  sold: { fill: '#64748b', stroke: '#94a3b8', label: 'Satıldı' },
};

export const FacadeExplorer: React.FC<FacadeExplorerProps> = ({
  project,
  selectedUnit,
  onSelectUnit,
  onBackToMap,
  onOpenInterior,
}) => {
  // 0 = 08:00 morning, 50 = 13:30 noon, 100 = 20:30 twilight/night
  const [sunVal, setSunVal] = useState<number>(42);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nightOpacity = Math.max(0, Math.min(1, (sunVal - 48) / 48));
  const totalMinutes = Math.round(8 * 60 + (sunVal / 100) * 12.5 * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');

  const sunCaption =
    sunVal < 30
      ? 'Sabah · Doğu & Porsuk Cephesi Güneşli'
      : sunVal < 65
        ? 'Öğle · Güney & Güneybatı Tam Güneş'
        : 'Akşam · Cephe LED & İç Mekan Işıkları';

  // Compute centroid for selected unit badge
  const getCentroid = (ptsStr: string) => {
    const pts = ptsStr.split(' ').map((pair) => pair.split(',').map(Number));
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    return { cx, cy };
  };

  return (
    <div className="relative w-full h-full bg-[#090d16] overflow-hidden select-none">
      {/* Full-bleed pixel-locked daytime + twilight architectural renders */}
      <img
        src={`${import.meta.env.BASE_URL}renders/exterior-day.jpg`}
        alt={`${project.name} Gündüz Görünümü`}
        className="absolute inset-0 w-full h-full object-cover"
        style={{
          filter:
            sunVal < 28
              ? 'brightness(0.95) saturate(1.06) sepia(0.08)'
              : 'brightness(1) saturate(1.03)',
        }}
      />
      <img
        src={`${import.meta.env.BASE_URL}renders/exterior-sunset.jpg`}
        alt={`${project.name} Akşam Görünümü`}
        className="absolute inset-0 w-full h-full object-cover transition-opacity duration-150"
        style={{ opacity: nightOpacity }}
      />

      {/* Pixel-locked Interactive SVG Facade Unit Selector (exact 1600x900 aspect-fill match) */}
      {showOverlay && (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full z-10"
        >
          {FACADE_UNITS.map((unit) => {
            const isSel = unit.id === selectedUnit.id;
            const isHov = unit.id === hoveredId;
            const st = STATUS_STYLE[unit.status];
            const { cx, cy } = getCentroid(unit.pts);

            return (
              <g
                key={unit.id}
                onClick={() => onSelectUnit(unit)}
                onDoubleClick={() => {
                  onSelectUnit(unit);
                  onOpenInterior('tour');
                }}
                onMouseEnter={() => setHoveredId(unit.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="cursor-pointer"
              >
                <polygon
                  points={unit.pts}
                  fill={st.fill}
                  fillOpacity={isSel ? 0.42 : isHov ? 0.36 : 0.22}
                  stroke={isSel ? '#ffffff' : st.stroke}
                  strokeWidth={isSel ? 4.5 : isHov ? 3 : 2}
                  className="transition-all duration-150"
                />
                {(isSel || isHov) && (
                  <g transform={`translate(${cx}, ${cy})`}>
                    <rect
                      x={-64}
                      y={-18}
                      width={128}
                      height={36}
                      rx={9}
                      fill="rgba(9,13,22,0.92)"
                      stroke={isSel ? '#ffffff' : st.stroke}
                      strokeWidth={1.8}
                    />
                    <text
                      x={0}
                      y={5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="16"
                      fontWeight="700"
                      fontFamily="Inter, sans-serif"
                    >
                      No {unit.no} · {unit.type}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {/* TOP BAR: Back to 3D Map + Project Context + Toggle Overlay */}
      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onBackToMap}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b1222]/88 hover:bg-[#0b1222] text-white text-xs font-semibold border border-white/15 backdrop-blur-md shadow-xl transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
            <span>3D Harita</span>
          </button>

          <div className="px-3.5 py-2 rounded-xl bg-[#0b1222]/84 border border-white/12 backdrop-blur-md shadow-xl">
            <div className="text-xs font-bold text-white leading-tight truncate max-w-[190px] sm:max-w-none">
              {project.name} · <span className="text-amber-300">{project.adaParsel}</span>
            </div>
            <div className="hidden sm:block text-[10px] text-slate-300 mt-0.5">
              Daire seçmek için cepheye tıklayın · Çift tıkla içeri gir · {project.sourcePipeline}
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowOverlay((v) => !v)}
          className={`pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border backdrop-blur-md shadow-xl transition cursor-pointer ${
            showOverlay
              ? 'bg-[#0b1222]/88 text-emerald-300 border-emerald-400/50'
              : 'bg-[#0b1222]/85 text-slate-300 border-white/15'
          }`}
        >
          {showOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Kat Seçici</span>
        </button>
      </div>

      {/* BOTTOM BAR: Daytime ↔ Night Sun Simulation + Status Legend */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0b1222]/90 border border-white/15 backdrop-blur-md shadow-2xl w-full sm:w-auto">
          <div className="flex items-center gap-2 shrink-0">
            {sunVal < 30 ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : sunVal < 68 ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : sunVal < 85 ? (
              <Sunset className="w-4 h-4 text-orange-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-300" />
            )}
            <div className="leading-tight">
              <div className="text-xs font-bold text-white tabular-nums">
                {hh}:{mm}
              </div>
              <div className="hidden md:block text-[10px] text-slate-400">{sunCaption}</div>
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={sunVal}
            onChange={(e) => setSunVal(Number(e.target.value))}
            className="flex-1 sm:w-36 studio-slider"
          />

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setSunVal(14)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                sunVal < 30 ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              Sabah
            </button>
            <button
              onClick={() => setSunVal(44)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                sunVal >= 30 && sunVal < 68
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              Öğle
            </button>
            <button
              onClick={() => setSunVal(96)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                sunVal >= 68
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              Akşam
            </button>
          </div>
        </div>

        {/* Status Legend (Desktop) */}
        <div className="hidden md:flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0b1222]/88 border border-white/12 backdrop-blur-md text-[11px] font-medium text-slate-200 shadow-xl">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Satılık
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            Rezerve
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" />
            Satıldı
          </span>
        </div>
      </div>
    </div>
  );
};
