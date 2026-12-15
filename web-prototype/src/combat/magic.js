import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';
import { SPELLS } from './viewmodel.js';

export class MagicAndVFXSystem {
  constructor(scene) {
    this.scene = scene;
    this.projectiles = [];
    this.particles = [];
    this.shockwaves = [];
    this.lightningBolts = [];
    this.firePools = [];

    this.particleGeo = new THREE.DodecahedronGeometry(0.11, 0);
    this.particleMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMaterial, 768);
    this.particleMesh.count = 0;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.particleDummy = new THREE.Object3D();
    this.particleColor = new THREE.Color();
  }

  writeParticle(particle, instanceId) {
    const fade = Math.sqrt(Math.max(0, particle.life / particle.maxLife));
    this.particleDummy.position.copy(particle.pos);
    this.particleDummy.scale.setScalar(particle.scale * fade);
    this.particleDummy.updateMatrix();
    this.particleMesh.setMatrixAt(instanceId, this.particleDummy.matrix);
    this.particleColor.copy(particle.color).multiplyScalar(fade);
    this.particleMesh.setColorAt(instanceId, this.particleColor);
  }

  disposeObject(root) {
    root.traverse(object => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
      }
    });
  }

  // Jagged 3D Chain Lightning Bolt ("Storm of Manwë")
  spawnLightningArc(startPos, endPos, colorHex = 0x8ef7ff) {
    const segs = 9;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(startPos, endPos, t);
      if (i > 0 && i < segs) {
        const jitter = 0.65 * Math.sin(t * Math.PI);
        p.x += (Math.random() - 0.5) * jitter;
        p.y += (Math.random() - 0.5) * jitter;
        p.z += (Math.random() - 0.5) * jitter;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1.0 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);

    this.lightningBolts.push({ line, life: 0.24, maxLife: 0.24 });
    this.spawnBurst(endPos, colorHex, 14, 11, 0.35, 0.9);
  }

  // Persistent dragonfire / explosion scorch pool on the ground
  spawnGroundFirePool(pos, radius = 3.2, duration = 5.0) {
    const gy = getTerrainHeight(pos.x, pos.z);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 14),
      new THREE.MeshBasicMaterial({
        color: 0xff6b1a,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(pos.x, gy + 0.14, pos.z);
    this.scene.add(disc);
    this.firePools.push({ mesh: disc, pos: new THREE.Vector3(pos.x, gy, pos.z), radius, life: duration, tick: 0 });
  }

  spawnBurst(pos, colorHex, count = 14, speed = 7, life = 0.55, scale = 1.0) {
    for (let i = 0; i < count; i++) {
      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.2) * 1.8,
        (Math.random() - 0.5) * 2
      ).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.85));
      if (this.particles.length >= this.particleMesh.instanceMatrix.count) break;
      const particle = {
        pos: pos.clone(),
        color: new THREE.Color(colorHex),
        scale: (0.45 + Math.random() * 0.9) * scale,
        vel: dir,
        life,
        maxLife: life,
        gravity: 9.5,
      };
      const id = this.particles.length;
      this.particles.push(particle);
      this.writeParticle(particle, id);
    }
    this.particleMesh.count = this.particles.length;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  spawnSpellProjectile(spellIndex, origin, direction, powerMult = 1.0, owner = 'player') {
    const sp = SPELLS[spellIndex];
    const count = sp.id === 'arcane' ? 3 : sp.id === 'frost' ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const dir = direction.clone().normalize();
      if (count > 1) {
        const spread = (i - (count - 1) / 2) * 0.065;
        dir.x += spread * (Math.random() * 0.4 + 0.8);
        dir.y += (Math.random() - 0.5) * 0.03;
        dir.z += spread * 0.4;
        dir.normalize();
      }

      const grp = new THREE.Group();
      grp.position.copy(origin);

      const coreGeo = sp.id === 'frost'
        ? new THREE.ConeGeometry(0.12, 0.72, 6)
        : new THREE.IcosahedronGeometry(sp.id === 'fire' ? 0.24 : 0.16, 1);

      const coreMat = new THREE.MeshBasicMaterial({ color: sp.color });
      const core = new THREE.Mesh(coreGeo, coreMat);
      if (sp.id === 'frost') core.rotation.x = Math.PI / 2;
      grp.add(core);

      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(sp.id === 'fire' ? 0.36 : 0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: sp.emissive, transparent: true, opacity: 0.42 })
      );
      grp.add(glow);

      grp.lookAt(origin.clone().add(dir));
      this.scene.add(grp);

      this.projectiles.push({
        mesh: grp,
        vel: dir.multiplyScalar(sp.speed),
        spell: sp,
        damage: sp.damage * powerMult,
        owner,
        life: 3.4,
        trailAcc: 0,
      });
    }
  }

  // Calls down a cataclysmic blazing Meteor from the sky onto targetPos!
  spawnMeteorStrike(targetPos, powerMult = 1.0) {
    const startPos = targetPos.clone().add(new THREE.Vector3(-8, 34, -8));
    const dir = targetPos.clone().sub(startPos).normalize();
    const grp = new THREE.Group();
    grp.position.copy(startPos);

    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.15, 1),
      new THREE.MeshStandardMaterial({ color: 0x2b1814, emissive: 0xff4c0a, emissiveIntensity: 2.6, roughness: 0.7 })
    );
    grp.add(rock);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff7722, transparent: true, opacity: 0.42 })
    );
    grp.add(halo);
    this.scene.add(grp);

    this.projectiles.push({
      mesh: grp,
      vel: dir.multiplyScalar(42),
      spell: { id: 'meteor', color: 0xff5a18, aoe: 9.5 },
      damage: 96 * powerMult,
      owner: 'player',
      targetY: targetPos.y,
      life: 2.5,
      trailAcc: 0,
    });
  }

  spawnEnemyProjectile(origin, direction, colorHex = 0x56f0ff, damage = 14, speed = 28) {
    const grp = new THREE.Group();
    grp.position.copy(origin);
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 1),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    grp.add(core);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    grp.add(glow);
    this.scene.add(grp);

    this.projectiles.push({
      mesh: grp,
      vel: direction.clone().normalize().multiplyScalar(speed),
      spell: { id: 'enemy', color: colorHex, aoe: 1.6 },
      damage,
      owner: 'enemy',
      life: 4.0,
      trailAcc: 0,
    });
  }

  // Dragon Shout "FUS · VALAR" expanding telekinetic shockwave ring
  spawnDragonShout(origin, forwardDir) {
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(0.75 + i * 0.45, 0.09, 8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xe0f8ff : 0x58c7ff,
        transparent: true,
        opacity: 0.88,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(origin).addScaledVector(forwardDir, 1.4 + i * 0.8);
      ring.lookAt(origin.clone().addScaledVector(forwardDir, 20));
      this.scene.add(ring);

      this.shockwaves.push({
        mesh: ring,
        vel: forwardDir.clone().normalize().multiplyScalar(28 + i * 5),
        life: 0.62,
        maxLife: 0.62,
        growRate: 13 + i * 3,
      });
    }
    this.spawnBurst(origin.clone().addScaledVector(forwardDir, 2.2), 0x8be4ff, 22, 14, 0.55, 1.2);
  }

  update(dt, enemies, playerPos, onHitEnemy, onHitPlayer, audio) {
    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.trailAcc += dt;

      if (p.trailAcc > 0.032) {
        p.trailAcc = 0;
        this.spawnBurst(p.mesh.position, p.spell.color, 1, 1.2, 0.28, 0.55);
      }

      let impacted = false;
      const pos = p.mesh.position;

      // Terrain / Dungeon Floor collision
      const floorLimit = p.targetY !== undefined ? p.targetY : getTerrainHeight(pos.x, pos.z);
      if (pos.y <= floorLimit + 0.25) {
        impacted = true;
      }

      if (p.owner === 'player') {
        for (const e of enemies) {
          if (e.dead || !e.mesh.visible) continue;
          const hitCenter = e.getHitCenter();
          if (pos.distanceTo(hitCenter) < e.hitRadius + (p.spell.id === 'meteor' ? 1.4 : 0.45)) {
            impacted = true;
            break;
          }
        }
        if (impacted) {
          const isMeteor = p.spell.id === 'meteor';
          this.spawnBurst(pos, p.spell.color, isMeteor ? 42 : p.spell.id === 'fire' ? 22 : 14, isMeteor ? 16 : 10, isMeteor ? 0.9 : 0.55, isMeteor ? 1.8 : 1.15);
          if (isMeteor) {
            this.spawnGroundFirePool(pos, 5.2, 5.0);
            if (audio) audio.playMeteorImpact();
          } else if (audio) {
            audio.playSpellImpact(p.spell.id, pos, playerPos);
          }
          for (const e of enemies) {
            if (e.dead || !e.mesh.visible) continue;
            const d = pos.distanceTo(e.getHitCenter());
            if (d <= p.spell.aoe + e.hitRadius) {
              const falloff = d < e.hitRadius + 1.2 ? 1.0 : 0.7;
              onHitEnemy(e, p.damage * falloff, isMeteor ? 'fire' : p.spell.id, p.vel.clone().normalize());
            }
          }
        }
      } else if (p.owner === 'enemy') {
        if (pos.distanceTo(playerPos) < 1.25) {
          impacted = true;
          this.spawnBurst(pos, p.spell.color, 14, 8, 0.45, 1.0);
          onHitPlayer(p.damage, p.spell.color === 0xff6622 ? 'fire' : 'arcane');
        } else if (impacted) {
          this.spawnBurst(pos, p.spell.color, 10, 7, 0.4, 0.9);
          if (p.spell.color === 0xff6622) this.spawnGroundFirePool(pos, 3.0, 4.5);
        }
      }

      if (impacted || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.disposeObject(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update Dragon Shout shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.addScalar(dt * s.growRate);
      s.mesh.material.opacity = Math.max(0, (s.life / s.maxLife) * 0.85);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    // Update all spell particles in one instanced draw call. This avoids
    // creating hundreds of meshes and unique materials during a spell burst.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vel.y -= pt.gravity * dt;
      pt.pos.addScaledVector(pt.vel, dt);
      pt.scale *= 0.975;
      if (pt.life <= 0) {
        const lastIndex = this.particles.length - 1;
        if (i !== lastIndex) {
          this.particles[i] = this.particles[lastIndex];
          this.writeParticle(this.particles[i], i);
        }
        this.particles.pop();
      } else {
        this.writeParticle(pt, i);
      }
    }
    this.particleMesh.count = this.particles.length;
    if (this.particles.length) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update Chain Lightning arcs
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const b = this.lightningBolts[i];
      b.life -= dt;
      const ratio = Math.max(0, b.life / b.maxLife);
      b.line.material.opacity = ratio;
      if (b.life <= 0) {
        this.scene.remove(b.line);
        b.line.geometry.dispose();
        b.line.material.dispose();
        this.lightningBolts.splice(i, 1);
      }
    }

    // Update Dragonfire ground hazard pools
    for (let i = this.firePools.length - 1; i >= 0; i--) {
      const fp = this.firePools[i];
      fp.life -= dt;
      fp.tick += dt;
      fp.mesh.material.opacity = Math.min(0.55, fp.life * 0.22);
      if (fp.tick >= 0.45) {
        fp.tick = 0;
        this.spawnBurst(fp.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xff8822, 3, 4, 0.35, 0.7);
        if (Math.hypot(playerPos.x - fp.pos.x, playerPos.z - fp.pos.z) < fp.radius) {
          onHitPlayer(6, 'fire');
        }
      }
      if (fp.life <= 0) {
        this.scene.remove(fp.mesh);
        this.disposeObject(fp.mesh);
        this.firePools.splice(i, 1);
      }
    }
  }
}

