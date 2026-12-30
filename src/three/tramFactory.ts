import * as THREE from 'three';

export interface AnimatedTramBundle {
  group: THREE.Group;
  cabinMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshBasicMaterial;
  route: [number, number][]; // [lng, lat][]
  cumulativeDist: number[];
  totalLength: number;
  progress: number; // 0..1
  speedMps: number; // meters per second (visualized realistic urban speed)
  direction: 1 | -1;
}

/**
 * Builds a realistic multi-car articulated Eskişehir ESTRAM tram (Bombardier Flexity / Skoda style)
 * in real meters: length ~28m, width ~2.4m, height ~3.4m.
 * Forward axis = +Z (aligned cleanly to route tangent).
 */
export function buildEstramTram(livery: 'classic-red' | 'modern-blue' = 'classic-red'): {
  group: THREE.Group;
  cabinMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const accentHex = livery === 'classic-red' ? 0xdc2626 : 0x0284c7;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.25,
  });

  const liveryMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.32,
    metalness: 0.3,
  });

  const darkSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.4,
  });

  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.75,
    emissive: new THREE.Color(0xffdfa3),
    emissiveIntensity: 0.45,
  });

  const bellowsMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.8,
  });

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const destLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  // 3 articulated cars: front (+9.2m), middle (0m), rear (-9.2m)
  const carSpecs = [
    { z: 9.1, len: 8.6, isEnd: 1 },
    { z: 0.0, len: 8.2, isEnd: 0 },
    { z: -9.1, len: 8.6, isEnd: -1 },
  ];

  const W = 2.55;
  const H = 3.25;

  carSpecs.forEach(({ z, len, isEnd }) => {
    const car = new THREE.Group();
    car.position.z = z;

    // Lower bogie / skirt
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.08, 0.65, len - 0.1),
      darkSkirtMat
    );
    skirt.position.y = 0.42;
    car.add(skirt);

    // Main white upper body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(W, H - 0.8, len),
      bodyMat
    );
    body.position.y = 0.75 + (H - 0.8) / 2;
    car.add(body);

    // ESTRAM signature lower livery stripe
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.05, 0.52, len + 0.02),
      liveryMat
    );
    stripe.position.y = 1.02;
    car.add(stripe);

    // ESTRAM top roofline accent band
    const topBand = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.04, 0.22, len - 0.1),
      liveryMat
    );
    topBand.position.y = H - 0.15;
    car.add(topBand);

    // Continuous panoramic tinted window band (emissive warm interior)
    const windows = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.06, 1.32, len - 0.45),
      cabinMat
    );
    windows.position.y = 2.02;
    car.add(windows);

    // Roof HVAC unit
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.32, len * 0.56),
      darkSkirtMat
    );
    hvac.position.y = H + 0.16;
    car.add(hvac);

    // Front & rear aerodynamic cab noses, windshields, destination LED & lamps
    if (isEnd !== 0) {
      const noseZ = isEnd * (len / 2 + 0.45);
      const nose = new THREE.Mesh(
        new THREE.BoxGeometry(W - 0.16, H - 0.9, 0.95),
        bodyMat
      );
      nose.position.set(0, 1.9, noseZ);
      car.add(nose);

      // Sloped panoramic windshield
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(W - 0.24, 1.48, 0.18),
        cabinMat
      );
      windshield.position.set(0, 2.05, noseZ + isEnd * 0.46);
      windshield.rotation.x = isEnd * -0.16;
      car.add(windshield);

      // Amber digital route sign ("ESPARK / BATIKENT")
      const ledSign = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.24, 0.12),
        destLedMat
      );
      ledSign.position.set(0, 2.88, noseZ + isEnd * 0.44);
      car.add(ledSign);

      // Bumper + Headlights / Taillights
      const lampMat = isEnd > 0 ? headlightMat : taillightMat;
      for (const lx of [-0.78, 0.78]) {
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.22, 0.14),
          lampMat
        );
        lamp.position.set(lx, 1.05, noseZ + isEnd * 0.48);
        car.add(lamp);
      }
    }

    group.add(car);
  });

  // Accordion articulation bellows between cars
  for (const bz of [-4.55, 4.55]) {
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.26, H - 0.55, 0.95),
      bellowsMat
    );
    bellows.position.set(0, 1.85, bz);
    group.add(bellows);
  }

  // Pantograph on middle car roof
  const pantoBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.18, 1.4),
    metalMat
  );
  pantoBase.position.set(0, H + 0.35, 0);
  group.add(pantoBase);

  const pantoArm1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.35, 0.12),
    metalMat
  );
  pantoArm1.position.set(0, H + 0.95, 0.3);
  pantoArm1.rotation.x = 0.42;
  group.add(pantoArm1);

  const pantoArm2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.35, 0.12),
    metalMat
  );
  pantoArm2.position.set(0, H + 0.95, -0.3);
  pantoArm2.rotation.x = -0.42;
  group.add(pantoArm2);

  const collectorBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.1, 0.18),
    metalMat
  );
  collectorBar.position.set(0, H + 1.56, 0);
  group.add(collectorBar);

  // Subtle underglow shadow plane + warm headlight projection beam on the rails
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.0, 29.5), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.08;
  group.add(shadow);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 12.5), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.12, 20.0);
  group.add(beam);

  group.scale.setScalar(1.25);

  return { group, cabinMat, headlightMat };
}

