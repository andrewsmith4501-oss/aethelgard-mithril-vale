import * as THREE from 'three';
import { createRealisticFireMaterial } from '../engine/renderer.js';

export const SPELLS = [
  {
    id: 'fire',
    name: 'Flame of Anor',
    cost: 18,
    cooldown: 0.55,
    color: 0xff7b22,
    emissive: 0xff5500,
    inner: 0xfff5cc,
    mid: 0xff7718,
    outer: 0x9c1805,
    damage: 34,
    speed: 44,
    aoe: 4.5,
    desc: 'Blazing fireball with explosive AoE & burn',
  },
  {
    id: 'frost',
    name: 'Caradhras Frost',
    cost: 16,
    cooldown: 0.45,
    color: 0x6ce3ff,
    emissive: 0x26b8ff,
    inner: 0xf0fcff,
    mid: 0x52d4ff,
    outer: 0x0b4c96,
    damage: 26,
    speed: 52,
    aoe: 2.2,
    desc: 'Crystalline frost lances that chill & slow foes',
  },
  {
    id: 'arcane',
    name: 'Eldritch Surge',
    cost: 22,
    cooldown: 0.65,
    color: 0xc27bff,
    emissive: 0x8c2eff,
    inner: 0xf8e8ff,
    mid: 0xb25cff,
    outer: 0x3b0b82,
    damage: 16,
    speed: 58,
    aoe: 1.5,
    desc: 'Triple volley of D&D Eldritch force bolts',
  },
  {
    id: 'heal',
    name: "Valar's Grace",
    cost: 26,
    cooldown: 1.2,
    color: 0xffe484,
    emissive: 0xffc633,
    inner: 0xffffeb,
    mid: 0xffd766,
    outer: 0xa66b0c,
    damage: 0,
    heal: 42,
    desc: 'Restores Health with radiant Valar light',
  },
  {
    id: 'lightning',
    name: 'Storm of Manwë',
    cost: 24,
    cooldown: 0.72,
    color: 0x8ef7ff,
    emissive: 0x2de8ff,
    inner: 0xffffff,
    mid: 0x72ebff,
    outer: 0x1852cc,
    damage: 38,
    speed: 999,
    aoe: 11.0,
    desc: 'Instant crackling Chain Lightning arcing across 3 foes',
  },
  {
    id: 'ward',
    name: 'Aegis of Gondor',
    cost: 28,
    cooldown: 2.5,
    color: 0x74f2ce,
    emissive: 0x2ad6b0,
    inner: 0xeafffa,
    mid: 0x52ebcb,
    outer: 0x0e6b66,
    damage: 0,
    duration: 8.5,
    desc: 'Arcane shield absorbing 70% damage & reflecting sparks',
  },
  {
    id: 'meteor',
    name: 'Meteor of Morgoth',
    cost: 42,
    cooldown: 2.2,
    color: 0xff5a18,
    emissive: 0xff2e00,
    inner: 0xfff0b8,
    mid: 0xff4c12,
    outer: 0x6e0800,
    damage: 96,
    speed: 38,
    aoe: 9.5,
    desc: 'Calls down a cataclysmic sky meteor with massive AoE blast',
  },
];

export const WEAPONS = [
  {
    id: 'sword',
    name: "Narsil's Echo",
    tag: 'RUNED LONGSWORD',
    dmgMult: 1.0,
    spellBonus: 1.0,
    mpCostMult: 1.0,
    reach: 3.7,
    swingTime: 0.30,
    heavyTime: 0.44,
    knock: 6,
  },
  {
    id: 'axe',
    name: 'Khazad-Vael Greataxe',
    tag: 'DWARVEN BATTLEAXE',
    dmgMult: 1.44,
    spellBonus: 0.92,
    mpCostMult: 1.0,
    reach: 4.3,
    swingTime: 0.42,
    heavyTime: 0.56,
    knock: 13,
  },
  {
    id: 'staff',
    name: 'Aetherstaff of Caras-Vael',
    tag: 'ELVEN ARCANE STAFF',
    dmgMult: 0.72,
    spellBonus: 1.38,
    mpCostMult: 0.75,
    reach: 3.9,
    swingTime: 0.34,
    heavyTime: 0.48,
    knock: 8,
  },
];

