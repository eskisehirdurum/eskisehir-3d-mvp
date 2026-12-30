import * as THREE from 'three';

export interface AnimatedTramBundle {
  group: THREE.Group;
  cabinMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshBasicMaterial;
  route: [number, number][]; // [lng, lat][]
  cumulativeDist: number[];
  totalLength: number;
  progress: number; // 0..1
  speedMps: number;
  direction: 1 | -1;
}

let cachedSideTex: THREE.CanvasTexture | null = null;
let cachedSideEmissive: THREE.CanvasTexture | null = null;
const cachedFrontTexMap = new Map<string, THREE.CanvasTexture>();

/**
 * Generates authentic Eskişehir ESTRAM (Bombardier Flexity Outlook C) side livery texture:
 * Pearl-white body, vibrant ESTRAM orange lower stripe (#ea6d10), panoramic dark passenger windows,
 * low-floor double sliding doors, and ESTRAM typography.
 */
function getEstramSideTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  if (cachedSideTex && cachedSideEmissive) {
    return { map: cachedSideTex, emissiveMap: cachedSideEmissive };
  }

  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = W;
  ec.height = H;
  const ectx = ec.getContext('2d')!;

  // Pearl white upper/lower fuselage
  ctx.fillStyle = '#f4f6f9';
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Dark roof trim line
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, W, 24);

  // Continuous black panoramic window band
  ctx.fillStyle = '#121822';
  ctx.fillRect(0, 32, W, 118);

  // Individual tinted glass panes + double door frame
  const panes = [
    { x: 14, w: 102, door: false },
    { x: 130, w: 112, door: true },
    { x: 256, w: 112, door: false },
    { x: 382, w: 116, door: true },
  ];
  panes.forEach((p) => {
    const g = ctx.createLinearGradient(0, 40, 0, 142);
    g.addColorStop(0, '#1e3247');
    g.addColorStop(1, '#334d66');
    ctx.fillStyle = g;
    ctx.fillRect(p.x, 42, p.w, 100);

    // Subtle diagonal glass highlight
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(p.x, 42);
    ctx.lineTo(p.x + p.w * 0.45, 42);
    ctx.lineTo(p.x, 105);
    ctx.closePath();
    ctx.fill();

    // Warm interior cabin glow map for night
    ectx.fillStyle = '#ffe2a6';
    ectx.fillRect(p.x + 2, 46, p.w - 4, 92);

    if (p.door) {
      // Double sliding low-floor door vertical seam extending down to skirt
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.strokeRect(p.x - 2, 38, p.w + 4, 198);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(p.x + p.w / 2 - 1.5, 38, 3, 198);
    }
  });

  // Signature vibrant Eskişehir ESTRAM orange horizontal ribbon (#ea6d10)
  ctx.fillStyle = '#ea6d10';
  ctx.fillRect(0, 182, W, 38);
  // Subtle lower metallic grey shadow below orange stripe
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 220, W, 24);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 242, W, 14);

  // Crisp ESTRAM branding text above the orange stripe
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 17px Inter, sans-serif';
  ctx.fillText('ESTRAM', 26, 174);
  ctx.fillStyle = '#ea6d10';
  ctx.font = 'bold 13px Inter, sans-serif';
  ctx.fillText('ESKİŞEHİR', 98, 174);

  cachedSideTex = new THREE.CanvasTexture(c);
  cachedSideTex.colorSpace = THREE.SRGBColorSpace;
  cachedSideTex.anisotropy = 4;

  cachedSideEmissive = new THREE.CanvasTexture(ec);
  cachedSideEmissive.colorSpace = THREE.SRGBColorSpace;

  return { map: cachedSideTex, emissiveMap: cachedSideEmissive };
}

/**
 * Generates authentic rounded black-mask front face of Eskişehir ESTRAM Bombardier Flexity
 * matching real photo: white curved hood, black teardrop windshield mask, glowing lime-green
 * LED route matrix ("10 BATIKENT" / "4 OTOGAR" / "2 ESPARK"), round headlights, and orange bumper stripe!
 */
