import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL } from './terrain.js';

export function buildWorldStructures(engine) {
  const { scene, textures } = engine;
  const colliders = []; // { x, z, r }
  const animatedLights = [];
  const animatedObjects = [];

  // Shared PBR Materials
  const elvenStoneMat = new THREE.MeshStandardMaterial({
    map: textures.elven_stone.map,
    normalMap: textures.elven_stone.normalMap,
    roughnessMap: textures.elven_stone.roughnessMap,
    roughness: 0.72,
    metalness: 0.08,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: textures.rock.map,
    normalMap: textures.rock.normalMap,
    roughnessMap: textures.rock.roughnessMap,
    color: 0x676d78,
    roughness: 0.86,
    metalness: 0.08,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    normalMap: textures.wood.normalMap,
    roughnessMap: textures.wood.roughnessMap,
    roughness: 0.85,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    normalMap: textures.bark.normalMap,
    roughness: 0.92,
  });

  const mithrilTrimMat = new THREE.MeshStandardMaterial({
    map: textures.mithril.map,
    normalMap: textures.mithril.normalMap,
    roughness: 0.25,
    metalness: 0.88,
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
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });

  function addCollider(x, z, r) {
    colliders.push({ x, z, r });
  }

  function addBrazier(x, y, z, colorHex = 0xff7b29, isSoulFire = false) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 0.9, 8), darkStoneMat);
    stand.position.y = 0.45;
    stand.castShadow = true;
    stand.receiveShadow = true;
    grp.add(stand);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.35, 0.35, 8), mithrilTrimMat);
    bowl.position.y = 1.0;
    grp.add(bowl);

    const fireCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.82, 7),
      new THREE.MeshBasicMaterial({ color: isSoulFire ? 0x6be8ff : 0xffaa33 })
    );
    fireCore.position.y = 1.38;
    grp.add(fireCore);

    const light = new THREE.PointLight(colorHex, 7.5, 22, 1.5);
    light.position.set(0, 1.9, 0);
    grp.add(light);

    scene.add(grp);
    animatedLights.push({ light, baseIntensity: 7.5, mesh: fireCore, phase: Math.random() * 10 });
    return grp;
  }

  // =========================================================================
  // 1. WAYFARER'S CAMP (Spawn Sanctuary at 0, 48)
  // =========================================================================
  {
    const cx = 0, cz = 48;
    const cy = getTerrainHeight(cx, cz);

    // Warm stone campfire ring
    const fireX = cx + 3.2, fireZ = cz - 3.5;
    const fireY = getTerrainHeight(fireX, fireZ);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), darkStoneMat);
      stone.position.set(fireX + Math.cos(a) * 0.85, fireY + 0.14, fireZ + Math.sin(a) * 0.85);
      stone.receiveShadow = true;
      scene.add(stone);
    }
    const campFire = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 7), flameMat);
    campFire.position.set(fireX, fireY + 0.45, fireZ);
    scene.add(campFire);
    const campLight = new THREE.PointLight(0xff8433, 9.5, 24, 1.4);
    campLight.position.set(fireX, fireY + 1.4, fireZ);
    scene.add(campLight);
    animatedLights.push({ light: campLight, baseIntensity: 9.5, mesh: campFire, phase: 1.2 });

    // Ranger's Canvas Pavilion Tent
    const tentGrp = new THREE.Group();
    const tx = cx - 4.8, tz = cz + 1.2;
    tentGrp.position.set(tx, getTerrainHeight(tx, tz), tz);
    tentGrp.rotation.y = 0.42;

    const tentMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.92, side: THREE.DoubleSide });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.7, 4), tentMat);
    roof.position.y = 2.05;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    tentGrp.add(roof);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6), woodMat);
    pole.position.y = 1.7;
    tentGrp.add(pole);
    scene.add(tentGrp);
    addCollider(tx, tz, 2.2);

    // Timber log benches
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 2.6, 8), barkMat);
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = 0.5;
    bench.position.set(fireX + 1.9, fireY + 0.25, fireZ + 1.6);
    bench.castShadow = true;
    scene.add(bench);

    // Carved Wooden Signpost pointing toward landmarks
    const postX = cx - 1.5, postZ = cz - 7.5;
    const postY = getTerrainHeight(postX, postZ);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.9, 6), woodMat);
    post.position.set(postX, postY + 1.45, postZ);
    post.castShadow = true;
    scene.add(post);
    const sign1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.08), woodMat);
    sign1.position.set(postX + 0.35, postY + 2.4, postZ);
    sign1.rotation.y = -0.3;
    scene.add(sign1);
    const sign2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.28, 0.08), woodMat);
    sign2.position.set(postX - 0.3, postY + 2.0, postZ);
    sign2.rotation.y = 0.45;
    scene.add(sign2);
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

    // Grand octagonal stone plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.5, 2.4, 8), darkStoneMat);
    plinth.position.y = 1.0;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    towerGrp.add(plinth);

    // Main Watchtower spire (soaring silhouette visible across entire Vale!)
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 20, 8), elvenStoneMat);
    towerBody.position.set(0, 11.5, -2.5);
    towerBody.castShadow = true;
    towerBody.receiveShadow = true;
    towerGrp.add(towerBody);
    addCollider(wx, wz - 2.5, 5.2);

    // Crown battlements & Mithril spire fins
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 4.6, 2.2, 8), elvenStoneMat);
    crown.position.set(0, 22.0, -2.5);
    crown.castShadow = true;
    towerGrp.add(crown);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.8, 0.8), elvenStoneMat);
      merlon.position.set(Math.cos(a) * 4.9, 23.8, -2.5 + Math.sin(a) * 4.9);
      merlon.rotation.y = -a;
      merlon.castShadow = true;
      towerGrp.add(merlon);
    }

    // Glowing Mithril Rune Archway flanking the Signal Beacon Altar
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 6.2, 8), elvenStoneMat);
      pillar.position.set(side * 4.2, 4.4, 4.4);
      pillar.castShadow = true;
      towerGrp.add(pillar);
      addCollider(wx + side * 4.2, wz + 4.4, 0.9);
    }

    // Signal Beacon Altar in front of the Watchtower (interactable!)
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 1.5, 8), darkStoneMat);
    altar.position.set(0, 2.7, 4.6);
    altar.castShadow = true;
    towerGrp.add(altar);

    const pyre = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.6, 0.6, 8), mithrilTrimMat);
    pyre.position.set(0, 3.6, 4.6);
    towerGrp.add(pyre);

    const beaconFlame = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 4.5, 9),
      new THREE.MeshBasicMaterial({ color: 0xffbb44 })
    );
    beaconFlame.position.set(0, 5.8, 4.6);
    beaconFlame.visible = false;
    towerGrp.add(beaconFlame);

    const beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.2, 130, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd57a, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    );
    beaconBeam.position.set(0, 68, 4.6);
    beaconBeam.visible = false;
    towerGrp.add(beaconBeam);

    const beaconLight = new THREE.PointLight(0xffaa33, 0, 75, 1.2);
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
  // 3. ELVEN BARROW RUINS (West: -52, -8) — Tolkien Marble Arches & Soul Braziers
  // =========================================================================
  {
    const rx = -52, rz = -8;
    const ry = getTerrainHeight(rx, rz);

    // Circular marble ruin floor
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.6, 16), elvenStoneMat);
    floor.position.set(rx, ry + 0.1, rz);
    floor.receiveShadow = true;
    scene.add(floor);

    // Colonnade of intact and weathered broken Elven pillars
    const colCount = 10;
    for (let i = 0; i < colCount; i++) {
      const a = (i / colCount) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) > 0) continue; // Entrance gap facing east
      const px = rx + Math.cos(a) * 9.5;
      const pz = rz + Math.sin(a) * 9.5;
      const broken = (i % 3 === 0);
      const colH = broken ? 3.8 + (i % 2) * 1.6 : 7.6;

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.64, colH, 10), elvenStoneMat);
      col.position.set(px, ry + colH / 2 + 0.3, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
      addCollider(px, pz, 0.8);

      if (!broken) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.6), elvenStoneMat);
        cap.position.set(px, ry + colH + 0.5, pz);
        scene.add(cap);
      }
    }

    // Grand broken Elven arch spanning the northern edge of the sanctum
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.2, 1.5), elvenStoneMat);
    lintel.position.set(rx, ry + 8.3, rz - 9.2);
    lintel.rotation.z = 0.04;
    lintel.castShadow = true;
    scene.add(lintel);

    // Central sunken altar with glowing cyan soul braziers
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

    // Jagged timber palisade ring with open west entrance
    const spikeCount = 26;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      if (Math.cos(a) < -0.78) continue; // entrance gap
      const sx = ox + Math.cos(a) * 11.5;
      const sz = oz + Math.sin(a) * 11.5;
      const sy = getTerrainHeight(sx, sz);
      const h = 3.2 + (i % 3) * 0.55;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.38, h, 6), barkMat);
      spike.position.set(sx, sy + h * 0.45, sz);
      spike.rotation.z = Math.cos(a) * 0.14;
      spike.rotation.x = Math.sin(a) * 0.14;
      spike.castShadow = true;
      scene.add(spike);
      if (i % 2 === 0) addCollider(sx, sz, 0.9);
    }

    // Crimson Orc war-banners
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0x7d1919, roughness: 0.9, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const bx = ox - 10.5, bz = oz + side * 4.5;
      const by = getTerrainHeight(bx, bz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6), woodMat);
      pole.position.set(bx, by + 2.6, bz);
      scene.add(pole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), bannerMat);
      cloth.position.set(bx, by + 3.7, bz + side * 0.65);
      cloth.rotation.y = Math.PI / 2;
      scene.add(cloth);
    }

    // Central roaring war-pit brazier
    addBrazier(ox, oy, oz + 2.2, 0xff5a1f, false);
    addBrazier(ox + 5.5, oy, oz - 4.0, 0xff6e24, false);
  }

  // =========================================================================
  // 5. ANCIENT WAYSTONE CIRCLE (North-West: -34, -56)
  // =========================================================================
  {
    const sx = -34, sz = -56;
    const sy = getTerrainHeight(sx, sz);

    const ringCount = 7;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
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

      // Glowing inlaid Aether rune strip
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.78), runeGlowCyan);
      rune.position.copy(mono.position);
      rune.rotation.copy(mono.rotation);
      scene.add(rune);
    }

    // Levitating Arcane Nexus Crystal at the heart of the circle
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color: 0xb784ff,
        emissive: 0x7b33ff,
        emissiveIntensity: 2.0,
        roughness: 0.12,
        metalness: 0.5,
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
  // 6. INSTANCED ALPINE PINE & SILVER-BIRCH FOREST + BOULDERS + MUSHROOMS
  // =========================================================================
  {
    const treeCount = 260;
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 4.4, 7);
    trunkGeo.translate(0, 2.2, 0);
    const foliage1Geo = new THREE.ConeGeometry(2.6, 5.0, 7);
    foliage1Geo.translate(0, 5.2, 0);
    const foliage2Geo = new THREE.ConeGeometry(1.95, 4.4, 7);
    foliage2Geo.translate(0, 7.6, 0);
    const foliage3Geo = new THREE.ConeGeometry(1.25, 3.6, 7);
    foliage3Geo.translate(0, 9.8, 0);

    const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x1b3622, roughness: 0.88 });
    const pineLeafMidMat = new THREE.MeshStandardMaterial({ color: 0x24472b, roughness: 0.86 });
    const pineLeafTopMat = new THREE.MeshStandardMaterial({ color: 0x365b3d, roughness: 0.82 });

    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
    const leaves1 = new THREE.InstancedMesh(foliage1Geo, pineLeafMat, treeCount);
    const leaves2 = new THREE.InstancedMesh(foliage2Geo, pineLeafMidMat, treeCount);
    const leaves3 = new THREE.InstancedMesh(foliage3Geo, pineLeafTopMat, treeCount);
    trunks.castShadow = leaves1.castShadow = leaves2.castShadow = leaves3.castShadow = true;
    leaves1.receiveShadow = leaves2.receiveShadow = leaves3.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const avoidZones = [
      { x: 0, z: 48, r: 15 },    // Camp
      { x: 0, z: 12, r: 28 },    // Lake
      { x: -52, z: -8, r: 19 },  // Ruins
      { x: 56, z: 8, r: 18 },    // Outpost
      { x: -34, z: -56, r: 15 }, // Waystones
      { x: 0, z: -72, r: 20 },   // Watchtower
    ];

    for (let attempt = 0; attempt < 950 && placed < treeCount; attempt++) {
      const angle = rand() * Math.PI * 2;
      const rad = 18 + rand() * 88;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.9 || y > 21) continue;
      if (avoidZones.some(z0 => Math.hypot(x - z0.x, z - z0.z) < z0.r)) continue;

      const scale = 0.78 + rand() * 0.92;
      dummy.position.set(x, y - 0.25, z);
      dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
      dummy.scale.set(scale, scale * (0.9 + rand() * 0.35), scale);
      dummy.updateMatrix();

      trunks.setMatrixAt(placed, dummy.matrix);
      leaves1.setMatrixAt(placed, dummy.matrix);
      leaves2.setMatrixAt(placed, dummy.matrix);
      leaves3.setMatrixAt(placed, dummy.matrix);
      if (placed % 2 === 0) addCollider(x, z, 0.55 * scale);
      placed++;
    }
    trunks.count = leaves1.count = leaves2.count = leaves3.count = placed;
    scene.add(trunks, leaves1, leaves2, leaves3);

    // Craggy Granite Boulders scattered across hills and shoreline
    const rockCount = 95;
    const boulderGeo = new THREE.DodecahedronGeometry(1.5, 1);
    const boulders = new THREE.InstancedMesh(boulderGeo, darkStoneMat, rockCount);
    boulders.castShadow = boulders.receiveShadow = true;
    let rPlaced = 0;
    for (let attempt = 0; attempt < 300 && rPlaced < rockCount; attempt++) {
      const a = rand() * Math.PI * 2;
      const rad = 14 + rand() * 94;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.2) continue;
      if (Math.hypot(x, z - 48) < 11) continue;

      const sx = 0.7 + rand() * 2.0;
      const sy = 0.55 + rand() * 1.4;
      const sz = 0.7 + rand() * 2.0;
      dummy.position.set(x, y + sy * 0.35, z);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulders.setMatrixAt(rPlaced, dummy.matrix);
      if (sx > 1.3) addCollider(x, z, sx * 1.05);
      rPlaced++;
    }
    boulders.count = rPlaced;
    scene.add(boulders);

    // Bioluminescent Glowing Mushrooms near Ruins & Waystones
    const mushGeo = new THREE.ConeGeometry(0.28, 0.22, 7);
    const mushMat = new THREE.MeshStandardMaterial({
      color: 0x62f5d8,
      emissive: 0x22d6c4,
      emissiveIntensity: 1.9,
    });
    const mushClusters = [
      [-46, -16], [-58, -4], [-40, -48], [-28, -62], [-18, 22], [22, -24]
    ];
    for (const [mx, mz] of mushClusters) {
      for (let j = 0; j < 5; j++) {
        const px = mx + (rand() - 0.5) * 4;
        const pz = mz + (rand() - 0.5) * 4;
        const py = getTerrainHeight(px, pz);
        const cap = new THREE.Mesh(mushGeo, mushMat);
        cap.position.set(px, py + 0.25, pz);
        cap.scale.setScalar(0.6 + rand() * 0.9);
        scene.add(cap);
      }
    }
  }

  // =========================================================================
  // 7. FLOATING GOLDEN FIREFLIES / MITHRIL DUST MOTES
  // =========================================================================
  const moteCount = 320;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 98;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = getTerrainHeight(x, z) + 0.8 + Math.random() * 8.5;
    motePositions[i * 3 + 2] = z;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffe49e,
    size: 0.22,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  scene.add(motes);

  // =========================================================================
  // 8. WIND-SWAYING ALPINE GRASS & HEATHER MEADOW (2,200 Instanced Blades)
  // =========================================================================
  const grassUniforms = { uTime: { value: 0 } };
  {
    const grassCount = 2200;
    const bladeGeo = new THREE.ConeGeometry(0.14, 0.85, 3);
    bladeGeo.translate(0, 0.42, 0);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x4f753d,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    grassMat.onBeforeCompile = shader => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec4 wInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 2.2 + wInst.x * 0.25 + wInst.z * 0.21) * 0.16 * clamp(position.y, 0.0, 1.0);
        transformed.x += sway;
        transformed.z += sway * 0.55;
        `
      );
    };

    const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
    grassMesh.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const gCol = new THREE.Color();
    let gPlaced = 0;
    let gSeed = 4242;
    const grand = () => {
      gSeed = (gSeed * 16807) % 2147483647;
      return (gSeed - 1) / 2147483646;
    };

    for (let i = 0; i < 4200 && gPlaced < grassCount; i++) {
      const a = grand() * Math.PI * 2;
      const r = 4 + grand() * 82;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r + 10;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.55 || y > 13.5) continue;
      if (Math.hypot(x + 52, z + 8) < 12) continue;

      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set((grand() - 0.5) * 0.25, grand() * Math.PI * 2, (grand() - 0.5) * 0.25);
      dummy.scale.set(0.8 + grand() * 1.1, 0.65 + grand() * 1.15, 0.8 + grand() * 1.1);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(gPlaced, dummy.matrix);

      // Golden-green alpine heather tint variation
      gCol.setHSL(0.24 + (grand() - 0.5) * 0.09, 0.36 + grand() * 0.18, 0.24 + grand() * 0.14);
      grassMesh.setColorAt(gPlaced, gCol);
      gPlaced++;
    }
    grassMesh.count = gPlaced;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    scene.add(grassMesh);
  }

  // =========================================================================
  // 9. CARVED ELVEN ARCHED STONE BRIDGE (Crossing South-East River Outlet)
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

      // Carved Mithril Bridge Lantern Posts
      for (const endX of [-5.2, 5.2]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), elvenStoneMat);
        pillar.position.set(endX, 2.35, side * 1.75);
        bridge.add(pillar);
        if (side === -1) {
          const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), runeGlowGold);
          lantern.position.set(endX, 3.65, side * 1.75);
          bridge.add(lantern);
        }
      }
    }
    scene.add(bridge);
  }

  // =========================================================================
  // 10. WHEELING HIGHLAND EAGLES / RAVENS OVER CARAS-VAEL
  // =========================================================================
  const birds = [];
  {
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(1.1, 0.42);
    wingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 9; i++) {
      const b = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, birdMat);
      lw.position.x = -0.55;
      const rw = new THREE.Mesh(wingGeo, birdMat);
      rw.position.x = 0.55;
      b.add(lw, rw);
      scene.add(b);
      birds.push({
        grp: b, lw, rw,
        angle: (i / 9) * Math.PI * 2,
        radius: 18 + (i % 4) * 11,
        height: 24 + (i % 3) * 8,
        speed: 0.28 + (i % 3) * 0.08,
        cx: (i % 2 === 0) ? 0 : -26,
        cz: (i % 2 === 0) ? -45 : 6,
      });
    }
  }

  // =========================================================================
  // 11. DRIFTING LAKE MIST WISPS OVER MIRROR-MERE LAKE
  // =========================================================================
  const mistWisps = [];
  {
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xdcebf7,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistGeo = new THREE.CircleGeometry(7.5, 16);
    mistGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      const a = (i / 8) * Math.PI * 2;
      m.position.set(Math.cos(a) * 14, WATER_LEVEL + 0.55 + (i % 2) * 0.35, 12 + Math.sin(a) * 14);
      m.scale.set(1.2 + (i % 3) * 0.4, 1, 0.8 + (i % 2) * 0.5);
      scene.add(m);
      mistWisps.push({ mesh: m, angle: a, rad: 10 + (i % 3) * 5 });
    }
  }

  return {
    colliders,
    beaconState,
    lightBeacon() {
      if (beaconState.lit) return;
      beaconState.lit = true;
      beaconState.flame.visible = true;
      beaconState.beam.visible = true;
      beaconState.light.intensity = 28;
      animatedLights.push({
        light: beaconState.light,
        baseIntensity: 28,
        mesh: beaconState.flame,
        phase: 0.4,
      });
    },
    update(dt, elapsed) {
      for (const item of animatedLights) {
        const flicker = Math.sin(elapsed * 9.5 + item.phase) * 0.14 + Math.sin(elapsed * 17.3 + item.phase * 2) * 0.08;
        item.light.intensity = item.baseIntensity * (1 + flicker);
        if (item.mesh) {
          item.mesh.scale.y = 1 + flicker * 0.9;
          item.mesh.scale.x = 1 - flicker * 0.35;
          item.mesh.scale.z = 1 - flicker * 0.35;
        }
      }
      for (const obj of animatedObjects) {
        obj.mesh.position.y = obj.baseY + Math.sin(elapsed * obj.speed) * 0.42;
        obj.mesh.rotation.y += dt * obj.rotSpeed;
      }
      // Gently drift motes upward & sway
      motes.rotation.y += dt * 0.012;
      moteMat.opacity = 0.45 + 0.35 * Math.sin(elapsed * 1.4);
      grassUniforms.uTime.value = elapsed;

      // Animate wheeling eagles & lake mist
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
      for (const w of mistWisps) {
        w.angle += dt * 0.05;
        w.mesh.position.x = Math.cos(w.angle) * w.rad;
        w.mesh.position.z = 12 + Math.sin(w.angle) * w.rad;
      }
    },
  };
}