// Extrude a tapered medieval/Elven Longsword blade with beveled edges
function createSwordBladeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.032, 0);
  shape.lineTo(0.032, 0);
  shape.lineTo(0.022, 0.74);
  shape.lineTo(0.0, 0.92);
  shape.lineTo(-0.022, 0.74);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

// Extrude a realistic curved crescent bearded Dwarven axe blade
function createCrescentAxeBladeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, -0.055);
  shape.quadraticCurveTo(0.11, -0.065, 0.19, -0.175);
  shape.quadraticCurveTo(0.27, 0.0, 0.19, 0.185);
  shape.quadraticCurveTo(0.11, 0.075, 0.0, 0.06);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.006);
  return geo;
}

export class FirstPersonViewmodel {
  constructor(engine) {
    this.camera = engine.camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    this.swingTimer = 0;
    this.swingDuration = 0.32;
    this.comboStep = 0;
    this.isHeavySwing = false;
    this.chargeTime = 0;
    this.isCharging = false;
    this.isBlocking = false;
    this.blockTime = 0;

    this.castTimer = 0;
    this.activeSpellIndex = 0;
    this.activeWeaponIndex = 0;

    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;

    this._buildWeapons(engine.textures);
    this._buildSpellHand(engine.textures);
    this._buildSlashTrail();
    this.setWeapon(0);
    this.setSpell(0);
  }

  _buildSlashTrail() {
    const arcGeo = new THREE.RingGeometry(0.42, 0.68, 28, 1, -Math.PI * 0.42, Math.PI * 0.84);
    this.slashTrailMat = new THREE.MeshBasicMaterial({
      color: 0xd8f0ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.slashTrail = new THREE.Mesh(arcGeo, this.slashTrailMat);
    this.slashTrail.position.set(0.02, -0.05, -0.82);
    this.root.add(this.slashTrail);
  }

  _buildWeapons(textures) {
    this.swordPivot = new THREE.Group();
    this.swordPivot.position.set(0.42, -0.46, -0.68);
    this.swordPivot.scale.setScalar(0.76);
    this.root.add(this.swordPivot);

    const bladeMat = new THREE.MeshStandardMaterial({
      map: textures.mithril.map,
      normalMap: textures.mithril.normalMap,
      roughnessMap: textures.mithril.roughnessMap,
      color: 0xcad3e0,
      metalness: 0.94,
      roughness: 0.22,
    });

    const darkIronMat = new THREE.MeshStandardMaterial({
      map: textures.mithril.map,
      normalMap: textures.mithril.normalMap,
      color: 0x3b4048,
      metalness: 0.85,
      roughness: 0.44,
    });

    const antiqueBrassMat = new THREE.MeshStandardMaterial({
      map: textures.mithril.map,
      color: 0xb89248,
      metalness: 0.86,
      roughness: 0.34,
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      map: textures.bark.map,
      normalMap: textures.bark.normalMap,
      color: 0x3b271c,
      roughness: 0.88,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.wood.map,
      normalMap: textures.wood.normalMap,
      roughness: 0.80,
    });

    this.runeMat = new THREE.MeshStandardMaterial({
      color: 0x9beaff,
      emissive: 0x2ec2ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Armored Right Forearm + Leather Glove Grip
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.34, 10), darkIronMat);
    arm.position.set(0.04, -0.34, 0.06);
    arm.rotation.x = 0.35;
    this.swordPivot.add(arm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.07, 10), leatherMat);
    cuff.position.set(0.02, -0.19, 0.01);
    cuff.rotation.x = 0.32;
    this.swordPivot.add(cuff);

    this.weaponGroups = [];

    // 1. NARSIL'S ECHO (Sculpted Beveled Damascus Longsword)
    const sword = new THREE.Group();
    sword.rotation.set(-0.24, -0.18, 0.14);

    const pommel = new THREE.Mesh(new THREE.DodecahedronGeometry(0.036, 1), antiqueBrassMat);
    pommel.position.y = -0.20;
    pommel.scale.set(0.95, 1.15, 0.85);
    sword.add(pommel);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.21, 10), leatherMat);
    grip.position.y = -0.08;
    sword.add(grip);

