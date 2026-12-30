import maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PROJECTS, type ProjectInfo } from '../data/eskisehirData';
import { buildArchitecturalProject, type ArchitecturalBuildingBundle } from './buildingFactory';
import {
  buildEstramTram,
  buildOmmMuseumLandmark,
  buildSazovaCastleLandmark,
  computePolylineMetrics,
  samplePolyline,
  type AnimatedTramBundle,
} from './tramFactory';
import {
  buildTexturedEskisehirNeighborhoods,
  type CityBuildingsBundle,
  type CompactCityDataset,
} from './cityBuildingsBuilder';
import {
  buildEstramStreetInfrastructure,
  type StreetInfraBundle,
} from './streetPropsBuilder';
import {
  buildWalkingCharacter,
  type WalkingCharacterBundle,
} from './characterFactory';

export type LightingTheme = 'architectural' | 'satellite' | 'night';

export interface CustomGlbConfig {
  url: string;
  fileName: string;
  coords: [number, number];
  scale: number;
  rotationDeg: number;
  elevation: number;
}

/**
 * Real-world 3D Three.js Custom Layer anchored directly into MapLibre GL JS
 * using MercatorCoordinate origin at Eskişehir city center so all 6,500+ textured
 * surrounding buildings, 4 developer developments, Sazova & OMM landmarks, 1-to-1
 * white-and-orange ESTRAM trams, 3D glass stations, catenary poles, third-person
 * walking explorer character, and user .glb models share exact meter-accurate world space!
 */
export class EskisehirThreeLayer implements maplibregl.CustomLayerInterface {
  id = 'eskisehir-3d-architecture';
  type: 'custom' = 'custom';
  renderingMode: '3d' = '3d';

  private map?: maplibregl.Map;
  private camera = new THREE.Camera();
  private scene = new THREE.Scene();
  private renderer?: THREE.WebGLRenderer;

  // Origin anchor in Eskişehir center (meter-accurate local world space)
  private originLng = 30.5065;
  private originLat = 39.7785;
  private originMercator: maplibregl.MercatorCoordinate;
  private meterScale: number;

  // Lighting refs
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  // Scene objects
  private projectBundles = new Map<string, ArchitecturalBuildingBundle>();
  private cityBundle: CityBuildingsBundle | null = null;
  private streetInfra: StreetInfraBundle | null = null;
  private walker: WalkingCharacterBundle;
  private walkerActive = false;
  private walkerMoving = false;
  private walkerRunning = false;
  private trams: AnimatedTramBundle[] = [];
  private tramsVisible = true;
  private paused = false;
  private selectedProjectId = PROJECTS[0].id;
  private theme: LightingTheme = 'architectural';

  // User-uploaded .glb Revit/3ds Max model
  private customGlbWrapper = new THREE.Group();
  private customGlbModel: THREE.Object3D | null = null;
  private gltfLoader = new GLTFLoader();

  private lastFrameTime = performance.now();
  private animPhase = 0;
  private repaintTimer: number | null = null;

  private scheduleTramFrame() {
    if (this.repaintTimer !== null || this.paused || (!this.tramsVisible && !this.walkerActive)) return;
    this.repaintTimer = window.setTimeout(() => {
      this.repaintTimer = null;
      if (!this.paused && (this.tramsVisible || this.walkerActive)) {
        this.map?.triggerRepaint();
      }
    }, this.walkerActive ? 24 : 45);
  }

  constructor(tramRoutes: [number, number][][], tramStops: [number, number][] = []) {
    this.originMercator = maplibregl.MercatorCoordinate.fromLngLat(
      [this.originLng, this.originLat],
      0
    );
    this.meterScale = this.originMercator.meterInMercatorCoordinateUnits();

    // Rich architectural 3-point lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xbad7ff, 0x3a4354, 0.65);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 1.55);
    this.sunLight.position.set(180, 320, 210);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x8bb8ff, 0.48);
    this.fillLight.position.set(-200, 140, -160);
    this.scene.add(this.fillLight);

