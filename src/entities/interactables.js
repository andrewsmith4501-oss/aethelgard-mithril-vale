import * as THREE from 'three';
import { getTerrainHeight } from '../world/terrain.js';

export function buildInteractables(engine, beaconState) {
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

    const cloakMat = new THREE.MeshStandardMaterial({ color: 0x2f3b38, roughness: 0.92 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x5d4a32, roughness: 0.85 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4f3a28, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4ad8a, roughness: 0.8 });

    // Draped Ranger Torso & Mantle
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 1.38, 10), cloakMat);
    body.position.y = 0.72;
    body.castShadow = true;
    npc.add(body);

    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.44, 0.36, 10), trimMat);
    mantle.position.y = 1.34;
    mantle.castShadow = true;
    npc.add(mantle);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), skinMat);
    head.position.y = 1.66;
    npc.add(head);

    // Ranger's Cowl / Hood draped over the head
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.215, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), cloakMat);
    hood.position.set(0, 1.69, -0.02);
    hood.rotation.x = -0.22;
    npc.add(hood);

    // Ranger's Ash Staff with glowing lantern crystal
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 2.2, 6), leatherMat);
    staff.position.set(0.46, 1.1, 0.14);
    npc.add(staff);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.10, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe494 })
    );
    gem.position.set(0.46, 2.24, 0.14);
    npc.add(gem);

    scene.add(npc);

    items.push({
      id: 'npc_alden',
      kind: 'npc',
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
    label: 'Ignite the Beacon of Caras-Vael',
    pos: beaconState.pos.clone(),
    radius: 4.5,
    done: false,
  });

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
