import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

const ENEMY_CONFIGS = {
  orc: {
    name: 'Orc Marauder',
    sub: 'LV 2 · GOBLINOID RAIDER',
    maxHp: 95,
    damage: 14,
    speed: 5.2,
    attackRange: 2.6,
    aggroRange: 24,
    hitRadius: 1.05,
    hitHeight: 1.3,
    xp: 55,
    gold: 18,
  },
  warlord: {
    name: 'Uruk Warlord Azog',
    sub: 'LV 4 · OUTPOST CHAMPION',
    maxHp: 210,
    damage: 22,
    speed: 5.4,
    attackRange: 3.1,
    aggroRange: 26,
    hitRadius: 1.3,
    hitHeight: 1.65,
    xp: 135,
    gold: 55,
  },
  wight: {
    name: 'Barrow-Wight',
    sub: 'LV 3 · UNDEAD SPECTER',
    maxHp: 115,
    damage: 16,
    speed: 4.8,
    attackRange: 3.0,
    rangedRange: 18,
    aggroRange: 28,
    hitRadius: 1.05,
    hitHeight: 1.5,
    xp: 75,
    gold: 26,
  },
  golem: {
    name: 'Runic Stone Golem',
    sub: 'LV 5 · ANCIENT GUARDIAN',
    maxHp: 260,
    damage: 26,
    speed: 3.4,
    attackRange: 3.6,
    aggroRange: 26,
    hitRadius: 1.65,
    hitHeight: 2.1,
    xp: 160,
    gold: 65,
  },
  drake: {
    name: 'Vaeloryx the Fell-Drake',
    sub: 'LV 7 · ELDER WYRM OF THE PEAKS',
    maxHp: 380,
    damage: 22,
    speed: 14.0,
    attackRange: 42,
    aggroRange: 95,
    hitRadius: 3.8,
    hitHeight: 0.0,
    xp: 350,
    gold: 200,
    isFlying: true,
  },
  balrog: {
    name: "Durin's Echo (Balrog)",
    sub: 'LV 8 · DEMON OF SHADOW & FLAME',
    maxHp: 460,
    damage: 28,
    speed: 4.5,
    attackRange: 4.6,
    rangedRange: 26,
    aggroRange: 34,
    hitRadius: 2.1,
    hitHeight: 2.6,
    xp: 450,
    gold: 300,
    isDungeon: true,
  },
};

function buildOrcMesh(textures) {
  const grp = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ map: textures.bark.map, color: 0x3b4832, roughness: 0.86 });
  const armorMat = new THREE.MeshStandardMaterial({
    map: textures.mithril.map,
    normalMap: textures.mithril.normalMap,
    color: 0x2c2f34,
    metalness: 0.78,
    roughness: 0.46,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ map: textures.bark.map, color: 0x3a281d, roughness: 0.88 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4c24 });
  const steelMat = new THREE.MeshStandardMaterial({ map: textures.mithril.map, color: 0xa2acb8, metalness: 0.9, roughness: 0.25 });

  // Armored Iron Cuirass & Pauldrons
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.96, 10), armorMat);
  torso.position.y = 1.24;
  torso.scale.set(1.12, 1.0, 0.72);
  torso.castShadow = true;
  grp.add(torso);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat);
    pauldron.position.set(side * 0.56, 1.62, 0);
    pauldron.rotation.z = side * -0.45;
    pauldron.castShadow = true;
    grp.add(pauldron);
  }

  // Sculpted Head & Iron Horned War-Helm
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
  head.position.y = 1.96;
  head.scale.set(0.95, 1.05, 1.0);
  head.castShadow = true;
  grp.add(head);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.265, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), armorMat);
  helm.position.y = 2.01;
  grp.add(helm);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
    eye.position.set(s * 0.09, 1.98, 0.22);
    grp.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 6), leatherMat);
    horn.position.set(s * 0.22, 2.16, 0.04);
    horn.rotation.z = s * -0.65;
    grp.add(horn);
  }

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.80, 8), leatherMat);
  leftLeg.position.set(-0.22, 0.40, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.22;
  grp.add(leftLeg, rightLeg);

  const armPivot = new THREE.Group();
  armPivot.position.set(0.58, 1.54, 0);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.72, 8), skinMat);
  arm.position.y = -0.32;
  armPivot.add(arm);

  const cleaver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 0.18), steelMat);
  cleaver.position.set(0, -0.78, 0.35);
  cleaver.rotation.x = Math.PI / 2.6;
  armPivot.add(cleaver);
  grp.add(armPivot);

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.72, 8), skinMat);
  leftArm.position.set(-0.58, 1.24, 0);
  grp.add(leftArm);

  return { grp, armPivot, leftLeg, rightLeg };
}