    // 1. Place all 4 featured architectural developer developments at exact Eskişehir coordinates
    PROJECTS.forEach((proj: ProjectInfo) => {
      const bundle = buildArchitecturalProject(proj.modelType, proj.accentColor);
      const pos = this.lngLatToLocalMeters(proj.coords[0], proj.coords[1]);
      bundle.group.position.set(pos.x, 0, pos.z);
      bundle.group.rotation.y = (-proj.bearing * Math.PI) / 180;
      this.scene.add(bundle.group);
      this.projectBundles.set(proj.id, bundle);
    });

    // 2. Place 3D Iconic Eskişehir Landmarks (Sazova Masal Şatosu & OMM Modern Müze)
    const sazova = buildSazovaCastleLandmark();
    const sazovaPos = this.lngLatToLocalMeters(30.4765, 39.7662);
    sazova.position.set(sazovaPos.x, 0, sazovaPos.z);
    this.scene.add(sazova);

    const omm = buildOmmMuseumLandmark();
    const ommPos = this.lngLatToLocalMeters(30.5247, 39.7634);
    omm.position.set(ommPos.x, 0, ommPos.z);
    this.scene.add(omm);

    // 3. Spawn authentic white-and-orange 3D ESTRAM Trams along real Eskişehir rails
    this.initTrams(tramRoutes);

    // 4. Add 3D Overhead Catenary Masts, Street Lamps & Glass-Canopy ESTRAM Stations
    this.streetInfra = buildEstramStreetInfrastructure(tramRoutes, tramStops, (lng, lat) =>
      this.lngLatToLocalMeters(lng, lat)
    );
    this.scene.add(this.streetInfra.group);

    // 5. Add Third-Person 3D Walking Explorer Character (hidden until "Sokakta Yürü" mode is active)
    this.walker = buildWalkingCharacter();
    this.walker.group.visible = false;
    this.scene.add(this.walker.group);

    // 6. Placeholder group for live drag-and-drop .glb models from Revit/3ds Max
    this.scene.add(this.customGlbWrapper);

