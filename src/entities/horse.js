import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

/**
 * Rideable Tolkien-Inspired Warhorse ("Shadowmane")
 * - Stands by Wayfarer's Camp or can be whistled to your side anytime on the surface with [G]!
 * - Features a first-person mounted neck/head/ears/reins rig when riding, gallop bob,
 *   high-speed traversal, and mounted trample damage!
 */
export class WarhorseSystem {
  constructor(engine, gltfManager) {
    this.engine = engine;
    this.scene = engine.scene;
    this.mounted = false;
    this.gallopPhase = 0;
    this.hoofDist = 0;

    // World Horse Mesh (visible when dismounted)
    this.pos = new THREE.Vector3(-4.2, getTerrainHeight(-4.2, 42.5), 42.5);
    this.yaw = 0.65;
    this.worldMesh = this._buildWorldHorse(engine.textures);
    this.worldMesh.position.copy(this.pos);
    this.worldMesh.rotation.y = this.yaw;
    this.scene.add(this.worldMesh);

    // Optional skeletal glTF override if user drops assets/models/warhorse.glb
    if (gltfManager) {
      gltfManager.attachOptionalGLTF(this.worldMesh, 'warhorse', 'warhorse.glb', 1.25, 0);
    }

    // First-Person Mounted Horse Head/Neck/Mane/Bridle attached below camera when riding!
    this.fpRig = this._buildFirstPersonHorseRig(engine.textures);
    this.fpRig.visible = false;
    engine.camera.add(this.fpRig);
  }