function buildWightMesh() {
  const grp = new THREE.Group();
  const robeMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.9 });
  const spectralMat = new THREE.MeshStandardMaterial({
    color: 0x62f2ff,
    emissive: 0x1ec8ff,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.15, 8), robeMat);
  cloak.position.y = 1.28;
  cloak.castShadow = true;
  grp.add(cloak);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.6, 7), robeMat);
  hood.position.y = 2.42;
  grp.add(hood);

  // Spectral Crown & Glowing Eyes
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 12), spectralMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 2.55;
  grp.add(crown);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), spectralMat);
    eye.position.set(s * 0.1, 2.26, 0.24);
    grp.add(eye);
  }

  const armPivot = new THREE.Group();
  armPivot.position.set(0.55, 1.75, 0.1);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.35, 0.04), spectralMat);
  blade.position.set(0, -0.35, 0.45);
  blade.rotation.x = Math.PI / 2.4;
  armPivot.add(blade);
  grp.add(armPivot);

  const auraLight = new THREE.PointLight(0x3ad8ff, 4.5, 10, 1.7);
  auraLight.position.set(0, 1.9, 0.3);
  grp.add(auraLight);

  return { grp, armPivot };
}

function buildGolemMesh(textures) {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    color: 0x5d646e,
    roughness: 0.85,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0xffbb44,
    emissive: 0xff7b1a,
    emissiveIntensity: 2.5,
  });

  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), stoneMat);
  body.position.y = 2.25;
  body.scale.set(1.15, 1.15, 0.9);
  body.castShadow = true;
  grp.add(body);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), runeMat);
  core.position.set(0, 2.3, 0.92);
  grp.add(core);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.85), stoneMat);
  head.position.y = 3.65;
  head.castShadow = true;
  grp.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.08), runeMat);
  visor.position.set(0, 3.68, 0.43);
  grp.add(visor);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.3, 0.65), stoneMat);
  leftLeg.position.set(-0.55, 0.65, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.55;
  grp.add(leftLeg, rightLeg);

  const armPivot = new THREE.Group();
  armPivot.position.set(1.45, 2.75, 0);
  const fist = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.85, 0.68), stoneMat);
  fist.position.y = -0.85;
  fist.castShadow = true;
  armPivot.add(fist);
  grp.add(armPivot);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.75, 0.65), stoneMat);
  leftArm.position.set(-1.45, 1.9, 0);
  leftArm.castShadow = true;
  grp.add(leftArm);

  const light = new THREE.PointLight(0xff8a2b, 5, 12, 1.6);
  light.position.set(0, 2.4, 1.2);
  grp.add(light);

  return { grp, armPivot, leftLeg, rightLeg };
}