/**
 * Builds an iconic 3D Sazova Masal Şatosu (Fairy Tale Castle) landmark silhouette
 * placed in Sazova Park so Eskişehir feels unmistakably recognizable from above.
 */
export function buildSazovaCastleLandmark(): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8d6,
    roughness: 0.72,
  });
  const spireBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.35,
    metalness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.8,
  });

  // Main castle keep
  const base = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 18), stoneMat);
  base.position.y = 7;
  group.add(base);

  // Iconic conical fairy-tale towers inspired by Türkiye's historic towers (Galata, Kız Kulesi, etc.)
  const towers: { x: number; z: number; r: number; h: number; coneH: number }[] = [
    { x: 0, z: 0, r: 4.2, h: 28, coneH: 11 }, // Central spire
    { x: -11, z: -8, r: 2.8, h: 20, coneH: 8 },
    { x: 11, z: -8, r: 2.8, h: 21, coneH: 8.5 },
    { x: -11, z: 8, r: 3.1, h: 22, coneH: 9 },
    { x: 11, z: 8, r: 2.6, h: 19, coneH: 7.5 },
    { x: 0, z: 9, r: 2.3, h: 17, coneH: 7 },
    { x: -5.5, z: -3, r: 2.1, h: 24, coneH: 8 },
    { x: 5.5, z: 3, r: 2.2, h: 23, coneH: 8 },
  ];

  towers.forEach(({ x, z, r, h, coneH }) => {
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.92, r, h, 14),
      stoneMat
    );
    cyl.position.set(x, h / 2, z);
    group.add(cyl);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(r * 1.15, coneH, 14),
      spireBlueMat
    );
    cone.position.set(x, h + coneH / 2, z);
    group.add(cone);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), goldMat);
    finial.position.set(x, h + coneH + 0.4, z);
    group.add(finial);
  });

  return group;
}

/**
 * Builds an iconic 3D Odunpazarı Modern Museum (OMM — Kengo Kuma) landmark
 * featuring interlocking stacked timber-slat volumes and warm glowing gallery glass.
 */
