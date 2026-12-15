import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';
import { createRealisticFireMaterial } from '../engine/renderer.js';

export const DUNGEON_Y = -180;
export const SURFACE_GATE_POS = { x: 34, z: -42 };

export function buildKhazadVaelDungeon(engine) {
  const { scene, textures } = engine;
  const dungeonGroup = new THREE.Group();
  dungeonGroup.visible = false;
  scene.add(dungeonGroup);

  const colliders = [];
  const surfaceColliders = [];
  const animatedLights = [];
  const fireMats = [];

  const dwarvenStoneMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    color: 0x3b4049,
    roughness: 0.84,
    metalness: 0.14,
  });

  const carvedGraniteMat = new THREE.MeshStandardMaterial({
    map: textures.elven_stone.map,
    normalMap: textures.elven_stone.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    color: 0x5c636e,
    roughness: 0.72,
    metalness: 0.18,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    map: textures.mithril.map,
    color: 0xc29842,
    metalness: 0.88,
    roughness: 0.30,
  });

  const mithrilVeinMat = new THREE.MeshStandardMaterial({
    color: 0x72f0ff,
    emissive: 0x22c8ff,
    emissiveIntensity: 2.5,
    roughness: 0.2,
  });

  const lavaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv * vec2(8.0, 4.0) + vec2(uTime * 0.12, -uTime * 0.07);
        float n = noise(uv) * 0.6 + noise(uv * 2.4 - uTime * 0.18) * 0.4;
        vec3 crust = vec3(0.10, 0.04, 0.03);
        vec3 magma = vec3(1.15, 0.28, 0.04);
        vec3 hot = vec3(1.8, 0.85, 0.22);
        vec3 col = mix(crust, magma, smoothstep(0.32, 0.65, n));
        col = mix(col, hot, smoothstep(0.68, 0.92, n));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const fireMat = createRealisticFireMaterial(0xfff4cc, 0xff6e14, 0x991404);
  fireMats.push(fireMat);

  function addDungeonBrazier(x, y, z) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.2, 8), dwarvenStoneMat);
    ped.position.y = 0.6;
    grp.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.45, 0.45, 8), goldTrimMat);
    bowl.position.y = 1.35;
    grp.add(bowl);

    const flameGeo = new THREE.PlaneGeometry(1.5, 2.2);
    flameGeo.translate(0, 0.95, 0);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(flameGeo, fireMat);
      f.position.y = 1.4;
      f.rotation.y = (i / 3) * Math.PI;
      grp.add(f);
    }
    const light = new THREE.PointLight(0xff7824, 24, 34, 1.35);
    light.position.set(0, 2.8, 0);
    grp.add(light);
    animatedLights.push({ light, base: 24, phase: Math.random() * 10 });
    dungeonGroup.add(grp);
  }

  // =========================================================================
  // 1. SURFACE CARVED DWARVEN PORTAL (in the Mithril Vale at 34, -42)
  // =========================================================================
  const surfaceGateGroup = new THREE.Group();
  const gy = getTerrainHeight(SURFACE_GATE_POS.x, SURFACE_GATE_POS.z);
  surfaceGateGroup.position.set(SURFACE_GATE_POS.x, gy, SURFACE_GATE_POS.z);
  surfaceGateGroup.rotation.y = -0.68;

  // Keep the player just outside the stone jambs so the first-person camera
  // cannot slide into the portal geometry while approaching the entrance.
  for (const side of [-1, 1]) {
    const localX = side * 2.9;
    const angle = surfaceGateGroup.rotation.y;
    surfaceColliders.push({
      x: SURFACE_GATE_POS.x + Math.cos(angle) * localX,
      z: SURFACE_GATE_POS.z - Math.sin(angle) * localX,
      r: 1.3,
    });
  }

  // Massive trapezoidal Dwarven stone mountain archway
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7.2, 2.4), dwarvenStoneMat);
    jamb.position.set(side * 2.9, 3.6, 0);
    jamb.castShadow = true;
    jamb.receiveShadow = true;
    surfaceGateGroup.add(jamb);

    const rune = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.2, 2.5), mithrilVeinMat);
    rune.position.set(side * 2.9, 3.6, 0);
    surfaceGateGroup.add(rune);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.9, 2.8), carvedGraniteMat);
  lintel.position.set(0, 7.8, 0);
  lintel.castShadow = true;
  surfaceGateGroup.add(lintel);

  const portalVoid = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 6.8),
    new THREE.MeshBasicMaterial({ color: 0x05080f, side: THREE.DoubleSide })
  );
  portalVoid.position.set(0, 3.4, -0.35);
  surfaceGateGroup.add(portalVoid);

  const gateGlow = new THREE.PointLight(0x38d8ff, 9, 18, 1.5);
  gateGlow.position.set(0, 4.2, 1.8);
  surfaceGateGroup.add(gateGlow);
  scene.add(surfaceGateGroup);

  // =========================================================================
  // 2. UNDERGROUND MINES OF KHAZAD-VAEL ARCHITECTURE (at Y = -180)
  // =========================================================================
  // Ambient cavern fill light
  const cavernAmbient = new THREE.AmbientLight(0x281e24, 1.15);
  dungeonGroup.add(cavernAmbient);

  // Hall of Pillars Floor (Z: +28 down to -18)
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 48), carvedGraniteMat);
  hallFloor.position.set(0, DUNGEON_Y - 0.75, 5);
  hallFloor.receiveShadow = true;
  dungeonGroup.add(hallFloor);

  // Narrow Iconic Bridge of Khazad-Vael spanning the Lava Chasm (Z: -18 to -40)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.2, 24), carvedGraniteMat);
  bridge.position.set(0, DUNGEON_Y - 0.6, -29);
  bridge.receiveShadow = true;
  dungeonGroup.add(bridge);

  // Glowing Molten Lava Chasm far below the bridge!
  const lavaRiver = new THREE.Mesh(new THREE.PlaneGeometry(66, 36), lavaMat);
  lavaRiver.rotation.x = -Math.PI / 2;
  lavaRiver.position.set(0, DUNGEON_Y - 9.5, -29);
  dungeonGroup.add(lavaRiver);

  const lavaGlow = new THREE.PointLight(0xff4a10, 42, 62, 1.15);
  lavaGlow.position.set(0, DUNGEON_Y - 4.0, -29);
  dungeonGroup.add(lavaGlow);
  animatedLights.push({ light: lavaGlow, base: 42, phase: 2.2 });

  // Balrog's Abyssal Forge Arena (Z: -40 to -78)
  const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 1.6, 16), dwarvenStoneMat);
  arenaFloor.position.set(0, DUNGEON_Y - 0.8, -58);
  arenaFloor.receiveShadow = true;
  dungeonGroup.add(arenaFloor);

  // Vaulted Cavern Ceiling & Outer Walls enclosing the entire Mines
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(72, 2.0, 128), dwarvenStoneMat);
  ceiling.position.set(0, DUNGEON_Y + 20, -26);
  dungeonGroup.add(ceiling);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.5, 24, 124), dwarvenStoneMat);
    wall.position.set(side * 24, DUNGEON_Y + 9, -26);
    dungeonGroup.add(wall);
  }
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(52, 24, 2.5), dwarvenStoneMat);
  backWall.position.set(0, DUNGEON_Y + 9, -82);
  dungeonGroup.add(backWall);

  const entryWall = new THREE.Mesh(new THREE.BoxGeometry(52, 24, 2.5), dwarvenStoneMat);
  entryWall.position.set(0, DUNGEON_Y + 9, 28);
  dungeonGroup.add(entryWall);

  // 10 Colossal Carved Octagonal Dwarven Pillars inlaid with Glowing Mithril Veins!
  const pillarZs = [18, 6, -6, -16, -46, -68];
  for (const pz of pillarZs) {
    for (const side of [-1, 1]) {
      const px = side * (pz < -40 ? 15 : 10.5);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 21, 8), dwarvenStoneMat);
      col.position.set(px, DUNGEON_Y + 10.2, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      dungeonGroup.add(col);
      colliders.push({ x: px, z: pz, r: 2.0 });

      // Gold capital band + glowing Mithril ore crystal seam
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.65, 8), goldTrimMat);
      band.position.set(px, DUNGEON_Y + 3.2, pz);
      dungeonGroup.add(band);

      const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), mithrilVeinMat);
      vein.scale.set(0.55, 2.4, 0.55);
      vein.position.set(px - side * 1.45, DUNGEON_Y + 2.4, pz);
      dungeonGroup.add(vein);
    }
  }

  // Roaring Dwarven Forge Braziers lighting the hall & Balrog Arena
  addDungeonBrazier(-6.5, DUNGEON_Y, 18);
  addDungeonBrazier(6.5, DUNGEON_Y, 18);
  addDungeonBrazier(-6.5, DUNGEON_Y, -12);
  addDungeonBrazier(6.5, DUNGEON_Y, -12);
  addDungeonBrazier(-11.5, DUNGEON_Y, -48);
  addDungeonBrazier(11.5, DUNGEON_Y, -48);
  addDungeonBrazier(-11.5, DUNGEON_Y, -68);
  addDungeonBrazier(11.5, DUNGEON_Y, -68);

  // Return-to-Surface Glowing Runic Gate at Z = +26
  const returnPortal = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.0, 24),
    new THREE.MeshBasicMaterial({ color: 0x72e6ff, side: THREE.DoubleSide })
  );
  returnPortal.position.set(0, DUNGEON_Y + 2.5, 26.2);
  dungeonGroup.add(returnPortal);

  // Mithril Heart Legendary Relic Pedestal at rear of Balrog Arena (0, -72)
  const heartGrp = new THREE.Group();
  heartGrp.position.set(0, DUNGEON_Y + 2.1, -72);
  const heartCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), mithrilVeinMat);
  heartGrp.add(heartCrystal);
  const heartLight = new THREE.PointLight(0x4ae6ff, 14, 22, 1.5);
  heartGrp.add(heartLight);
  dungeonGroup.add(heartGrp);

  return {
    dungeonGroup,
    surfaceGateGroup,
    colliders,
    surfaceColliders,
    heartGrp,
    heartCrystal,
    spawnPos: new THREE.Vector3(0, DUNGEON_Y + 1.72, 22),
    surfaceReturnPos: new THREE.Vector3(SURFACE_GATE_POS.x - 4.2, gy + 1.72, SURFACE_GATE_POS.z + 4.5),
    surfaceEnterInteractPos: new THREE.Vector3(SURFACE_GATE_POS.x, gy + 2.0, SURFACE_GATE_POS.z),
    dungeonExitInteractPos: new THREE.Vector3(0, DUNGEON_Y + 1.6, 25.2),
    heartPos: new THREE.Vector3(0, DUNGEON_Y + 1.8, -72),
    isWalkable(x, z) {
      // Keep player safely on the Hall Floor, Bridge of Khazad-Vael, or Arena Floor
      if (z >= -18.5 && z <= 26.5 && Math.abs(x) <= 16.5) return true;
      if (z < -18.5 && z > -40.5 && Math.abs(x) <= 3.1) return true;
      if (z <= -40.5 && Math.hypot(x, z + 58) <= 21.2) return true;
      return false;
    },
    getFloorY() {
      return DUNGEON_Y;
    },
    update(dt, elapsed) {
      if (!dungeonGroup.visible) return;
      lavaMat.uniforms.uTime.value = elapsed;
      for (const fm of fireMats) fm.uniforms.uTime.value = elapsed;
      for (const item of animatedLights) {
        const fl = Math.sin(elapsed * 8.5 + item.phase) * 0.14 + Math.sin(elapsed * 15.2 + item.phase) * 0.07;
        item.light.intensity = item.base * (1 + fl);
      }
      if (heartGrp.visible) {
        heartCrystal.rotation.y += dt * 1.9;
        heartCrystal.rotation.x += dt * 0.9;
        heartGrp.position.y = DUNGEON_Y + 2.1 + Math.sin(elapsed * 2.4) * 0.28;
      }
    },
  };
}