function createDragonWingGeometry() {
  // Sculpted scalloped bat-like dragon wing membrane (replaces flat rectangle!)
  const s = new THREE.Shape();
  s.moveTo(0, 0.8);
  s.quadraticCurveTo(3.2, 2.2, 7.6, 1.5);      // Leading wing-arm edge
  s.quadraticCurveTo(9.4, 0.6, 10.2, -0.8);    // Wingtip claw point
  s.quadraticCurveTo(8.1, -1.2, 7.1, -3.2);    // Scallop 1
  s.quadraticCurveTo(5.2, -1.7, 4.2, -3.6);    // Scallop 2
  s.quadraticCurveTo(2.4, -1.8, 1.4, -3.2);    // Scallop 3
  s.quadraticCurveTo(0.4, -1.6, 0, -1.4);      // Trailing flank root
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function buildFellDrakeMesh(textures) {
  const grp = new THREE.Group();
  const scaleMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    color: 0x22191c,
    roughness: 0.56,
    metalness: 0.42,
  });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0x3b2c2a, roughness: 0.65, metalness: 0.25 });
  const membraneMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    color: 0x4f1e18,
    roughness: 0.78,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xff7b22 });

  // Muscular Barrel Chest & Tapered Dragon Torso
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), scaleMat);
  chest.scale.set(0.92, 0.88, 1.85);
  chest.position.set(0, 0, 0.6);
  chest.castShadow = true;
  grp.add(chest);

  const hind = new THREE.Mesh(new THREE.ConeGeometry(1.25, 4.2, 10), scaleMat);
  hind.rotation.x = -Math.PI / 2;
  hind.position.set(0, -0.1, -2.6);
  grp.add(hind);

  // Sinuous Curved Dragon Neck (2 segments)
  const neck1 = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.96, 2.2, 9), scaleMat);
  neck1.rotation.x = Math.PI / 2.6;
  neck1.position.set(0, 0.55, 3.0);
  grp.add(neck1);

  const neck2 = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 2.1, 9), scaleMat);
  neck2.rotation.x = Math.PI / 2.2;
  neck2.position.set(0, 1.12, 4.8);
  grp.add(neck2);

  // Sculpted Horned Dragon Skull & Glowing Maw
  const skull = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.4, 7), scaleMat);
  skull.rotation.x = Math.PI / 2;
  skull.scale.set(0.9, 1.0, 0.62);
  skull.position.set(0, 1.38, 6.45);
  grp.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.22, 1.45), scaleMat);
  jaw.position.set(0, 1.06, 6.15);
  jaw.rotation.x = 0.14;
  grp.add(jaw);

  const mawGlow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), fireMat);
  mawGlow.position.set(0, 1.18, 6.1);
  grp.add(mawGlow);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), fireMat);
    eye.position.set(s * 0.40, 1.50, 6.45);
    grp.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.75, 6), boneMat);
    horn.position.set(s * 0.44, 1.92, 5.15);
    horn.rotation.set(-0.92, 0, s * -0.25);
    grp.add(horn);
  }

  // Dorsal Spine Ridge Plates along back & tail
  for (let i = 0; i < 8; i++) {
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.72 - i * 0.05, 5), boneMat);
    ridge.position.set(0, 1.18 - i * 0.14, 2.4 - i * 1.15);
    ridge.rotation.x = -0.35;
    grp.add(ridge);
  }

  // Long Sweeping Tail + Obsidian Spade Tip
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.62, 7.6, 8), scaleMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, -0.2, -7.8);
  grp.add(tail);

  const spade = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), boneMat);
  spade.scale.set(1.2, 0.22, 1.8);
  spade.position.set(0, -0.2, -11.5);
  grp.add(spade);

  // Scalloped Bat-Membrane Articulated Wings
  const wingGeo = createDragonWingGeometry();

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.95, 0.65, 1.0);
  const rightWing = new THREE.Mesh(wingGeo, membraneMat);
  rightWing.castShadow = true;
  rightWingPivot.add(rightWing);
  // Leading wing bone spar
  const rightBone = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 8.2, 6), boneMat);
  rightBone.rotation.z = Math.PI / 2;
  rightBone.position.set(4.1, 0.05, 1.2);
  rightWingPivot.add(rightBone);

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.95, 0.65, 1.0);
  const leftWing = new THREE.Mesh(wingGeo, membraneMat);
  leftWing.scale.x = -1;
  leftWing.castShadow = true;
  leftWingPivot.add(leftWing);
  const leftBone = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 8.2, 6), boneMat);
  leftBone.rotation.z = Math.PI / 2;
  leftBone.position.set(-4.1, 0.05, 1.2);
  leftWingPivot.add(leftBone);

  grp.add(leftWingPivot, rightWingPivot);

  const fireLight = new THREE.PointLight(0xff6622, 14, 34, 1.3);
  fireLight.position.set(0, 1.0, 6.2);
  grp.add(fireLight);

  return { grp, leftWingPivot, rightWingPivot };
}

