import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTerrainHeight, WATER_LEVEL } from './terrain.js';
import { createRealisticFireMaterial } from '../engine/renderer.js';

// Build a single merged multi-bough realistic Nordic Spruce canopy geometry (12 drooping crossed bough cards)
function createRealisticPineCanopyGeometry() {
  const parts = [];
  const tiers = [
    { y: 3.6, radius: 1.55, w: 3.1, h: 2.5, tilt: 0.52, count: 4, offset: 0.0 },
    { y: 5.5, radius: 1.25, w: 2.6, h: 2.2, tilt: 0.48, count: 4, offset: 0.4 },
    { y: 7.3, radius: 0.90, w: 2.0, h: 1.9, tilt: 0.42, count: 3, offset: 0.8 },
    { y: 8.8, radius: 0.45, w: 1.35, h: 1.7, tilt: 0.30, count: 3, offset: 0.2 },
  ];

  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tier.offset;
      const card = new THREE.PlaneGeometry(tier.w, tier.h);
      // Tilt outward like drooping evergreen boughs
      card.rotateX(-tier.tilt);
      card.rotateY(a);
      card.translate(Math.sin(a) * tier.radius * 0.45, tier.y, Math.cos(a) * tier.radius * 0.45);
      parts.push(card);
    }
  }
  // Vertical crossed spire top cards so silhouettes read richly from every angle
  for (let i = 0; i < 2; i++) {
    const top = new THREE.PlaneGeometry(1.6, 2.6);
    top.rotateY(i * Math.PI * 0.5);
    top.translate(0, 9.6, 0);
    parts.push(top);
  }
  return mergeGeometries(parts, false);
}

// Crossed X-card geometry for realistic wild highland grass clumps
function createCrossedGrassGeometry() {
  const a = new THREE.PlaneGeometry(1.15, 0.92);
  a.translate(0, 0.44, 0);
  const b = new THREE.PlaneGeometry(1.15, 0.92);
  b.rotateY(Math.PI / 3);
  b.translate(0, 0.44, 0);
  const c = new THREE.PlaneGeometry(1.15, 0.92);
  c.rotateY((2 * Math.PI) / 3);
  c.translate(0, 0.44, 0);
  return mergeGeometries([a, b, c], false);
}

