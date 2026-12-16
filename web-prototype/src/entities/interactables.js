import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

export function buildInteractables(engine, beaconState, gltfManager = null, dungeon = null) {
  const { scene, textures } = engine;
  const items = [];

  // =========================================================================
  // 1. NPC: ALDEN THE GREY RANGER (Wayfarer's Camp)
  // =========================================================================
  {
    const nx = 1.6, nz = 43.2;
    const ny = getTerrainHeight(nx, nz);
    const npc = new THREE.Group();
    npc.position.set(nx, ny, nz);
    npc.rotation.y = -0.35;

    const cloakMat = new THREE.MeshStandardMaterial({ map: textures.wood.map, color: 0x303936, roughness: 0.94 });
    const tunicMat = new THREE.MeshStandardMaterial({ map: textures.bark.map, color: 0x3b352c, roughness: 0.9 });
    const leatherMat = new THREE.MeshStandardMaterial({ map: textures.bark.map, color: 0x422d1d, roughness: 0.85 });
    const ironMat = new THREE.MeshStandardMaterial({ map: textures.mithril.map, color: 0x444a52, metalness: 0.8, roughness: 0.42 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99f7e, roughness: 0.78 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x8f949a, roughness: 0.92 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x251f1b, roughness: 0.48 });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x777c82, roughness: 0.9 });

    // Boots & Legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.78, 8), tunicMat);
      leg.position.set(side * 0.13, 0.42, 0);
      leg.castShadow = true;
      npc.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), leatherMat);
      boot.position.set(side * 0.13, 0.07, 0.04);
      npc.add(boot);
    }

    // Belted Ranger Tunic Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.68, 10), tunicMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    npc.add(torso);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.09, 10), leatherMat);
    belt.position.y = 0.86;
    npc.add(belt);

    // Draped Ranger Mantle & Flowing Back Cape
    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 0.34, 12), cloakMat);
    shoulders.position.y = 1.38;
    shoulders.castShadow = true;
    npc.add(shoulders);

    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.24, 0.08), cloakMat);
    cape.position.set(0, 0.82, -0.20);
    cape.rotation.x = 0.12;
    cape.castShadow = true;
    npc.add(cape);

    // Arms (right hand holding ash staff, left arm resting at belt)
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.62, 8), cloakMat);
    leftArm.position.set(-0.30, 1.14, 0.04);
    leftArm.rotation.z = 0.18;
    npc.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.60, 8), cloakMat);
    rightArm.position.set(0.32, 1.16, 0.09);
    rightArm.rotation.set(-0.38, 0, -0.22);
    npc.add(rightArm);

    // Head, Silver-Grey Beard & Deep Ranger Hood
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 14), skinMat);
    head.position.set(0, 1.64, 0.02);
    head.scale.set(0.92, 1.06, 0.96);
    npc.add(head);

    // Small, readable facial landmarks keep the procedural fallback from
    // becoming a blank hooded mannequin when the optional character asset is
    // unavailable. The ranger GLB replaces these meshes when it loads.
    const faceOverlay = new THREE.Group();
    faceOverlay.userData.keepWhenGLTF = true;
    faceOverlay.userData.faceOverlay = true;
    faceOverlay.position.set(0, 1.64, 0.18);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), eyeMat);
      eye.position.set(side * 0.052, 0.025, 0.05);
      faceOverlay.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.018, 0.022), browMat);
      brow.position.set(side * 0.052, 0.065, 0.045);
      brow.rotation.z = side * -0.08;
      faceOverlay.add(brow);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), skinMat);
    nose.position.set(0, -0.015, 0.07);
    nose.scale.set(0.72, 1, 0.8);
    faceOverlay.add(nose);
    npc.add(faceOverlay);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.24, 8), beardMat);
    beard.position.set(0, 1.50, 0.09);
    beard.rotation.x = Math.PI;
    npc.add(beard);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), cloakMat);
    hood.position.set(0, 1.67, -0.01);
    hood.rotation.x = -0.32;
    npc.add(hood);

    // Gnarled Ranger Staff with Wrought-Iron Lantern Cage
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 2.15, 8), leatherMat);
    staff.position.set(0.42, 1.08, 0.18);
    staff.castShadow = true;
    npc.add(staff);

    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 6), ironMat);
    lanternCap.position.set(0.42, 2.24, 0.18);
    npc.add(lanternCap);

    const gem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.14, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd57a })
    );
    gem.position.set(0.42, 2.11, 0.18);
    npc.add(gem);

    scene.add(npc);
    if (gltfManager) {
      gltfManager.attachOptionalGLTF(npc, 'alden', 'alden_ranger.glb', 1.0, 0);
    }

    items.push({
      id: 'npc_alden',
      kind: 'npc',
      zone: 'surface',
      label: 'Speak to Alden the Grey Ranger',
      pos: new THREE.Vector3(nx, ny + 1.2, nz),
      radius: 3.4,
      mesh: npc,
      done: false,
    });
  }

  // =========================================================================
  // 2. THREE RUNIC RELICS (Main Quest Objectives)
  // =========================================================================
  const relicDefs = [
    {
      id: 'relic_sunfire',
      index: 0,
      name: 'Sunfire Relic of Anor',
      x: 56, z: 8,
      color: 0xff9830,
      lore: 'Forged in the First Age to kindle the Watchtower fires against shadow.',
    },
    {
      id: 'relic_frostheart',
      index: 1,
      name: 'Frostheart Relic of Caradhras',
      x: -52, z: -8,
      color: 0x62e2ff,
      lore: 'Crystallized breath of the High Peaks, sealed inside the Elven Sanctum.',
    },
    {
      id: 'relic_starlight',
      index: 2,
      name: 'Starlight Relic of Varda',
      x: -34, z: -56,
      color: 0xc585ff,
      lore: 'An Aetherial keystone resonating with the ancient Waystone Circle.',
    },
  ];

  for (const r of relicDefs) {
    const ry = getTerrainHeight(r.x, r.z);
    const grp = new THREE.Group();
    grp.position.set(r.x, ry + 1.65, r.z);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({
        color: r.color,
        emissive: r.color,
        emissiveIntensity: 2.5,
        roughness: 0.15,
      })
    );
    grp.add(crystal);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.75 })
    );
    grp.add(halo);

    // Tall subtle skyward shimmer pillar so player can orient toward Relics from afar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.25, 22, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    pillar.position.y = 10.5;
    grp.add(pillar);

    const light = new THREE.PointLight(r.color, 8, 18, 1.5);
    grp.add(light);
    scene.add(grp);

    items.push({
      id: r.id,
      kind: 'relic',
      relicIndex: r.index,
      name: r.name,
      lore: r.lore,
      label: `Claim ${r.name}`,
      pos: new THREE.Vector3(r.x, ry + 1.5, r.z),
      radius: 3.3,
      mesh: grp,
      crystal,
      halo,
      baseY: ry + 1.65,
      done: false,
    });
  }

  // =========================================================================
  // 3. LOOT CHESTS (Gold, Potions & Weapon Enchantments)
  // =========================================================================
  const chestMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    normalMap: textures.wood.normalMap,
    roughness: 0.8,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0xb89648, metalness: 0.8, roughness: 0.35 });

  const chestDefs = [
    { id: 'chest_camp', x: -5.2, z: 45.2, gold: 30, potions: 1, bonus: 'blade', label: 'Wayfarer Supply Chest' },
    { id: 'chest_outpost', x: 61, z: 6, gold: 65, potions: 2, bonus: 'blade', label: 'Orc War-Chest' },
    { id: 'chest_ruins', x: -56, z: -12, gold: 75, potions: 2, bonus: 'spell', label: 'Elven Reliquary Chest' },
    { id: 'chest_watchtower', x: 5.5, z: -68, gold: 120, potions: 2, bonus: 'blade', label: 'Caras-Vael Armory Chest' },
  ];

  for (const c of chestDefs) {
    const cy = getTerrainHeight(c.x, c.z);
    const grp = new THREE.Group();
    grp.position.set(c.x, cy + 0.35, c.z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.72), chestMat);
    base.castShadow = true;
    grp.add(base);

    const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.14, 0.76), ironMat);
    band.position.y = 0.25;
    grp.add(band);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.74), chestMat);
    lid.position.y = 0.42;
    grp.add(lid);

    scene.add(grp);
    items.push({
      id: c.id,
      kind: 'chest',
      label: `Open ${c.label}`,
      gold: c.gold,
      potions: c.potions,
      bonus: c.bonus,
      pos: new THREE.Vector3(c.x, cy + 0.6, c.z),
      radius: 3.0,
      mesh: grp,
      lid,
      done: false,
    });
  }

  // =========================================================================
  // 4. ANCIENT LORE RUNESTONES (Tolkien × D&D Worldbuilding)
  // =========================================================================
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.elven_stone.map,
    normalMap: textures.elven_stone.normalMap,
    roughness: 0.75,
  });
  const loreDefs = [
    {
      id: 'lore_lake',
      x: -7, z: 30,
      title: 'Stele of the Mirror-Mere',
      text: '"Before the sundering of the Fourth Age, Elven smiths quenched Mithril blades in these silver waters. Look north to Caras-Vael, where the Great Beacon awaited the return of the Dragon-Sworn."',
    },
    {
      id: 'lore_barrow',
      x: -42, z: -4,
      title: 'Inscription of the Barrow Kings',
      text: '"Here sleep the Wardens of the Silver Marches. Beware their pale chill—Steel blessed by Flame of Anor or the Voice of Valar breaks their ancient ward."',
    },
    {
      id: 'lore_waystones',
      x: -26, z: -51,
      title: 'Codex of the Seven Waystones',
      text: '"Seven planes touch the Mithril Vale where these monoliths stand. From them the Archmages drew Eldritch Surge and taught mortals the Word of Power: FUS · VALAR."',
    },
  ];

  for (const l of loreDefs) {
    const ly = getTerrainHeight(l.x, l.z);
    const grp = new THREE.Group();
    grp.position.set(l.x, ly, l.z);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 0.36), stoneMat);
    slab.position.y = 1.15;
    slab.castShadow = true;
    grp.add(slab);

    const glyph = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 1.3, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x7ee6ff })
    );
    glyph.position.y = 1.25;
    grp.add(glyph);
    scene.add(grp);

    items.push({
      id: l.id,
      kind: 'lore',
      title: l.title,
      text: l.text,
      label: `Read ${l.title}`,
      pos: new THREE.Vector3(l.x, ly + 1.2, l.z),
      radius: 3.1,
      mesh: grp,
      done: false,
    });
  }

  // =========================================================================
  // 5. SIGNAL BEACON OF CARAS-VAEL (Quest Finale Trigger)
  // =========================================================================
  items.push({
    id: 'signal_beacon',
    kind: 'beacon',
    zone: 'surface',
    label: 'Ignite the Beacon of Caras-Vael',
    pos: beaconState.pos.clone(),
    radius: 4.5,
    done: false,
  });

  // =========================================================================
  // 6. MINES OF KHAZAD-VAEL DUNGEON PORTALS & MITHRIL HEART RELIC
  // =========================================================================
  if (dungeon) {
    items.push({
      id: 'enter_khazad',
      kind: 'enter_dungeon',
      zone: 'surface',
      label: 'Enter the Mines of Khazad-Vael',
      pos: dungeon.surfaceEnterInteractPos.clone(),
      radius: 4.5,
      done: false,
    });
    items.push({
      id: 'exit_khazad',
      kind: 'exit_dungeon',
      zone: 'dungeon',
      label: 'Ascend to the Mithril Vale',
      pos: dungeon.dungeonExitInteractPos.clone(),
      radius: 4.2,
      done: false,
    });
    items.push({
      id: 'mithril_heart',
      kind: 'mithril_heart',
      zone: 'dungeon',
      label: 'Claim the Legendary Mithril Heart',
      pos: dungeon.heartPos.clone(),
      radius: 3.8,
      done: false,
    });
  }

  return {
    items,
    update(dt, elapsed) {
      for (const it of items) {
        if (it.kind === 'relic' && !it.done) {
          it.mesh.position.y = it.baseY + Math.sin(elapsed * 2.4 + it.relicIndex) * 0.25;
          it.crystal.rotation.y += dt * 1.8;
          it.halo.rotation.x += dt * 1.4;
          it.halo.rotation.z += dt * 1.1;
        }
      }
    },
  };
}