function buildBalrogMesh(textures) {
  const grp = new THREE.Group();
  const obsidianMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    color: 0x161216,
    roughness: 0.72,
    metalness: 0.35,
  });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff9a33,
    emissive: 0xff4c0a,
    emissiveIntensity: 3.2,
    roughness: 0.25,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x180e12,
    roughness: 0.9,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });

  // Colossal Demon Torso + Glowing Molten Rib-Fissures
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.88, 2.3, 10), obsidianMat);
  torso.position.y = 2.65;
  torso.castShadow = true;
  grp.add(torso);

  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.02 - i * 0.08, 0.08, 6, 14), magmaMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = 2.25 + i * 0.45;
    grp.add(rib);
  }

  // Crowned Horned Balrog Skull
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), obsidianMat);
  head.position.set(0, 4.18, 0.2);
  grp.add(head);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), magmaMat);
    eye.position.set(s * 0.22, 4.24, 0.72);
    grp.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.45, 7), obsidianMat);
    horn.position.set(s * 0.65, 4.65, 0.0);
    horn.rotation.z = s * -0.82;
    grp.add(horn);

    // Towering Shadow Wings
    const wing = new THREE.Mesh(createDragonWingGeometry(), wingMat);
    wing.scale.set(s * 0.45, 0.45, 0.45);
    wing.rotation.set(Math.PI / 2.3, s * -0.4, 0);
    wing.position.set(s * 0.85, 3.3, -0.75);
    grp.add(wing);
  }

  // Massive Legs
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 1.55, 8), obsidianMat);
  leftLeg.position.set(-0.55, 0.78, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.55;
  grp.add(leftLeg, rightLeg);

  // Fiery Greatsword Arm Pivot
  const armPivot = new THREE.Group();
  armPivot.position.set(1.38, 3.35, 0);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 1.55, 8), obsidianMat);
  arm.position.y = -0.68;
  armPivot.add(arm);

  const flameBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.1, 0.34), magmaMat);
  flameBlade.position.set(0, -1.65, 1.15);
  flameBlade.rotation.x = Math.PI / 2.5;
  armPivot.add(flameBlade);
  grp.add(armPivot);

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 1.55, 8), obsidianMat);
  leftArm.position.set(-1.38, 2.65, 0);
  grp.add(leftArm);

  const fireAura = new THREE.PointLight(0xff5214, 22, 26, 1.35);
  fireAura.position.set(0, 3.2, 0.9);
  grp.add(fireAura);

  return { grp, armPivot, leftLeg, rightLeg };
}