export function buildWorldStructures(engine) {
  const { scene, textures } = engine;
  const colliders = [];
  const animatedLights = [];
  const animatedObjects = [];
  const fireMaterials = [];

  // Shared Photorealistic PBR Materials
  const elvenStoneMat = new THREE.MeshStandardMaterial({
    map: textures.elven_stone.map,
    normalMap: textures.elven_stone.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.elven_stone.roughnessMap,
    roughness: 0.78,
    metalness: 0.05,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: textures.rock.roughnessMap,
    color: 0x626770,
    roughness: 0.88,
    metalness: 0.06,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    normalMap: textures.wood.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.wood.roughnessMap,
    roughness: 0.86,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    normalMap: textures.bark.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.94,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.mithril.map,
    normalMap: textures.mithril.normalMap,
    color: 0x3b4048,
    roughness: 0.46,
    metalness: 0.82,
  });

  const runeGlowCyan = new THREE.MeshStandardMaterial({
    color: 0x72e6ff,
    emissive: 0x2ec8ff,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const runeGlowGold = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff9b26,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const warmFireMat = createRealisticFireMaterial(0xfff4cc, 0xff7718, 0x9c1b06);
  const soulFireMat = createRealisticFireMaterial(0xdcfaff, 0x2ec8ff, 0x0b3a8a);
  fireMaterials.push(warmFireMat, soulFireMat);

  function addCollider(x, z, r) {
    colliders.push({ x, z, r });
  }

  // Realistic volumetric crossed-plane shader fire (zero cartoon cones!)
  function createShaderFlame(width, height, isSoulFire = false) {
    const grp = new THREE.Group();
    const mat = isSoulFire ? soulFireMat : warmFireMat;
    const geo = new THREE.PlaneGeometry(width, height);
    geo.translate(0, height * 0.45, 0);
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(geo, mat);
      p.rotation.y = (i / 3) * Math.PI;
      grp.add(p);
    }
    return grp;
  }

  function addBrazier(x, y, z, colorHex = 0xff7b29, isSoulFire = false) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 0.88, 10), darkStoneMat);
    stand.position.y = 0.44;
    stand.castShadow = true;
    stand.receiveShadow = true;
    grp.add(stand);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.34, 0.36, 10), ironMat);
    bowl.position.y = 0.98;
    grp.add(bowl);

    // Glowing coal bed
    const coals = new THREE.Mesh(
      new THREE.CylinderGeometry(0.54, 0.54, 0.08, 10),
      new THREE.MeshStandardMaterial({
        color: 0x24140e,
        emissive: isSoulFire ? 0x1ca8e0 : 0xd93d08,
        emissiveIntensity: 1.8,
        roughness: 0.9,
      })
    );
    coals.position.y = 1.12;
    grp.add(coals);

    const fire = createShaderFlame(1.15, 1.45, isSoulFire);
    fire.position.y = 1.12;
    grp.add(fire);

    const light = new THREE.PointLight(colorHex, 8.5, 22, 1.5);
    light.position.set(0, 1.9, 0);
    grp.add(light);

    scene.add(grp);
    animatedLights.push({ light, baseIntensity: 8.5, phase: Math.random() * 10 });
    return grp;
  }

  // =========================================================================
  // 1. WAYFARER'S CAMP (Spawn Sanctuary at 0, 48)
  // =========================================================================
  {
    const cx = 0, cz = 48;

    // Realistic stone-ringed campfire with charred crossed logs & volumetric shader fire
    const fireX = cx + 3.2, fireZ = cz - 3.5;
    const fireY = getTerrainHeight(fireX, fireZ);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + (i % 2) * 0.06, 1), darkStoneMat);
      stone.position.set(fireX + Math.cos(a) * 0.85, fireY + 0.12, fireZ + Math.sin(a) * 0.85);
      stone.scale.set(1.1, 0.72, 1.0);
      stone.receiveShadow = true;
      stone.castShadow = true;
      scene.add(stone);
    }
    // Charred firewood logs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.3;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 7), barkMat);
      log.position.set(fireX, fireY + 0.16, fireZ);
      log.rotation.set(0.32, a, Math.PI / 2 - 0.25);
      scene.add(log);
    }
    const emberBed = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a0d08, emissive: 0xe64a0a, emissiveIntensity: 2.2, roughness: 0.95 })
    );
    emberBed.rotation.x = -Math.PI / 2;
    emberBed.position.set(fireX, fireY + 0.05, fireZ);
    scene.add(emberBed);

    const campFire = createShaderFlame(1.35, 1.75, false);
    campFire.position.set(fireX, fireY + 0.08, fireZ);
    scene.add(campFire);

    const campLight = new THREE.PointLight(0xff8433, 11.0, 26, 1.4);
    campLight.position.set(fireX, fireY + 1.5, fireZ);
    scene.add(campLight);
    animatedLights.push({ light: campLight, baseIntensity: 11.0, phase: 1.2 });

    // Weathered Canvas Ranger Tent
    const tentGrp = new THREE.Group();
    const tx = cx - 4.8, tz = cz + 1.2;
    tentGrp.position.set(tx, getTerrainHeight(tx, tz), tz);
    tentGrp.rotation.y = 0.42;

    const tentMat = new THREE.MeshStandardMaterial({
      map: textures.wood.map,
      color: 0x525848,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.7, 6), tentMat);
    roof.position.y = 2.05;
    roof.castShadow = true;
    roof.receiveShadow = true;
    tentGrp.add(roof);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 7), woodMat);
    pole.position.y = 1.7;
    tentGrp.add(pole);
    scene.add(tentGrp);
    addCollider(tx, tz, 2.2);

    // Timber log bench
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 2.6, 10), barkMat);
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = 0.5;
    bench.position.set(fireX + 1.9, fireY + 0.24, fireZ + 1.6);
    bench.castShadow = true;
    bench.receiveShadow = true;
    scene.add(bench);

    // Detailed Medieval Timber Waypost with Carved Arrow Boards & Hanging Wrought-Iron Lantern
    const postX = cx - 2.2, postZ = cz - 7.8;
    const postY = getTerrainHeight(postX, postZ);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.125, 3.1, 8), barkMat);
    post.position.set(postX, postY + 1.55, postZ);
    post.castShadow = true;
    scene.add(post);

    const ironCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 6), ironMat);
    ironCap.position.set(postX, postY + 3.16, postZ);
    scene.add(ironCap);

    // Pointed carved directional signboards
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.55, -0.11);
    arrowShape.lineTo(0.45, -0.11);
    arrowShape.lineTo(0.68, 0.0);
    arrowShape.lineTo(0.45, 0.11);
    arrowShape.lineTo(-0.55, 0.11);
    arrowShape.closePath();
    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
    arrowGeo.center();

    const sign1 = new THREE.Mesh(arrowGeo, woodMat);
    sign1.position.set(postX + 0.35, postY + 2.55, postZ);
    sign1.rotation.y = -0.35;
    sign1.castShadow = true;
    scene.add(sign1);

    const sign2 = new THREE.Mesh(arrowGeo, woodMat);
    sign2.position.set(postX - 0.32, postY + 2.15, postZ);
    sign2.rotation.y = Math.PI + 0.42;
    sign2.castShadow = true;
    scene.add(sign2);

    // Hanging Wrought-Iron Wayfarer Lantern with warm glass glow
    const armBeam = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), ironMat);
    armBeam.position.set(postX + 0.32, postY + 2.92, postZ);
    scene.add(armBeam);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 5), ironMat);
    chain.position.set(postX + 0.58, postY + 2.76, postZ);
    scene.add(chain);
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.072, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xff9b28, emissiveIntensity: 2.4, roughness: 0.2 })
    );
    lanternGlass.position.set(postX + 0.58, postY + 2.52, postZ);
    scene.add(lanternGlass);
    const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.12, 6), ironMat);
    lanternRoof.position.set(postX + 0.58, postY + 2.66, postZ);
    scene.add(lanternRoof);
    const lanternLight = new THREE.PointLight(0xff9b38, 4.2, 12, 1.6);
    lanternLight.position.set(postX + 0.58, postY + 2.48, postZ);
    scene.add(lanternLight);
    animatedLights.push({ light: lanternLight, baseIntensity: 4.2, phase: 4.1 });

    // Rising Campfire Ember Sparks & Wood Smoke Plume
    const emberCount = 26;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = fireX + (Math.random() - 0.5) * 0.9;
      emberPos[i * 3 + 1] = fireY + 0.5 + Math.random() * 5.5;
      emberPos[i * 3 + 2] = fireZ + (Math.random() - 0.5) * 0.9;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const campEmbers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({ color: 0xffa638, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    scene.add(campEmbers);
    animatedObjects.push({ isEmbers: true, points: campEmbers, baseX: fireX, baseY: fireY + 0.4, baseZ: fireZ });
  }

  // =========================================================================
  // 2. WATCHTOWER OF CARAS-VAEL & SIGNAL BEACON (0, -72)
  // =========================================================================
  const beaconState = { lit: false, light: null, flame: null, beam: null, pos: new THREE.Vector3() };
  {
    const wx = 0, wz = -72;
    const wy = getTerrainHeight(wx, wz);
    const towerGrp = new THREE.Group();
    towerGrp.position.set(wx, wy, wz);

    // Stepped stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.8, 2.6, 12), darkStoneMat);
    plinth.position.y = 1.0;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    towerGrp.add(plinth);

    // Main Watchtower keep with vertical stone buttresses
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 20.5, 12), elvenStoneMat);
    towerBody.position.set(0, 11.5, -2.5);
    towerBody.castShadow = true;
    towerBody.receiveShadow = true;
    towerGrp.add(towerBody);
    addCollider(wx, wz - 2.5, 5.2);

    // 4 architectural corner stone buttresses
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.3, 18.5, 1.8), darkStoneMat);
      buttress.position.set(Math.cos(a) * 4.8, 10.5, -2.5 + Math.sin(a) * 4.8);
      buttress.rotation.y = -a;
      buttress.castShadow = true;
      towerGrp.add(buttress);
    }

    // Lit warm amber arrow-slit windows
    const windowGlow = new THREE.MeshBasicMaterial({ color: 0xffb854 });
    for (const h of [8.5, 14.5]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.7, 0.2), windowGlow);
      win.position.set(0, h, 2.55);
      towerGrp.add(win);
    }

    // Battlements crown
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.6, 2.3, 12), elvenStoneMat);
    crown.position.set(0, 22.2, -2.5);
    crown.castShadow = true;
    towerGrp.add(crown);

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.75, 0.78), elvenStoneMat);
      merlon.position.set(Math.cos(a) * 5.05, 24.0, -2.5 + Math.sin(a) * 5.05);
      merlon.rotation.y = -a;
      merlon.castShadow = true;
      towerGrp.add(merlon);
    }

    // Flanking stone pillars & Signal Beacon Altar
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 6.2, 10), elvenStoneMat);
      pillar.position.set(side * 4.2, 4.4, 4.4);
      pillar.castShadow = true;
      towerGrp.add(pillar);
      addCollider(wx + side * 4.2, wz + 4.4, 0.9);
    }

    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 1.5, 10), darkStoneMat);
    altar.position.set(0, 2.7, 4.6);
    altar.castShadow = true;
    towerGrp.add(altar);

    const pyre = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.62, 0.6, 10), ironMat);
    pyre.position.set(0, 3.6, 4.6);
    towerGrp.add(pyre);

    const beaconFlame = createShaderFlame(3.4, 6.4, false);
    beaconFlame.position.set(0, 3.8, 4.6);
    beaconFlame.visible = false;
    towerGrp.add(beaconFlame);

    const beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.25, 130, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beaconBeam.position.set(0, 68, 4.6);
    beaconBeam.visible = false;
    towerGrp.add(beaconBeam);

    const beaconLight = new THREE.PointLight(0xffaa33, 0, 80, 1.2);
    beaconLight.position.set(0, 7.5, 4.6);
    towerGrp.add(beaconLight);

    beaconState.light = beaconLight;
    beaconState.flame = beaconFlame;
    beaconState.beam = beaconBeam;
    beaconState.pos.set(wx, wy + 3.2, wz + 4.6);

    scene.add(towerGrp);
    addBrazier(wx - 6.2, wy + 1.8, wz + 5.8, 0xff8533, false);
    addBrazier(wx + 6.2, wy + 1.8, wz + 5.8, 0xff8533, false);
  }

  // =========================================================================
  // 3. ELVEN BARROW RUINS (West: -52, -8)
  // =========================================================================
  {
    const rx = -52, rz = -8;
    const ry = getTerrainHeight(rx, rz);

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.6, 18), elvenStoneMat);
    floor.position.set(rx, ry + 0.1, rz);
    floor.receiveShadow = true;
    scene.add(floor);

    const colCount = 10;
    for (let i = 0; i < colCount; i++) {
      const a = (i / colCount) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) continue;
      const px = rx + Math.cos(a) * 9.5;
      const pz = rz + Math.sin(a) * 9.5;
      const broken = (i % 3 === 0);
      const colH = broken ? 3.8 + (i % 2) * 1.6 : 7.6;

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.62, colH, 12), elvenStoneMat);
      col.position.set(px, ry + colH / 2 + 0.3, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
      addCollider(px, pz, 0.8);

      if (!broken) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.48, 1.55), elvenStoneMat);
        cap.position.set(px, ry + colH + 0.5, pz);
        scene.add(cap);
      }
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.2, 1.5), elvenStoneMat);
    lintel.position.set(rx, ry + 8.3, rz - 9.2);
    lintel.rotation.z = 0.04;
    lintel.castShadow = true;
    scene.add(lintel);

    const altar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 1.6), elvenStoneMat);
    altar.position.set(rx, ry + 0.9, rz);
    altar.castShadow = true;
    scene.add(altar);

    addBrazier(rx - 4.2, ry + 0.35, rz + 4.2, 0x38d9ff, true);
    addBrazier(rx + 4.2, ry + 0.35, rz - 4.2, 0x38d9ff, true);
  }

  // =========================================================================
  // 4. ORC RAIDER OUTPOST (East: 56, 8)
  // =========================================================================
  {
    const ox = 56, oz = 8;
    const oy = getTerrainHeight(ox, oz);

    const spikeCount = 26;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      if (Math.cos(a) < -0.78) continue;
      const sx = ox + Math.cos(a) * 11.5;
      const sz = oz + Math.sin(a) * 11.5;
      const sy = getTerrainHeight(sx, sz);
      const h = 3.2 + (i % 3) * 0.55;
      const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.34, h, 7), barkMat);
      spike.position.set(sx, sy + h * 0.45, sz);
      spike.rotation.z = Math.cos(a) * 0.14;
      spike.rotation.x = Math.sin(a) * 0.14;
      spike.castShadow = true;
      scene.add(spike);
      if (i % 2 === 0) addCollider(sx, sz, 0.9);
    }

    const bannerMat = new THREE.MeshStandardMaterial({ color: 0x6b1818, roughness: 0.92, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const bx = ox - 10.5, bz = oz + side * 4.5;
      const by = getTerrainHeight(bx, bz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 7), woodMat);
      pole.position.set(bx, by + 2.6, bz);
      scene.add(pole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), bannerMat);
      cloth.position.set(bx, by + 3.7, bz + side * 0.65);
      cloth.rotation.y = Math.PI / 2;
      scene.add(cloth);
    }

    addBrazier(ox, oy, oz + 2.2, 0xff5a1f, false);
    addBrazier(ox + 5.5, oy, oz - 4.0, 0xff6e24, false);
  }

  // =========================================================================
  // 5. ANCIENT WAYSTONE CIRCLE (North-West: -34, -56)
  // =========================================================================
  {
    const sx = -34, sz = -56;
    const sy = getTerrainHeight(sx, sz);

    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const mx = sx + Math.cos(a) * 8.2;
      const mz = sz + Math.sin(a) * 8.2;
      const my = getTerrainHeight(mx, mz);

      const mono = new THREE.Mesh(new THREE.BoxGeometry(1.35, 5.6, 0.72), darkStoneMat);
      mono.position.set(mx, my + 2.6, mz);
      mono.rotation.y = -a + Math.PI / 2;
      mono.rotation.x = 0.08;
      mono.castShadow = true;
      scene.add(mono);
      addCollider(mx, mz, 0.95);

      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.5, 0.76), runeGlowCyan);
      rune.position.copy(mono.position);
      rune.rotation.copy(mono.rotation);
      scene.add(rune);
    }

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshStandardMaterial({
        color: 0xa678f5,
        emissive: 0x6c2be8,
        emissiveIntensity: 1.9,
        roughness: 0.14,
        metalness: 0.55,
      })
    );
    crystal.position.set(sx, sy + 3.4, sz);
    scene.add(crystal);

    const nexusLight = new THREE.PointLight(0x9a5cff, 11, 28, 1.4);
    nexusLight.position.set(sx, sy + 3.6, sz);
    scene.add(nexusLight);
    animatedObjects.push({ mesh: crystal, baseY: sy + 3.4, speed: 1.4, rotSpeed: 0.9 });
  }

  // =========================================================================
  // 6. PHOTOREALISTIC ALPHA-CUTOUT ALPINE SPRUCE FOREST & CRAGGY BOULDERS
  // =========================================================================
  {
    const treeCount = 240;
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.42, 8.8, 8);
    trunkGeo.translate(0, 4.4, 0);

    const canopyGeo = createRealisticPineCanopyGeometry();
    const canopyMat = new THREE.MeshStandardMaterial({
      map: textures.pineBranch,
      alphaTest: 0.32,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.02,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
    trunks.castShadow = canopies.castShadow = true;
    trunks.receiveShadow = canopies.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const avoidZones = [
      { x: 0, z: 48, r: 15 },
      { x: 0, z: 12, r: 28 },
      { x: -52, z: -8, r: 19 },
      { x: 56, z: 8, r: 18 },
      { x: -34, z: -56, r: 15 },
      { x: 0, z: -72, r: 20 },
      { x: 14, z: 34, r: 9 }, // Bridge
    ];

    for (let attempt = 0; attempt < 950 && placed < treeCount; attempt++) {
      const angle = rand() * Math.PI * 2;
      const rad = 18 + rand() * 88;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.9 || y > 21) continue;
      if (avoidZones.some(z0 => Math.hypot(x - z0.x, z - z0.z) < z0.r)) continue;

      const scale = 0.82 + rand() * 0.95;
      dummy.position.set(x, y - 0.3, z);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.set(scale, scale * (0.9 + rand() * 0.36), scale);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      canopies.setMatrixAt(placed, dummy.matrix);
      tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.25, 0.72 + rand() * 0.28);
      canopies.setColorAt(placed, tint);

      if (placed % 2 === 0) addCollider(x, z, 0.52 * scale);
      placed++;
    }
    trunks.count = canopies.count = placed;
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
    scene.add(trunks, canopies);

    // Craggy Granite Boulders
    const rockCount = 110;
    const boulderGeo = new THREE.DodecahedronGeometry(1.45, 2);
    // Slightly roughen boulder vertices organically
    const bp = boulderGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
      const jitter = 0.84 + Math.abs(Math.sin(vx * 3.1 + vy * 2.7 + vz * 4.3)) * 0.32;
      bp.setXYZ(i, vx * jitter, vy * jitter, vz * jitter);
    }
    boulderGeo.computeVertexNormals();

    const boulders = new THREE.InstancedMesh(boulderGeo, darkStoneMat, rockCount);
    boulders.castShadow = boulders.receiveShadow = true;
    let rPlaced = 0;
    for (let attempt = 0; attempt < 340 && rPlaced < rockCount; attempt++) {
      const a = rand() * Math.PI * 2;
      const rad = 14 + rand() * 94;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.2) continue;
      if (Math.hypot(x, z - 48) < 11) continue;

      const sx = 0.75 + rand() * 2.1;
      const sy = 0.50 + rand() * 1.3;
      const sz = 0.75 + rand() * 2.1;
      dummy.position.set(x, y + sy * 0.3, z);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulders.setMatrixAt(rPlaced, dummy.matrix);
      if (sx > 1.35) addCollider(x, z, sx * 1.0);
      rPlaced++;
    }
    boulders.count = rPlaced;
    scene.add(boulders);
  }

  // =========================================================================
  // 7. REALISTIC ALPHA-CUTOUT WIND-SWAYING WILD GRASS & FERN MEADOW (3,000 Tufts)
  // =========================================================================
  const grassUniforms = { uTime: { value: 0 } };
  {
    const grassCount = 3000;
    const tuftGeo = createCrossedGrassGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      map: textures.grassClump,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.02,
    });
    grassMat.onBeforeCompile = shader => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 wInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 2.1 + wInst.x * 0.22 + wInst.z * 0.19) * 0.15 * smoothstep(0.05, 0.85, position.y);
        transformed.x += sway;
        transformed.z += sway * 0.55;
        `
      );
    };

    const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, grassCount);
    grassMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const gCol = new THREE.Color();
    let gPlaced = 0;
    let gSeed = 4242;
    const grand = () => {
      gSeed = (gSeed * 16807) % 2147483647;
      return (gSeed - 1) / 2147483646;
    };

    for (let i = 0; i < 5500 && gPlaced < grassCount; i++) {
      const a = grand() * Math.PI * 2;
      const r = 3 + grand() * 82;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r + 14;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.55 || y > 13.5) continue;
      if (Math.hypot(x + 52, z + 8) < 12) continue;
      if (Math.hypot(x - 3.2, z - 44.5) < 2.2) continue; // Keep clear around campfire stones

      dummy.position.set(x, y - 0.05, z);
      dummy.rotation.set(0, grand() * Math.PI * 2, 0);
      const sc = 0.65 + grand() * 0.85;
      dummy.scale.set(sc, sc * (0.7 + grand() * 0.65), sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gPlaced, dummy.matrix);

      gCol.setHSL(0.24 + (grand() - 0.5) * 0.08, 0.24, 0.72 + grand() * 0.32);
      grassMesh.setColorAt(gPlaced, gCol);
      gPlaced++;
    }
    grassMesh.count = gPlaced;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    scene.add(grassMesh);
  }

  // =========================================================================
  // 8. CARVED ELVEN ARCHED STONE BRIDGE (Crossing South-East River Outlet)
  // =========================================================================
  {
    const bx = 14, bz = 34;
    const by = Math.max(getTerrainHeight(bx, bz), WATER_LEVEL + 0.4);
    const bridge = new THREE.Group();
    bridge.position.set(bx, by, bz);
    bridge.rotation.y = 0.22;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 3.8), elvenStoneMat);
    deck.position.y = 1.2;
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridge.add(deck);

    for (const side of [-1, 1]) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.95, 0.36), elvenStoneMat);
      parapet.position.set(0, 1.85, side * 1.75);
      parapet.castShadow = true;
      bridge.add(parapet);

      for (const endX of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), elvenStoneMat);
        pillar.position.set(endX, 2.35, side * 1.75);
        pillar.castShadow = true;
        bridge.add(pillar);
        if (side === -1) {
          const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), runeGlowGold);
          lantern.position.set(endX, 3.65, side * 1.75);
          bridge.add(lantern);
        }
      }
    }
    scene.add(bridge);
  }

  // =========================================================================
  // 9. WHEELING HIGHLAND EAGLES & SUBTLE DUST MOTES
  // =========================================================================
  const birds = [];
  {
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.85, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(1.15, 0.38);
    wingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, birdMat);
      lw.position.x = -0.58;
      const rw = new THREE.Mesh(wingGeo, birdMat);
      rw.position.x = 0.58;
      b.add(lw, rw);
      scene.add(b);
      birds.push({
        grp: b, lw, rw,
        angle: (i / 8) * Math.PI * 2,
        radius: 18 + (i % 4) * 11,
        height: 24 + (i % 3) * 8,
        speed: 0.28 + (i % 3) * 0.08,
        cx: (i % 2 === 0) ? 0 : -26,
        cz: (i % 2 === 0) ? -45 : 6,
      });
    }
  }

  const moteCount = 240;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 92;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = getTerrainHeight(x, z) + 0.6 + Math.random() * 7.0;
    motePositions[i * 3 + 2] = z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe4a6,
    size: 0.14,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  return {
    colliders,
    beaconState,
    lightBeacon() {
      if (beaconState.lit) return;
      beaconState.lit = true;
      beaconState.flame.visible = true;
      beaconState.beam.visible = true;
      beaconState.light.intensity = 32;
      animatedLights.push({ light: beaconState.light, baseIntensity: 32, phase: 0.4 });
    },
    update(dt, elapsed) {
      for (const fm of fireMaterials) fm.uniforms.uTime.value = elapsed;
      for (const item of animatedLights) {
        const flicker = Math.sin(elapsed * 9.5 + item.phase) * 0.14 + Math.sin(elapsed * 17.3 + item.phase * 2) * 0.08;
        item.light.intensity = item.baseIntensity * (1 + flicker);
      }
      for (const obj of animatedObjects) {
        if (obj.isEmbers) {
          const ep = obj.points.geometry.attributes.position;
          for (let i = 0; i < ep.count; i++) {
            let y = ep.getY(i) + dt * (1.2 + (i % 3) * 0.45);
            let x = ep.getX(i) + Math.sin(elapsed * 2.5 + i) * dt * 0.35;
            if (y > obj.baseY + 5.8) {
              y = obj.baseY + Math.random() * 0.4;
              x = obj.baseX + (Math.random() - 0.5) * 0.7;
            }
            ep.setXYZ(i, x, y, obj.baseZ + Math.cos(elapsed * 2.1 + i) * 0.35);
          }
          ep.needsUpdate = true;
        } else {
          obj.mesh.position.y = obj.baseY + Math.sin(elapsed * obj.speed) * 0.42;
          obj.mesh.rotation.y += dt * obj.rotSpeed;
        }
      }
      motes.rotation.y += dt * 0.01;
      grassUniforms.uTime.value = elapsed;

      for (const b of birds) {
        b.angle += dt * b.speed;
        const nx = b.cx + Math.cos(b.angle) * b.radius;
        const nz = b.cz + Math.sin(b.angle) * b.radius;
        const ny = b.height + Math.sin(elapsed * 1.1 + b.angle) * 2.2;
        b.grp.lookAt(nx, ny, nz);
        b.grp.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * 6.5 + b.angle * 3) * 0.45;
        b.lw.rotation.z = flap;
        b.rw.rotation.z = -flap;
      }
    },
  };
}