function getEstramFrontTexture(routeLabel: string): THREE.CanvasTexture {
  const existing = cachedFrontTexMap.get(routeLabel);
  if (existing) return existing;

  const W = 256;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Pearl white cab shell
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Gloss-black teardrop front windshield & light mask (signature Eskişehir Flexity face!)
  ctx.fillStyle = '#11161f';
  ctx.beginPath();
  ctx.moveTo(28, 72);
  ctx.quadraticCurveTo(128, 30, 228, 72);
  ctx.lineTo(222, 222);
  ctx.quadraticCurveTo(128, 250, 34, 222);
  ctx.closePath();
  ctx.fill();

  // Inner windshield glass reflection
  const wg = ctx.createLinearGradient(0, 96, 0, 206);
  wg.addColorStop(0, '#1e354d');
  wg.addColorStop(0.5, '#33526e');
  wg.addColorStop(1, '#1a293a');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.roundRect(42, 96, 172, 108, 12);
  ctx.fill();

  // Sun visor shade inside top of windshield (just like real ESTRAM photo!)
  ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
  ctx.fillRect(46, 98, 164, 24);

  // Bright lime-green LED Route Matrix ("10 BATIKENT", "4 OTOGAR", "2 ESPARK")
  ctx.fillStyle = '#070b10';
  ctx.fillRect(46, 62, 164, 28);
  ctx.fillStyle = '#bef264';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(routeLabel, 128, 82);

  // Dual round white headlights + amber turn signals inside lower black mask
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.arc(68, 220, 10, 0, Math.PI * 2);
  ctx.arc(188, 220, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(48, 210, 5, 0, Math.PI * 2);
  ctx.arc(208, 210, 5, 0, Math.PI * 2);
  ctx.fill();

  // Signature vibrant Eskişehir ESTRAM orange wraparound lower bumper stripe (#ea6d10)
  ctx.fillStyle = '#ea6d10';
  ctx.fillRect(0, 242, W, 38);

  // Lower white skirt + black coupler recess
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 280, W, 32);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 310, W, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedFrontTexMap.set(routeLabel, tex);
  return tex;
}

/**
 * Builds a 1-to-1 realistic 5-module articulated Eskişehir ESTRAM Bombardier Flexity Outlook C tram
 * matching real Eskişehir white-and-orange livery, teardrop black front mask, lime LED route sign,
 * curved white roof fairing, and steel diamond pantograph.
 * Forward axis = +Z.
 */