export class EnemyEntity {
  constructor(type, x, z, engine, customY = null, gltfManager = null) {
    this.type = type;
    const cfg = ENEMY_CONFIGS[type];
    Object.assign(this, cfg);
    this.hp = this.maxHp;
    this.dead = false;
    this.deathTimer = 0;
    this.zone = this.isDungeon ? 'dungeon' : 'surface';

    const startY = customY !== null ? customY : getTerrainHeight(x, z);
    this.homePos = new THREE.Vector3(x, startY, z);
    this.pos = this.homePos.clone();
    this.vel = new THREE.Vector3();

    this.state = 'idle'; // idle, chase, windup, recover, stagger
    this.stateTimer = 0;
    this.attackCooldown = 0;
    this.rangedCooldown = 2.0;
    this.chillTimer = 0;
    this.burnTimer = 0;
    this.burnTick = 0;
    this.flashTimer = 0;
    this.orbitAngle = Math.random() * Math.PI * 2;
    this.roarCooldown = 8 + Math.random() * 8;
    this.provoked = false;

    if (type === 'orc' || type === 'warlord') {
      const parts = buildOrcMesh(engine.textures);
      this.mesh = parts.grp;
      if (type === 'warlord') this.mesh.scale.setScalar(1.32);
      this.armPivot = parts.armPivot;
      this.leftLeg = parts.leftLeg;
      this.rightLeg = parts.rightLeg;
    } else if (type === 'wight') {
      const parts = buildWightMesh();
      this.mesh = parts.grp;
      this.armPivot = parts.armPivot;
    } else if (type === 'golem') {
      const parts = buildGolemMesh(engine.textures);
      this.mesh = parts.grp;
      this.armPivot = parts.armPivot;
      this.leftLeg = parts.leftLeg;
      this.rightLeg = parts.rightLeg;
    } else if (type === 'drake') {
      const parts = buildFellDrakeMesh(engine.textures);
      this.mesh = parts.grp;
      this.leftWingPivot = parts.leftWingPivot;
      this.rightWingPivot = parts.rightWingPivot;
      this.pos.y = 34;
    } else if (type === 'balrog') {
      const parts = buildBalrogMesh(engine.textures);
      this.mesh = parts.grp;
      this.armPivot = parts.armPivot;
      this.leftLeg = parts.leftLeg;
      this.rightLeg = parts.rightLeg;
    }

    this.gltfManager = gltfManager;
    this.riggedModel = {
      file: {
        orc: 'orc_warrior.glb',
        warlord: 'orc_chieftain.glb',
        wight: 'antler_wraith.glb',
        golem: 'stone_golem.glb',
        drake: 'elder_dragon.glb',
        balrog: 'lava_brute.glb',
      }[type],
      scale: type === 'drake' ? 1.55
        : type === 'warlord' ? 1.1
          : type === 'golem' ? 1.35
            : type === 'balrog' ? 1.4 : 1.0,
    };
    this.riggedModelLoaded = false;

    this.baseMeshScale = this.mesh.scale.x;
    this.mesh.position.copy(this.pos);
    this.mesh.visible = (this.zone === 'surface');
    engine.scene.add(this.mesh);
  }

  getHitCenter() {
    return new THREE.Vector3(this.pos.x, this.pos.y + this.hitHeight, this.pos.z);
  }

  syncRiggedAnimation(hints, once = false) {
    this.mesh.userData.gltfInstance?.play(hints, once);
  }

  maybeLoadRiggedModel(playerPos) {
    if (this.riggedModelLoaded || !this.gltfManager || !this.riggedModel.file || !this.mesh.visible) return;
    const threshold = this.type === 'drake' ? 120 : this.type === 'balrog' ? 42 : 58;
    if (this.pos.distanceToSquared(playerPos) > threshold * threshold) return;
    this.riggedModelLoaded = true;
    this.gltfManager.attachOptionalGLTF(this.mesh, this.type, this.riggedModel.file, this.riggedModel.scale)
      .then(inst => {
        if (!inst) return;
        if (this.type === 'drake') inst.play(['fly', 'flight']);
        if (this.dead) inst.play(['die', 'death'], true);
      });
  }

  takeDamage(amount, element, knockDir, knockStrength = 5) {
    if (this.dead) return false;
    this.provoked = true;
    // Brittle bonus if chilled and hit by melee/fire
    let finalDmg = amount;
    if (this.chillTimer > 0 && element !== 'frost') finalDmg *= 1.18;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.flashTimer = 0.16;

    if (element === 'frost') this.chillTimer = 4.5;
    if (element === 'fire') this.burnTimer = 3.5;

    if (!this.isFlying && knockDir) {
      const resist = this.type === 'golem' ? 0.35 : 1.0;
      this.vel.addScaledVector(knockDir, knockStrength * resist);
      if (knockStrength >= 10) {
        this.state = 'stagger';
        this.stateTimer = 1.15;
      }
    }

    if (this.hp <= 0) {
      this.dead = true;
      this.deathTimer = 2.0;
      this.syncRiggedAnimation(['die', 'death'], true);
      return true; // killed
    }
    return false;
  }

