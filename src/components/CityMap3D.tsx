import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl from 'maplibre-gl';
import {
  Compass,
  Layers,
  Moon,
  Sun,
  Satellite,
  RotateCw,
  Upload,
  Eye,
  TrainFront,
  Building2,
  MapPin,
  Sparkles,
  Plus,
  Minus,
  X,
  Check,
  SlidersHorizontal,
  Search,
  ExternalLink,
  Camera,
  Footprints,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  DISTRICT_PRESETS,
  ESKISEHIR_POIS,
  ESTRAM_LINES_GEOJSON,
  PROJECTS,
  createCircleGeoJSON,
  formatTRY,
  type PoiItem,
  type ProjectInfo,
} from '../data/eskisehirData';
import {
  EskisehirThreeLayer,
  type CustomGlbConfig,
  type LightingTheme,
} from '../three/custom3DLayer';

export interface MapOverlayState {
  parcels: boolean;
  tram: boolean;
  trams3d: boolean;
  landmarks: boolean;
  eduHealth: boolean;
  ev: boolean;
  isochrone: boolean;
}

interface TkgmParcelResult {
  il: string;
  ilce: string;
  mahalle: string;
  ada: string;
  parsel: string;
  alanM2: number;
  nitelik: string;
  imar: string;
  coords: [number, number];
  source: 'canli' | 'tkgm-demo';
}

interface CityMap3DProps {
  active: boolean;
  selectedProject: ProjectInfo;
  focusLandmark: PoiItem | null;
  onSelectProject: (project: ProjectInfo) => void;
  onEnterBuilding: (project: ProjectInfo) => void;
  overlays: MapOverlayState;
  onToggleOverlay: (key: keyof MapOverlayState) => void;
}

const LIBERTY_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

