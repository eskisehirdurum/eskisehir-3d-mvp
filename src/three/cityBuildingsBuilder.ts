import * as THREE from 'three';
import { createEskisehirFacadeMaterials, type FacadeMaterialSet } from './facadeTextures';

export interface CompactBuildingRecord {
  p: number[]; // flat [lng0, lat0, lng1, lat1, ...]
  h: number;   // height in meters
  s: number;   // facade style 0..3
  r: number;   // roof type: 0=flat modern, 1=terracotta pitched, 2=anthracite pitched
  u?: number;  // hub index 0..4
}

export interface CompactCityDataset {
  hubs?: [number, number, number][]; // [lng, lat, radius_m]
  b: CompactBuildingRecord[];
  t: [number, number, number?][]; // tree [lng, lat, hubIdx?]
}

export interface HubRenderGroup {
  group: THREE.Group;
  centerLng: number;
  centerLat: number;
  radiusMeters: number;
}

export interface CityBuildingsBundle {
  root: THREE.Group;
  hubs: HubRenderGroup[];
  materials: FacadeMaterialSet;
  buildingCount: number;
  treeCount: number;
}

interface GeomAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
}

function pushTriangle(
  acc: GeomAccumulator,
  ax: number, ay: number, az: number, au: number, av: number,
  bx: number, by: number, bz: number, bu: number, bv: number,
  cx: number, cy: number, cz: number, cu: number, cv: number
) {
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  acc.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  acc.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  acc.uvs.push(au, av, bu, bv, cu, cv);
}

function buildBufferGeometry(acc: GeomAccumulator): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uvs, 2));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds per-hub merged 3D textured Eskişehir neighborhoods (walls, pitched terracotta
 * clay tile roofs, anthracite pitched roofs, flat modern roofs, and instanced 3D trees)
 * so only the hubs near the active camera are drawn (blazing 60 FPS on mobile!).
 */