    // Swept Curved Elven Crossguard
    for (const side of [-1, 1]) {
      const quillon = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, 0.14, 8), antiqueBrassMat);
      quillon.position.set(side * 0.065, 0.035, 0);
      quillon.rotation.z = side * -1.35;
      sword.add(quillon);
    }
    const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.034, 0.038), antiqueBrassMat);
    guardCenter.position.y = 0.025;
    sword.add(guardCenter);

    const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), this.runeMat);
    guardGem.position.set(0, 0.025, 0.02);
    sword.add(guardGem);

    const swordBlade = new THREE.Mesh(createSwordBladeGeometry(), bladeMat);
    swordBlade.position.y = 0.49;
    sword.add(swordBlade);

    // Fine inlaid Elven rune fuller
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.50, 0.021), this.runeMat);
    runeStrip.position.y = 0.34;
    sword.add(runeStrip);

    this.swordPivot.add(sword);
    this.weaponGroups.push(sword);

    // 2. KHAZAD-VAEL GREATAXE (Sculpted Crescent Bearded Dwarven Battleaxe)
    const axe = new THREE.Group();
    axe.rotation.set(-0.22, -0.22, 0.14);

    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 1.08, 10), woodMat);
    haft.position.y = 0.32;
    axe.add(haft);

    // Leather grip bands
    for (const gy of [-0.08, 0.02, 0.46]) {
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.07, 10), leatherMat);
      wrap.position.y = gy;
      axe.add(wrap);
    }

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 10), darkIronMat);
    collar.position.y = 0.72;
    axe.add(collar);

    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 16), antiqueBrassMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.61;
    axe.add(trimRing);

    const axeBladeGeo = createCrescentAxeBladeGeometry();
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(axeBladeGeo, bladeMat);
      b.position.set(side * 0.02, 0.72, 0);
      b.scale.x = side;
      axe.add(b);
    }

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.2, 6), darkIronMat);
    spike.position.y = 0.93;
    axe.add(spike);

    this.swordPivot.add(axe);
    this.weaponGroups.push(axe);

    // 3. AETHERSTAFF OF CARAS-VAEL (Twisted Elven Staff with Prongs & Floating Crystal)
    const staff = new THREE.Group();
    staff.rotation.set(-0.2, -0.14, 0.12);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.026, 1.15, 10), woodMat);
    shaft.position.y = 0.34;
    staff.add(shaft);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.012, 0.22, 6), antiqueBrassMat);
      prong.position.set(Math.cos(a) * 0.055, 0.94, Math.sin(a) * 0.055);
      prong.rotation.z = Math.cos(a) * -0.35;
      prong.rotation.x = Math.sin(a) * 0.35;
      staff.add(prong);
    }

    this.staffCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.062, 0),
      new THREE.MeshStandardMaterial({
        color: 0x9ceeff,
        emissive: 0x2ec8ff,
        emissiveIntensity: 2.0,
        roughness: 0.1,
        metalness: 0.2,
      })
    );
    this.staffCrystal.position.y = 0.97;
    staff.add(this.staffCrystal);

    this.swordPivot.add(staff);
    this.weaponGroups.push(staff);
  }

  _buildSpellHand(textures) {
    this.handPivot = new THREE.Group();
    this.handPivot.position.set(-0.46, -0.28, -0.62);
    this.handPivot.scale.setScalar(0.82);
    this.root.add(this.handPivot);

    const armorMat = new THREE.MeshStandardMaterial({
      map: textures.mithril.map,
      normalMap: textures.mithril.normalMap,
      color: 0x383e47,
      metalness: 0.78,
      roughness: 0.42,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      map: textures.bark.map,
      color: 0x2e2119,
      roughness: 0.88,
    });

    // Armored Vambrace Forearm
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.058, 0.36, 10), armorMat);
    forearm.position.set(-0.05, -0.17, 0.16);
    forearm.rotation.set(0.95, 0.22, -0.22);
    this.handPivot.add(forearm);

    // Wrist Leather Cuff
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.044, 0.07, 10), leatherMat);
    wrist.position.set(-0.01, -0.07, 0.04);
    wrist.rotation.set(0.8, 0.2, -0.15);
    this.handPivot.add(wrist);

    // Sculpted Rounded Plated Gauntlet Palm + Articulated Fingers (no blocky box!)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), leatherMat);
    palm.scale.set(1.02, 0.42, 1.15);
    palm.position.set(0.01, -0.04, -0.02);
    palm.rotation.set(0.28, 0.18, 0.12);
    this.handPivot.add(palm);

    // Steel knuckle guard plate across back of gauntlet
    const knucklePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.095, 8), armorMat);
    knucklePlate.rotation.z = Math.PI / 2;
    knucklePlate.position.set(0.01, -0.032, -0.062);
    this.handPivot.add(knucklePlate);

    const fingerOffsets = [-0.032, -0.011, 0.011, 0.032];
    fingerOffsets.forEach((fx, i) => {
      const fGrp = new THREE.Group();
      fGrp.position.set(0.01 + fx, -0.028, -0.068);
      fGrp.rotation.x = 0.52 + (i === 0 || i === 3 ? 0.16 : 0);
      const seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.032, 4, 8), armorMat);
      seg1.position.y = 0.022;
      fGrp.add(seg1);
      const seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.026, 4, 8), leatherMat);
      seg2.position.set(0, 0.050, 0.014);
      seg2.rotation.x = 0.58;
      fGrp.add(seg2);
      this.handPivot.add(fGrp);
    });

    // Articulated armored thumb
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.036, 4, 8), leatherMat);
    thumb.position.set(0.056, -0.02, -0.022);
    thumb.rotation.set(0.4, 0.2, -0.68);
    this.handPivot.add(thumb);

    // Volumetric Translucent Animated GLSL Elemental Flame/Magic Aura cupped in the palm!
    this.spellAuraMat = createRealisticFireMaterial(0xfff5cc, 0xff7718, 0x9c1805);
    this.spellOrb = new THREE.Group();
    this.spellOrb.position.set(0.015, 0.035, -0.045);

    const auraPlaneGeo = new THREE.PlaneGeometry(0.17, 0.24);
    auraPlaneGeo.translate(0, 0.04, 0);
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(auraPlaneGeo, this.spellAuraMat);
      p.rotation.y = (i / 3) * Math.PI;
      this.spellOrb.add(p);
    }
    this.handPivot.add(this.spellOrb);

    this.handLight = new THREE.PointLight(0xff7722, 2.2, 10, 1.7);
    this.handLight.position.set(0.015, 0.07, -0.045);
    this.handPivot.add(this.handLight);
  }

  setWeapon(index) {
    this.activeWeaponIndex = index;
    this.weaponGroups.forEach((g, i) => { g.visible = i === index; });
  }

  setSpell(index) {
    this.activeSpellIndex = index;
    const sp = SPELLS[index];
    this.spellAuraMat.uniforms.uInner.value.setHex(sp.inner);
    this.spellAuraMat.uniforms.uMid.value.setHex(sp.mid);
    this.spellAuraMat.uniforms.uOuter.value.setHex(sp.outer);
    this.handLight.color.setHex(sp.color);
  }

  triggerSwing(heavy = false) {
    const w = WEAPONS[this.activeWeaponIndex];
    this.isHeavySwing = heavy;
    this.swingDuration = heavy ? w.heavyTime : w.swingTime;
    this.swingTimer = this.swingDuration;
    this.comboStep = (this.comboStep + 1) % 3;
    if (this.slashTrail) {
      this.slashTrailMat.color.setHex(heavy ? 0xffd27a : 0xd0e6ff);
      this.slashTrail.rotation.z = this.comboStep === 1 ? -0.35 : this.comboStep === 2 ? 2.7 : 1.15;
    }
  }

  triggerCast() {
    this.castTimer = 0.28;
  }

  addLookSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00045, -0.055, 0.055);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00045, -0.045, 0.045);
  }

  getSpellMuzzleWorldPos() {
    const p = new THREE.Vector3();
    this.spellOrb.getWorldPosition(p);
    return p;
  }

  update(dt, elapsed, moveSpeed, isGrounded) {
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));

    const walkFactor = isGrounded ? Math.min(1, moveSpeed / 6.5) : 0;
    this.bobPhase += dt * (2.2 + walkFactor * 7.5);
    const bobX = Math.cos(this.bobPhase * 0.5) * 0.015 * walkFactor;
    const bobY = Math.sin(this.bobPhase) * 0.018 * walkFactor;

    let sx = 0.42 + this.swayX + bobX;
    let sy = -0.46 + this.swayY + bobY;
    let sz = -0.68;
    let rx = 0, ry = 0, rz = 0;

    if (this.isBlocking) {
      this.blockTime += dt;
      sx = 0.14 + this.swayX * 0.4;
      sy = -0.22 + this.swayY * 0.4;
      sz = -0.50;
      rx = -0.2;
      ry = 0.65;
      rz = 1.15;
    } else {
      this.blockTime = 0;
    }

    if (this.isCharging && !this.isBlocking) {
      this.chargeTime = Math.min(1.0, this.chargeTime + dt * 1.45);
      const c = this.chargeTime;
      sx += c * 0.14;
      sy += c * 0.12;
      sz += c * 0.08;
      rx += c * 0.42;
      rz -= c * 0.48;
      this.runeMat.emissive.setHex(0xffc044);
      this.runeMat.emissiveIntensity = 1.6 + c * 3.8;
    } else {
      this.chargeTime = 0;
      this.runeMat.emissive.setHex(0x2ec2ff);
      this.runeMat.emissiveIntensity = 1.0 + Math.sin(elapsed * 3.2) * 0.3;
    }

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const t = 1 - this.swingTimer / this.swingDuration;
      const strike = Math.sin(t * Math.PI);
      const arc = Math.sin((t - 0.15) * Math.PI);
      const mult = this.isHeavySwing ? 1.38 : 1.0;

      if (this.slashTrailMat) {
        this.slashTrailMat.opacity = Math.sin(t * Math.PI) * (this.isHeavySwing ? 0.55 : 0.34);
        this.slashTrail.scale.setScalar(0.85 + t * 0.42);
      }

      if (this.comboStep === 1) {
        sx -= strike * 0.48 * mult;
        sy += Math.sin(t * Math.PI * 2) * 0.08;
        sz -= strike * 0.24 * mult;
        rx -= strike * 1.15 * mult;
        ry += arc * 1.2 * mult;
        rz += strike * 0.95 * mult;
      } else if (this.comboStep === 2) {
        sx -= (1 - t) * 0.34 - strike * 0.22;
        sz -= strike * 0.22 * mult;
        rx -= strike * 0.95 * mult;
        ry -= arc * 1.15 * mult;
        rz -= strike * 0.85 * mult;
      } else {
        sx -= strike * 0.22;
        sy += (0.45 - t) * 0.35 * mult;
        sz -= strike * 0.30 * mult;
        rx -= strike * 1.55 * mult;
        rz += strike * 0.25;
      }
    }

    this.swordPivot.position.lerp(new THREE.Vector3(sx, sy, sz), Math.min(1, dt * 22));
    this.swordPivot.rotation.x = THREE.MathUtils.lerp(this.swordPivot.rotation.x, rx, Math.min(1, dt * 22));
    this.swordPivot.rotation.y = THREE.MathUtils.lerp(this.swordPivot.rotation.y, ry, Math.min(1, dt * 22));
    this.swordPivot.rotation.z = THREE.MathUtils.lerp(this.swordPivot.rotation.z, rz, Math.min(1, dt * 22));

    let hx = -0.46 + this.swayX - bobX * 0.8;
    let hy = -0.28 + this.swayY + bobY * 0.9 + Math.sin(elapsed * 2.4) * 0.01;
    let hz = -0.62;
    let hrx = 0;

    if (this.castTimer > 0) {
      this.castTimer = Math.max(0, this.castTimer - dt);
      const ct = Math.sin((this.castTimer / 0.28) * Math.PI);
      hz -= ct * 0.26;
      hy += ct * 0.09;
      hx += ct * 0.08;
      hrx = -ct * 0.45;
      this.handLight.intensity = 2.2 + ct * 5.5;
    } else {
      this.handLight.intensity = 1.8 + Math.sin(elapsed * 5.2) * 0.4;
    }

    this.handPivot.position.lerp(new THREE.Vector3(hx, hy, hz), Math.min(1, dt * 18));
    this.handPivot.rotation.x = THREE.MathUtils.lerp(this.handPivot.rotation.x, hrx, Math.min(1, dt * 18));

    this.spellAuraMat.uniforms.uTime.value = elapsed;
    this.spellOrb.rotation.y += dt * 0.6;
    if (this.staffCrystal) {
      this.staffCrystal.rotation.y += dt * 2.4;
      this.staffCrystal.position.y = 0.97 + Math.sin(elapsed * 3.2) * 0.02;
    }
    if (this.swingTimer <= 0 && this.slashTrailMat) {
      this.slashTrailMat.opacity = 0;
    }
  }
}
