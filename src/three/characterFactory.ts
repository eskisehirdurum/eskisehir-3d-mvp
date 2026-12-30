import * as THREE from 'three';

export interface WalkingCharacterBundle {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  ring: THREE.Mesh;
  animate: (dt: number, isMoving: boolean, runBoost?: boolean) => void;
}

/**
 * Builds a clean, articulated 3D walking explorer character (third-person avatar)
 * with smooth stride animation, opposite arm swing, and a subtle ground locator ring
 * so users can walk through Eskişehir streets right alongside ESTRAM trams and 3D buildings.
 * Forward axis = +Z.
 */
export function buildWalkingCharacter(): WalkingCharacterBundle {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f, // Smart architectural navy coat
    roughness: 0.65,
    metalness: 0.08,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.7,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.75,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf1c29b,
    roughness: 0.6,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x261c15,
    roughness: 0.8,
  });
  const backpackMat = new THREE.MeshStandardMaterial({
    color: 0xea6d10, // Subtle Eskişehir orange accent pack for crisp visibility from behind!
    roughness: 0.6,
  });

  // Ground locator halo + shadow
  const ringGeo = new THREE.RingGeometry(0.65, 0.88, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  ring.position.y = 0.08;
  group.add(ring);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  // Legs (pivot at hip y = 0.92m)
  const makeLeg = (x: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, 0.92, 0);

    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.82, 0.24), pantsMat);
    legMesh.position.y = -0.41;
    legPivot.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.85, 0.05);
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyRoot.add(leftLeg);
  bodyRoot.add(rightLeg);

  // Torso (y = 0.92m .. 1.62m)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.3), jacketMat);
  torso.position.y = 1.26;
  bodyRoot.add(torso);

  // Crisp shirt front stripe
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.32), shirtMat);
  shirt.position.set(0, 1.27, 0.01);
  bodyRoot.add(shirt);

  // Sleek accent backpack on back (-Z) so third-person follow angle is ultra-clear
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.18), backpackMat);
  pack.position.set(0, 1.28, -0.21);
  bodyRoot.add(pack);

  // Arms (pivot at shoulder y = 1.54m)
  const makeArm = (x: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(x, 1.54, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.18), jacketMat);
    sleeve.position.y = -0.26;
    armPivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), skinMat);
    hand.position.y = -0.58;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = makeArm(-0.37);
  const rightArm = makeArm(0.37);
  bodyRoot.add(leftArm);
  bodyRoot.add(rightArm);

  // Head + Hair (y = 1.78m)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 8), skinMat);
  neck.position.y = 1.63;
  bodyRoot.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.3), skinMat);
  head.position.y = 1.82;
  bodyRoot.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.33), hairMat);
  hair.position.set(0, 1.94, -0.02);
  bodyRoot.add(hair);

  // Scale slightly (1.9x) so the walking explorer reads crisply next to 6-story apartment buildings & trams!
  group.scale.setScalar(1.9);

  let phase = 0;
  const animate = (dt: number, isMoving: boolean, runBoost = false) => {
    if (isMoving) {
      phase += dt * (runBoost ? 11.5 : 7.8);
      const swing = Math.sin(phase) * (runBoost ? 0.78 : 0.55);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
      bodyRoot.position.y = Math.abs(Math.sin(phase)) * 0.1;
    } else {
      phase += dt * 2.2;
      leftLeg.rotation.x *= 0.82;
      rightLeg.rotation.x *= 0.82;
      leftArm.rotation.x *= 0.82;
      rightArm.rotation.x *= 0.82;
      bodyRoot.position.y = Math.sin(phase) * 0.02;
    }
    const ringPulse = 1 + Math.sin(phase * 0.7) * 0.08;
    ring.scale.set(ringPulse, 1, ringPulse);
  };

  return { group, bodyRoot, leftLeg, rightLeg, leftArm, rightArm, ring, animate };
}