export function buildOmmMuseumLandmark(): THREE.Group {
  const group = new THREE.Group();

  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0xd49a5a,
    roughness: 0.65,
    metalness: 0.06,
  });
  const slatDarkMat = new THREE.MeshStandardMaterial({
    color: 0x9c6632,
    roughness: 0.72,
  });
  const galleryGlassMat = new THREE.MeshStandardMaterial({
    color: 0x22303c,
    roughness: 0.15,
    metalness: 0.5,
    emissive: new THREE.Color(0xffe0a3),
    emissiveIntensity: 0.75,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x3b4252,
    roughness: 0.85,
  });

  // Museum entrance plaza
  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 28), plazaMat);
  base.position.y = 0.2;
  group.add(base);

  // Interlocking cantilevered Kengo Kuma timber boxes
  const boxes: { x: number; y: number; z: number; w: number; h: number; d: number; rot?: number }[] = [
    { x: -6, y: 4.5, z: -2, w: 16, h: 8.2, d: 14 },
    { x: 7, y: 4.2, z: 3, w: 15, h: 7.6, d: 12 },
    { x: -8, y: 11.2, z: 2, w: 13, h: 6.2, d: 11, rot: 0.08 },
    { x: 5, y: 11.8, z: -3, w: 14, h: 7.0, d: 10, rot: -0.06 },
    { x: 0, y: 17.5, z: 0, w: 10.5, h: 5.4, d: 9.5, rot: 0.04 },
  ];

  boxes.forEach(({ x, y, z, w, h, d, rot = 0 }) => {
    const boxGroup = new THREE.Group();
    boxGroup.position.set(x, y, z);
    boxGroup.rotation.y = rot;

    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, h - 0.6, d - 0.6), galleryGlassMat);
    boxGroup.add(core);

    // Horizontal stacked timber beams giving OMM its unmistakable ribbed silhouette
    const beamCount = Math.max(4, Math.floor(h / 1.1));
    for (let i = 0; i < beamCount; i++) {
      const by = -h / 2 + 0.5 + (i * (h - 1.0)) / (beamCount - 1);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.42, d + 0.2),
        i % 2 === 0 ? cedarMat : slatDarkMat
      );
      beam.position.y = by;
      boxGroup.add(beam);
    }

    group.add(boxGroup);
  });

  return group;
}

/**
 * Helper to compute cumulative planar distance in meters along a [lng, lat] polyline
 */
export function computePolylineMetrics(route: [number, number][]): {
  cumulativeDist: number[];
  totalLength: number;
} {
  const cumulativeDist: number[] = [0];
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    const [lng1, lat1] = route[i - 1];
    const [lng2, lat2] = route[i];
    const mPerDegLat = 111320;
    const mPerDegLng = 111320 * Math.cos(((lat1 + lat2) * 0.5 * Math.PI) / 180);
    const dx = (lng2 - lng1) * mPerDegLng;
    const dy = (lat2 - lat1) * mPerDegLat;
    total += Math.hypot(dx, dy);
    cumulativeDist.push(total);
  }
  return { cumulativeDist, totalLength: total };
}

/**
 * Interpolates [lng, lat] and heading angle (radians, 0 = North, clockwise) along a polyline
 */
export function samplePolyline(
  route: [number, number][],
  cumulativeDist: number[],
  distMeters: number
): { lng: number; lat: number; bearingRad: number } {
  const total = cumulativeDist[cumulativeDist.length - 1] || 1;
  const d = Math.max(0, Math.min(total, distMeters));

  let idx = 0;
  while (idx < cumulativeDist.length - 2 && cumulativeDist[idx + 1] < d) {
    idx++;
  }

  const segStart = cumulativeDist[idx];
  const segEnd = cumulativeDist[idx + 1];
  const segLen = Math.max(0.0001, segEnd - segStart);
  const t = (d - segStart) / segLen;

  const [lng1, lat1] = route[idx];
  const [lng2, lat2] = route[idx + 1];

  const lng = lng1 + (lng2 - lng1) * t;
  const lat = lat1 + (lat2 - lat1) * t;

  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);
  const dx = (lng2 - lng1) * mPerDegLng;
  const dy = (lat2 - lat1) * mPerDegLat;
  const bearingRad = Math.atan2(dx, dy); // 0 = North (+Y), PI/2 = East (+X)

  return { lng, lat, bearingRad };
}
