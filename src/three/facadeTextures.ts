import * as THREE from 'three';

export interface FacadeMaterialSet {
  wallMaterials: THREE.MeshStandardMaterial[]; // 4 styles
  roofMaterials: THREE.MeshStandardMaterial[]; // 0=flat modern, 1=terracotta clay tiles, 2=anthracite pitched
}

interface FacadePalette {
  base: string;
  band: string;
  trim: string;
  glassTop: string;
  glassBot: string;
  balconyRail: string;
  isCommercial?: boolean;
}

const PALETTES: FacadePalette[] = [
  // 0: Warm Cream & Stone Tepebaşı Apartment
  {
    base: '#e8dfd0',
    band: '#d4c6b0',
    trim: '#645c52',
    glassTop: '#243447',
    glassBot: '#3b526b',
    balconyRail: '#8c8376',
  },
  // 1: Modern White/Sand & Anthracite Batıkent / Vadişehir Residence
  {
    base: '#e3e6ea',
    band: '#3f4756',
    trim: '#262c36',
    glassTop: '#1e2f42',
    glassBot: '#324d69',
    balconyRail: '#4b5563',
  },
  // 2: Warm Ochre / Terracotta-Beige Eskişehir Classic Apartment
  {
    base: '#dfcbb2',
    band: '#c7a480',
    trim: '#5c4b3d',
    glassTop: '#263340',
    glassBot: '#3d5166',
    balconyRail: '#7c6552',
  },
  // 3: Modern Commercial / Mall Curtain-Wall Glass (Espark, Office Plazas)
  {
    base: '#344154',
    band: '#1e293b',
    trim: '#0f172a',
    glassTop: '#1d3a5c',
    glassBot: '#3b6d9c',
    balconyRail: '#475569',
    isCommercial: true,
  },
];