  stagger(duration = 1.4) {
    if (this.dead || this.isFlying) return;
    this.state = 'stagger';
    this.stateTimer = duration;
  }

  update(dt, elapsed, playerPos, magicSystem, onAttackPlayer, audio) {
    this.maybeLoadRiggedModel(playerPos);
    if (this.dead) {
      this.deathTimer -= dt;
      if (this.isFlying) {
        this.pos.y = Math.max(getTerrainHeight(this.pos.x, this.pos.z) + 1.2, this.pos.y - dt * 18);
        this.mesh.rotation.z += dt * 1.4;
      } else {
        this.mesh.rotation.x = THREE.MathUtils.lerp(this.mesh.rotation.x, -Math.PI / 2, dt * 6);
        this.mesh.position.y -= dt * 0.35;
      }
      this.mesh.position.copy(this.pos);
      this.syncRiggedAnimation(['fly', 'flight', 'idle']);
      if (this.deathTimer <= 0) {
        this.mesh.visible = false;
      }
      return;
    }

    // Elemental Burn DoT
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnTick += dt;
      if (this.burnTick >= 0.65) {
        this.burnTick = 0;
        this.hp = Math.max(1, this.hp - 5);
        magicSystem.spawnBurst(this.getHitCenter(), 0xff7722, 4, 3, 0.3, 0.7);
      }
    }
    if (this.chillTimer > 0) this.chillTimer -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.rangedCooldown > 0) this.rangedCooldown -= dt;

    // SPECIAL AI: SOARING FELL-DRAKE VAELORYX
    if (this.isFlying) {
      this.orbitAngle += dt * (this.provoked ? 0.34 : 0.18);
      const centerX = this.provoked ? THREE.MathUtils.lerp(0, playerPos.x, 0.45) : 0;
      const centerZ = this.provoked ? THREE.MathUtils.lerp(-35, playerPos.z, 0.45) : -28;
      const orbitR = this.provoked ? 28 : 52;
      const targetX = centerX + Math.cos(this.orbitAngle) * orbitR;
      const targetZ = centerZ + Math.sin(this.orbitAngle) * orbitR;
      const groundH = getTerrainHeight(targetX, targetZ);
      const targetY = groundH + (this.provoked ? 16 + Math.sin(elapsed * 1.4) * 5 : 32 + Math.sin(elapsed * 0.7) * 6);

      const prevPos = this.pos.clone();
      this.pos.lerp(new THREE.Vector3(targetX, targetY, targetZ), dt * 2.2);
      const heading = this.pos.clone().sub(prevPos);
      if (heading.lengthSq() > 0.0001) {
        this.mesh.lookAt(this.pos.clone().add(heading));
        const turnRate = this.provoked ? 0.34 : 0.18;
        const bank = THREE.MathUtils.clamp(-Math.cos(this.orbitAngle) * turnRate * 0.8, -0.42, 0.42);
        const climb = THREE.MathUtils.clamp((targetY - prevPos.y) * 0.018, -0.18, 0.18);
        this.mesh.rotateZ(bank);
        this.mesh.rotateX(climb);
      }
      this.mesh.position.copy(this.pos);

      // The imported wyrm's Fly clip animates its wings, spine, neck, jaw,
      // tail, and legs. The placeholder wings are hidden once the GLB loads.
      this.syncRiggedAnimation(['fly', 'flight']);

      // Wing flap animation
      const flap = Math.sin(elapsed * 4.6) * 0.58;
      this.leftWingPivot.rotation.z = flap;
      this.rightWingPivot.rotation.z = -flap;

      // Occasional echoing dragon roar
      this.roarCooldown -= dt;
      if (this.roarCooldown <= 0) {
        this.roarCooldown = this.provoked ? 11 : 22;
        if (audio) audio.playDragonRoar(this.pos, playerPos);
      }

      // Swoop & Fire Breath attack when provoked or player near Watchtower
      const distPlayer = this.pos.distanceTo(playerPos);
      if ((this.provoked || playerPos.z < -48) && distPlayer < 48 && this.rangedCooldown <= 0) {
        this.rangedCooldown = 4.2;
        const aimDir = playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(this.pos).normalize();
        magicSystem.spawnEnemyProjectile(this.pos.clone().add(new THREE.Vector3(0, -0.5, 0)), aimDir, 0xff6622, this.damage, 30);
        if (audio) audio.playSpellCast('fire');
      }
      return;
    }

    // GROUND ENEMIES (Orc, Barrow-Wight, Stone Golem, Balrog)
    // Apply knockback friction
    this.pos.addScaledVector(this.vel, dt);
    this.vel.multiplyScalar(Math.max(0, 1 - dt * 6.5));
    const groundY = this.zone === 'dungeon' ? this.homePos.y : getTerrainHeight(this.pos.x, this.pos.z);
    this.pos.y = this.type === 'wight' ? groundY + 0.32 + Math.sin(elapsed * 3.5) * 0.18 : groundY;

    const toPlayer = new THREE.Vector3(playerPos.x - this.pos.x, 0, playerPos.z - this.pos.z);
    const dist = toPlayer.length();
    const moveSpeed = this.speed * (this.chillTimer > 0 ? 0.5 : 1.0);

    if (this.state === 'stagger') {
      this.stateTimer -= dt;
      this.mesh.rotation.z = Math.sin(elapsed * 22) * 0.14;
      if (this.stateTimer <= 0) {
        this.mesh.rotation.z = 0;
        this.state = 'chase';
      }
    } else if (this.state === 'windup') {
      // Clear telegraphed weapon windup so player can parry with [F]!
      this.stateTimer -= dt;
      if (this.armPivot) {
        this.armPivot.rotation.x = THREE.MathUtils.lerp(this.armPivot.rotation.x, -2.1, dt * 10);
      }
      if (this.stateTimer <= 0) {
        // Strike!
        if (this.armPivot) this.armPivot.rotation.x = 1.1;
        if (dist <= this.attackRange + 0.9) {
          onAttackPlayer(this, this.damage);
        }
        this.state = 'recover';
        this.stateTimer = 0.52;
        this.attackCooldown = this.type === 'golem' ? 1.6 : 1.05;
      }
    } else if (this.state === 'recover') {
      this.stateTimer -= dt;
      if (this.armPivot) {
        this.armPivot.rotation.x = THREE.MathUtils.lerp(this.armPivot.rotation.x, 0, dt * 7);
      }
      if (this.stateTimer <= 0) this.state = 'chase';
    } else {
      // Idle or Chase
      const engaged = this.provoked || dist < this.aggroRange;
      if (engaged && dist < 56) {
        this.state = 'chase';
        const dir = toPlayer.normalize();
        this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

        // Barrow-Wight ranged soul bolt OR Balrog ranged lava fireball!
        if ((this.type === 'wight' || this.type === 'balrog') && dist > 6.5 && dist < this.rangedRange && this.rangedCooldown <= 0) {
          this.rangedCooldown = this.type === 'balrog' ? 3.5 : 3.2;
          const aim = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(this.getHitCenter()).normalize();
          const col = this.type === 'balrog' ? 0xff6622 : 0x52ebff;
          const dmg = this.type === 'balrog' ? 20 : 12;
          magicSystem.spawnEnemyProjectile(this.getHitCenter(), aim, col, dmg, 26);
          if (audio) audio.playSpellCast(this.type === 'balrog' ? 'fire' : 'frost');
        }

        if (dist > this.attackRange * 0.85) {
          this.pos.x += dir.x * moveSpeed * dt;
          this.pos.z += dir.z * moveSpeed * dt;
          // Walk leg cycle
          if (this.leftLeg && this.rightLeg) {
            const swing = Math.sin(elapsed * 8.5) * 0.45;
            this.leftLeg.rotation.x = swing;
            this.rightLeg.rotation.x = -swing;
          }
        } else if (this.attackCooldown <= 0) {
          this.state = 'windup';
          this.stateTimer = this.type === 'golem' ? 0.65 : 0.44;
        }
      } else {
        this.state = 'idle';
        // Gentle idle patrol around homePos
        const patrolX = this.homePos.x + Math.cos(elapsed * 0.45 + this.orbitAngle) * 3.5;
        const patrolZ = this.homePos.z + Math.sin(elapsed * 0.45 + this.orbitAngle) * 3.5;
        const toPatrol = new THREE.Vector3(patrolX - this.pos.x, 0, patrolZ - this.pos.z);
        if (toPatrol.length() > 0.4) {
          toPatrol.normalize();
          this.pos.x += toPatrol.x * 1.4 * dt;
          this.pos.z += toPatrol.z * 1.4 * dt;
          this.mesh.rotation.y = Math.atan2(toPatrol.x, toPatrol.z);
        }
      }
    }

    // Hit flash scale punch
    const s = this.flashTimer > 0 ? 1.07 : 1.0;
    this.mesh.scale.setScalar(this.baseMeshScale * s);
    this.mesh.position.copy(this.pos);
    const animationHints = this.state === 'windup'
      ? (this.type === 'orc' || this.type === 'warlord' ? ['idle', 'walk'] : ['attack', 'bite', 'roar'])
      : this.state === 'chase' ? ['walk', 'run'] : ['idle', 'walk'];
    this.syncRiggedAnimation(animationHints);
  }
}

