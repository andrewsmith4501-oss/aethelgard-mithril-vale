import * as THREE from 'three';

export const SPELLS = [
  {
    id: 'fire',
    name: 'Flame of Anor',
    cost: 18,
    cooldown: 0.55,
    color: 0xff7b22,
    emissive: 0xff5500,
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
    damage: 16, // x3 bolts = 48 total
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
    damage: 38,
    speed: 999,
    aoe: 11.0,
    desc: 'Instant crackling Chain Lightning arcing across 3 foes',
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

export class FirstPersonViewmodel {
  constructor(engine) {
    this.camera = engine.camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Sword state
    this.swingTimer = 0;
    this.swingDuration = 0.34;
    this.comboStep = 0;
    this.isHeavySwing = false;
    this.chargeTime = 0;
    this.isCharging = false;
    this.isBlocking = false;
    this.blockTime = 0;

    // Left hand spell state
    this.castTimer = 0;
    this.activeSpellIndex = 0;
    this.activeWeaponIndex = 0;

    // Procedural sway & bob
    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;

    this._buildWeapons(engine.textures);
    this._buildSpellHand();
    this._buildSlashTrail();
    this.setWeapon(0);
    this.setSpell(0);
  }

  _buildSlashTrail() {
    // Glowing melee slash arc ribbon attached to camera
    const arcGeo = new THREE.RingGeometry(0.42, 0.72, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    this.slashTrailMat = new THREE.MeshBasicMaterial({
      color: 0x9ef0ff,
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
    this.swordPivot.scale.setScalar(0.74);
    this.root.add(this.swordPivot);

    const bladeMat = new THREE.MeshStandardMaterial({
      map: textures.mithril.map,
      normalMap: textures.mithril.normalMap,
      color: 0xdce6f5,
      metalness: 0.92,
      roughness: 0.18,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b056,
      metalness: 0.85,
      roughness: 0.28,
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x3b271c,
      roughness: 0.88,
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: textures.wood.map,
      normalMap: textures.wood.normalMap,
      roughness: 0.78,
    });

    this.runeMat = new THREE.MeshStandardMaterial({
      color: 0x9beaff,
      emissive: 0x3ac8ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    // Armored Right Forearm (shared across all 3 weapons)
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.056, 0.32, 8),
      new THREE.MeshStandardMaterial({ color: 0x3e4450, metalness: 0.65, roughness: 0.4 })
    );
    arm.position.set(0.04, -0.34, 0.06);
    arm.rotation.x = 0.35;
    this.swordPivot.add(arm);

    this.weaponGroups = [];

    // 1. NARSIL'S ECHO (Runed Mithril Longsword)
    const sword = new THREE.Group();
    sword.rotation.set(-0.26, -0.18, 0.16);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldMat);
    pommel.position.y = -0.19;
    sword.add(pommel);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 8), leatherMat);
    grip.position.y = -0.08;
    sword.add(grip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.042), goldMat);
    guard.position.y = 0.03;
    sword.add(guard);
    const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), this.runeMat);
    guardGem.position.set(0, 0.03, 0.022);
    sword.add(guardGem);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.78, 0.014), bladeMat);
    blade.position.y = 0.43;
    sword.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.041, 0.18, 4), bladeMat);
    tip.position.y = 0.91;
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1, 1, 0.25);
    sword.add(tip);
    const runeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.017), this.runeMat);
    runeStrip.position.y = 0.36;
    sword.add(runeStrip);
    this.swordPivot.add(sword);
    this.weaponGroups.push(sword);

    // 2. KHAZAD-VAEL GREATAXE (Dwarven Twin-Bladed Battleaxe)
    const axe = new THREE.Group();
    axe.rotation.set(-0.22, -0.22, 0.14);
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.08, 8), woodMat);
    haft.position.y = 0.34;
    axe.add(haft);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.18, 8), goldMat);
    collar.position.y = 0.72;
    axe.add(collar);
    for (const side of [-1, 1]) {
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.022), bladeMat);
      axeBlade.position.set(side * 0.14, 0.74, 0);
      axeBlade.rotation.z = side * -0.18;
      axe.add(axeBlade);
      const runeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.24, 0.026), this.runeMat);
      runeEdge.position.set(side * 0.22, 0.74, 0);
      axe.add(runeEdge);
    }
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.18, 4), goldMat);
    spike.position.y = 0.96;
    axe.add(spike);
    this.swordPivot.add(axe);
    this.weaponGroups.push(axe);

    // 3. AETHERSTAFF OF CARAS-VAEL (Elven Mithril Arcane Staff)
    const staff = new THREE.Group();
    staff.rotation.set(-0.2, -0.14, 0.12);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 1.15, 8), woodMat);
    shaft.position.y = 0.34;
    staff.add(shaft);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 8, 20), goldMat);
    cradle.position.y = 0.94;
    staff.add(cradle);
    this.staffCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), this.runeMat);
    this.staffCrystal.position.y = 0.94;
    staff.add(this.staffCrystal);
    this.swordPivot.add(staff);
    this.weaponGroups.push(staff);
  }

  setWeapon(index) {
    this.activeWeaponIndex = index;
    this.weaponGroups.forEach((g, i) => { g.visible = i === index; });
  }

  _buildSpellHand() {
    this.handPivot = new THREE.Group();
    this.handPivot.position.set(-0.46, -0.26, -0.64);
    this.handPivot.scale.setScalar(0.76);
    this.root.add(this.handPivot);

    const gauntletMat = new THREE.MeshStandardMaterial({
      color: 0x353b47,
      metalness: 0.6,
      roughness: 0.45,
    });

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.34, 8), gauntletMat);
    forearm.position.set(-0.04, -0.18, 0.14);
    forearm.rotation.set(0.95, 0.2, -0.2);
    this.handPivot.add(forearm);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.06, 0.11), gauntletMat);
    palm.position.set(0, -0.05, 0);
    palm.rotation.set(0.25, 0.2, 0);
    this.handPivot.add(palm);

    // Levitating Elemental Spell Orb
    this.orbMat = new THREE.MeshStandardMaterial({
      color: 0xff8833,
      emissive: 0xff5500,
      emissiveIntensity: 2.8,
      roughness: 0.15,
    });
    this.spellOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.058, 1), this.orbMat);
    this.spellOrb.position.set(0.02, 0.07, -0.04);
    this.handPivot.add(this.spellOrb);

    // Orbiting Arcane Rune Ring
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffbb66, transparent: true, opacity: 0.8 });
    this.spellRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.006, 8, 24), this.ringMat);
    this.spellRing.position.copy(this.spellOrb.position);
    this.handPivot.add(this.spellRing);

    // Dynamic Local Light illuminating nearby stone/ruins from your spell hand
    this.handLight = new THREE.PointLight(0xff7722, 1.8, 9, 1.8);
    this.handLight.position.copy(this.spellOrb.position);
    this.handPivot.add(this.handLight);
  }

  setSpell(index) {
    this.activeSpellIndex = index;
    const sp = SPELLS[index];
    this.orbMat.color.setHex(sp.color);
    this.orbMat.emissive.setHex(sp.emissive);
    this.ringMat.color.setHex(sp.color);
    this.handLight.color.setHex(sp.color);
  }

  triggerSwing(heavy = false) {
    const w = WEAPONS[this.activeWeaponIndex];
    this.isHeavySwing = heavy;
    this.swingDuration = heavy ? w.heavyTime : w.swingTime;
    this.swingTimer = this.swingDuration;
    this.comboStep = (this.comboStep + 1) % 3;
    if (this.slashTrail) {
      this.slashTrailMat.color.setHex(heavy ? 0xffcf55 : 0x9ef0ff);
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
    // Relax look sway
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));

    // Walk bob
    const walkFactor = isGrounded ? Math.min(1, moveSpeed / 6.5) : 0;
    this.bobPhase += dt * (2.2 + walkFactor * 7.5);
    const bobX = Math.cos(this.bobPhase * 0.5) * 0.015 * walkFactor;
    const bobY = Math.sin(this.bobPhase) * 0.018 * walkFactor;

    // Right Hand Sword Animation
    let sx = 0.42 + this.swayX + bobX;
    let sy = -0.46 + this.swayY + bobY;
    let sz = -0.68;
    let rx = 0, ry = 0, rz = 0;

    if (this.isBlocking) {
      this.blockTime += dt;
      sx = 0.14 + this.swayX * 0.4;
      sy = -0.18 + this.swayY * 0.4;
      sz = -0.46;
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
      this.runeMat.emissive.setHex(0x3ac8ff);
      this.runeMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 3.2) * 0.35;
    }

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const t = 1 - this.swingTimer / this.swingDuration;
      // Fast strike curve, smooth follow-through recovery
      const strike = Math.sin(t * Math.PI);
      const arc = Math.sin((t - 0.15) * Math.PI);
      const mult = this.isHeavySwing ? 1.38 : 1.0;

      if (this.slashTrailMat) {
        this.slashTrailMat.opacity = Math.sin(t * Math.PI) * (this.isHeavySwing ? 0.72 : 0.45);
        this.slashTrail.scale.setScalar(0.85 + t * 0.45);
      }

      if (this.comboStep === 1) {
        // Right-to-left diagonal slash
        sx -= strike * 0.48 * mult;
        sy += Math.sin(t * Math.PI * 2) * 0.08;
        sz -= strike * 0.24 * mult;
        rx -= strike * 1.15 * mult;
        ry += arc * 1.2 * mult;
        rz += strike * 0.95 * mult;
      } else if (this.comboStep === 2) {
        // Left-to-right backhand cut
        sx -= (1 - t) * 0.34 - strike * 0.22;
        sz -= strike * 0.22 * mult;
        rx -= strike * 0.95 * mult;
        ry -= arc * 1.15 * mult;
        rz -= strike * 0.85 * mult;
      } else {
        // Overhead heavy cleave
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

    // Left Hand Arcane Spell Animation
    let hx = -0.46 + this.swayX - bobX * 0.8;
    let hy = -0.26 + this.swayY + bobY * 0.9 + Math.sin(elapsed * 2.4) * 0.01;
    let hz = -0.64;
    let hrx = 0;

    if (this.castTimer > 0) {
      this.castTimer = Math.max(0, this.castTimer - dt);
      const ct = Math.sin((this.castTimer / 0.28) * Math.PI);
      hz -= ct * 0.26;
      hy += ct * 0.09;
      hx += ct * 0.08;
      hrx = -ct * 0.45;
      this.handLight.intensity = 1.8 + ct * 5.2;
    } else {
      this.handLight.intensity = 1.5 + Math.sin(elapsed * 5.2) * 0.35;
    }

    this.handPivot.position.lerp(new THREE.Vector3(hx, hy, hz), Math.min(1, dt * 18));
    this.handPivot.rotation.x = THREE.MathUtils.lerp(this.handPivot.rotation.x, hrx, Math.min(1, dt * 18));

    // Orbiting spell orb, staff crystal & rune ring
    const pulse = 1 + Math.sin(elapsed * 6.5) * 0.14;
    this.spellOrb.scale.setScalar(pulse);
    this.spellOrb.rotation.y += dt * 2.6;
    this.spellOrb.rotation.x += dt * 1.4;
    this.spellRing.rotation.z += dt * 3.4;
    this.spellRing.rotation.x = Math.PI / 2 + Math.sin(elapsed * 2.1) * 0.35;
    if (this.staffCrystal) {
      this.staffCrystal.rotation.y += dt * 2.8;
      this.staffCrystal.position.y = 0.94 + Math.sin(elapsed * 3.5) * 0.025;
    }
    if (this.swingTimer <= 0 && this.slashTrailMat) {
      this.slashTrailMat.opacity = 0;
    }
  }
}