  _buildWorldHorse(textures) {
    const grp = new THREE.Group();
    const coatMat = new THREE.MeshStandardMaterial({
      map: textures.bark.map,
      color: 0xd8dce3, // Silver-white Shadowfax coat!
      roughness: 0.72,
      metalness: 0.06,
    });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.85 });
    const leatherMat = new THREE.MeshStandardMaterial({ map: textures.bark.map, color: 0x3b2618, roughness: 0.82 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4ad52, metalness: 0.85, roughness: 0.3 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x222024, roughness: 0.65 });

    // Muscular Barrel Torso
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.28, 8, 12), coatMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.32, 0);
    body.castShadow = true;
    grp.add(body);

    // Sculpted Leather Saddle & Royal Saddlecloth
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.45, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x1e324a, roughness: 0.9 })
    );
    cloth.position.set(0, 1.48, -0.05);
    grp.add(cloth);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.65), leatherMat);
    saddle.position.set(0, 1.76, -0.05);
    grp.add(saddle);

    // Arched Neck, Sculpted Head, Ears & Flowing Mane
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.32, 0.98, 10), coatMat);
    neck.position.set(0, 1.82, 0.86);
    neck.rotation.x = 0.56;
    neck.castShadow = true;
    grp.add(neck);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.18), maneMat);
    mane.position.set(0, 1.92, 0.72);
    mane.rotation.x = 0.56;
    grp.add(mane);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.76, 8), coatMat);
    head.rotation.x = Math.PI / 2 + 0.52;
    head.position.set(0, 2.12, 1.28);
    head.castShadow = true;
    grp.add(head);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), coatMat);
      ear.position.set(s * 0.11, 2.40, 1.10);
      ear.rotation.z = s * -0.15;
      grp.add(ear);
    }

    // Bridle trim
    const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 6, 14), goldMat);
    bridle.position.set(0, 2.02, 1.42);
    bridle.rotation.x = 0.5;
    grp.add(bridle);

    // Flowing Tail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 7), maneMat);
    tail.position.set(0, 1.15, -1.05);
    tail.rotation.x = 0.35;
    grp.add(tail);

    // 4 Articulated Legs with Hooves
    this.legs = [];
    const legCoords = [[-0.28, 0.62], [0.28, 0.62], [-0.28, -0.68], [0.28, -0.68]];
    for (const [lx, lz] of legCoords) {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx, 1.15, lz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.98, 8), coatMat);
      upper.position.y = -0.49;
      upper.castShadow = true;
      legGrp.add(upper);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 8), hoofMat);
      hoof.position.y = -1.04;
      legGrp.add(hoof);
      grp.add(legGrp);
      this.legs.push(legGrp);
    }

    return grp;
  }

  _buildFirstPersonHorseRig(textures) {
    const grp = new THREE.Group();
    grp.position.set(0, -1.02, -1.18);

    const coatMat = new THREE.MeshStandardMaterial({
      map: textures.bark.map,
      color: 0xd8dce3,
      roughness: 0.72,
    });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0xeef2f8, roughness: 0.85 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.82 });

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.92, 10), coatMat);
    neck.position.set(0, 0.12, -0.15);
    neck.rotation.x = -0.48;
    grp.add(neck);

    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.16), maneMat);
    mane.position.set(0, 0.22, -0.02);
    mane.rotation.x = -0.48;
    grp.add(mane);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.66, 8), coatMat);
    head.rotation.x = -Math.PI / 2 - 0.35;
    head.position.set(0, 0.42, -0.58);
    grp.add(head);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 5), coatMat);
      ear.position.set(s * 0.10, 0.62, -0.36);
      ear.rotation.z = s * -0.16;
      grp.add(ear);

      // Leather reins curving back to rider's hands
      const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.85, 5), leatherMat);
      rein.position.set(s * 0.16, 0.16, 0.02);
      rein.rotation.set(1.22, 0, s * 0.22);
      grp.add(rein);
    }

    return grp;
  }

  summonNear(playerPos, playerYaw) {
    const sideX = playerPos.x + Math.cos(playerYaw) * 3.4;
    const sideZ = playerPos.z - Math.sin(playerYaw) * 3.4;
    this.pos.set(sideX, getTerrainHeight(sideX, sideZ), sideZ);
    this.yaw = playerYaw;
    this.worldMesh.position.copy(this.pos);
    this.worldMesh.rotation.y = this.yaw;
    this.worldMesh.visible = true;
  }

  mount(player) {
    if (this.mounted) return;
    this.mounted = true;
    this.worldMesh.visible = false;
    this.fpRig.visible = true;
    player.eyeHeight = 2.68; // Elevated cavalry vantage!
  }

  dismount(player) {
    if (!this.mounted) return;
    this.mounted = false;
    this.fpRig.visible = false;
    player.eyeHeight = 1.72;
    this.summonNear(player.pos, player.yaw);
  }

  setSurfaceVisible(visible) {
    if (this.mounted && !visible) return;
    this.worldMesh.visible = visible && !this.mounted;
  }

  update(dt, elapsed, moveSpeed, isGrounded, surfaceType, audio) {
    if (!this.mounted) {
      // Gentle breathing & ear/head subtle idle sway
      this.worldMesh.position.y = this.pos.y + Math.sin(elapsed * 1.8) * 0.02;
      return;
    }

    // First-person gallop rhythm bobbing & hoofbeats
    const runRatio = isGrounded ? Math.min(1, moveSpeed / 14.0) : 0;
    this.gallopPhase += dt * (2.5 + runRatio * 10.5);
    const bobY = Math.sin(this.gallopPhase) * 0.075 * runRatio;
    const pitchNod = Math.cos(this.gallopPhase) * 0.065 * runRatio;
    this.fpRig.position.y = -1.02 + bobY;
    this.fpRig.rotation.x = pitchNod;

    if (isGrounded && moveSpeed > 1.5) {
      this.hoofDist += moveSpeed * dt;
      const stride = moveSpeed > 11 ? 3.2 : 2.6;
      if (this.hoofDist >= stride) {
        this.hoofDist = 0;
        if (audio) audio.playHoofbeat(surfaceType, moveSpeed > 11);
      }
    }
  }
}