export const CityMap3D: React.FC<CityMap3DProps> = ({
  active,
  selectedProject,
  focusLandmark,
  onSelectProject,
  onEnterBuilding,
  overlays,
  onToggleOverlay,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const threeLayerRef = useRef<EskisehirThreeLayer | null>(null);
  const projectMarkersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const orbitRafRef = useRef<number | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [theme, setTheme] = useState<LightingTheme>('architectural');
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [streetAngle, setStreetAngle] = useState(false);
  const [activeDistrict, setActiveDistrict] = useState<string>('city');
  const [sunHour, setSunHour] = useState<number>(14);
  const [stats, setStats] = useState({
    tramSegments: 0,
    tramStops: 0,
    osmPois: 0,
    texturedBuildings: 0,
  });
  const hasInteractedProjectRef = useRef(false);
  const prevProjectIdRef = useRef(selectedProject.id);

  // Selected Landmark Real-Photo Lightbox Card
  const [activeLandmarkCard, setActiveLandmarkCard] = useState<PoiItem | null>(null);

  // TKGM Ada/Parsel Query Service State
  const [tkgmOpen, setTkgmOpen] = useState(false);
  const [tkgmPickMode, setTkgmPickMode] = useState(false);
  const [tkgmDistrict, setTkgmDistrict] = useState('Tepebaşı');
  const [tkgmAda, setTkgmAda] = useState('14208');
  const [tkgmParsel, setTkgmParsel] = useState('4');
  const [tkgmLoading, setTkgmLoading] = useState(false);
  const [tkgmResult, setTkgmResult] = useState<TkgmParcelResult | null>(null);
  const tkgmPickModeRef = useRef(false);

  useEffect(() => {
    tkgmPickModeRef.current = tkgmPickMode;
  }, [tkgmPickMode]);

  // Third-Person 3D Walking Character Mode ("Sokakta Yürü")
  const [walkMode, setWalkMode] = useState(false);
  const [walkRunning, setWalkRunning] = useState(false);
  const walkModeRef = useRef(false);
  const walkRunningRef = useRef(false);
  const walkerCoordsRef = useRef<[number, number]>(selectedProject.coords);
  const walkerBearingRef = useRef<number>(-20);
  const walkInputRef = useRef({ forward: false, backward: false, turnLeft: false, turnRight: false });
  const walkRafRef = useRef<number | null>(null);

  useEffect(() => {
    walkModeRef.current = walkMode;
  }, [walkMode]);

  useEffect(() => {
    walkRunningRef.current = walkRunning;
  }, [walkRunning]);

  // Custom .glb Revit / 3ds Max importer state
  const [glbOpen, setGlbOpen] = useState(false);
  const [pickOnMap, setPickOnMap] = useState(false);
  const [glbConfig, setGlbConfig] = useState<CustomGlbConfig | null>(null);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbLoading, setGlbLoading] = useState(false);
  const pickOnMapRef = useRef(false);
  const glbConfigRef = useRef<CustomGlbConfig | null>(null);

  useEffect(() => {
    pickOnMapRef.current = pickOnMap;
  }, [pickOnMap]);

  useEffect(() => {
    glbConfigRef.current = glbConfig;
  }, [glbConfig]);

  // Apply map theme dynamically (Architectural 3D, Esri Satellite Hybrid, Night 3D)
  const applyMapStyleTheme = useCallback(
    (map: maplibregl.Map, nextTheme: LightingTheme) => {
      const style = map.getStyle();
      if (!style || !style.layers) return;

      // Toggle Esri World Imagery satellite raster layer
      if (map.getLayer('esri-satellite')) {
        map.setLayoutProperty(
          'esri-satellite',
          'visibility',
          nextTheme === 'satellite' ? 'visible' : 'none'
        );
      }

      // Adapt realistic asphalt & sidewalk layers to current theme
      const isNight = nextTheme === 'night';
      const isSat = nextTheme === 'satellite';
      ['eskisehir-road-asphalt-major', 'eskisehir-road-asphalt'].forEach((id) => {
        if (map.getLayer(id)) {
          map.setPaintProperty(id, 'line-opacity', isSat ? 0.16 : 0.96);
          map.setPaintProperty(id, 'line-color', isNight ? '#111622' : '#2f3540');
        }
      });
      ['eskisehir-road-sidewalk-major', 'eskisehir-road-sidewalk'].forEach((id) => {
        if (map.getLayer(id)) {
          map.setPaintProperty(id, 'line-opacity', isSat ? 0.1 : 0.92);
          map.setPaintProperty(id, 'line-color', isNight ? '#1e2738' : '#aeb5bf');
        }
      });
      if (map.getLayer('eskisehir-road-markings')) {
        map.setPaintProperty('eskisehir-road-markings', 'line-opacity', isSat ? 0.22 : 0.85);
      }

      for (const layer of style.layers) {
        const id = layer.id;
        // Skip our custom data layers
        if (
          id.startsWith('eskisehir-') ||
          id.startsWith('estram-') ||
          id.startsWith('parcel-') ||
          id.startsWith('iso-') ||
          id.startsWith('poi-') ||
          id.startsWith('porsuk-') ||
          id === 'esri-satellite'
        ) {
          continue;
        }

        try {
          if (layer.type === 'background') {
            map.setPaintProperty(
              id,
              'background-color',
              isNight ? '#0a0f1d' : isSat ? '#0c1420' : '#dde3ec'
            );
          } else if (layer.type === 'fill-extrusion') {
            // Real 3D OSM Eskişehir surrounding buildings styled cleanly so developer projects shine
            map.setPaintProperty(
              id,
              'fill-extrusion-color',
              isNight
                ? [
                    'interpolate',
                    ['linear'],
                    ['coalesce', ['get', 'render_height'], 10],
                    0,
                    '#172033',
                    20,
                    '#1f2c44',
                    50,
                    '#2a3b5a',
                  ]
                : isSat
                  ? '#cbd5e1'
                  : [
                      'interpolate',
                      ['linear'],
                      ['coalesce', ['get', 'render_height'], 10],
                      0,
                      '#cfd7e3',
                      18,
                      '#e2e8f0',
                      45,
                      '#f1f5f9',
                    ]
            );
            map.setPaintProperty(
              id,
              'fill-extrusion-opacity',
              isSat ? 0.34 : isNight ? 0.88 : 0.84
            );
          } else if (layer.type === 'fill') {
            if (isSat) {
              // Let satellite imagery shine through landcover/parks/buildings
              if (id.includes('water')) {
                map.setPaintProperty(id, 'fill-opacity', 0.22);
              } else {
                map.setPaintProperty(id, 'fill-opacity', 0.04);
              }
            } else {
              if (id.includes('water')) {
                map.setPaintProperty(id, 'fill-color', isNight ? '#0f294a' : '#38bdf8');
                map.setPaintProperty(id, 'fill-opacity', isNight ? 0.92 : 0.78);
              } else if (id.includes('park') || id.includes('grass') || id.includes('wood') || id.includes('green')) {
                map.setPaintProperty(id, 'fill-color', isNight ? '#112922' : '#bddbc7');
                map.setPaintProperty(id, 'fill-opacity', 0.85);
              } else if (id.includes('building')) {
                map.setPaintProperty(id, 'fill-color', isNight ? '#162033' : '#cbd5e1');
                map.setPaintProperty(id, 'fill-opacity', 0.65);
              } else {
                map.setPaintProperty(id, 'fill-opacity', isNight ? 0.14 : 0.55);
              }
            }
          } else if (layer.type === 'line') {
            if (id.includes('water')) {
              map.setPaintProperty(id, 'line-color', isNight ? '#1e4e8c' : '#38bdf8');
            } else if (id.includes('road') || id.includes('highway') || id.includes('street') || id.includes('motorway') || id.includes('trunk')) {
              if (isNight) {
                map.setPaintProperty(
                  id,
                  'line-color',
                  id.includes('motorway') || id.includes('trunk') || id.includes('primary')
                    ? '#475569'
                    : '#243047'
                );
              } else if (isSat) {
                map.setPaintProperty(id, 'line-opacity', 0.22);
              } else {
                map.setPaintProperty(id, 'line-opacity', 0.9);
              }
            }
          } else if (layer.type === 'symbol') {
            if (isNight || isSat) {
              map.setPaintProperty(id, 'text-color', '#e2e8f0');
              map.setPaintProperty(id, 'text-halo-color', 'rgba(9, 13, 22, 0.88)');
            } else {
              map.setPaintProperty(id, 'text-color', '#1e293b');
              map.setPaintProperty(id, 'text-halo-color', 'rgba(255, 255, 255, 0.92)');
            }
          }
        } catch {
          // Ignore individual paint properties unsupported by a given layer
        }
      }

      // Sky & horizon fog polish (kept light so entire Eskişehir valley stays crystal clear)
      try {
        map.setSky({
          'sky-color': isNight ? '#060a14' : isSat ? '#5b8cc4' : '#93c5fd',
          'horizon-color': isNight ? '#142038' : isSat ? '#c2d8f0' : '#e2e8f0',
          'fog-color': isNight ? '#0d1526' : '#dce6f2',
          'sky-horizon-blend': 0.45,
          'horizon-fog-blend': 0.28,
          'fog-ground-blend': 0.08,
        });
      } catch {
        // Sky is optional on older GL backends
      }

      threeLayerRef.current?.setTheme(nextTheme);
    },
    []
  );

  // Initialize MapLibre GL JS + real OSM data + Three.js 3D architectural layer
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const cityPreset = DISTRICT_PRESETS[0];
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: LIBERTY_STYLE_URL,
      center: cityPreset.center,
      zoom: cityPreset.zoom,
      pitch: cityPreset.pitch,
      bearing: cityPreset.bearing,
      maxPitch: 78,
      minZoom: 9.5,
      maxZoom: 19.4,
      canvasContextAttributes: { antialias: true },
    });

    mapRef.current = map;

    map.on('load', async () => {
      // 1. Add Esri World Imagery satellite raster layer right below vector labels/3D buildings
      const styleLayers = map.getStyle().layers || [];
      const firstBuildingOrSymbol = styleLayers.find(
        (l) => l.type === 'fill-extrusion' || l.type === 'symbol'
      )?.id;

      map.addSource('esri-world-imagery', {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 17,
        attribution: 'Esri World Imagery',
      });

      map.addLayer(
        {
          id: 'esri-satellite',
          type: 'raster',
          source: 'esri-world-imagery',
          layout: { visibility: 'none' },
          paint: { 'raster-opacity': 1 },
        },
        firstBuildingOrSymbol
      );

      // CRITICAL: Lower 3D building extrusion minzoom from 14 -> 12.2 so ALL of Eskişehir renders in 3D even at full-city zoom!
      for (const l of styleLayers) {
        if (l.type === 'fill-extrusion') {
          try {
            map.setLayerZoomRange(l.id, 12.2, 24);
          } catch {
            // ignore
          }
        }
      }

      const has3dBuildings = styleLayers.some((l) => l.type === 'fill-extrusion');
      if (!has3dBuildings && map.getSource('openmaptiles')) {
        map.addLayer(
          {
            id: 'eskisehir-osm-buildings-3d',
            source: 'openmaptiles',
            'source-layer': 'building',
            type: 'fill-extrusion',
            minzoom: 12.2,
            paint: {
              'fill-extrusion-color': '#cbd5e1',
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 12],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.85,
            },
          },
          styleLayers.find((l) => l.type === 'symbol')?.id
        );
      }

      // 2. Fetch real Eskişehir OSM datasets cached in /data/
      let estramTracks: GeoJSON.FeatureCollection = ESTRAM_LINES_GEOJSON;
      let estramStops: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      let porsukRiver: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      let osmPois: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      let neighborhoods: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      let animRoutes: [number, number][][] = ESTRAM_LINES_GEOJSON.features.map(
        (f) => (f.geometry as GeoJSON.LineString).coordinates as [number, number][]
      );

      try {
        const base = import.meta.env.BASE_URL;
        const [tracksRes, stopsRes, porsukRes, poisRes, nbRes, routesRes] = await Promise.all([
          fetch(`${base}data/estram_tracks.geojson`),
          fetch(`${base}data/estram_stops.geojson`),
          fetch(`${base}data/porsuk_river.geojson`),
          fetch(`${base}data/eskisehir_osm_pois.geojson`),
          fetch(`${base}data/eskisehir_neighborhoods.geojson`),
          fetch(`${base}data/estram_anim_routes.json`),
        ]);
        if (tracksRes.ok) estramTracks = await tracksRes.json();
        if (stopsRes.ok) estramStops = await stopsRes.json();
        if (porsukRes.ok) porsukRiver = await porsukRes.json();
        if (poisRes.ok) osmPois = await poisRes.json();
        if (nbRes.ok) neighborhoods = await nbRes.json();
        if (routesRes.ok) {
          const parsed = await routesRes.json();
          if (Array.isArray(parsed) && parsed.length > 0) animRoutes = parsed;
        }
      } catch {
        // Fallback to built-in ESTRAM geometry
      }

      // Render crisp Eskişehir Mahalle (neighborhood) labels across the entire city
      if (neighborhoods.features.length > 0) {
        map.addSource('eskisehir-mahalle-source', { type: 'geojson', data: neighborhoods });
        map.addLayer({
          id: 'eskisehir-mahalle-labels',
          type: 'symbol',
          source: 'eskisehir-mahalle-source',
          minzoom: 11.2,
          maxzoom: 15.8,
          layout: {
            'text-field': ['get', 'name'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 10.5, 14, 13],
            'text-transform': 'uppercase',
            'text-letter-spacing': 0.08,
            'text-padding': 6,
          },
          paint: {
            'text-color': '#f8fafc',
            'text-halo-color': 'rgba(9, 13, 22, 0.85)',
            'text-halo-width': 1.8,
            'text-opacity': 0.85,
          },
        });
      }

      setStats((prev) => ({
        ...prev,
        tramSegments: estramTracks.features.length,
        tramStops: estramStops.features.length,
        osmPois: osmPois.features.length + ESKISEHIR_POIS.length,
      }));

      // 3. Porsuk River highlight ribbon
      if (porsukRiver.features.length > 0) {
        map.addSource('porsuk-source', { type: 'geojson', data: porsukRiver });
        map.addLayer({
          id: 'porsuk-glow',
          type: 'line',
          source: 'porsuk-source',
          paint: {
            'line-color': '#38bdf8',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 12],
            'line-opacity': 0.35,
            'line-blur': 3,
          },
        });
      }

      // 4. Realistic Eskişehir ESTRAM Tramway: Citywide overview (<14.2) -> Paved stone bed, iconic green rail curb & DUAL parallel metallic steel rails (>=14.0)!
      map.addSource('estram-tracks-source', { type: 'geojson', data: estramTracks });
      map.addLayer({
        id: 'estram-overview-glow',
        type: 'line',
        source: 'estram-tracks-source',
        maxzoom: 14.6,
        paint: {
          'line-color': '#ea6d10',
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.2, 14.5, 4.5],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 13.8, 0.9, 14.6, 0],
        },
      });
      map.addLayer({
        id: 'estram-ballast',
        type: 'line',
        source: 'estram-tracks-source',
        minzoom: 13.8,
        paint: {
          'line-color': '#2b5941', // Iconic Eskişehir green tramway fence/curb border
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 7.5, 16.5, 13.5, 18.5, 22],
          'line-opacity': 0.92,
        },
      });
      map.addLayer({
        id: 'estram-glow',
        type: 'line',
        source: 'estram-tracks-source',
        minzoom: 13.8,
        paint: {
          'line-color': '#5c6470', // Realistic stone/concrete tram trackbed slab (matches estram.jpg)
          'line-width': ['interpolate', ['linear'], ['zoom'], 14, 5.6, 16.5, 10.6, 18.5, 18],
          'line-opacity': 0.96,
        },
      });
      map.addLayer({
        id: 'estram-sleepers',
        type: 'line',
        source: 'estram-tracks-source',
        minzoom: 15.2,
        paint: {
          'line-color': '#3f4754',
          'line-width': ['interpolate', ['linear'], ['zoom'], 15.2, 3.2, 18, 7.5],
          'line-dasharray': [0.8, 2.2],
          'line-opacity': 0.55,
        },
      });
      // Dual parallel brushed-steel tram rails!
      map.addLayer({
        id: 'estram-rail-left',
        type: 'line',
        source: 'estram-tracks-source',
        minzoom: 14.4,
        paint: {
          'line-color': '#e2e8f0',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14.4, 0.9, 17.5, 1.8],
          'line-offset': ['interpolate', ['linear'], ['zoom'], 14.4, -1.2, 17.5, -2.8],
          'line-opacity': 0.92,
        },
      });
      map.addLayer({
        id: 'estram-rail-right',
        type: 'line',
        source: 'estram-tracks-source',
        minzoom: 14.4,
        paint: {
          'line-color': '#e2e8f0',
          'line-width': ['interpolate', ['linear'], ['zoom'], 14.4, 0.9, 17.5, 1.8],
          'line-offset': ['interpolate', ['linear'], ['zoom'], 14.4, 1.2, 17.5, 2.8],
          'line-opacity': 0.92,
        },
      });

      // 5. Real 75 ESTRAM Tramway Stops
      map.addSource('estram-stops-source', { type: 'geojson', data: estramStops });
      map.addLayer({
        id: 'estram-stops-circle',
        type: 'circle',
        source: 'estram-stops-source',
        minzoom: 13.2,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.2, 4, 17, 7.5],
          'circle-color': '#10b981',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
      map.addLayer({
        id: 'estram-stops-label',
        type: 'symbol',
        source: 'estram-stops-source',
        minzoom: 14.5,
        layout: {
          'text-field': ['concat', '🚋 ', ['get', 'name']],
          'text-size': 11,
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': '#a7f3d0',
          'text-halo-color': 'rgba(6, 15, 28, 0.92)',
          'text-halo-width': 1.6,
        },
      });

      // 6. TKGM Ada/Parsel Polygons around developer projects
      const parcelCollection: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: PROJECTS.map((p) => ({
          type: 'Feature',
          properties: { id: p.id, name: p.name, adaParsel: p.adaParsel, color: p.accentColor },
          geometry: { type: 'Polygon', coordinates: [p.parcelPolygon] },
        })),
      };
      map.addSource('parcels-source', { type: 'geojson', data: parcelCollection });
      map.addLayer({
        id: 'parcel-fill',
        type: 'fill',
        source: 'parcels-source',
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': 0.16,
        },
      });
      map.addLayer({
        id: 'parcel-outline',
        type: 'line',
        source: 'parcels-source',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.8,
          'line-dasharray': [2.5, 1.5],
        },
      });

      // 7. 5-Minute Walk Isochrone (400m) around selected project
      map.addSource('isochrone-source', {
        type: 'geojson',
        data: createCircleGeoJSON(selectedProject.coords, 420),
      });
      map.addLayer({
        id: 'iso-fill',
        type: 'fill',
        source: 'isochrone-source',
        paint: {
          'fill-color': '#f59e0b',
          'fill-opacity': 0.08,
        },
      });
      map.addLayer({
        id: 'iso-ring',
        type: 'line',
        source: 'isochrone-source',
        paint: {
          'line-color': '#fbbf24',
          'line-width': 1.8,
          'line-dasharray': [4, 3],
          'line-opacity': 0.72,
        },
      });

      // 8. Combined Curated + Real OSM POIs (Landmarks with real photos, Universities, Hospitals, Parks, EV Chargers)
      const combinedPois: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: [
          ...ESKISEHIR_POIS.map((p) => ({
            type: 'Feature' as const,
            properties: {
              id: p.id,
              name: p.name,
              category: p.category,
              detail: p.detail,
              photo: p.photo || '',
            },
            geometry: { type: 'Point' as const, coordinates: p.coords },
          })),
          ...osmPois.features,
        ],
      };

      map.addSource('pois-source', { type: 'geojson', data: combinedPois });

      // Dedicated live TKGM queried parcel highlight layer
      map.addSource('tkgm-query-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'tkgm-query-fill',
        type: 'fill',
        source: 'tkgm-query-source',
        paint: {
          'fill-color': '#06b6d4',
          'fill-opacity': 0.28,
        },
      });
      map.addLayer({
        id: 'tkgm-query-line',
        type: 'line',
        source: 'tkgm-query-source',
        paint: {
          'line-color': '#22d3ee',
          'line-width': 3.5,
        },
      });

      const addPoiGroup = (
        idPrefix: string,
        categories: string[],
        color: string,
        emoji: string
      ) => {
        map.addLayer({
          id: `poi-${idPrefix}-dot`,
          type: 'circle',
          source: 'pois-source',
          filter: ['in', ['get', 'category'], ['literal', categories]],
          minzoom: 12.2,
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 12.2, 5.5, 16, 8.5],
            'circle-color': color,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });
        map.addLayer({
          id: `poi-${idPrefix}-label`,
          type: 'symbol',
          source: 'pois-source',
          filter: ['in', ['get', 'category'], ['literal', categories]],
          minzoom: 12.5,
          layout: {
            'text-field': ['concat', emoji, ' ', ['get', 'name']],
            'text-size': 11.5,
            'text-offset': [0, 1.3],
            'text-anchor': 'top',
            'text-max-width': 14,
          },
          paint: {
            'text-color': '#f8fafc',
            'text-halo-color': 'rgba(9, 13, 22, 0.92)',
            'text-halo-width': 1.7,
          },
        });
      };

      addPoiGroup('landmarks', ['landmark', 'park'], '#38bdf8', '★');
      addPoiGroup('edu', ['edu_health'], '#f97316', '✚');
      addPoiGroup('ev', ['ev'], '#22c55e', '⚡');

      // Click popup with REAL PHOTOGRAPH for Eskişehir landmarks & ESTRAM stops
      const showPointPopup = (e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
        const feat = e.features?.[0];
        if (!feat || feat.geometry.type !== 'Point') return;
        const coords = feat.geometry.coordinates as [number, number];
        const name = String(feat.properties?.name || 'Nokta');
        const detail = String(feat.properties?.detail || 'ESTRAM Eskişehir Tramvay Durağı');
        const photo = String(feat.properties?.photo || '');
        const base = import.meta.env.BASE_URL;

        if (photo) {
          setActiveLandmarkCard({
            id: String(feat.properties?.id || name),
            name,
            category: 'landmark',
            coords,
            detail,
            photo,
          });
          map.flyTo({
            center: coords,
            zoom: Math.max(map.getZoom(), 16.6),
            pitch: 62,
            duration: 1100,
          });
          return;
        }

        const photoHtml = photo
          ? `<img src="${base}${photo}" alt="${name}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-bottom:8px" />`
          : '';
        new maplibregl.Popup({ offset: 14, closeButton: false })
          .setLngLat(coords)
          .setHTML(
            `${photoHtml}
             <div style="font-weight:700;font-size:13px;color:#fff">${name}</div>
             <div style="font-size:11px;color:#94a3b8;margin-top:2px">${detail}</div>`
          )
          .addTo(map);
      };

      ['estram-stops-circle', 'poi-landmarks-dot', 'poi-edu-dot', 'poi-ev-dot'].forEach((layerId) => {
        map.on('click', layerId, showPointPopup);
        map.on('mouseenter', layerId, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', layerId, () => {
          map.getCanvas().style.cursor = pickOnMapRef.current ? 'crosshair' : '';
        });
      });

      // 9. Add Three.js Custom 3D Layer (4 Architectural Projects + Sazova & OMM + 1-to-1 ESTRAM Trams + 77 3D Glass Stations + Catenary Poles + 6,578 Textured Buildings)
      const estramStopCoords: [number, number][] = estramStops.features
        .filter((f) => f.geometry.type === 'Point')
        .map((f) => (f.geometry as GeoJSON.Point).coordinates as [number, number]);
      const threeLayer = new EskisehirThreeLayer(animRoutes, estramStopCoords);
      threeLayerRef.current = threeLayer;
      map.addLayer(threeLayer);

      // Load 6,578 textured Eskişehir buildings + 2,097 realistic asphalt roads + 6,578 cadastral parcel boundaries asynchronously!
      const base = import.meta.env.BASE_URL;
      Promise.all([
        fetch(`${base}data/eskisehir_arch_buildings.json`).then((r) => (r.ok ? r.json() : null)),
        fetch(`${base}data/eskisehir_roads.geojson`).then((r) => (r.ok ? r.json() : null)),
        fetch(`${base}data/eskisehir_parcels.geojson`).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([cityData, roadsGeo, parcelsGeo]) => {
          if (!mapRef.current) return;
          const m = mapRef.current;

          // A. Render realistic urban asphalt roads, concrete sidewalks & white/yellow dashed lane markings
          try {
            if (roadsGeo?.features?.length && !m.getSource('eskisehir-roads-source')) {
              m.addSource('eskisehir-roads-source', { type: 'geojson', data: roadsGeo });
              const beforeTram = m.getLayer('estram-ballast') ? 'estram-ballast' : undefined;

              // Concrete sidewalk apron (major boulevards)
              m.addLayer(
                {
                  id: 'eskisehir-road-sidewalk-major',
                  type: 'line',
                  source: 'eskisehir-roads-source',
                  minzoom: 14.0,
                  filter: ['in', ['get', 'hw'], ['literal', ['primary', 'trunk', 'secondary', 'tertiary']]],
                  layout: { 'line-cap': 'round', 'line-join': 'round' },
                  paint: {
                    'line-color': '#aeb5bf',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 14, 10, 17, 28, 19, 50],
                    'line-opacity': 0.92,
                  },
                },
                beforeTram
              );
              // Concrete sidewalk apron (neighborhood streets)
              m.addLayer(
                {
                  id: 'eskisehir-road-sidewalk',
                  type: 'line',
                  source: 'eskisehir-roads-source',
                  minzoom: 14.2,
                  filter: ['!', ['in', ['get', 'hw'], ['literal', ['primary', 'trunk', 'secondary', 'tertiary']]]],
                  layout: { 'line-cap': 'round', 'line-join': 'round' },
                  paint: {
                    'line-color': '#b4bbc5',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 14.2, 6, 17, 16, 19, 30],
                    'line-opacity': 0.9,
                  },
                },
                beforeTram
              );
              // Dark charcoal urban asphalt (major boulevards)
              m.addLayer(
                {
                  id: 'eskisehir-road-asphalt-major',
                  type: 'line',
                  source: 'eskisehir-roads-source',
                  minzoom: 14.0,
                  filter: ['in', ['get', 'hw'], ['literal', ['primary', 'trunk', 'secondary', 'tertiary']]],
                  layout: { 'line-cap': 'round', 'line-join': 'round' },
                  paint: {
                    'line-color': '#2c323d',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 14, 7.5, 17, 22, 19, 40],
                    'line-opacity': 0.97,
                  },
                },
                beforeTram
              );
              // Dark charcoal urban asphalt (neighborhood streets)
              m.addLayer(
                {
                  id: 'eskisehir-road-asphalt',
                  type: 'line',
                  source: 'eskisehir-roads-source',
                  minzoom: 14.2,
                  filter: ['!', ['in', ['get', 'hw'], ['literal', ['primary', 'trunk', 'secondary', 'tertiary']]]],
                  layout: { 'line-cap': 'round', 'line-join': 'round' },
                  paint: {
                    'line-color': '#353c48',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 14.2, 4.2, 17, 12, 19, 23],
                    'line-opacity': 0.95,
                  },
                },
                beforeTram
              );
              // Crisp dashed white/yellow lane centerlines on boulevards & avenues
              m.addLayer(
                {
                  id: 'eskisehir-road-markings',
                  type: 'line',
                  source: 'eskisehir-roads-source',
                  minzoom: 15.0,
                  filter: ['in', ['get', 'hw'], ['literal', ['primary', 'trunk', 'secondary', 'tertiary']]],
                  paint: {
                    'line-color': '#f1f5f9',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.9, 18, 1.8],
                    'line-dasharray': [3, 3.5],
                    'line-opacity': 0.85,
                  },
                },
                beforeTram
              );
            }
          } catch (err) {
            console.warn('Road layer init skipped:', err);
          }

          // B. Render all 6,578 urban cadastral parcel boundaries (Ada/Parsel grid across all 5 hubs!)
          try {
            if (parcelsGeo?.features?.length && !m.getSource('eskisehir-all-parcels-source')) {
              m.addSource('eskisehir-all-parcels-source', { type: 'geojson', data: parcelsGeo });
              const beforeRoads = m.getLayer('eskisehir-road-sidewalk-major')
                ? 'eskisehir-road-sidewalk-major'
                : m.getLayer('estram-ballast')
                  ? 'estram-ballast'
                  : undefined;
              m.addLayer(
                {
                  id: 'parcel-grid-all',
                  type: 'line',
                  source: 'eskisehir-all-parcels-source',
                  minzoom: 14.8,
                  paint: {
                    'line-color': '#f59e0b',
                    'line-width': ['interpolate', ['linear'], ['zoom'], 14.8, 0.7, 17.5, 1.4],
                    'line-dasharray': [2.5, 2],
                    'line-opacity': 0.52,
                  },
                },
                beforeRoads
              );
            }
          } catch (err) {
            console.warn('Parcel grid init skipped:', err);
          }

          // C. Mount 6,578 textured terracotta-roofed 3D buildings & hide overlapping gray boxes
          try {
            if (cityData && threeLayerRef.current) {
              const { buildings } = threeLayerRef.current.setTexturedCityData(cityData);
              setStats((prev) => ({ ...prev, texturedBuildings: buildings }));

              const hubs: [number, number, number][] = cityData.hubs || [
                [30.4842, 39.7888, 480],
                [30.5094, 39.7819, 540],
                [30.5210, 39.7765, 460],
                [30.4562, 39.7745, 520],
                [30.5685, 39.7495, 520],
              ];
              const multiPoly: GeoJSON.Feature<GeoJSON.MultiPolygon> = {
                type: 'Feature',
                properties: {},
                geometry: {
                  type: 'MultiPolygon',
                  coordinates: hubs.map(([lng, lat, r]) => [
                    createCircleGeoJSON([lng, lat], r, 24).geometry.coordinates[0],
                  ]),
                },
              };

              const curLayers = m.getStyle().layers || [];
              for (const l of curLayers) {
                if (l.type === 'fill-extrusion') {
                  try {
                    const existingFilter = m.getFilter(l.id);
                    const excludeExpr = ['!', ['within', multiPoly]];
                    const nextFilter = existingFilter
                      ? ['all', existingFilter, excludeExpr]
                      : excludeExpr;
                    m.setFilter(l.id, nextFilter as maplibregl.FilterSpecification);
                  } catch {
                    // Fallback
                  }
                }
              }
            }
          } catch (err) {
            console.warn('Textured city init skipped:', err);
          }
        })
        .catch(() => {
          // Non-fatal fallback
        });

      // 10. Floating interactive project badges anchored to each parcel
      PROJECTS.forEach((proj) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'group relative flex flex-col items-center cursor-pointer focus:outline-none';
        el.innerHTML = `
          <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0b1222]/92 border border-white/20 shadow-2xl backdrop-blur-md transition-transform group-hover:scale-105">
            <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${proj.accentColor};box-shadow:0 0 10px ${proj.accentColor}"></span>
            <div class="text-left leading-tight">
              <div class="text-[11px] font-bold text-white whitespace-nowrap">${proj.name}</div>
              <div class="text-[10px] text-amber-300 font-semibold whitespace-nowrap">${formatTRY(proj.startPrice)} · ${proj.availableUnits} Açık</div>
            </div>
          </div>
          <div class="w-0.5 h-5" style="background:linear-gradient(to bottom, ${proj.accentColor}, transparent)"></div>
        `;
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          hasInteractedProjectRef.current = true;
          onSelectProject(proj);
          map.flyTo({
            center: proj.coords,
            zoom: proj.camera.zoom,
            pitch: proj.camera.pitch,
            bearing: proj.camera.bearing,
            duration: 1450,
            essential: true,
          });
        });

        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -74] })
          .setLngLat(proj.coords)
          .addTo(map);
        projectMarkersRef.current.set(proj.id, marker);
      });

      // Click-to-place custom .glb model OR pick TKGM Ada/Parsel anywhere on Eskişehir map
      map.on('click', (ev) => {
        const clickedCoords: [number, number] = [
          Number(ev.lngLat.lng.toFixed(6)),
          Number(ev.lngLat.lat.toFixed(6)),
        ];

        if (tkgmPickModeRef.current) {
          setTkgmPickMode(false);
          map.getCanvas().style.cursor = '';
          runTkgmLookup(clickedCoords);
          return;
        }

        if (!pickOnMapRef.current) return;
        setPickOnMap(false);
        map.getCanvas().style.cursor = '';
        if (glbConfigRef.current) {
          const updated = { ...glbConfigRef.current, coords: clickedCoords };
          setGlbConfig(updated);
          threeLayerRef.current?.updateCustomGlbTransform(updated);
        }
      });

      // Apply default Architectural 3D look
      applyMapStyleTheme(map, 'architectural');
      setMapReady(true);
    });

    return () => {
      if (orbitRafRef.current) cancelAnimationFrame(orbitRafRef.current);
      projectMarkersRef.current.forEach((m) => m.remove());
      projectMarkersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to a real-photo Eskişehir Landmark when tapped in sidebar
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusLandmark) return;
    setIsOrbiting(false);
    setActiveLandmarkCard(focusLandmark);
    map.flyTo({
      center: focusLandmark.coords,
      zoom: 17.2,
      pitch: 62,
      bearing: -18,
      duration: 1350,
      essential: true,
    });
  }, [focusLandmark, mapReady]);

  // TKGM Ada/Parsel Sorgulama Servisi (attempts live TKGM CBS API, gracefully falls back to local Eskişehir parcel simulation + official TKGM deep link)
  const runTkgmLookup = async (
    coords: [number, number],
    manualOverride?: { ilce: string; ada: string; parsel: string }
  ) => {
    setTkgmLoading(true);
    const [lng, lat] = coords;
    const isOdunpazari = lat < 39.772;
    const defaultIlce = manualOverride?.ilce || (isOdunpazari ? 'Odunpazarı' : 'Tepebaşı');
    const matchedProj = PROJECTS.find(
      (p) => Math.hypot(p.coords[0] - lng, p.coords[1] - lat) < 0.0025
    );

    const adaSeed = Math.abs(Math.round(lng * 10000 + lat * 1000)) % 9000 + 11000;
    const parselSeed = (Math.abs(Math.round(lat * 100000)) % 28) + 1;

    let result: TkgmParcelResult = {
      il: 'Eskişehir',
      ilce: defaultIlce,
      mahalle: matchedProj
        ? matchedProj.districtShort + ' Mah.'
        : lng < 30.47
          ? 'Söğütönü Mah.'
          : lng < 30.495
            ? 'Batıkent / Uluönder Mah.'
            : lat < 39.76
              ? 'Vadişehir / Odunpazarı Mah.'
              : 'Hoşnudiye / Bağlar Mah.',
      ada: manualOverride?.ada || (matchedProj ? matchedProj.adaParsel.match(/Ada\s+(\d+)/)?.[1] || String(adaSeed) : String(adaSeed)),
      parsel: manualOverride?.parsel || (matchedProj ? matchedProj.adaParsel.match(/Parsel\s+(\d+)/)?.[1] || String(parselSeed) : String(parselSeed)),
      alanM2: matchedProj ? 2480 : 620 + ((adaSeed * 17) % 1850),
      nitelik: matchedProj ? 'Arsa · Konut + Ticaret Alanı' : 'Arsa · Gelişme Konut Alanı',
      imar: isOdunpazari ? 'Ayrık Nizam · Emsal 1.60 · 6 Kat' : 'Ayrık Nizam · Emsal 1.80 · 5-7 Kat',
      coords,
      source: 'tkgm-demo',
    };

    let parcelGeom: GeoJSON.Polygon = createCircleGeoJSON(coords, 28, 4).geometry;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      const resp = await fetch(
        `https://cbsapi.tkgm.gov.tr/megsiswebapi.v3/api/parsel/${lat}/${lng}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (resp.ok) {
        const gj = await resp.json();
        if (gj?.properties) {
          result = {
            il: gj.properties.ilAd || 'Eskişehir',
            ilce: gj.properties.ilceAd || defaultIlce,
            mahalle: gj.properties.mahalleAd || result.mahalle,
            ada: String(gj.properties.adaNo || result.ada),
            parsel: String(gj.properties.parselNo || result.parsel),
            alanM2: Math.round(Number(gj.properties.alan) || result.alanM2),
            nitelik: gj.properties.nitelik || result.nitelik,
            imar: result.imar,
            coords,
            source: 'canli',
          };
          if (gj.geometry?.type === 'Polygon') {
            parcelGeom = gj.geometry;
          }
        }
      }
    } catch {
      // Browser CORS on TKGM API -> seamless Eskişehir cadastral preview + official TKGM portal link
    }

    setTkgmResult(result);
    setTkgmAda(result.ada);
    setTkgmParsel(result.parsel);
    setTkgmDistrict(result.ilce);

    const src = mapRef.current?.getSource('tkgm-query-source') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: {}, geometry: parcelGeom }],
    });

    mapRef.current?.flyTo({
      center: coords,
      zoom: 17.6,
      pitch: 58,
      duration: 1100,
    });
    setTkgmLoading(false);
  };

  // Pause 3D WebGL repaint loop whenever Layer 2 or Layer 3 is active (zero background GPU burn)
  useEffect(() => {
    threeLayerRef.current?.setPaused(!active);
    if (!active) {
      setIsOrbiting(false);
    }
  }, [active]);

  // Fly smoothly to newly selected project (skip initial full-city boot so user sees ALL of Eskişehir first!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    threeLayerRef.current?.setSelectedProject(selectedProject.id);

    const isoSrc = map.getSource('isochrone-source') as maplibregl.GeoJSONSource | undefined;
    isoSrc?.setData(createCircleGeoJSON(selectedProject.coords, 420));

    const projectChanged = prevProjectIdRef.current !== selectedProject.id;
    prevProjectIdRef.current = selectedProject.id;

    if (!projectChanged && !hasInteractedProjectRef.current) {
      return;
    }

    hasInteractedProjectRef.current = true;
    setIsOrbiting(false);
    map.flyTo({
      center: selectedProject.coords,
      zoom: selectedProject.camera.zoom,
      pitch: streetAngle ? 73 : selectedProject.camera.pitch,
      bearing: selectedProject.camera.bearing,
      duration: 1500,
      essential: true,
    });
  }, [selectedProject, mapReady, streetAngle]);

  // Sync map theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    applyMapStyleTheme(map, theme);
  }, [theme, mapReady, applyMapStyleTheme]);

  // Sync sun hour to Three.js directional sunlight
  useEffect(() => {
    threeLayerRef.current?.setSunHour(sunHour);
  }, [sunHour]);

  // Sync overlay layer visibility toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const setVis = (ids: string[], visible: boolean) => {
      ids.forEach((id) => {
        if (map.getLayer(id)) {
          map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
        }
      });
    };

    setVis(['parcel-fill', 'parcel-outline', 'parcel-grid-all'], overlays.parcels);
    setVis(
      [
        'estram-overview-glow',
        'estram-ballast',
        'estram-glow',
        'estram-sleepers',
        'estram-rail-left',
        'estram-rail-right',
        'estram-stops-circle',
        'estram-stops-label',
      ],
      overlays.tram
    );
    setVis(['poi-landmarks-dot', 'poi-landmarks-label'], overlays.landmarks);
    setVis(['poi-edu-dot', 'poi-edu-label'], overlays.eduHealth);
    setVis(['poi-ev-dot', 'poi-ev-label'], overlays.ev);
    setVis(['iso-fill', 'iso-ring'], overlays.isochrone);
    threeLayerRef.current?.setTramsVisible(overlays.trams3d && overlays.tram);
  }, [overlays, mapReady]);

  // 360° Orbit animation around the current project
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isOrbiting) {
      if (orbitRafRef.current) cancelAnimationFrame(orbitRafRef.current);
      return;
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      map.rotateTo((map.getBearing() + dt * 16) % 360, { duration: 0 });
      orbitRafRef.current = requestAnimationFrame(tick);
    };
    orbitRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (orbitRafRef.current) cancelAnimationFrame(orbitRafRef.current);
    };
  }, [isOrbiting]);

  // Third-person 3D Character Walking loop + W/A/S/D keyboard support
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !walkMode) {
      if (walkRafRef.current) cancelAnimationFrame(walkRafRef.current);
      threeLayerRef.current?.updateWalkerPose(false, walkerCoordsRef.current, walkerBearingRef.current, false, false);
      return;
    }

    // Spawn character cleanly in front of current camera / project street
    const center = map.getCenter();
    const startCoords: [number, number] =
      map.getZoom() >= 15.5
        ? [center.lng, center.lat]
        : [selectedProject.coords[0] + 0.00038, selectedProject.coords[1] - 0.00028];
    walkerCoordsRef.current = startCoords;
    walkerBearingRef.current = map.getBearing();

    setIsOrbiting(false);
    threeLayerRef.current?.updateWalkerPose(true, startCoords, walkerBearingRef.current, false, false);
    map.easeTo({
      center: startCoords,
      zoom: 18.65,
      pitch: 74,
      bearing: walkerBearingRef.current,
      duration: 900,
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') { walkInputRef.current.forward = true; e.preventDefault(); }
      if (k === 's' || e.key === 'ArrowDown') { walkInputRef.current.backward = true; e.preventDefault(); }
      if (k === 'a' || e.key === 'ArrowLeft') { walkInputRef.current.turnLeft = true; e.preventDefault(); }
      if (k === 'd' || e.key === 'ArrowRight') { walkInputRef.current.turnRight = true; e.preventDefault(); }
      if (e.key === 'Shift') setWalkRunning(true);
      if (e.key === 'Escape') setWalkMode(false);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') walkInputRef.current.forward = false;
      if (k === 's' || e.key === 'ArrowDown') walkInputRef.current.backward = false;
      if (k === 'a' || e.key === 'ArrowLeft') walkInputRef.current.turnLeft = false;
      if (k === 'd' || e.key === 'ArrowRight') walkInputRef.current.turnRight = false;
      if (e.key === 'Shift') setWalkRunning(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;

      const inp = walkInputRef.current;
      const running = walkRunningRef.current;
      let changed = false;

      if (inp.turnLeft) {
        walkerBearingRef.current = (walkerBearingRef.current - dt * 88 + 360) % 360;
        changed = true;
      }
      if (inp.turnRight) {
        walkerBearingRef.current = (walkerBearingRef.current + dt * 88) % 360;
        changed = true;
      }

      const moveDir = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0);
      const isMoving = moveDir !== 0;

      if (isMoving) {
        const speedMps = running ? 22 : 11; // crisp urban exploration stride
        const rad = (walkerBearingRef.current * Math.PI) / 180;
        const dxMeters = Math.sin(rad) * speedMps * dt * moveDir;
        const dyMeters = Math.cos(rad) * speedMps * dt * moveDir;
        const [lng, lat] = walkerCoordsRef.current;
        const mPerDegLat = 111320;
        const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);
        walkerCoordsRef.current = [lng + dxMeters / mPerDegLng, lat + dyMeters / mPerDegLat];
        changed = true;
      }

      const faceHeading =
        moveDir < 0 ? (walkerBearingRef.current + 180) % 360 : walkerBearingRef.current;

      threeLayerRef.current?.updateWalkerPose(
        true,
        walkerCoordsRef.current,
        faceHeading,
        isMoving,
        running
      );

      if (changed) {
        map.jumpTo({
          center: walkerCoordsRef.current,
          bearing: walkerBearingRef.current,
          pitch: 74,
          zoom: Math.max(18.2, map.getZoom()),
        });
      }

      walkRafRef.current = requestAnimationFrame(step);
    };

    walkRafRef.current = requestAnimationFrame(step);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (walkRafRef.current) cancelAnimationFrame(walkRafRef.current);
      walkInputRef.current = { forward: false, backward: false, turnLeft: false, turnRight: false };
      threeLayerRef.current?.updateWalkerPose(false, walkerCoordsRef.current, walkerBearingRef.current, false, false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walkMode, mapReady]);

  const handleDistrictJump = (presetId: string) => {
    const preset = DISTRICT_PRESETS.find((d) => d.id === presetId);
    if (!preset || !mapRef.current) return;
    setActiveDistrict(presetId);
    setIsOrbiting(false);

    if (presetId === 'city') {
      mapRef.current.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: 1400,
      });
      return;
    }

    hasInteractedProjectRef.current = true;
    const matchingProject = PROJECTS.find((p) =>
      p.districtShort.toLowerCase().includes(preset.label.split(' ')[0].toLowerCase().slice(0, 4))
    );
    if (matchingProject) {
      onSelectProject(matchingProject);
      mapRef.current.flyTo({
        center: matchingProject.coords,
        zoom: matchingProject.camera.zoom,
        pitch: matchingProject.camera.pitch,
        bearing: matchingProject.camera.bearing,
        duration: 1400,
      });
    } else {
      mapRef.current.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: 1400,
      });
    }
  };

  const handleGlbFile = async (file: File) => {
    setGlbError(null);
    setGlbLoading(true);
    try {
      const url = URL.createObjectURL(file);
      const center = mapRef.current?.getCenter();
      const targetCoords: [number, number] = center
        ? [Number(center.lng.toFixed(6)), Number(center.lat.toFixed(6))]
        : selectedProject.coords;

      const nextCfg: CustomGlbConfig = {
        url,
        fileName: file.name,
        coords: targetCoords,
        scale: 1,
        rotationDeg: 0,
        elevation: 0,
      };
      await threeLayerRef.current?.loadCustomGlb(nextCfg);
      setGlbConfig(nextCfg);
      mapRef.current?.flyTo({
        center: targetCoords,
        zoom: 17.8,
        pitch: 64,
        duration: 900,
      });
    } catch {
      setGlbError('Model yüklenemedi. Lütfen geçerli bir .glb veya .gltf dosyası seçin.');
    } finally {
      setGlbLoading(false);
    }
  };

  const updateGlbField = <K extends keyof CustomGlbConfig>(key: K, val: CustomGlbConfig[K]) => {
    if (!glbConfig) return;
    const next = { ...glbConfig, [key]: val };
    setGlbConfig(next);
    threeLayerRef.current?.updateCustomGlbTransform(next);
  };

  return (
    <div className="relative w-full h-full bg-[#090d16] overflow-hidden select-none">
      {/* Live WebGL 3D Eskişehir Map Container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Subtle Loading Overlay while Vector Style + OSM Data Hydrates */}
      {!mapReady && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#090d16]/90 backdrop-blur-md">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center mb-3 animate-pulse">
            <Building2 className="w-6 h-6 text-amber-400" />
          </div>
          <div className="text-sm font-semibold text-white">Eskişehir 3D Şehir & ESTRAM Yükleniyor...</div>
          <div className="text-xs text-slate-400 mt-1">Gerçek 3D binalar, tramvay rayları ve mimari projeler hazırlanıyor</div>
        </div>
      )}

      {/* TOP LEFT: District Quick-Jump Bar + Live Network Stats */}
      <div className="absolute top-3 left-3 right-14 sm:right-auto z-20 flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto bg-[#0b1222]/86 backdrop-blur-md border border-white/12 rounded-xl p-1 shadow-xl">
          {DISTRICT_PRESETS.map((d) => (
            <button
              key={d.id}
              onClick={() => handleDistrictJump(d.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeDistrict === d.id
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        {/* Live Telemetry Badge (Desktop) */}
        <div className="hidden md:flex items-center gap-3 w-fit pointer-events-auto bg-[#0b1222]/82 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 text-[11px] text-slate-300 shadow-lg">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <strong className="text-white">Canlı 3D Eskişehir</strong>
            <span className="text-slate-400">
              · {stats.texturedBuildings > 0 ? `${stats.texturedBuildings.toLocaleString('tr-TR')} Dokulu Bina · ` : ''}
              {stats.tramStops || 77} ESTRAM Durağı
            </span>
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-amber-300 font-medium">
            {selectedProject.coords[1].toFixed(4)}° K, {selectedProject.coords[0].toFixed(4)}° D
          </span>
        </div>
      </div>

      {/* TOP RIGHT: Map Mode Switcher (Mimari 3D / Uydu Hibrit / Gece) + Camera Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
        {/* Theme switcher */}
        <div className="hidden sm:flex items-center gap-1 bg-[#0b1222]/88 backdrop-blur-md border border-white/12 rounded-xl p-1 shadow-xl">
          <button
            onClick={() => setTheme('architectural')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              theme === 'architectural'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
            title="Mimari 3D Şehir Görünümü"
          >
            <Sun className="w-3.5 h-3.5" />
            Mimari 3D
          </button>
          <button
            onClick={() => setTheme('satellite')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              theme === 'satellite'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
            title="Gerçek Uydu + 3D Bina Hibrit"
          >
            <Satellite className="w-3.5 h-3.5" />
            Uydu Hibrit
          </button>
          <button
            onClick={() => setTheme('night')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              theme === 'night'
                ? 'bg-indigo-500 text-white'
                : 'text-slate-300 hover:bg-white/10'
            }`}
            title="Gece Işıklandırmalı 3D Eskişehir"
          >
            <Moon className="w-3.5 h-3.5" />
            Gece
          </button>
        </div>

        {/* Vertical Camera Control Rail */}
        <div className="flex flex-col gap-1.5 bg-[#0b1222]/88 backdrop-blur-md border border-white/12 rounded-xl p-1.5 shadow-xl">
          {/* Mobile compact theme cycle */}
          <button
            onClick={() =>
              setTheme((prev) =>
                prev === 'architectural' ? 'satellite' : prev === 'satellite' ? 'night' : 'architectural'
              )
            }
            className="sm:hidden w-8 h-8 rounded-lg flex items-center justify-center text-amber-400 hover:bg-white/10 cursor-pointer"
            title="Görünüm Modunu Değiştir"
          >
            {theme === 'night' ? <Moon className="w-4 h-4" /> : theme === 'satellite' ? <Satellite className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            onClick={() => mapRef.current?.zoomIn({ duration: 300 })}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
            title="Yakınlaş"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut({ duration: 300 })}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
            title="Uzaklaş"
          >
            <Minus className="w-4 h-4" />
          </button>
          <div className="h-px bg-white/10 my-0.5" />
          <button
            onClick={() => setIsOrbiting((v) => !v)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              isOrbiting ? 'bg-amber-500 text-slate-950' : 'text-slate-200 hover:bg-white/10'
            }`}
            title="360° Yörünge Turu (Binanın Etrafında Dön)"
          >
            <RotateCw className={`w-4 h-4 ${isOrbiting ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => {
              const next = !streetAngle;
              setStreetAngle(next);
              mapRef.current?.easeTo({
                pitch: next ? 73 : 60,
                zoom: next ? 18.1 : selectedProject.camera.zoom,
                duration: 700,
              });
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              streetAngle ? 'bg-emerald-500 text-slate-950' : 'text-slate-200 hover:bg-white/10'
            }`}
            title="Sokak / Göz Hizası Açısı"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setIsOrbiting(false);
              mapRef.current?.easeTo({ bearing: 0, pitch: 58, duration: 600 });
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-200 hover:bg-white/10 cursor-pointer"
            title="Kuzeye Hizala"
          >
            <Compass className="w-4 h-4" />
          </button>
          <div className="h-px bg-white/10 my-0.5" />
          <button
            onClick={() => {
              const center = mapRef.current?.getCenter();
              const refCoords: [number, number] = center
                ? [center.lng, center.lat]
                : selectedProject.coords;
              const tramCoords = threeLayerRef.current?.getNearestTramCoords(refCoords);
              if (tramCoords && mapRef.current) {
                setIsOrbiting(false);
                mapRef.current.flyTo({
                  center: tramCoords,
                  zoom: 18.2,
                  pitch: 66,
                  duration: 1100,
                });
              }
            }}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
            title="En Yakın Canlı 3D ESTRAM Tramvayına Uç"
          >
            <TrainFront className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWalkMode((v) => !v)}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              walkMode
                ? 'bg-sky-400 text-slate-950 shadow-lg shadow-sky-400/40'
                : 'text-sky-300 hover:bg-sky-500/20'
            }`}
            title="Kendi 3D Karakterinle Sokakta Yürü (W/A/S/D veya Dokunmatik)"
          >
            <Footprints className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setTkgmOpen((v) => !v);
              setGlbOpen(false);
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              tkgmOpen || tkgmResult
                ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/30'
                : 'text-cyan-300 hover:bg-cyan-500/20'
            }`}
            title="TKGM Ada / Parsel Sorgulama Servisi"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setGlbOpen((v) => !v);
              setTkgmOpen(false);
            }}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              glbOpen || glbConfig
                ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/30'
                : 'text-violet-300 hover:bg-violet-500/20'
            }`}
            title="Revit / 3ds Max (.glb) Bina Yükle & Parsele Oturt"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* REAL-PHOTO LANDMARK CARD (OMM, Sazova, Porsuk, Odunpazarı, YHT, Anadolu Üni) */}
      {activeLandmarkCard && activeLandmarkCard.photo && (
        <div className="absolute bottom-16 left-3 z-30 w-[290px] sm:w-[320px] rounded-2xl overflow-hidden bg-[#0b1222]/96 border border-sky-400/35 shadow-2xl backdrop-blur-xl">
          <div className="relative h-40 w-full bg-slate-900">
            <img
              src={`${import.meta.env.BASE_URL}${activeLandmarkCard.photo}`}
              alt={activeLandmarkCard.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1222] via-transparent to-transparent" />
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/65 border border-white/15 text-[10px] font-bold text-sky-300 backdrop-blur-md">
              <Camera className="w-3 h-3" />
              Gerçek Fotoğraf · Simge Yapı
            </span>
            <button
              onClick={() => setActiveLandmarkCard(null)}
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3.5">
            <h4 className="text-sm font-extrabold text-white leading-snug">
              {activeLandmarkCard.name}
            </h4>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              {activeLandmarkCard.detail}
            </p>
            <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
              <span>
                {activeLandmarkCard.coords[1].toFixed(4)}° K, {activeLandmarkCard.coords[0].toFixed(4)}° D
              </span>
              <span className="text-emerald-400 font-semibold">3D Haritada İşaretli</span>
            </div>
          </div>
        </div>
      )}

      {/* TKGM ADA / PARSEL SORGULAMA SERVİSİ PANELİ */}
      {tkgmOpen && (
        <div className="absolute top-16 right-14 z-30 w-[300px] sm:w-[330px] bg-[#0b1222]/96 backdrop-blur-xl border border-cyan-400/35 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center">
                <Search className="w-3.5 h-3.5 text-cyan-300" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">TKGM Ada / Parsel Servisi</h4>
                <p className="text-[10px] text-slate-400">Haritaya tıkla veya Ada/Parsel gir</p>
              </div>
            </div>
            <button
              onClick={() => {
                setTkgmOpen(false);
                setTkgmPickMode(false);
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => {
              const next = !tkgmPickMode;
              setTkgmPickMode(next);
              if (mapRef.current) {
                mapRef.current.getCanvas().style.cursor = next ? 'crosshair' : '';
              }
            }}
            className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              tkgmPickMode
                ? 'bg-cyan-400 text-slate-950'
                : 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {tkgmPickMode ? 'Haritada Herhangi Bir Parsele Tıklayın...' : 'Haritadan Nokta Seçerek Sorgula'}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const matched = PROJECTS.find((p) => p.adaParsel.includes(tkgmAda));
              const targetCoords: [number, number] = matched
                ? matched.coords
                : tkgmDistrict === 'Odunpazarı'
                  ? [30.5685, 39.7495]
                  : [30.4842, 39.7888];
              runTkgmLookup(targetCoords, { ilce: tkgmDistrict, ada: tkgmAda, parsel: tkgmParsel });
            }}
            className="mt-2.5 grid grid-cols-3 gap-1.5"
          >
            <select
              value={tkgmDistrict}
              onChange={(e) => setTkgmDistrict(e.target.value)}
              className="col-span-3 px-2.5 py-1.5 rounded-lg bg-[#090d16] border border-white/12 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="Tepebaşı">Eskişehir · Tepebaşı</option>
              <option value="Odunpazarı">Eskişehir · Odunpazarı</option>
            </select>
            <input
              value={tkgmAda}
              onChange={(e) => setTkgmAda(e.target.value)}
              placeholder="Ada"
              className="px-2.5 py-1.5 rounded-lg bg-[#090d16] border border-white/12 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <input
              value={tkgmParsel}
              onChange={(e) => setTkgmParsel(e.target.value)}
              placeholder="Parsel"
              className="px-2.5 py-1.5 rounded-lg bg-[#090d16] border border-white/12 text-xs text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={tkgmLoading}
              className="py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {tkgmLoading ? '...' : 'Sorgula'}
            </button>
          </form>

          {tkgmResult && (
            <div className="mt-3 rounded-xl bg-[#090d16] border border-cyan-400/25 p-3 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-300">
                  {tkgmResult.ilce} · {tkgmResult.mahalle}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 text-[9px] font-bold">
                  {tkgmResult.source === 'canli' ? 'CANLI TKGM' : 'TKGM ÖNİZLEME'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 text-slate-300">
                <div>Ada / Parsel: <strong className="text-white">{tkgmResult.ada} / {tkgmResult.parsel}</strong></div>
                <div>Tapu Alanı: <strong className="text-white">{tkgmResult.alanM2.toLocaleString('tr-TR')} m²</strong></div>
                <div className="col-span-2">Nitelik: <strong className="text-white">{tkgmResult.nitelik}</strong></div>
                <div className="col-span-2">İmar: <strong className="text-emerald-300">{tkgmResult.imar}</strong></div>
              </div>
              <a
                href={`https://parselsorgu.tkgm.gov.tr/#ara/cografi/${tkgmResult.coords[1]}/${tkgmResult.coords[0]}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 w-full py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ExternalLink className="w-3 h-3 text-cyan-300" />
                <span>Resmi TKGM Parsel Sorgu’da Aç</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* REVIT / 3DS MAX LIVE .GLB IMPORTER PANEL */}
      {glbOpen && (
        <div className="absolute top-16 right-14 z-30 w-[300px] sm:w-[320px] bg-[#0b1222]/95 backdrop-blur-xl border border-violet-400/30 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-400/40 flex items-center justify-center">
                <Upload className="w-3.5 h-3.5 text-violet-300" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Revit / 3ds Max (.glb) Test</h4>
                <p className="text-[10px] text-slate-400">Kendi 3D binanı haritada parsele oturt</p>
              </div>
            </div>
            <button
              onClick={() => {
                setGlbOpen(false);
                setPickOnMap(false);
              }}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="mt-2 flex flex-col items-center justify-center border border-dashed border-violet-400/40 hover:border-violet-400 bg-violet-500/5 hover:bg-violet-500/10 rounded-xl p-3 cursor-pointer transition">
            <span className="text-xs font-semibold text-violet-200">
              {glbLoading ? '3D Model Yükleniyor...' : glbConfig ? `✓ ${glbConfig.fileName}` : '.GLB / .GLTF Dosyası Seç'}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">
              3ds Max / Revit / Blender export anında yerleşir
            </span>
            <input
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleGlbFile(file);
              }}
            />
          </label>

          {glbError && <div className="mt-2 text-[11px] text-rose-400">{glbError}</div>}

          {glbConfig && (
            <div className="mt-3 space-y-2.5 text-xs">
              <button
                onClick={() => {
                  const next = !pickOnMap;
                  setPickOnMap(next);
                  if (mapRef.current) {
                    mapRef.current.getCanvas().style.cursor = next ? 'crosshair' : '';
                  }
                }}
                className={`w-full py-1.5 px-2.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  pickOnMap
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/15'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {pickOnMap ? 'Haritada Yeni Parsel Noktasına Tıkla...' : 'Haritada Tıklayarak Konum Değiştir'}
              </button>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Ölçek (Scale)</span>
                  <span className="text-violet-300 font-semibold">{glbConfig.scale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={3}
                  step={0.05}
                  value={glbConfig.scale}
                  onChange={(e) => updateGlbField('scale', Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Cephe Açısı (Döndür)</span>
                  <span className="text-violet-300 font-semibold">{glbConfig.rotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={glbConfig.rotationDeg}
                  onChange={(e) => updateGlbField('rotationDeg', Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                <span>
                  Konum: {glbConfig.coords[1].toFixed(5)}, {glbConfig.coords[0].toFixed(5)}
                </span>
                <button
                  onClick={() => {
                    threeLayerRef.current?.clearCustomGlb();
                    setGlbConfig(null);
                  }}
                  className="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                >
                  Kaldır
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* BOTTOM BAR: Overlay Layer Toggles + Sun Angle + Enter Photorealistic Building CTA */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-end justify-between gap-2 pointer-events-none">
        {/* Layer Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto bg-[#0b1222]/88 backdrop-blur-md border border-white/12 rounded-xl p-1.5 shadow-xl max-w-full">
          <button
            onClick={() => onToggleOverlay('parcels')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer flex items-center gap-1 ${
              overlays.parcels
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Layers className="w-3 h-3" />
            Ada/Parsel
          </button>
          <button
            onClick={() => onToggleOverlay('tram')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer flex items-center gap-1 ${
              overlays.tram
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <TrainFront className="w-3 h-3" />
            ESTRAM
          </button>
          <button
            onClick={() => onToggleOverlay('landmarks')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              overlays.landmarks
                ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                : 'text-slate-400 hover:bg-white/10'
            }`}
          >
            Simge & Park
          </button>
          <button
            onClick={() => onToggleOverlay('eduHealth')}
            className={`hidden sm:inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              overlays.eduHealth
                ? 'bg-orange-500/25 text-orange-300 border border-orange-400/40'
                : 'text-slate-400 hover:bg-white/10'
            }`}
          >
            Üni / Hastane
          </button>
          <button
            onClick={() => onToggleOverlay('ev')}
            className={`hidden md:inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              overlays.ev
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'text-slate-400 hover:bg-white/10'
            }`}
          >
            ⚡ EV Şarj
          </button>
          <button
            onClick={() => onToggleOverlay('isochrone')}
            className={`hidden lg:inline-flex px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              overlays.isochrone
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                : 'text-slate-400 hover:bg-white/10'
            }`}
          >
            5 Dk Yürüme
          </button>

          {/* Compact Sun Direction Slider on Desktop */}
          <div className="hidden xl:flex items-center gap-2 pl-2 ml-1 border-l border-white/10">
            <SlidersHorizontal className="w-3 h-3 text-amber-400" />
            <span className="text-[10px] text-slate-300 font-medium whitespace-nowrap">
              Güneş {String(Math.floor(sunHour)).padStart(2, '0')}:00
            </span>
            <input
              type="range"
              min={7}
              max={20}
              step={0.5}
              value={sunHour}
              onChange={(e) => setSunHour(Number(e.target.value))}
              className="w-20 studio-slider"
            />
          </div>
        </div>

        {/* Right-side Quick CTAs: Walk with 3D Character + Enter Photorealistic Layer 2 */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => setWalkMode((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold text-xs shadow-xl transition cursor-pointer ${
              walkMode
                ? 'bg-sky-400 text-slate-950 shadow-sky-400/30'
                : 'bg-[#0b1222]/90 hover:bg-[#0b1222] text-sky-300 border border-sky-400/40 backdrop-blur-md'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            <span>{walkMode ? 'Yürüyüşten Çık' : 'Sokakta Yürü'}</span>
          </button>

          <button
            onClick={() => onEnterBuilding(selectedProject)}
            className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-xl shadow-amber-500/25 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fotogerçekçi Bina →</span>
          </button>
        </div>
      </div>

      {/* THIRD-PERSON 3D CHARACTER WALK CONTROLLER (Mobile Touch D-Pad + Desktop W/A/S/D HUD) */}
      {walkMode && (
        <div className="absolute bottom-16 right-3 z-30 flex flex-col items-end gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-[#0b1222]/92 border border-sky-400/40 backdrop-blur-md text-[11px] text-sky-200 font-semibold shadow-xl flex items-center gap-2">
            <Footprints className="w-3.5 h-3.5 text-sky-400" />
            <span>Karakter Yürüyüşü · W/A/S/D veya Tuşlar</span>
            <button
              onClick={() => setWalkRunning((r) => !r)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-0.5 cursor-pointer ${
                walkRunning ? 'bg-amber-500 text-slate-950' : 'bg-white/10 text-slate-200'
              }`}
            >
              <Zap className="w-2.5 h-2.5" />
              {walkRunning ? '2x Koş' : 'Yürü'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 p-2 rounded-2xl bg-[#0b1222]/90 border border-white/15 backdrop-blur-xl shadow-2xl touch-none">
            <div />
            <button
              onPointerDown={() => { walkInputRef.current.forward = true; }}
              onPointerUp={() => { walkInputRef.current.forward = false; }}
              onPointerLeave={() => { walkInputRef.current.forward = false; }}
              onPointerCancel={() => { walkInputRef.current.forward = false; }}
              className="w-12 h-12 rounded-xl bg-sky-500/25 active:bg-sky-400 active:text-slate-950 border border-sky-400/40 text-white flex items-center justify-center shadow-lg cursor-pointer"
              title="İleri Yürü (W)"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <div />
            <button
              onPointerDown={() => { walkInputRef.current.turnLeft = true; }}
              onPointerUp={() => { walkInputRef.current.turnLeft = false; }}
              onPointerLeave={() => { walkInputRef.current.turnLeft = false; }}
              onPointerCancel={() => { walkInputRef.current.turnLeft = false; }}
              className="w-12 h-12 rounded-xl bg-white/10 active:bg-sky-400 active:text-slate-950 border border-white/15 text-white flex items-center justify-center cursor-pointer"
              title="Sola Dön (A)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onPointerDown={() => { walkInputRef.current.backward = true; }}
              onPointerUp={() => { walkInputRef.current.backward = false; }}
              onPointerLeave={() => { walkInputRef.current.backward = false; }}
              onPointerCancel={() => { walkInputRef.current.backward = false; }}
              className="w-12 h-12 rounded-xl bg-white/10 active:bg-sky-400 active:text-slate-950 border border-white/15 text-white flex items-center justify-center cursor-pointer"
              title="Geri Yürü (S)"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              onPointerDown={() => { walkInputRef.current.turnRight = true; }}
              onPointerUp={() => { walkInputRef.current.turnRight = false; }}
              onPointerLeave={() => { walkInputRef.current.turnRight = false; }}
              onPointerCancel={() => { walkInputRef.current.turnRight = false; }}
              className="w-12 h-12 rounded-xl bg-white/10 active:bg-sky-400 active:text-slate-950 border border-white/15 text-white flex items-center justify-center cursor-pointer"
              title="Sağa Dön (D)"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Placement Mode Banner */}
      {pickOnMap && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500 text-slate-950 font-bold text-xs shadow-2xl">
          <Check className="w-4 h-4" />
          Haritada 3D binanızı yerleştirmek istediğiniz parsele tıklayın
        </div>
      )}
    </div>
  );
};
