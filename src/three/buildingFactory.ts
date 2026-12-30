import * as THREE from 'three';
import type { ProjectType } from '../data/eskisehirData';

export interface ArchitecturalBuildingBundle {
  group: THREE.Group;
  windowMaterials: THREE.MeshStandardMaterial[];
  accentRing: THREE.Mesh;
}

/**
 * Generates high-detail procedural architectural 3D models in real meters
 * (Y-up coordinate system, centered at ground origin 0,0,0) so developer
 * projects stand out dramatically above generic OSM gray extrusions.
 */
export function buildArchitecturalProject(
  type: ProjectType,
  accentHex: string
): ArchitecturalBuildingBundle {
  const group = new THREE.Group();
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  const accentColor = new THREE.Color(accentHex);

  // Shared premium PBR architectural materials
  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xe7dec8,
    roughness: 0.72,
    metalness: 0.05,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6cab3,
    roughness: 0.78,
    metalness: 0.04,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.35,
    metalness: 0.65,
  });
  const woodSoffitMat = new THREE.MeshStandardMaterial({
    color: 0x9b6b43,
    roughness: 0.65,
    metalness: 0.08,
  });
  const glassBalconyMat = new THREE.MeshPhysicalMaterial({
    color: 0x89c4d8,
    roughness: 0.12,
    metalness: 0.15,
    transmission: 0.35,
    transparent: true,
    opacity: 0.58,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x1e2e3d,
    roughness: 0.15,
    metalness: 0.8,
    emissive: new THREE.Color(0xffc773),
    emissiveIntensity: 0.25,
  });
  windowMaterials.push(windowMat);

  const retailWindowMat = new THREE.MeshStandardMaterial({
    color: 0x2c3b48,
    roughness: 0.1,
    metalness: 0.5,
    emissive: new THREE.Color(0xffe0a3),
    emissiveIntensity: 0.55,
  });
  windowMaterials.push(retailWindowMat);

  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x3f6b47,
    roughness: 0.92,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x333b48,
    roughness: 0.85,
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    color: 0x2f6b3c,
    roughness: 0.85,
  });
  const treeTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4033,
    roughness: 0.9,
  });

  const addTree = (x: number, z: number, scale = 1) => {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 2.2 * scale, 6),
      treeTrunkMat
    );
    trunk.position.set(x, 1.1 * scale, z);
    group.add(trunk);

    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.7 * scale, 1),
      treeFoliageMat
    );
    crown.position.set(x, 3.1 * scale, z);
    group.add(crown);
  };

  // Base landscaped site pad + selection glow border
  const siteW = type === 'villa' ? 76 : type === 'towers' ? 72 : 58;
  const siteD = type === 'villa' ? 54 : type === 'towers' ? 48 : 40;

  const siteBase = new THREE.Mesh(
    new THREE.BoxGeometry(siteW, 0.4, siteD),
    plazaMat
  );
  siteBase.position.y = 0.2;
  group.add(siteBase);

  const lawnPad = new THREE.Mesh(
    new THREE.BoxGeometry(siteW - 4, 0.46, siteD - 4),
    lawnMat
  );
  lawnPad.position.y = 0.23;
  group.add(lawnPad);

  // Subtle glowing parcel accent outline
  const ringGeo = new THREE.RingGeometry(
    Math.max(siteW, siteD) * 0.56,
    Math.max(siteW, siteD) * 0.59,
    48
  );
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const accentRing = new THREE.Mesh(ringGeo, ringMat);
  accentRing.position.y = 0.35;
  group.add(accentRing);

  if (type === 'residence' || type === 'mixed') {
    const W = type === 'mixed' ? 46 : 42;
    const D = type === 'mixed' ? 24 : 20;
    const floors = type === 'mixed' ? 7 : 6;
    const floorH = 3.35;
    const groundH = 4.6;

    // Ground commercial glazed volume
    const retailCore = new THREE.Mesh(
      new THREE.BoxGeometry(W - 2.4, groundH, D - 2.4),
      retailWindowMat
    );
    retailCore.position.y = 0.4 + groundH / 2;
    group.add(retailCore);

    // Ground perimeter architectural columns
    const colCount = 7;
    for (let i = 0; i < colCount; i++) {
      const x = -W / 2 + 1.2 + (i * (W - 2.4)) / (colCount - 1);
      for (const z of [-D / 2 + 0.8, D / 2 - 0.8]) {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, groundH, 0.9),
          darkMetalMat
        );
        col.position.set(x, 0.4 + groundH / 2, z);
        group.add(col);
      }
    }

    // Upper residential floors with recessed glazing, travertine slabs & glass balconies
    for (let f = 0; f < floors; f++) {
      const yBase = 0.4 + groundH + f * floorH;

      // Dark structural slab overhang
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(W + 0.8, 0.42, D + 1.4),
        darkMetalMat
      );
      slab.position.y = yBase + 0.21;
      group.add(slab);

      // Recessed glazed interior core
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(W - 3.0, floorH - 0.42, D - 3.2),
        windowMat
      );
      core.position.y = yBase + 0.42 + (floorH - 0.42) / 2;
      group.add(core);

      // Travertine stone vertical piers
      const pierXs = [-W / 2 + 0.7, -W * 0.18, W * 0.18, W / 2 - 0.7];
      for (const px of pierXs) {
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, floorH - 0.1, D + 0.3),
          travertineMat
        );
        pier.position.set(px, yBase + floorH / 2, 0);
        group.add(pier);
      }

      // Balcony glass railings front & back
      for (const zSign of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(W - 2.6, 1.15, 0.14),
          glassBalconyMat
        );
        rail.position.set(0, yBase + 0.98, zSign * (D / 2 + 0.55));
        group.add(rail);

        const handrail = new THREE.Mesh(
          new THREE.BoxGeometry(W - 2.5, 0.1, 0.18),
          darkMetalMat
        );
        handrail.position.set(0, yBase + 1.56, zSign * (D / 2 + 0.55));
        group.add(handrail);
      }
    }

    // Top cornice & setback penthouse terrace
    const roofY = 0.4 + groundH + floors * floorH;
    const roofDeck = new THREE.Mesh(
      new THREE.BoxGeometry(W + 1.2, 0.55, D + 1.6),
      travertineMat
    );
    roofDeck.position.y = roofY + 0.27;
    group.add(roofDeck);

    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.72, 3.4, D * 0.68),
      windowMat
    );
    penthouse.position.y = roofY + 0.55 + 1.7;
    group.add(penthouse);

    const pentRoof = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.78, 0.45, D * 0.76),
      darkMetalMat
    );
    pentRoof.position.y = roofY + 0.55 + 3.55;
    group.add(pentRoof);

    // Rooftop terrace glass perimeter
    const terraceGlass = new THREE.Mesh(
      new THREE.BoxGeometry(W - 1.2, 1.2, D - 0.6),
      glassBalconyMat
    );
    terraceGlass.position.y = roofY + 1.15;
    group.add(terraceGlass);

    // Warm LED crown strip
    const crownLed = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.79, 0.18, D * 0.77),
      new THREE.MeshBasicMaterial({ color: accentColor })
    );
    crownLed.position.y = roofY + 0.55 + 3.25;
    group.add(crownLed);

    // Courtyard trees
    addTree(-W / 2 - 4, D / 2 + 3, 1.1);
    addTree(-W / 4, D / 2 + 5, 0.9);
    addTree(W / 4, D / 2 + 5, 1.0);
    addTree(W / 2 + 4, D / 2 + 3, 1.15);
    addTree(-W / 2 - 4, -D / 2 - 3, 1.0);
    addTree(W / 2 + 4, -D / 2 - 3, 1.05);
  } else if (type === 'villa') {
    // 4 Luxury cantilevered modern villas with pools
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.12,
      metalness: 0.2,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.35,
    });

    const positions: [number, number][] = [
      [-18, -11],
      [18, -11],
      [-18, 11],
      [18, 11],
    ];

    positions.forEach(([vx, vz]) => {
      const villa = new THREE.Group();
      villa.position.set(vx, 0.45, vz);

      // Ground stone base
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(15, 3.6, 10.5),
        warmStoneMat
      );
      lower.position.y = 1.8;
      villa.add(lower);

      // Panoramic glass front
      const lowerGlass = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 3.0, 10.8),
        windowMat
      );
      lowerGlass.position.y = 1.75;
      villa.add(lowerGlass);

      // Cantilevered upper floor with warm wood soffit
      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(16.8, 3.4, 11.8),
        travertineMat
      );
      upper.position.set(1.0, 5.4, 0.5);
      villa.add(upper);

      const upperGlass = new THREE.Mesh(
        new THREE.BoxGeometry(13.2, 2.5, 12.1),
        windowMat
      );
      upperGlass.position.set(1.0, 5.35, 0.5);
      villa.add(upperGlass);

      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(17.4, 0.35, 12.4),
        woodSoffitMat
      );
      soffit.position.set(1.0, 3.7, 0.5);
      villa.add(soffit);

      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(17.6, 0.4, 12.6),
        darkMetalMat
      );
      roofCap.position.set(1.0, 7.25, 0.5);
      villa.add(roofCap);

      // Private swimming pool
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.25, 3.6),
        poolMat
      );
      pool.position.set(-1.5, 0.14, 8.2);
      villa.add(pool);

      group.add(villa);
    });

    addTree(-31, -18, 1.2);
    addTree(31, -18, 1.15);
    addTree(-31, 18, 1.1);
    addTree(31, 18, 1.25);
    addTree(0, 0, 1.3);
  } else {
    // Twin stepped panoramic towers connected by landscaped podium
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(58, 4.4, 28),
      darkMetalMat
    );
    podium.position.y = 2.6;
    group.add(podium);

    const podiumGlass = new THREE.Mesh(
      new THREE.BoxGeometry(56, 3.4, 28.4),
      retailWindowMat
    );
    podiumGlass.position.y = 2.4;
    group.add(podiumGlass);

    const buildTower = (tx: number, floors: number) => {
      const tw = 21;
      const td = 20;
      const fh = 3.25;
      for (let f = 0; f < floors; f++) {
        const y = 4.8 + f * fh;
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(tw + 0.8, 0.36, td + 0.8),
          travertineMat
        );
        slab.position.set(tx, y + 0.18, 0);
        group.add(slab);

        const core = new THREE.Mesh(
          new THREE.BoxGeometry(tw - 1.4, fh - 0.36, td - 1.4),
          windowMat
        );
        core.position.set(tx, y + 0.36 + (fh - 0.36) / 2, 0);
        group.add(core);

        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(tw + 0.5, 1.0, td + 0.5),
          glassBalconyMat
        );
        rail.position.set(tx, y + 0.85, 0);
        group.add(rail);
      }
      const topY = 4.8 + floors * fh;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 1.1, 0.7, td + 1.1),
        darkMetalMat
      );
      cap.position.set(tx, topY + 0.35, 0);
      group.add(cap);

      const led = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 1.2, 0.22, td + 1.2),
        new THREE.MeshBasicMaterial({ color: accentColor })
      );
      led.position.set(tx, topY + 0.78, 0);
      group.add(led);
    };

    buildTower(-15, 10);
    buildTower(15, 8);

    addTree(-31, 16, 1.2);
    addTree(0, 17, 1.1);
    addTree(31, 16, 1.2);
    addTree(-31, -16, 1.1);
    addTree(31, -16, 1.15);
  }

  return { group, windowMaterials, accentRing };
}