export function buildEstramTram(
  routeLabel: string = '10 BATIKENT'
): {
  group: THREE.Group;
  cabinMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const { map: sideMap, emissiveMap: sideEmissive } = getEstramSideTextures();
  const frontMap = getEstramFrontTexture(routeLabel);

  const whiteBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.18,
  });

  const roofCowlingMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.2,
  });

  const cabinMat = new THREE.MeshStandardMaterial({
    map: sideMap,
    emissive: new THREE.Color(0xffdfa3),
    emissiveMap: sideEmissive,
    emissiveIntensity: 0.35,
    roughness: 0.26,
    metalness: 0.25,
  });

  const frontFaceMat = new THREE.MeshStandardMaterial({
    map: frontMap,
    emissive: new THREE.Color(0xd9f99d),
    emissiveIntensity: 0.12,
    roughness: 0.22,
    metalness: 0.2,
  });

  const bellowsMat = new THREE.MeshStandardMaterial({
    color: 0x283242,
    roughness: 0.85,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.82,
  });

  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Authentic 5-module Bombardier Flexity Outlook C proportions (total length ~29.5m)
  const modules = [
    { z: 11.2, len: 6.4, end: 1 },   // Front cab module
    { z: 5.5, len: 4.1, end: 0 },    // Short wheel bogie module
    { z: 0.0, len: 6.0, end: 0 },    // Center suspended module
    { z: -5.5, len: 4.1, end: 0 },   // Short wheel bogie module
    { z: -11.2, len: 6.4, end: -1 }, // Rear cab module
  ];

  const W = 2.42;
  const H = 3.32;

  modules.forEach(({ z, len, end }) => {
    const car = new THREE.Group();
    car.position.z = z;

    // BoxGeometry material order: [+X right, -X left, +Y top, -Y bottom, +Z front, -Z back]
    const mats = [
      cabinMat,
      cabinMat,
      roofCowlingMat,
      bellowsMat,
      end === 1 ? frontFaceMat : bellowsMat,
      end === -1 ? frontFaceMat : bellowsMat,
    ];

    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H - 0.35, len), mats);
    body.position.y = 0.28 + (H - 0.35) / 2;
    car.add(body);

    // Signature rounded white upper roof fairing (matches curved top of Flexity in estram.jpg!)
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.24, 0.34, len - 0.12),
      whiteBodyMat
    );
    roofCap.position.y = H + 0.08;
    car.add(roofCap);

    // Dark recessed roof HVAC pod
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.22, len * 0.55),
      bellowsMat
    );
    hvac.position.y = H + 0.3;
    car.add(hvac);

    // Glowing 3D headlights / taillights on front & rear bumpers
    if (end !== 0) {
      const lampMat = end > 0 ? headlightMat : taillightMat;
      for (const lx of [-0.66, 0.66]) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lampMat);
        lamp.position.set(lx, 1.02, end * (len / 2 + 0.05));
        car.add(lamp);
      }
      // Subtle aerodynamic sloped brow
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(W - 0.18, 0.32, 0.35),
        whiteBodyMat
      );
      brow.position.set(0, H - 0.02, end * (len / 2 - 0.12));
      car.add(brow);
    }

    group.add(car);
  });

  // 4 realistic black accordion articulation joints between the 5 modules
  for (const bz of [7.8, 3.25, -3.25, -7.8]) {
    const bellows = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.22, H - 0.45, 0.72),
      bellowsMat
    );
    bellows.position.set(0, 1.78, bz);
    group.add(bellows);
  }

  // Authentic overhead diamond steel pantograph mounted above the front bogie module (z = +5.5)
  const pantoZ = 5.5;
  const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 1.2), metalMat);
  pantoBase.position.set(0, H + 0.35, pantoZ);
  group.add(pantoBase);

  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.09), metalMat);
  arm1.position.set(0, H + 1.08, pantoZ + 0.32);
  arm1.rotation.x = 0.36;
  group.add(arm1);

  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.09), metalMat);
  arm2.position.set(0, H + 1.08, pantoZ - 0.32);
  arm2.rotation.x = -0.36;
  group.add(arm2);

  const collector = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.16), metalMat);
  collector.position.set(0, H + 1.84, pantoZ);
  group.add(collector);

  // Ground contact shadow + warm headlight cone on the steel rails
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W + 0.9, 30.5),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.08;
  group.add(shadow);

  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 11.5),
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.12, 20.5);
  group.add(beam);

  group.scale.setScalar(1.18);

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

  const base = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 18), stoneMat);
  base.position.y = 7;
  group.add(base);

  const towers: { x: number; z: number; r: number; h: number; coneH: number }[] = [
    { x: 0, z: 0, r: 4.2, h: 28, coneH: 11 },
    { x: -11, z: -8, r: 2.8, h: 20, coneH: 8 },
    { x: 11, z: -8, r: 2.8, h: 21, coneH: 8.5 },
    { x: -11, z: 8, r: 3.1, h: 22, coneH: 9 },
    { x: 11, z: 8, r: 2.6, h: 19, coneH: 7.5 },
    { x: 0, z: 9, r: 2.3, h: 17, coneH: 7 },
    { x: -5.5, z: -3, r: 2.1, h: 24, coneH: 8 },
    { x: 5.5, z: 3, r: 2.2, h: 23, coneH: 8 },
  ];

  towers.forEach(({ x, z, r, h, coneH }) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 14), stoneMat);
    cyl.position.set(x, h / 2, z);
    group.add(cyl);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, coneH, 14), spireBlueMat);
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

  const base = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 28), plazaMat);
  base.position.y = 0.2;
  group.add(base);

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
  const bearingRad = Math.atan2(dx, dy);

  return { lng, lat, bearingRad };
}