export function buildTexturedEskisehirNeighborhoods(
  dataset: CompactCityDataset,
  toLocalMeters: (lng: number, lat: number) => { x: number; z: number }
): CityBuildingsBundle {
  const root = new THREE.Group();
  const materials = createEskisehirFacadeMaterials();

  const hubDefs: [number, number, number][] = dataset.hubs || [
    [30.4842, 39.7888, 480],
    [30.5094, 39.7819, 540],
    [30.5210, 39.7765, 460],
    [30.4562, 39.7745, 520],
    [30.5685, 39.7495, 520],
  ];

  const hubCount = hubDefs.length;
  const hubWallAccs: GeomAccumulator[][] = Array.from({ length: hubCount }, () =>
    [0, 1, 2, 3].map(() => ({ positions: [], normals: [], uvs: [] }))
  );
  const hubRoofAccs: GeomAccumulator[][] = Array.from({ length: hubCount }, () =>
    [0, 1, 2].map(() => ({ positions: [], normals: [], uvs: [] }))
  );
  const hubTrees: [number, number][][] = Array.from({ length: hubCount }, () => []);

  // 1. Accumulate building walls & roofs per hub
  for (const rec of dataset.b) {
    const flat = rec.p;
    const n = Math.floor(flat.length / 2);
    if (n < 3) continue;

    const hubIdx = Math.min(hubCount - 1, Math.max(0, rec.u ?? 0));
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      pts.push(toLocalMeters(flat[i * 2], flat[i * 2 + 1]));
    }

    let signedArea = 0;
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      signedArea += a.x * b.z - b.x * a.z;
      cx += a.x;
      cz += a.z;
    }
    if (Math.abs(signedArea) < 12) continue;
    cx /= n;
    cz /= n;

    if (signedArea < 0) {
      pts.reverse();
    }

    const wallAcc = hubWallAccs[hubIdx][rec.s % 4];
    const roofAcc = hubRoofAccs[hubIdx][rec.r % 3];
    const h = rec.h;
    const uTileMeters = rec.s === 3 ? 14.0 : 12.0;
    const vTileMeters = 12.4;

    let maxRadius = 0;

    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
      if (edgeLen < 0.3) continue;

      const rDist = Math.hypot(a.x - cx, a.z - cz);
      if (rDist > maxRadius) maxRadius = rDist;

      const uSpan = edgeLen / uTileMeters;
      const vSpan = h / vTileMeters;

      // Outward-facing wall winding (front face facing exterior of building)
      pushTriangle(
        wallAcc,
        a.x, 0, a.z, 0, 0,
        b.x, 0, b.z, uSpan, 0,
        a.x, h, a.z, 0, vSpan
      );
      pushTriangle(
        wallAcc,
        b.x, 0, b.z, uSpan, 0,
        b.x, h, b.z, uSpan, vSpan,
        a.x, h, a.z, 0, vSpan
      );
    }

    if (rec.r === 1 || rec.r === 2) {
      const roofRise = Math.min(4.4, Math.max(2.1, maxRadius * 0.26));
      const apexY = h + roofRise;
      const eaveExpand = 0.55;

      for (let i = 0; i < n; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const daLen = Math.hypot(a.x - cx, a.z - cz) || 1;
        const dbLen = Math.hypot(b.x - cx, b.z - cz) || 1;
        const ax = a.x + ((a.x - cx) / daLen) * eaveExpand;
        const az = a.z + ((a.z - cz) / daLen) * eaveExpand;
        const bx = b.x + ((b.x - cx) / dbLen) * eaveExpand;
        const bz = b.z + ((b.z - cz) / dbLen) * eaveExpand;

        const edgeLen = Math.hypot(bx - ax, bz - az);
        const slopeLen = Math.hypot(roofRise, (daLen + dbLen) * 0.5);

        // Upward-outward pitched roof slope
        pushTriangle(
          roofAcc,
          ax, h, az, 0, 0,
          bx, h, bz, edgeLen / 5.5, 0,
          cx, apexY, cz, (edgeLen / 5.5) * 0.5, slopeLen / 5.5
        );
      }
    } else {
      const contour = pts.map((p) => new THREE.Vector2(p.x, p.z));
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const [i0, i1, i2] of faces) {
        const p0 = pts[i0];
        const p1 = pts[i1];
        const p2 = pts[i2];
        pushTriangle(
          roofAcc,
          p0.x, h + 0.08, p0.z, p0.x / 12, p0.z / 12,
          p1.x, h + 0.08, p1.z, p1.x / 12, p1.z / 12,
          p2.x, h + 0.08, p2.z, p2.x / 12, p2.z / 12
        );
      }
    }
  }

  for (const t of dataset.t) {
    const hubIdx = Math.min(hubCount - 1, Math.max(0, t[2] ?? 0));
    hubTrees[hubIdx].push([t[0], t[1]]);
  }

  // Shared tree geometry & materials
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 2.5, 5);
  trunkGeo.translate(0, 1.25, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });

  const crownGeo = new THREE.DodecahedronGeometry(2.3, 1);
  crownGeo.scale(1, 1.15, 1);
  crownGeo.translate(0, 4.2, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b7a47, roughness: 0.86 });

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const hubs: HubRenderGroup[] = [];

  for (let hIdx = 0; hIdx < hubCount; hIdx++) {
    const group = new THREE.Group();

    hubWallAccs[hIdx].forEach((acc, sIdx) => {
      if (acc.positions.length === 0) return;
      const mesh = new THREE.Mesh(buildBufferGeometry(acc), materials.wallMaterials[sIdx]);
      mesh.frustumCulled = false;
      group.add(mesh);
    });

    hubRoofAccs[hIdx].forEach((acc, rIdx) => {
      if (acc.positions.length === 0) return;
      const mesh = new THREE.Mesh(buildBufferGeometry(acc), materials.roofMaterials[rIdx]);
      mesh.frustumCulled = false;
      group.add(mesh);
    });

    const trees = hubTrees[hIdx];
    if (trees.length > 0) {
      const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
      const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, trees.length);
      trunkMesh.frustumCulled = false;
      crownMesh.frustumCulled = false;

      trees.forEach(([lng, lat], i) => {
        const pos = toLocalMeters(lng, lat);
        const scale = 0.85 + ((i * 37) % 45) / 100;
        dummy.position.set(pos.x, 0, pos.z);
        dummy.rotation.set(0, ((i * 53) % 360) * (Math.PI / 180), 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        trunkMesh.setMatrixAt(i, dummy.matrix);
        crownMesh.setMatrixAt(i, dummy.matrix);

        const shade = i % 3 === 0 ? 0x2f6e3e : i % 3 === 1 ? 0x3f8249 : 0x4b8f4c;
        color.setHex(shade);
        crownMesh.setColorAt(i, color);
      });

      trunkMesh.instanceMatrix.needsUpdate = true;
      crownMesh.instanceMatrix.needsUpdate = true;
      if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;

      group.add(trunkMesh);
      group.add(crownMesh);
    }

    root.add(group);
    hubs.push({
      group,
      centerLng: hubDefs[hIdx][0],
      centerLat: hubDefs[hIdx][1],
      radiusMeters: hubDefs[hIdx][2],
    });
  }

  return {
    root,
    hubs,
    materials,
    buildingCount: dataset.b.length,
    treeCount: dataset.t.length,
  };
}