export function spawnValeEnemies(engine, gltfManager = null, dungeonY = -180) {
  const list = [
    // Orc Raider Outpost (East: 56, 8) + Champion Mini-Boss
    new EnemyEntity('orc', 46, 12, engine, null, gltfManager),
    new EnemyEntity('warlord', 55, 5, engine, null, gltfManager),
    new EnemyEntity('orc', 60, 14, engine, null, gltfManager),
    new EnemyEntity('orc', 26, 22, engine, null, gltfManager),

    // Elven Barrow Ruins (West: -52, -8)
    new EnemyEntity('wight', -45, -6, engine, null, gltfManager),
    new EnemyEntity('wight', -55, -13, engine, null, gltfManager),
    new EnemyEntity('wight', -50, 0, engine, null, gltfManager),

    // Ancient Waystone Circle (North-West: -34, -56)
    new EnemyEntity('wight', -30, -50, engine, null, gltfManager),
    new EnemyEntity('orc', -39, -59, engine, null, gltfManager),

    // Watchtower of Caras-Vael Guardian (North: 0, -72)
    new EnemyEntity('golem', 0, -59, engine, null, gltfManager),

    // Soaring Elder Fell-Drake Vaeloryx above the Vale!
    new EnemyEntity('drake', 0, -35, engine, null, gltfManager),

    // UNDERGROUND MINES OF KHAZAD-VAEL BOSS & GUARDIANS
    new EnemyEntity('balrog', 0, -58, engine, dungeonY, gltfManager),
  ];
  // Add 2 subterranean Dungeon Wights guarding the Hall of Pillars
  const dw1 = new EnemyEntity('wight', -6, -4, engine, dungeonY, gltfManager);
  const dw2 = new EnemyEntity('wight', 6, -12, engine, dungeonY, gltfManager);
  dw1.zone = dw2.zone = 'dungeon';
  dw1.mesh.visible = dw2.mesh.visible = false;
  list.push(dw1, dw2);
  return list;
}

