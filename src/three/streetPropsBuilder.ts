import * as THREE from 'three';
import { computePolylineMetrics, samplePolyline } from './tramFactory';

export interface StreetInfraBundle {
  group: THREE.Group;
  lampBulbMat: THREE.MeshBasicMaterial;
}

/**
 * Builds realistic 3D Eskişehir street & ESTRAM infrastructure in just ~6 GPU draw calls:
 * 1. Galvanized steel overhead catenary masts & warm glowing street lamps every ~48m along real ESTRAM rails
 * 2. Curved dark-glass & steel ESTRAM station boarding platforms with signature orange totem signs at real OSM tram stops!
 */
export function buildEstramStreetInfrastructure(
  tramRoutes: [number, number][][],
  tramStops: [number, number][],
  toLocalMeters: (lng: number, lat: number) => { x: number; z: number }
): StreetInfraBundle {
  const group = new THREE.Group();

  // Collect catenary mast & streetlamp placements along real ESTRAM routes
  const polePlacements: { x: number; z: number; yaw: number }[] = [];
  for (const route of tramRoutes) {
    if (route.length < 2) continue;
    const { cumulativeDist, totalLength } = computePolylineMetrics(route);
    const step = 55; // realistic catenary mast spacing (~55m)
    for (let d = 20; d < totalLength - 20; d += step) {
      const s = samplePolyline(route, cumulativeDist, d);
      const local = toLocalMeters(s.lng, s.lat);
      // Offset 3.2m to the side of the track centerline
      const sideX = Math.cos(s.bearingRad) * 3.2;
      const sideZ = -Math.sin(s.bearingRad) * 3.2;
      polePlacements.push({
        x: local.x + sideX,
        z: local.z + sideZ,
        yaw: s.bearingRad,
      });
    }
  }

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  // Instanced 3D Overhead Catenary Masts + Street Lamps (2 draw calls for entire city!)
  if (polePlacements.length > 0) {
    const count = Math.min(polePlacements.length, 900);
    const mastGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.4, 6);
    mastGeo.translate(0, 3.7, 0);
    const mastInst = new THREE.InstancedMesh(mastGeo, poleMat, count);
    mastInst.frustumCulled = false;

    const armGeo = new THREE.BoxGeometry(3.4, 0.12, 0.12);
    armGeo.translate(-1.5, 6.9, 0);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, count);
    armInst.frustumCulled = false;

    const bulbGeo = new THREE.SphereGeometry(0.28, 6, 6);
    bulbGeo.translate(-2.4, 6.72, 0);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, count);
    bulbInst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = polePlacements[i];
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mastInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
    }

    mastInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;

    group.add(mastInst);
    group.add(armInst);
    group.add(bulbInst);
  }

  // Instanced 3D Glass-Canopy ESTRAM Tramway Stations at all 77 real OSM stops!
  if (tramStops.length > 0) {
    const count = tramStops.length;

    const deckGeo = new THREE.BoxGeometry(3.2, 0.45, 22);
    deckGeo.translate(0, 0.22, 0);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const deckInst = new THREE.InstancedMesh(deckGeo, deckMat, count);
    deckInst.frustumCulled = false;

    // Dark-tinted glass shelter roof canopy (matching stations seen in estram.jpg!)
    const roofGeo = new THREE.BoxGeometry(2.9, 0.18, 12);
    roofGeo.translate(0, 3.15, 0);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.25,
      metalness: 0.6,
    });
    const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, count);
    roofInst.frustumCulled = false;

    // Signature ESTRAM orange station totem sign
    const totemGeo = new THREE.BoxGeometry(0.35, 3.4, 0.85);
    totemGeo.translate(0, 1.7, 9.5);
    const totemMat = new THREE.MeshStandardMaterial({
      color: 0xea6d10,
      roughness: 0.35,
      emissive: new THREE.Color(0xea6d10),
      emissiveIntensity: 0.35,
    });
    const totemInst = new THREE.InstancedMesh(totemGeo, totemMat, count);
    totemInst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    tramStops.forEach(([lng, lat], i) => {
      const local = toLocalMeters(lng, lat);
      dummy.position.set(local.x, 0, local.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      deckInst.setMatrixAt(i, dummy.matrix);
      roofInst.setMatrixAt(i, dummy.matrix);
      totemInst.setMatrixAt(i, dummy.matrix);
    });

    deckInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    totemInst.instanceMatrix.needsUpdate = true;

    group.add(deckInst);
    group.add(roofInst);
    group.add(totemInst);
  }

  return { group, lampBulbMat };
}