    this.applyLighting();
    this.updateSelectionHighlight();
  }

  /**
   * Converts [lng, lat] to local Three.js meters relative to origin.
   * Right-handed basis: +X = East, +Y = Up (meters), +Z = North (-Mercator Y)
   */
  private lngLatToLocalMeters(lng: number, lat: number): { x: number; z: number } {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return {
      x: (mc.x - this.originMercator.x) / this.meterScale,
      z: -(mc.y - this.originMercator.y) / this.meterScale,
    };
  }

  private initTrams(routes: [number, number][][]) {
    const routeLabels = [
      '10 BATIKENT',
      '4 OTOGAR',
      '2 ESPARK',
      '1 SSK',
      '7 ÇANKAYA',
      '8 ŞEHİR HAST.',
    ];
    routes.forEach((route, routeIdx) => {
      if (route.length < 2) return;
      const { cumulativeDist, totalLength } = computePolylineMetrics(route);
      if (totalLength < 200) return;

      // Spawn trams proportionally along real stitched OSM routes (~1 every 2.2km)
      const count = Math.max(2, Math.min(10, Math.round(totalLength / 2200)));
      for (let i = 0; i < count; i++) {
        const label = routeLabels[(routeIdx + i) % routeLabels.length];
        const { group, cabinMat, headlightMat } = buildEstramTram(label);
        this.scene.add(group);
        this.trams.push({
          group,
          cabinMat,
          headlightMat,
          route,
          cumulativeDist,
          totalLength,
          progress: (i + 0.12) / count,
          speedMps: 24 + (i % 3) * 4,
          direction: i % 2 === 0 ? 1 : -1,
        });
      }
    });
  }

  public setTramRoutes(routes: [number, number][][]) {
    // Clear previous trams cleanly
    this.trams.forEach((t) => this.scene.remove(t.group));
    this.trams = [];
    this.initTrams(routes);
    this.applyLighting();
    this.map?.triggerRepaint();
  }

  public setTramsVisible(visible: boolean) {
    this.tramsVisible = visible;
    this.trams.forEach((t) => {
      t.group.visible = visible;
    });
    this.map?.triggerRepaint();
  }

  public updateWalkerPose(
    active: boolean,
    coords: [number, number],
    bearingDeg: number,
    isMoving: boolean,
    isRunning: boolean
  ) {
    this.walkerActive = active;
    this.walkerMoving = isMoving;
    this.walkerRunning = isRunning;
    this.walker.group.visible = active;
    if (active) {
      const local = this.lngLatToLocalMeters(coords[0], coords[1]);
      this.walker.group.position.set(local.x, 0.12, local.z);
      // bearingDeg is compass heading (0 = North, 90 = East). In our +Z = North space, rotateY(bearingRad) aligns +Z cleanly!
      this.walker.group.rotation.y = (bearingDeg * Math.PI) / 180;
    }
    this.map?.triggerRepaint();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!paused) {
      this.lastFrameTime = performance.now();
      this.map?.triggerRepaint();
    }
  }

  public getNearestTramCoords(refCoords: [number, number]): [number, number] | null {
    if (this.trams.length === 0) return null;
    let best: [number, number] | null = null;
    let bestDist = Infinity;
    for (const t of this.trams) {
      const sample = samplePolyline(t.route, t.cumulativeDist, t.progress * t.totalLength);
      const d = Math.hypot(sample.lng - refCoords[0], sample.lat - refCoords[1]);
      if (d < bestDist) {
        bestDist = d;
        best = [sample.lng, sample.lat];
      }
    }
    return best;
  }

  public setSelectedProject(projectId: string) {
    this.selectedProjectId = projectId;
    this.updateSelectionHighlight();
    this.map?.triggerRepaint();
  }

  public setTheme(theme: LightingTheme) {
    this.theme = theme;
    this.applyLighting();
    this.map?.triggerRepaint();
  }

  public setSunHour(hour: number) {
    // hour in 6..21 -> dynamically moves sun arc across Eskişehir sky!
    const norm = Math.max(0, Math.min(1, (hour - 6) / 15));
    const azimuth = -Math.PI * 0.65 + norm * Math.PI * 1.3;
    const elevation = Math.sin(norm * Math.PI) * 0.85 + 0.18;
    const dist = 360;
    this.sunLight.position.set(
      Math.cos(azimuth) * Math.cos(elevation) * dist,
      Math.sin(elevation) * dist,
      Math.sin(azimuth) * Math.cos(elevation) * dist
    );

    const isEvening = hour >= 18.5 || hour <= 7.2;
    this.sunLight.color.setHex(isEvening ? 0xff9f59 : 0xfff5e4);
    this.sunLight.intensity = isEvening ? 1.05 : 1.55;
    this.map?.triggerRepaint();
  }

  public setTexturedCityData(dataset: CompactCityDataset): { buildings: number; trees: number } {
    if (this.cityBundle) {
      this.scene.remove(this.cityBundle.root);
      this.cityBundle = null;
    }
    const bundle = buildTexturedEskisehirNeighborhoods(dataset, (lng, lat) =>
      this.lngLatToLocalMeters(lng, lat)
    );
    this.cityBundle = bundle;
    this.scene.add(bundle.root);
    this.applyLighting();
    this.map?.triggerRepaint();
    return { buildings: bundle.buildingCount, trees: bundle.treeCount };
  }

  private applyLighting() {
    const isNight = this.theme === 'night';
    if (isNight) {
      this.ambientLight.intensity = 0.42;
      this.ambientLight.color.setHex(0x88a9dc);
      this.hemiLight.intensity = 0.42;
      this.hemiLight.color.setHex(0x2d4a7c);
      this.sunLight.intensity = 0.58;
      this.sunLight.color.setHex(0x9ec5ff);
      this.fillLight.intensity = 0.35;
    } else if (this.theme === 'satellite') {
      this.ambientLight.intensity = 0.85;
      this.ambientLight.color.setHex(0xffffff);
      this.hemiLight.intensity = 0.72;
      this.hemiLight.color.setHex(0xd6ebff);
      this.sunLight.intensity = 1.65;
      this.sunLight.color.setHex(0xfff6e5);
      this.fillLight.intensity = 0.48;
    } else {
      // Crisp sunlit architectural daylight
      this.ambientLight.intensity = 0.78;
      this.ambientLight.color.setHex(0xf8fafc);
      this.hemiLight.intensity = 0.72;
      this.hemiLight.color.setHex(0xdbeafe);
      this.sunLight.intensity = 1.55;
      this.sunLight.color.setHex(0xfff3dc);
      this.fillLight.intensity = 0.55;
    }

    // Ramp warm interior window lights at night on featured developer projects
    const windowGlow = isNight ? 1.5 : this.theme === 'architectural' ? 0.38 : 0.18;
    this.projectBundles.forEach((b) => {
      b.windowMaterials.forEach((m, idx) => {
        m.emissiveIntensity = idx === 1 ? windowGlow * 1.35 : windowGlow;
      });
    });

    // Ramp warm apartment window lights on all 13,000+ surrounding Eskişehir buildings at night!
    if (this.cityBundle) {
      const cityWindowGlow = isNight ? 1.15 : 0.06;
      this.cityBundle.materials.wallMaterials.forEach((m) => {
        m.emissiveIntensity = cityWindowGlow;
      });
    }

    this.trams.forEach((t) => {
      t.cabinMat.emissiveIntensity = isNight ? 1.55 : 0.45;
    });
  }

  private updateSelectionHighlight() {
    this.projectBundles.forEach((bundle, id) => {
      const mat = bundle.accentRing.material as THREE.MeshBasicMaterial;
      mat.opacity = id === this.selectedProjectId ? 0.85 : 0.28;
    });
  }

  public async loadCustomGlb(cfg: CustomGlbConfig): Promise<void> {
    if (this.customGlbModel) {
      this.customGlbWrapper.remove(this.customGlbModel);
      this.customGlbModel = null;
    }

    return new Promise((resolve, reject) => {
      this.gltfLoader.load(
        cfg.url,
        (gltf) => {
          const root = gltf.scene;
          // Auto-normalize huge or tiny CAD exports (mm/cm vs meters) to ~32m architectural footprint
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const baseNormalize = maxDim > 200 || maxDim < 2 ? 32 / maxDim : 1;

          const container = new THREE.Group();
          root.position.set(-center.x, -box.min.y, -center.z);
          container.add(root);
          container.userData.baseNormalize = baseNormalize;

          this.customGlbModel = container;
          this.customGlbWrapper.add(container);
          this.updateCustomGlbTransform(cfg);
          resolve();
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  public updateCustomGlbTransform(cfg: CustomGlbConfig) {
    if (!this.customGlbModel) return;
    const pos = this.lngLatToLocalMeters(cfg.coords[0], cfg.coords[1]);
    const baseNorm = (this.customGlbModel.userData.baseNormalize as number) || 1;
    const finalScale = baseNorm * cfg.scale;
    this.customGlbWrapper.position.set(pos.x, cfg.elevation, pos.z);
    this.customGlbWrapper.rotation.y = (-cfg.rotationDeg * Math.PI) / 180;
    this.customGlbModel.scale.setScalar(finalScale);
    this.map?.triggerRepaint();
  }

  public clearCustomGlb() {
    if (this.customGlbModel) {
      this.customGlbWrapper.remove(this.customGlbModel);
      this.customGlbModel = null;
      this.map?.triggerRepaint();
    }
  }

  onAdd(map: maplibregl.Map, gl: WebGLRenderingContext) {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
  }

  render(_gl: WebGLRenderingContext, args: maplibregl.CustomRenderMethodInput) {
    const now = performance.now();
    const dt = Math.min(0.08, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.animPhase += dt;

    // Dynamically cull distant textured hubs & show 3D street stations/catenary poles at neighborhood zoom
    if (this.map) {
      const zoom = this.map.getZoom();
      if (this.streetInfra) {
        this.streetInfra.group.visible = zoom >= 14.2 && this.tramsVisible;
      }
      if (this.cityBundle) {
        const center = this.map.getCenter();
        const showDetailed = zoom >= 13.4;
        for (const hub of this.cityBundle.hubs) {
          if (!showDetailed) {
            hub.group.visible = false;
          } else {
            const dx = (hub.centerLng - center.lng) * 85600;
            const dy = (hub.centerLat - center.lat) * 111320;
            hub.group.visible = dx * dx + dy * dy < 2400 * 2400;
          }
        }
      }
    }

    // Animate 3D walking character stride smoothly
    if (this.walkerActive) {
      this.walker.animate(dt, this.walkerMoving, this.walkerRunning);
    }

    // Pulse selected project ring gently
    const selectedBundle = this.projectBundles.get(this.selectedProjectId);
    if (selectedBundle) {
      const pulse = 1 + Math.sin(this.animPhase * 2.8) * 0.045;
      selectedBundle.accentRing.scale.set(pulse, 1, pulse);
    }

    // Advance animated 3D ESTRAM trams along their real Eskişehir routes
    if (this.tramsVisible && this.trams.length > 0) {
      for (const tram of this.trams) {
        tram.progress += (tram.direction * tram.speedMps * dt) / tram.totalLength;
        if (tram.progress >= 1) {
          tram.progress = 1;
          tram.direction = -1;
        } else if (tram.progress <= 0) {
          tram.progress = 0;
          tram.direction = 1;
        }

        const sample = samplePolyline(
          tram.route,
          tram.cumulativeDist,
          tram.progress * tram.totalLength
        );
        const local = this.lngLatToLocalMeters(sample.lng, sample.lat);
        tram.group.position.set(local.x, 0.25, local.z);

        // In our right-handed space (+X East, +Y Up, +Z North), Three rotateY(bearingRad)
        // maps forward (0,0,1) -> (sin(bearingRad), 0, cos(bearingRad)) = exact compass heading!
        const dirOffset = tram.direction === 1 ? 0 : Math.PI;
        tram.group.rotation.y = sample.bearingRad + dirOffset;
      }
    }

    // Build exact MapLibre Mercator -> Local Meter transform matrix
    // MapLibre Mercator: X = East, Y = South, Z = Up
    // Three.js Local:    X = East, Y = Up,    Z = South
    // Rotation around X by +90° maps Three.js (x, y, z) -> Mercator (x, -z, y).
    // Wait: we want Three.js +Z to map to Mercator +Y (South), and Three.js +Y to map to Mercator +Z (Up):
    // Let's construct the exact basis matrix explicitly so there's zero ambiguity!
    // Basis column 0 (Three X -> Mercator X): (scale, 0, 0, 0)
    // Basis column 1 (Three Y -> Mercator Z): (0, 0, scale, 0)
    // Basis column 2 (Three Z -> Mercator Y): (0, scale, 0, 0)  -> Wait: det = -scale^3 (left-handed flip!)
    // Better: keep right-handed! Three X = East (+Mercator X), Three Y = Up (+Mercator Z), Three Z = North (-Mercator Y):
    // Column 0: (scale, 0, 0, 0)
    // Column 1: (0, 0, scale, 0)
    // Column 2: (0, -scale, 0, 0)
    // Det = +scale^3 (100% right-handed, front-face winding preserved, normals preserved!)
    const s = this.meterScale;
    const localToMercator = new THREE.Matrix4().set(
      s, 0, 0, this.originMercator.x,
      0, 0, -s, this.originMercator.y,
      0, s, 0, this.originMercator.z ?? 0,
      0, 0, 0, 1
    );

    // Since Three +Z = North (-Mercator Y), flip our local Z sign on objects:
    // Let's apply scale(1, 1, -1)? No, that flips winding. Instead we simply pass z = -(mc.y - origin.y)/s!
    // Let's update lngLatToLocalMeters below so z = -(mc.y - origin.y)/s (North = +Z, South = -Z) — wait:
    // Actually if column 2 is (0, -s, 0), then Three (0, 0, +1) -> Mercator (0, -s, 0) = North!
    // Wait: let's make sure the matrix matches lngLatToLocalMeters cleanly!
    const m = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix);
    // Use standard MapLibre Three.js rotationX(PI/2) which maps Three(x, y, z) -> Mercator(x, -z, y)
    // Wait: check rotationX(+PI/2):
    // [1,  0,  0] [x]   [ x]
    // [0,  0, -1] [y] = [-z]  <-- Mercator Y = -Three Z (so Three +Z = North!)
    // [0,  1,  0] [z]   [ y]  <-- Mercator Z = +Three Y (Up!)
    // YES! Standard rotationX(+PI/2) has det = +1, so Three +Z is North, Three -Z is South!
    // Let's verify our local coordinate formula matches that!
    this.camera.projectionMatrix = m.multiply(localToMercator);

    if (this.renderer) {
      this.renderer.resetState();
      this.renderer.render(this.scene, this.camera);
    }

    // Pace background tram & walking character animation so mobile stays cool & UI stays instant
    if ((this.tramsVisible || this.walkerActive) && !this.paused) {
      this.scheduleTramFrame();
    }
  }
}