// Deterministic pseudo-random for consistent night window illumination
function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createFacadeTexturePair(palette: FacadePalette, seed: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cols = palette.isCommercial ? 6 : 4; // 4 window/balcony bays per 12m repeat
  const rows = 4; // 4 floors per 12.4m vertical repeat

  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const ectx = emCanvas.getContext('2d')!;

  // Base wall coat
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Subtle architectural plaster / stucco grain
  for (let i = 0; i < 1800; i++) {
    const gx = hash2d(i, 1, seed) * size;
    const gy = hash2d(i, 2, seed) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(gx, gy, 3, 3);
  }

  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    const y0 = r * cellH;

    // Floor slab cornice band + drop shadow
    ctx.fillStyle = palette.band;
    ctx.fillRect(0, y0, size, palette.isCommercial ? 10 : 12);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y0 + (palette.isCommercial ? 10 : 12), size, 4);

    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW;
      const litChance = hash2d(c + 3, r + 7, seed);
      const isLit = palette.isCommercial ? litChance > 0.38 : litChance > 0.56;

      if (palette.isCommercial) {
        // Curtain-wall glass panel with dark mullions
        const pad = 4;
        const wx = x0 + pad;
        const wy = y0 + 14;
        const ww = cellW - pad * 2;
        const wh = cellH - 20;

        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        grad.addColorStop(0, palette.glassTop);
        grad.addColorStop(1, palette.glassBot);
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle sky reflection diagonal streak
        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww * 0.55, wy);
        ctx.lineTo(wx, wy + wh * 0.65);
        ctx.closePath();
        ctx.fill();

        // Mullion frame
        ctx.strokeStyle = palette.trim;
        ctx.lineWidth = 3;
        ctx.strokeRect(wx, wy, ww, wh);

        if (isLit) {
          ectx.fillStyle = litChance > 0.72 ? '#ffe5a3' : '#ffd080';
          ectx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        }
      } else {
        // Turkish residential bay: alternating recessed balcony & double window
        const isBalcony = c === 1 || c === 3;
        if (isBalcony) {
          // Shaded balcony recess
          const bx = x0 + 10;
          const by = y0 + 18;
          const bw = cellW - 20;
          const bh = cellH - 22;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.fillRect(bx, by, bw, bh);

          // Sliding glass balcony door inside recess
          const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
          grad.addColorStop(0, palette.glassTop);
          grad.addColorStop(1, palette.glassBot);
          ctx.fillStyle = grad;
          ctx.fillRect(bx + 10, by + 8, bw - 20, bh - 12);

          // Mullion bar
          ctx.fillStyle = palette.trim;
          ctx.fillRect(bx + bw / 2 - 2, by + 8, 4, bh - 12);

          // Lower translucent glass / stone balcony balustrade
          ctx.fillStyle = palette.balconyRail;
          ctx.fillRect(bx - 2, by + bh - 34, bw + 4, 34);
          ctx.fillStyle = 'rgba(148, 197, 224, 0.32)';
          ctx.fillRect(bx + 3, by + bh - 30, bw - 6, 22);
          // Handrail
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(bx - 2, by + bh - 35, bw + 4, 4);

          if (isLit) {
            ectx.fillStyle = litChance > 0.78 ? '#ffe299' : '#f5b963';
            ectx.fillRect(bx + 12, by + 10, bw - 24, bh - 44);
          }
        } else {
          // Standard Turkish apartment double-sash window + sill
          const wx = x0 + 18;
          const wy = y0 + 28;
          const ww = cellW - 36;
          const wh = cellH - 52;

          // Window shadow recess
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

          const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          grad.addColorStop(0, palette.glassTop);
          grad.addColorStop(1, palette.glassBot);
          ctx.fillStyle = grad;
          ctx.fillRect(wx, wy, ww, wh);

          // Crisp PVC/aluminum frame + center vertical mullion
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 3;
          ctx.strokeRect(wx, wy, ww, wh);
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);

          // Exterior stone windowsill
          ctx.fillStyle = palette.band;
          ctx.fillRect(wx - 5, wy + wh + 2, ww + 10, 6);

          if (isLit) {
            ectx.fillStyle = litChance > 0.76 ? '#ffe7a8' : '#f7c16c';
            ectx.fillRect(wx + 3, wy + 3, ww / 2 - 5, wh - 6);
            ectx.fillRect(wx + ww / 2 + 2, wy + 3, ww / 2 - 5, wh - 6);
          }
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

function createRoofTileTexture(variant: 'terracotta' | 'anthracite' | 'flat'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'flat') {
    // Modern architectural gravel / bitumen flat roof deck
    ctx.fillStyle = '#5a6270';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = hash2d(i, 3, 9) * size;
      const y = hash2d(i, 4, 9) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 2);
    }
    // Subtle parapet seams
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, size - 8, size - 8);
  } else {
    const isTerra = variant === 'terracotta';
    ctx.fillStyle = isTerra ? '#a94b31' : '#3a4250';
    ctx.fillRect(0, 0, size, size);

    // Classic Anatolian clay tile courses (horizontal rows + vertical flutes)
    const rows = 12;
    const cols = 16;
    const rh = size / rows;
    const cw = size / cols;

    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      for (let c = 0; c < cols; c++) {
        const x = c * cw;
        const v = hash2d(c, r, isTerra ? 11 : 22);
        if (isTerra) {
          const rCol = Math.round(182 + v * 36);
          const gCol = Math.round(82 + v * 26);
          const bCol = Math.round(52 + v * 18);
          ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
        } else {
          const shade = Math.round(56 + v * 24);
          ctx.fillStyle = `rgb(${shade},${shade + 7},${shade + 15})`;
        }
        ctx.fillRect(x, y, cw - 1, rh - 1);

        // Tile rib highlight
        ctx.fillStyle = 'rgba(255,255,255,0.11)';
        ctx.fillRect(x + 2, y + 1, cw * 0.35, rh - 3);
      }
      // Course overlap shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y + rh - 3, size, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createEskisehirFacadeMaterials(): FacadeMaterialSet {
  const wallMaterials = PALETTES.map((palette, idx) => {
    const { map, emissiveMap } = createFacadeTexturePair(palette, idx + 1);
    return new THREE.MeshStandardMaterial({
      map,
      emissive: new THREE.Color(0xffd27d),
      emissiveMap,
      emissiveIntensity: 0.14,
      roughness: palette.isCommercial ? 0.25 : 0.78,
      metalness: palette.isCommercial ? 0.55 : 0.06,
      side: THREE.FrontSide,
    });
  });

  const roofMaterials = [
    new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('flat'),
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('terracotta'),
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
    new THREE.MeshStandardMaterial({
      map: createRoofTileTexture('anthracite'),
      roughness: 0.55,
      metalness: 0.22,
      side: THREE.DoubleSide,
    }),
  ];

  return { wallMaterials, roofMaterials };
}
