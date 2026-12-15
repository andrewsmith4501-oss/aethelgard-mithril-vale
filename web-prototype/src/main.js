import * as THREE from 'three';
import { GameEngine } from './engine/renderer.js';
import { FantasyAudioEngine } from './engine/audio.js';
import { GLTFModelManager } from './engine/gltfManager.js';
import { buildTerrain, getTerrainHeight, getSurfaceType, LANDMARKS, WORLD_RADIUS, WATER_LEVEL } from './world/terrain.js';
import { buildWorldStructures } from './world/structures.js';
import { buildKhazadVaelDungeon, DUNGEON_Y } from './world/dungeon.js';
import { FirstPersonViewmodel, SPELLS, WEAPONS } from './combat/viewmodel.js';
import { MagicAndVFXSystem } from './combat/magic.js';
import { spawnValeEnemies } from './entities/enemies.js';
import { buildInteractables } from './entities/interactables.js';
import { WarhorseSystem } from './entities/horse.js';

// D&D × Tolkien Lineage Archetypes
const LINEAGES = {
  ranger: {
    name: 'Dúnedain Ranger',
    stats: { STR: 15, DEX: 16, INT: 13, WIS: 14, CON: 15, CHA: 13 },
    maxHp: 130, maxMp: 105, maxSp: 115,
    bladeMult: 1.08, spellMult: 1.0, critChance: 0.14, shoutCd: 11,
  },
  battlemage: {
    name: 'High Elf Battlemage',
    stats: { STR: 12, DEX: 14, INT: 18, WIS: 16, CON: 13, CHA: 14 },
    maxHp: 110, maxMp: 155, maxSp: 95,
    bladeMult: 0.94, spellMult: 1.26, critChance: 0.12, shoutCd: 10,
  },
  runesmith: {
    name: 'Dwarven Runesmith',
    stats: { STR: 18, DEX: 11, INT: 13, WIS: 14, CON: 18, CHA: 11 },
    maxHp: 165, maxMp: 95, maxSp: 125,
    bladeMult: 1.24, spellMult: 0.92, critChance: 0.10, shoutCd: 9,
  },
  shadowblade: {
    name: 'Drow Shadowblade',
    stats: { STR: 14, DEX: 18, INT: 16, WIS: 12, CON: 12, CHA: 15 },
    maxHp: 112, maxMp: 130, maxSp: 120,
    bladeMult: 1.12, spellMult: 1.15, critChance: 0.24, shoutCd: 10.5,
  },
};

// Bootstrap Engine & World
const canvas = document.getElementById('game-canvas');
const engine = new GameEngine(canvas);
const audio = new FantasyAudioEngine();
const gltfManager = new GLTFModelManager();
const terrain = buildTerrain(engine);
const structures = buildWorldStructures(engine);
const dungeon = buildKhazadVaelDungeon(engine);
structures.colliders.push(...dungeon.surfaceColliders);
const viewmodel = new FirstPersonViewmodel(engine);
const magic = new MagicAndVFXSystem(engine.scene);
const enemies = spawnValeEnemies(engine, gltfManager, DUNGEON_Y);
const interactables = buildInteractables(engine, structures.beaconState, gltfManager, dungeon);
const horse = new WarhorseSystem(engine, gltfManager);

// Player RPG & Physics State
const player = {
  lineageKey: 'ranger',
  lineageName: 'Dúnedain Ranger',
  stats: { ...LINEAGES.ranger.stats },
  level: 1,
  xp: 0,
  xpToNext: 150,
  unspentPerks: 0,
  gold: 25,
  potions: 2,
  relics: [false, false, false],
  inventory: ['Runed Mithril Longsword', 'Wayfarer Cloak', 'Health Potion (x2)'],

  pos: new THREE.Vector3(0, getTerrainHeight(0, 48) + 1.7, 48),
  vel: new THREE.Vector3(),
  yaw: 0, // facing North (-Z) toward Mirror-Mere Lake & Watchtower!
  pitch: -0.04,
  isGrounded: true,
  eyeHeight: 1.72,

  hp: 130, maxHp: 130,
  mp: 105, maxMp: 105,
  sp: 115, maxSp: 115,
  bladeMult: 1.08,
  spellMult: 1.0,
  critChance: 0.14,

  activeSpell: 0,
  activeWeapon: 0,
  spellCd: 0,
  meleeCd: 0,
  shoutCd: 0,
  shoutMaxCd: 11,
  dodgeCd: 0,
  dodgeTimer: 0,
  dodgeDir: new THREE.Vector3(),
  wardTimer: 0,
  hitstopTimer: 0,
  camShake: 0,
  footstepDist: 0,
  dead: false,
  zone: 'surface', // 'surface' | 'dungeon'
  beaconLit: false,
  drakeSlain: false,
  balrogSlain: false,
  mithrilHeartClaimed: false,
};

let gameStarted = false;
let isPaused = false;
let activeModal = null; // 'dialogue' | 'grimoire' | 'end' | null
let mouseSens = 1.0;
const keys = {};

// Mobile / Pixel 10 Pro Touch Control State
const isTouchDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const touchMove = { x: 0, y: 0, active: false, id: null };
const touchLook = { active: false, id: null, lastX: 0, lastY: 0 };
let deferredInstallPrompt = null;

// Register Service Worker for Android PWA & live update testing
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const installBtn = document.getElementById('btn-install-app');
  if (installBtn) installBtn.classList.remove('hidden');
});

// DOM Refs
const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const compassTrack = document.getElementById('compass-track');
const locationBanner = document.getElementById('location-banner');
const locationTitle = document.getElementById('location-title');
const questObjective = document.getElementById('quest-objective');
const timeDisplay = document.getElementById('time-display');
const interactPrompt = document.getElementById('interact-prompt');
const interactText = document.getElementById('interact-text');
const targetBarWrap = document.getElementById('target-bar-wrap');
const targetNameEl = document.getElementById('target-name');
const targetSubEl = document.getElementById('target-sub');
const targetHpFill = document.getElementById('target-hp-fill');
const hitMarker = document.getElementById('hit-marker');
const combatFeed = document.getElementById('combat-feed');

const hpFill = document.getElementById('hp-fill');
const mpFill = document.getElementById('mp-fill');
const spFill = document.getElementById('sp-fill');
const hpVal = document.getElementById('hp-val');
const mpVal = document.getElementById('mp-val');
const spVal = document.getElementById('sp-val');
const shoutFill = document.getElementById('shout-cooldown-fill');
const shoutStatus = document.getElementById('shout-status');
const hudWeapon = document.getElementById('hud-weapon');
const hudLevel = document.getElementById('hud-level');
const hudGold = document.getElementById('hud-gold');
const hudPotions = document.getElementById('hud-potions');
const floatingDmgLayer = document.getElementById('floating-dmg-layer');
const minimapWrap = document.getElementById('minimap-wrap');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
let minimapVisible = true;
const SAVE_KEY = 'aethelgard_save_v4';

function saveProgress() {
  try {
    const data = {
      lineageKey: player.lineageKey,
      stats: player.stats,
      level: player.level,
      xp: player.xp,
      xpToNext: player.xpToNext,
      unspentPerks: player.unspentPerks,
      gold: player.gold,
      potions: player.potions,
      relics: player.relics,
      inventory: player.inventory,
      maxHp: player.maxHp,
      maxMp: player.maxMp,
      maxSp: player.maxSp,
      bladeMult: player.bladeMult,
      spellMult: player.spellMult,
      shoutMaxCd: player.shoutMaxCd,
      activeWeapon: player.activeWeapon,
      beaconLit: player.beaconLit,
      drakeSlain: player.drakeSlain,
      balrogSlain: player.balrogSlain,
      mithrilHeartClaimed: player.mithrilHeartClaimed,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (_) {}
}

function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || !LINEAGES[d.lineageKey]) return false;
    selectLineage(d.lineageKey);
    Object.assign(player, {
      stats: d.stats || player.stats,
      level: d.level || 1,
      xp: d.xp || 0,
      xpToNext: d.xpToNext || 150,
      unspentPerks: d.unspentPerks || 0,
      gold: d.gold ?? 25,
      potions: d.potions ?? 2,
      relics: Array.isArray(d.relics) ? d.relics : [false, false, false],
      inventory: Array.isArray(d.inventory) ? d.inventory : player.inventory,
      maxHp: d.maxHp || player.maxHp,
      maxMp: d.maxMp || player.maxMp,
      maxSp: d.maxSp || player.maxSp,
      bladeMult: d.bladeMult || player.bladeMult,
      spellMult: d.spellMult || player.spellMult,
      shoutMaxCd: d.shoutMaxCd || player.shoutMaxCd,
      beaconLit: !!d.beaconLit,
      drakeSlain: !!d.drakeSlain,
      balrogSlain: !!d.balrogSlain,
      mithrilHeartClaimed: !!d.mithrilHeartClaimed,
    });
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.sp = player.maxSp;
    if (typeof d.activeWeapon === 'number') {
      player.activeWeapon = d.activeWeapon;
      viewmodel.setWeapon(player.activeWeapon);
      if (hudWeapon) hudWeapon.textContent = `[R] ${WEAPONS[player.activeWeapon].name}`;
    }
    // Sync collected relics, defeated bosses, and beacon in world
    enemies.forEach(enemy => {
      const defeated = (enemy.type === 'drake' && player.drakeSlain)
        || (enemy.type === 'balrog' && player.balrogSlain);
      if (defeated) {
        enemy.dead = true;
        enemy.mesh.visible = false;
      }
    });
    interactables.items.forEach(it => {
      if (it.kind === 'relic' && player.relics[it.relicIndex]) {
        it.done = true;
        if (it.mesh) it.mesh.visible = false;
      }
      if (it.kind === 'beacon' && player.beaconLit) {
        it.done = true;
        structures.lightBeacon();
      }
    });
    return true;
  } catch (_) {
    return false;
  }
}

function renderMinimap() {
  if (!minimapCtx || !minimapVisible) return;
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w / 2, cy = h / 2;
  const scale = 0.44; // world meters -> radar pixels

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
  ctx.clip();

  // Subtle radar rings
  ctx.strokeStyle = 'rgba(216,180,103,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 44, 0, Math.PI * 2); ctx.stroke();

  // Rotate world around player heading so Up = Forward!
  const rotPoint = (wx, wz) => {
    const dx = wx - player.pos.x;
    const dz = wz - player.pos.z;
    const c = Math.cos(player.yaw);
    const s = Math.sin(player.yaw);
    const rx = dx * c - dz * s;
    const rz = dx * s + dz * c;
    return [cx + rx * scale, cy + rz * scale];
  };

  // Mirror-Mere Lake silhouette
  const [lx, ly] = rotPoint(0, 12);
  ctx.fillStyle = 'rgba(42, 118, 152, 0.42)';
  ctx.beginPath();
  ctx.ellipse(lx, ly, 24 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Landmarks
  for (const lm of LANDMARKS) {
    const [mx, my] = rotPoint(lm.x, lm.z);
    ctx.fillStyle = lm.id === 'watchtower' ? '#ffe082' : 'rgba(216, 180, 103, 0.72)';
    ctx.fillRect(mx - 2, my - 2, 4, 4);
  }

  // Uncollected Relics as bright pulsing gold diamonds
  for (const it of interactables.items) {
    if (it.kind === 'relic' && !it.done) {
      const [rx, ry] = rotPoint(it.pos.x, it.pos.z);
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.moveTo(rx, ry - 4); ctx.lineTo(rx + 4, ry); ctx.lineTo(rx, ry + 4); ctx.lineTo(rx - 4, ry);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Living enemies as red dots (Fell-Drake in bright orange)
  for (const e of enemies) {
    if (e.dead) continue;
    const [ex, ey] = rotPoint(e.pos.x, e.pos.z);
    ctx.fillStyle = e.isFlying ? '#ff8b33' : '#ff4d4d';
    ctx.beginPath();
    ctx.arc(ex, ey, e.isFlying ? 3.5 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Vision Cone & Arrow at center
  ctx.fillStyle = 'rgba(244, 220, 155, 0.14)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 28, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff5d4';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5);
  ctx.lineTo(cx + 4, cy + 4);
  ctx.lineTo(cx, cy + 2);
  ctx.lineTo(cx - 4, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function spawnFloatingDamage(worldPos, text, kind = '') {
  if (!floatingDmgLayer) return;
  const proj = worldPos.clone().project(engine.camera);
  if (proj.z > 1) return;
  const x = (proj.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-proj.y * 0.5 + 0.5) * window.innerHeight;
  const el = document.createElement('div');
  el.className = `dmg-pop ${kind}`;
  el.style.left = `${x + (Math.random() - 0.5) * 24}px`;
  el.style.top = `${y - 12}px`;
  el.textContent = text;
  floatingDmgLayer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function cycleWeapon() {
  player.activeWeapon = (player.activeWeapon + 1) % WEAPONS.length;
  viewmodel.setWeapon(player.activeWeapon);
  const w = WEAPONS[player.activeWeapon];
  if (hudWeapon) hudWeapon.textContent = `[R] ${w.name}`;
  audio.playSwordSwing(false);
  pushFeed(`Equipped ${w.name} (${w.tag})`);
}

function performDodge() {
  if (player.dodgeCd > 0 || player.sp < 18) return;
  player.sp -= 18;
  player.dodgeCd = 0.85;
  player.dodgeTimer = 0.24;
  const moveFwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) + (touchMove.active ? touchMove.y : 0);
  const moveRight = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + (touchMove.active ? touchMove.x : 0);
  const forwardFlat = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const rightFlat = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  player.dodgeDir.set(0, 0, 0).addScaledVector(forwardFlat, moveFwd).addScaledVector(rightFlat, moveRight);
  if (player.dodgeDir.lengthSq() < 0.01) player.dodgeDir.copy(forwardFlat);
  player.dodgeDir.normalize();
  audio.playDodgeWhoosh();
}

const damageFlash = document.getElementById('damage-flash');
const healFlash = document.getElementById('heal-flash');
const shoutWaveEl = document.getElementById('shout-wave');
const wardOverlay = document.getElementById('ward-overlay');

function enterKhazadDungeon() {
  if (player.zone === 'dungeon') return;
  if (horse.mounted) horse.dismount(player);
  player.zone = 'dungeon';
  horse.setSurfaceVisible(false);
  dungeon.dungeonGroup.visible = true;
  engine.sky.visible = false;
  engine.sunLight.visible = false;
  engine.godRayGroup.visible = false;
  engine.weatherParticles.visible = false;
  engine.scene.fog.color.setHex(0x160d10);
  engine.scene.fog.density = 0.015;
  player.pos.copy(dungeon.spawnPos);
  player.vel.set(0, 0, 0);
  player.yaw = 0; // Face north down the Hall of Pillars toward the Lava Bridge & Balrog!
  enemies.forEach(e => { e.mesh.visible = (!e.dead && e.zone === 'dungeon'); });
  audio.playDragonShout();
  showLocationBanner('MINES OF KHAZAD-VAEL', 'SUBTERRANEAN DWARVEN REALM');
  pushFeed('Descended into Khazad-Vael! Cross the Lava Bridge to face the Balrog!', 'danger');
}

function exitKhazadDungeon() {
  if (player.zone === 'surface') return;
  player.zone = 'surface';
  dungeon.dungeonGroup.visible = false;
  horse.setSurfaceVisible(true);
  engine.sky.visible = true;
  engine.sunLight.visible = true;
  engine.godRayGroup.visible = true;
  engine.weatherParticles.visible = true;
  player.pos.copy(dungeon.surfaceReturnPos);
  player.vel.set(0, 0, 0);
  enemies.forEach(e => { e.mesh.visible = (!e.dead && e.zone === 'surface'); });
  showLocationBanner('THE MITHRIL VALE', 'RETURNED TO THE SURFACE');
}

function toggleHorseMount() {
  if (player.zone === 'dungeon') {
    pushFeed('Shadowmane cannot enter the subterranean Mines of Khazad-Vael!', 'danger');
    return;
  }
  if (horse.mounted) {
    horse.dismount(player);
    pushFeed('Dismounted Shadowmane');
  } else {
    horse.mount(player);
    audio.playHoofbeat('grass', true);
    pushFeed('Mounted Shadowmane! Hold Shift to gallop & trample foes!', 'xp');
  }
}

const dialogueModal = document.getElementById('dialogue-modal');
const grimoireModal = document.getElementById('grimoire-modal');
const endModal = document.getElementById('end-modal');

// Helper: Combat / World Feed notifications
function pushFeed(text, style = '') {
  const div = document.createElement('div');
  div.className = `feed-item ${style}`;
  div.textContent = text;
  combatFeed.prepend(div);
  while (combatFeed.children.length > 5) combatFeed.lastChild.remove();
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.5s';
    setTimeout(() => div.remove(), 500);
  }, 4200);
}

function showLocationBanner(title, eyebrow = 'DISCOVERED') {
  locationBanner.querySelector('.loc-eyebrow').textContent = eyebrow;
  locationTitle.textContent = title.toUpperCase();
  locationBanner.classList.remove('hidden');
  locationBanner.style.animation = 'none';
  void locationBanner.offsetWidth;
  locationBanner.style.animation = 'fadeBanner 3.4s ease forwards';
}

function flashHitMarker(crit = false) {
  hitMarker.className = crit ? 'crit' : 'hit';
  clearTimeout(hitMarker._t);
  hitMarker._t = setTimeout(() => { hitMarker.className = ''; }, 180);
}

function selectLineage(key) {
  const l = LINEAGES[key];
  player.lineageKey = key;
  player.lineageName = l.name;
  player.stats = { ...l.stats };
  player.maxHp = player.hp = l.maxHp;
  player.maxMp = player.mp = l.maxMp;
  player.maxSp = player.sp = l.maxSp;
  player.bladeMult = l.bladeMult;
  player.spellMult = l.spellMult;
  player.critChance = l.critChance;
  player.shoutMaxCd = l.shoutCd;
}

function selectSpell(index) {
  player.activeSpell = index;
  viewmodel.setSpell(index);
  document.querySelectorAll('.spell-slot').forEach((el, idx) => {
    el.classList.toggle('active', idx === index);
  });
}

function grantXP(amount, reason = '') {
  player.xp += amount;
  if (reason) pushFeed(`+${amount} XP · ${reason}`, 'xp');
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level++;
    player.xpToNext = Math.round(player.xpToNext * 1.45);
    player.unspentPerks++;
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    player.sp = player.maxSp;
    audio.playFanfare(true);
    showLocationBanner(`LEVEL ${player.level} REACHED`, 'PRESS TAB TO CLAIM BOON');
    pushFeed(`LEVEL UP! You reached Level ${player.level}. Press [TAB] to choose a boon!`, 'xp');
  }
  saveProgress();
}

function updateQuestTracker() {
  const count = player.relics.filter(Boolean).length;
  player.relics.forEach((got, i) => {
    document.getElementById(`relic-pip-${i}`).classList.toggle('collected', got);
  });
  if (player.zone === 'dungeon') {
    questObjective.textContent = player.balrogSlain
      ? (player.mithrilHeartClaimed ? 'Khazad-Vael conquered! Ascend the northern gate to return to the Vale.' : "Durin's Echo slain! Claim the Mithril Heart at the rear vault!")
      : "Cross the Lava Bridge of Khazad-Vael & vanquish Durin's Echo (Balrog)!";
    return;
  }
  if (player.beaconLit && player.drakeSlain && player.balrogSlain) {
    questObjective.textContent = 'Champion of Aethelgard! Vale, Skies & Khazad-Vael conquered!';
  } else if (player.beaconLit && !player.drakeSlain) {
    questObjective.textContent = 'The Beacon burns! Slay Vaeloryx the Fell-Drake above Caras-Vael!';
  } else if (count >= 3 && !player.beaconLit) {
    questObjective.textContent = 'All 3 Relics claimed! Ascend to Watchtower of Caras-Vael (North) and ignite the Beacon.';
  } else if (!player.balrogSlain && count >= 1) {
    questObjective.textContent = `Relics (${count}/3) · Optional Boss Quest: Enter Mines of Khazad-Vael (NE crag ⛏)`;
  } else {
    questObjective.textContent = `Recover 3 Runic Relics (${count}/3) or explore Mines of Khazad-Vael (NE ⛏). Press [G] to ride horse!`;
  }
}

// =========================================================================
// COMBAT ACTIONS: SWORD, SPELLS, PARRY & DRAGON SHOUT
// =========================================================================
function performMeleeStrike(heavy = false) {
  if (player.meleeCd > 0 || viewmodel.isBlocking) return;
  const w = WEAPONS[player.activeWeapon];
  const spCost = heavy ? 24 : 9;
  if (heavy && player.sp < 18) heavy = false;
  player.sp = Math.max(0, player.sp - spCost);
  player.meleeCd = heavy ? w.heavyTime + 0.08 : w.swingTime + 0.05;
  viewmodel.triggerSwing(heavy);
  audio.playSwordSwing(heavy || w.id === 'axe');

  // Forward arc melee hit detection
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camera.quaternion).normalize();
  const range = heavy ? w.reach + 0.8 : w.reach;

  let hitAny = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const toE = e.getHitCenter().sub(player.pos);
    const dist = toE.length();
    if (dist <= range + e.hitRadius) {
      const dot = forward.dot(toE.clone().normalize());
      if (dot > (w.id === 'axe' ? 0.40 : 0.52)) {
        hitAny = true;
        // D&D d20 critical roll
        const d20 = Math.floor(Math.random() * 20) + 1;
        const isCrit = d20 === 20 || Math.random() < player.critChance;
        const baseDmg = (heavy ? 38 : 22) * player.bladeMult * w.dmgMult * (e.state === 'stagger' ? 1.35 : 1.0);
        const dmg = Math.round(baseDmg * (isCrit ? 1.75 : 1.0));

        const killed = e.takeDamage(dmg, 'steel', forward, heavy ? w.knock + 7 : w.knock);
        magic.spawnBurst(e.getHitCenter(), isCrit ? 0xffd25a : 0xdce8ff, isCrit ? 18 : 10, 8, 0.38, 0.9);
        audio.playSwordHit(isCrit);
        flashHitMarker(isCrit);
        spawnFloatingDamage(e.getHitCenter(), isCrit ? `CRIT ${dmg}!` : `${dmg}`, isCrit ? 'crit' : '');
        player.camShake = Math.max(player.camShake, heavy || isCrit ? 0.24 : 0.1);
        if (isCrit || heavy) player.hitstopTimer = 0.042;

        if (isCrit) {
          pushFeed(`NAT 20 CRIT! ${w.name} deals ${dmg} to ${e.name}`, 'crit');
        } else {
          pushFeed(`${heavy ? 'Power Cleave' : w.name} deals ${dmg} to ${e.name}`);
        }
        if (killed) onEnemyKilled(e);
      }
    }
  }
  if (hitAny) player.camShake = Math.max(player.camShake, 0.1);
}

function performSpellCast() {
  if (player.spellCd > 0) return;
  const w = WEAPONS[player.activeWeapon];
  const sp = SPELLS[player.activeSpell];
  const actualCost = Math.round(sp.cost * w.mpCostMult);
  if (player.mp < actualCost) {
    pushFeed('Not enough Magicka!', 'danger');
    return;
  }

  player.mp -= actualCost;
  player.spellCd = sp.cooldown;
  viewmodel.triggerCast();
  audio.playSpellCast(sp.id);

  const totalSpellMult = player.spellMult * w.spellBonus;

  if (sp.id === 'heal') {
    const amt = Math.round(sp.heal * totalSpellMult);
    player.hp = Math.min(player.maxHp, player.hp + amt);
    healFlash.style.opacity = '1';
    setTimeout(() => { healFlash.style.opacity = '0'; }, 320);
    magic.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, -0.3, 0)), 0xffe484, 18, 5, 0.7, 1.0);
    pushFeed(`Valar's Grace restores +${amt} Health`, 'xp');
    return;
  }

  if (sp.id === 'ward') {
    player.wardTimer = sp.duration;
    audio.playWardChime();
    if (wardOverlay) wardOverlay.classList.add('active');
    magic.spawnBurst(player.pos.clone(), 0x74f2ce, 22, 6, 0.7, 1.1);
    pushFeed(`Aegis of Gondor active (${sp.duration}s — 70% damage absorbed!)`, 'xp');
    return;
  }

  if (sp.id === 'meteor') {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camera.quaternion).normalize();
    // Aim meteor onto target spot ~22m ahead along crosshair
    const targetPt = player.pos.clone().addScaledVector(dir, 22);
    targetPt.y = player.zone === 'dungeon' ? DUNGEON_Y : getTerrainHeight(targetPt.x, targetPt.z);
    magic.spawnMeteorStrike(targetPt, totalSpellMult);
    audio.playDragonShout();
    player.camShake = Math.max(player.camShake, 0.34);
    pushFeed('CATACLYSM: Meteor of Morgoth summoned from the heavens!', 'crit');
    return;
  }

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camera.quaternion).normalize();
  const muzzle = viewmodel.getSpellMuzzleWorldPos();

  // Instant Chain Lightning ("Storm of Manwë") arcing across up to 3 enemies!
  if (sp.id === 'lightning') {
    let firstTarget = null;
    let bestScore = -Infinity;
    for (const e of enemies) {
      if (e.dead) continue;
      const toE = e.getHitCenter().sub(player.pos);
      const dist = toE.length();
      if (dist > 44) continue;
      const dot = dir.dot(toE.clone().normalize());
      if (dot > 0.72) {
        const score = dot * 30 - dist * 0.4;
        if (score > bestScore) { bestScore = score; firstTarget = e; }
      }
    }
    if (!firstTarget) {
      const endPt = muzzle.clone().addScaledVector(dir, 28);
      magic.spawnLightningArc(muzzle, endPt, sp.color);
      return;
    }
    const hitSet = [firstTarget];
    let lastPt = muzzle;
    let cur = firstTarget;
    for (let jump = 0; jump < 3 && cur; jump++) {
      const hitPos = cur.getHitCenter();
      magic.spawnLightningArc(lastPt, hitPos, sp.color);
      const dmg = Math.round(sp.damage * totalSpellMult * (jump === 0 ? 1.0 : 0.72));
      const killed = cur.takeDamage(dmg, 'lightning', dir, 7);
      cur.stagger(0.55);
      flashHitMarker(jump === 0);
      spawnFloatingDamage(hitPos, `⚡ ${dmg}`, 'magic');
      pushFeed(`Storm of Manwë zaps ${cur.name} for ${dmg}`, 'crit');
      if (killed) onEnemyKilled(cur);

      // Find next chain target within 14m
      lastPt = hitPos;
      let nextTarget = null;
      let minJumpDist = 14.5;
      for (const cand of enemies) {
        if (cand.dead || hitSet.includes(cand)) continue;
        const d = cand.getHitCenter().distanceTo(hitPos);
        if (d < minJumpDist) { minJumpDist = d; nextTarget = cand; }
      }
      if (nextTarget) hitSet.push(nextTarget);
      cur = nextTarget;
    }
    player.camShake = Math.max(player.camShake, 0.22);
    return;
  }

  magic.spawnSpellProjectile(player.activeSpell, muzzle, dir, totalSpellMult, 'player');
}

function performDragonShout() {
  if (player.shoutCd > 0) return;
  player.shoutCd = player.shoutMaxCd;
  audio.playDragonShout();
  player.camShake = 0.42;

  shoutWaveEl.classList.add('active');
  setTimeout(() => shoutWaveEl.classList.remove('active'), 380);

  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camera.quaternion).normalize();
  magic.spawnDragonShout(player.pos.clone(), forward);
  pushFeed('VOICE OF POWER: FUS · VALAR!', 'crit');

  // Blast all enemies within 20m forward cone!
  for (const e of enemies) {
    if (e.dead) continue;
    const toE = e.getHitCenter().sub(player.pos);
    const dist = toE.length();
    if (dist < 22) {
      const dot = forward.dot(toE.clone().normalize());
      if (dot > 0.35) {
        const dmg = Math.round(28 * player.spellMult);
        const killed = e.takeDamage(dmg, 'shout', toE.clone().normalize(), 24);
        e.stagger(2.2);
        flashHitMarker(true);
        if (killed) onEnemyKilled(e);
      }
    }
  }
}

function onEnemyKilled(e) {
  player.gold += e.gold;
  grantXP(e.xp, `Vanquished ${e.name} (+${e.gold} GP)`);
  magic.spawnBurst(e.getHitCenter(), 0xffd27a, 24, 9, 0.75, 1.2);
  if (e.type === 'drake') {
    player.drakeSlain = true;
    audio.playFanfare(true);
    showLocationBanner('VAELORYX VANQUISHED', 'DRAGONSLAYER OF AETHELGARD');
    updateQuestTracker();
    saveProgress();
  } else if (e.type === 'balrog') {
    player.balrogSlain = true;
    audio.playFanfare(true);
    showLocationBanner("DURIN'S ECHO VANQUISHED", 'BANE OF THE BALROG');
    pushFeed('The Balrog falls into shadow! Claim the Mithril Heart at the rear vault!', 'xp');
    updateQuestTracker();
    saveProgress();
  }
}

function onPlayerDamaged(attacker, amount) {
  if (player.dead || player.dodgeTimer > 0) return; // Dodge i-frames!
  // Check Skyrim-style Timed Parry / Block!
  if (viewmodel.isBlocking && attacker && !attacker.isFlying) {
    if (viewmodel.blockTime <= 0.42) {
      // PERFECT PARRY!
      audio.playParryClang(true);
      attacker.stagger(2.2);
      player.hitstopTimer = 0.05;
      spawnFloatingDamage(attacker.getHitCenter(), 'PARRY!', 'crit');
      magic.spawnBurst(player.pos.clone().add(new THREE.Vector3(0, -0.2, 0)), 0xffe484, 18, 9, 0.4, 1.0);
      pushFeed(`PERFECT PARRY! ${attacker.name} staggered!`, 'crit');
      player.camShake = 0.16;
      return;
    } else if (player.sp >= 12) {
      // Standard Block reduces damage by 70%
      player.sp -= 12;
      amount = Math.round(amount * 0.3);
      audio.playParryClang(false);
      pushFeed(`Blocked ${attacker.name}'s blow (${amount} dmg)`);
    }
  }

  if (player.wardTimer > 0) {
    amount = Math.max(1, Math.round(amount * 0.3));
    if (attacker && !attacker.dead) {
      attacker.takeDamage(10, 'arcane', null, 4);
      spawnFloatingDamage(attacker.getHitCenter(), 'WARD 10', 'magic');
    }
  }

  player.hp = Math.max(0, player.hp - amount);
  player.camShake = Math.max(player.camShake, 0.28);
  damageFlash.style.opacity = '1';
  setTimeout(() => { damageFlash.style.opacity = '0'; }, 240);

  if (player.hp <= 0) {
    player.dead = true;
    document.exitPointerLock();
    activeModal = 'end';
    document.getElementById('end-eyebrow').textContent = 'DARKNESS FALLS';
    document.getElementById('end-title').textContent = 'YOU HAVE FALLEN';
    document.getElementById('end-desc').textContent =
      'The cold mist of the Mithril Vale claims you—yet the Valar are not finished with your fate.';
    endModal.classList.remove('hidden');
  }
}

function drinkPotion() {
  if (player.potions <= 0 || player.hp >= player.maxHp) return;
  player.potions--;
  const heal = Math.round(player.maxHp * 0.52);
  player.hp = Math.min(player.maxHp, player.hp + heal);
  audio.playSpellCast('heal');
  healFlash.style.opacity = '1';
  setTimeout(() => { healFlash.style.opacity = '0'; }, 280);
  pushFeed(`Drank Health Potion (+${heal} HP)`, 'xp');
}

// =========================================================================
// INTERACTIONS, DIALOGUE & GRIMOIRE UI
// =========================================================================
function openDialogue(eyebrow, speaker, body, choices) {
  activeModal = 'dialogue';
  document.exitPointerLock();
  document.getElementById('dialogue-eyebrow').textContent = eyebrow;
  document.getElementById('dialogue-speaker').textContent = speaker;
  document.getElementById('dialogue-body').textContent = body;
  const box = document.getElementById('dialogue-choices');
  box.innerHTML = '';
  choices.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'dialogue-btn';
    btn.textContent = c.text;
    btn.onclick = () => {
      if (c.action) c.action();
      if (!c.keepOpen) closeModals();
    };
    box.appendChild(btn);
  });
  dialogueModal.classList.remove('hidden');
}

function safeLockPointer() {
  try {
    const res = canvas.requestPointerLock && canvas.requestPointerLock();
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch (_) {}
}

function closeModals() {
  activeModal = null;
  dialogueModal.classList.add('hidden');
  grimoireModal.classList.add('hidden');
  endModal.classList.add('hidden');
  if (gameStarted && !player.dead) {
    safeLockPointer();
  }
}

function openGrimoire() {
  activeModal = 'grimoire';
  document.exitPointerLock();
  document.getElementById('sheet-lineage').textContent = `${player.lineageName.toUpperCase()} · LEVEL ${player.level}`;
  const abList = document.getElementById('ability-list');
  abList.innerHTML = '';
  for (const [k, v] of Object.entries(player.stats)) {
    const mod = Math.floor((v - 10) / 2);
    const box = document.createElement('div');
    box.className = 'ability-box';
    box.innerHTML = `<div class="ability-code">${k}</div><div class="ability-val">${v}</div><div class="ability-mod">${mod >= 0 ? '+' : ''}${mod}</div>`;
    abList.appendChild(box);
  }
  document.getElementById('sheet-level').textContent = `Level ${player.level}`;
  document.getElementById('sheet-xp').textContent = `${player.xp} / ${player.xpToNext} XP`;
  document.getElementById('sheet-xp-fill').style.width = `${Math.min(100, (player.xp / player.xpToNext) * 100)}%`;

  document.getElementById('perk-area').classList.toggle('hidden', player.unspentPerks <= 0);

  const invList = document.getElementById('inventory-list');
  invList.innerHTML = '';
  player.inventory.forEach(item => {
    const div = document.createElement('div');
    div.className = 'inv-item' + (item.includes('Relic') ? ' relic' : '');
    div.innerHTML = `<span>${item}</span>`;
    invList.appendChild(div);
  });
  grimoireModal.classList.remove('hidden');
}

function interactWith(it) {
  if (it.kind === 'npc') {
    const relicCount = player.relics.filter(Boolean).length;
    let body =
      '"Hail, traveler. You stand in the Mithril Vale—last northern threshold of Aethelgard. Orc marauders hold the eastern quarry, Barrow-Wights haunt the Elven arches to the west, and Vaeloryx the Fell-Drake circles Caras-Vael. Recover the three Runic Relics and light the Watchtower Beacon!"';
    if (player.beaconLit) {
      body = '"The Beacon of Caras-Vael blazes across the Misty Peaks! The free peoples will answer the call—now bring down the Fell-Drake Vaeloryx if you dare!"';
    } else if (relicCount === 3) {
      body = '"By the Valar—you hold all three Relics! Ascend the northern crag to the Watchtower of Caras-Vael and ignite the Great Signal Beacon!"';
    }
    openDialogue("WAYFARER'S CAMP", 'Alden the Grey Ranger', body, [
      {
        text: 'Rest by the fire & replenish Health/Magicka',
        action: () => {
          player.hp = player.maxHp;
          player.mp = player.maxMp;
          player.sp = player.maxSp;
          audio.playSpellCast('heal');
          pushFeed('Rested at Wayfarer Camp — Vitals restored!', 'xp');
        },
      },
      {
        text: 'Buy a Health Potion (20 GP)',
        action: () => {
          if (player.gold >= 20) {
            player.gold -= 20;
            player.potions++;
            pushFeed('Purchased Health Potion (-20 GP)', 'xp');
          } else {
            pushFeed('Not enough Gold (need 20 GP)', 'danger');
          }
        },
      },
      { text: 'Farewell, Alden. I ride for the Relics.' },
    ]);
  } else if (it.kind === 'relic' && !it.done) {
    it.done = true;
    it.mesh.visible = false;
    player.relics[it.relicIndex] = true;
    player.inventory.unshift(it.name);
    audio.playFanfare(true);
    magic.spawnBurst(it.pos, 0xffe494, 30, 11, 0.8, 1.3);
    showLocationBanner(it.name, 'RUNIC RELIC CLAIMED');
    grantXP(95, `Claimed ${it.name}`);
    updateQuestTracker();
    saveProgress();
  } else if (it.kind === 'chest' && !it.done) {
    it.done = true;
    it.lid.rotation.x = -1.2;
    it.lid.position.y += 0.25;
    it.lid.position.z -= 0.2;
    player.gold += it.gold;
    player.potions += it.potions;
    if (it.bonus === 'blade') {
      player.bladeMult += 0.12;
      player.inventory.push('Mithril Whetstone (+12% Blade)');
    } else {
      player.spellMult += 0.14;
      player.inventory.push('Elven Aether Ring (+14% Magic)');
    }
    audio.playFanfare(false);
    magic.spawnBurst(it.pos, 0xffd27a, 20, 7, 0.6, 1.0);
    pushFeed(`Looted +${it.gold} GP, +${it.potions} Potion(s), & Runic Upgrade!`, 'xp');
  } else if (it.kind === 'lore') {
    if (!it.done) {
      it.done = true;
      grantXP(35, `Discovered ${it.title}`);
    }
    openDialogue('ANCIENT ELVEN RUNESTONE', it.title, it.text, [
      { text: 'Step back from the Runestone' },
    ]);
  } else if (it.kind === 'enter_dungeon') {
    enterKhazadDungeon();
    updateQuestTracker();
  } else if (it.kind === 'exit_dungeon') {
    exitKhazadDungeon();
    updateQuestTracker();
  } else if (it.kind === 'mithril_heart' && !it.done) {
    it.done = true;
    player.mithrilHeartClaimed = true;
    dungeon.heartGrp.visible = false;
    player.maxHp += 40;
    player.hp = player.maxHp;
    player.bladeMult += 0.35;
    player.spellMult += 0.35;
    player.inventory.unshift('Legendary Mithril Heart (+35% Power, +40 HP)');
    audio.playFanfare(true);
    magic.spawnBurst(it.pos, 0x72f0ff, 36, 12, 0.9, 1.4);
    showLocationBanner('MITHRIL HEART CLAIMED', 'LEGENDARY DWARVEN BOON');
    grantXP(250, 'Claimed the Legendary Mithril Heart');
    updateQuestTracker();
    saveProgress();
  } else if (it.kind === 'beacon' && !it.done) {
    const relicCount = player.relics.filter(Boolean).length;
    if (relicCount < 3) {
      pushFeed(`You need all 3 Runic Relics to light the Beacon (${relicCount}/3)`, 'danger');
      return;
    }
    it.done = true;
    player.beaconLit = true;
    structures.lightBeacon();
    audio.playDragonShout();
    audio.playFanfare(true);
    player.camShake = 0.55;
    showLocationBanner('THE BEACON IS LIT!', 'AETHELGARD CALLS FOR AID');
    grantXP(200, 'Kindled the Great Beacon of Caras-Vael');
    // Provoke Vaeloryx the Fell-Drake into swooping into battle!
    const drake = enemies.find(e => e.type === 'drake' && !e.dead);
    if (drake) {
      drake.provoked = true;
      audio.playDragonRoar(drake.pos, player.pos);
      pushFeed('Vaeloryx the Fell-Drake descends upon Caras-Vael!', 'danger');
    }
    updateQuestTracker();
  }
}

// =========================================================================
// COMPASS & HUD UPDATES
// =========================================================================
function updateCompass() {
  compassTrack.innerHTML = '';
  const pxPerRad = 220;
  // Convert player.yaw so 0 = North (-Z), -PI/2 = East (+X), PI = South (+Z), +PI/2 = West (-X)
  const heading = -player.yaw;

  const markers = [
    { label: 'N', angle: 0, cls: '' },
    { label: 'NE', angle: Math.PI / 4, cls: '' },
    { label: 'E', angle: Math.PI / 2, cls: '' },
    { label: 'SE', angle: (3 * Math.PI) / 4, cls: '' },
    { label: 'S', angle: Math.PI, cls: '' },
    { label: 'SW', angle: (-3 * Math.PI) / 4, cls: '' },
    { label: 'W', angle: -Math.PI / 2, cls: '' },
    { label: 'NW', angle: -Math.PI / 4, cls: '' },
  ];

  // Landmarks on compass
  for (const lm of LANDMARKS) {
    const dx = lm.x - player.pos.x;
    const dz = lm.z - player.pos.z;
    const a = Math.atan2(dx, -dz);
    markers.push({ label: lm.icon, angle: a, cls: 'poi' });
  }

  // Active nearby hostiles as red diamonds
  for (const e of enemies) {
    if (e.dead || e.isFlying) continue;
    const dx = e.pos.x - player.pos.x;
    const dz = e.pos.z - player.pos.z;
    if (dx * dx + dz * dz < 35 * 35) {
      markers.push({ label: '♦', angle: Math.atan2(dx, -dz), cls: 'enemy-poi' });
    }
  }

  const halfW = compassTrack.clientWidth / 2 || 160;
  for (const m of markers) {
    let diff = m.angle - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.2) continue;
    const x = halfW + diff * pxPerRad;
    const span = document.createElement('span');
    span.className = `compass-tick ${m.cls}`;
    span.style.left = `${x}px`;
    span.textContent = m.label;
    compassTrack.appendChild(span);
  }
}

// =========================================================================
// INPUT LISTENERS
// =========================================================================
document.querySelectorAll('.lineage-card').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lineage-card').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    selectLineage(btn.dataset.class);
  });
});

if (minimapWrap) {
  minimapWrap.addEventListener('click', () => {
    minimapVisible = !minimapVisible;
    minimapCanvas.classList.toggle('hidden', !minimapVisible);
  });
}

const resetSaveBtn = document.getElementById('btn-reset-save');
if (resetSaveBtn) {
  resetSaveBtn.addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    location.reload();
  });
}

// Auto-restore saved Pixel/Desktop character progress if present
if (loadSavedProgress()) {
  document.querySelectorAll('.lineage-card').forEach(b => {
    b.classList.toggle('selected', b.dataset.class === player.lineageKey);
  });
}

document.getElementById('btn-enter-world').addEventListener('click', () => {
  audio.init();
  audio.playFanfare(false);
  gameStarted = true;
  canvas.focus({ preventScroll: true });
  titleScreen.classList.remove('active');
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  if (isTouchDevice) {
    document.body.classList.add('touch-mode');
    document.getElementById('mobile-controls').classList.remove('hidden');
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }
  updateQuestTracker();
  showLocationBanner('THE MITHRIL VALE', 'FOURTH AGE OF AETHELGARD');
  if (!isTouchDevice) safeLockPointer();
});

const installBtn = document.getElementById('btn-install-app');
if (installBtn) {
  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });
}

// Tap spell slots directly on touchscreens or desktop
document.querySelectorAll('.spell-slot').forEach((slot, idx) => {
  slot.addEventListener('click', () => selectSpell(idx));
  slot.addEventListener('touchstart', e => { e.preventDefault(); selectSpell(idx); }, { passive: false });
});

// Wire Mobile Virtual Joystick & Combat Action Buttons (Pixel 10 Pro)
{
  const joyBase = document.getElementById('touch-joystick-base');
  const joyKnob = document.getElementById('touch-joystick-knob');
  const lookZone = document.getElementById('touch-look-zone');

  if (joyBase && joyKnob) {
    const updateJoy = touch => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.42;
      let dx = touch.clientX - cx;
      let dy = touch.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      touchMove.x = dx / maxR;
      touchMove.y = -dy / maxR; // forward is +1
    };

    joyBase.addEventListener('touchstart', e => {
      e.preventDefault();
      const t = e.changedTouches[0];
      touchMove.active = true;
      touchMove.id = t.identifier;
      updateJoy(t);
    }, { passive: false });

    joyBase.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === touchMove.id) updateJoy(t);
      }
    }, { passive: false });

    const resetJoy = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === touchMove.id) {
          touchMove.active = false;
          touchMove.id = null;
          touchMove.x = touchMove.y = 0;
          joyKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyBase.addEventListener('touchend', resetJoy);
    joyBase.addEventListener('touchcancel', resetJoy);
  }

  if (lookZone) {
    lookZone.addEventListener('touchstart', e => {
      if (activeModal) return;
      const t = e.changedTouches[0];
      touchLook.active = true;
      touchLook.id = t.identifier;
      touchLook.lastX = t.clientX;
      touchLook.lastY = t.clientY;
    }, { passive: true });

    lookZone.addEventListener('touchmove', e => {
      if (!touchLook.active || activeModal) return;
      for (const t of e.changedTouches) {
        if (t.identifier === touchLook.id) {
          const dx = t.clientX - touchLook.lastX;
          const dy = t.clientY - touchLook.lastY;
          touchLook.lastX = t.clientX;
          touchLook.lastY = t.clientY;
          const sens = 0.0046 * mouseSens;
          player.yaw -= dx * sens;
          player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sens, -1.35, 1.35);
          viewmodel.addLookSway(dx * 1.4, dy * 1.4);
        }
      }
    }, { passive: true });

    const endLook = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === touchLook.id) {
          touchLook.active = false;
          touchLook.id = null;
        }
      }
    };
    lookZone.addEventListener('touchend', endLook);
    lookZone.addEventListener('touchcancel', endLook);
  }

  const mSword = document.getElementById('mbtn-sword');
  let touchSwordDown = 0;
  if (mSword) {
    mSword.addEventListener('touchstart', e => {
      e.preventDefault();
      touchSwordDown = performance.now();
      viewmodel.isCharging = true;
    }, { passive: false });
    mSword.addEventListener('touchend', e => {
      e.preventDefault();
      viewmodel.isCharging = false;
      performMeleeStrike(performance.now() - touchSwordDown > 260);
    }, { passive: false });
  }

  const bindTap = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', e => { e.preventDefault(); fn(); }, { passive: false });
    el.addEventListener('click', fn);
  };

  bindTap('mbtn-spell', () => performSpellCast());
  bindTap('mbtn-shout', () => performDragonShout());
  bindTap('mbtn-jump', () => performDodge());
  bindTap('mbtn-interact', () => { if (currentNearestInteractable) interactWith(currentNearestInteractable); });
  bindTap('mbtn-grimoire', () => { if (activeModal === 'grimoire') closeModals(); else if (!activeModal) openGrimoire(); });
  bindTap('mbtn-weapon', () => cycleWeapon());
  bindTap('mbtn-horse', () => toggleHorseMount());
  bindTap('mbtn-potion', () => drinkPotion());
  bindTap('mbtn-weather', () => {
    const w = engine.cycleWeather();
    pushFeed(`Weather shifted: ${w.toUpperCase()}`);
  });

  const mParry = document.getElementById('mbtn-parry');
  if (mParry) {
    mParry.addEventListener('touchstart', e => { e.preventDefault(); viewmodel.isBlocking = true; }, { passive: false });
    mParry.addEventListener('touchend', () => { viewmodel.isBlocking = false; });
    mParry.addEventListener('touchcancel', () => { viewmodel.isBlocking = false; });
  }
}

document.getElementById('btn-resume').addEventListener('click', closeModals);
document.getElementById('btn-respawn').addEventListener('click', () => {
  player.dead = false;
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.sp = player.maxSp;
  player.pos.set(0, getTerrainHeight(0, 48) + 1.72, 48);
  player.vel.set(0, 0, 0);
  closeModals();
});

document.querySelectorAll('.btn-perk').forEach(btn => {
  btn.addEventListener('click', () => {
    if (player.unspentPerks <= 0) return;
    player.unspentPerks--;
    const p = btn.dataset.perk;
    if (p === 'might') {
      player.maxHp += 20; player.hp = player.maxHp; player.bladeMult += 0.18; player.stats.STR += 2;
    } else if (p === 'arcana') {
      player.maxMp += 25; player.mp = player.maxMp; player.spellMult += 0.2; player.stats.INT += 2;
    } else if (p === 'vigor') {
      player.maxSp += 25; player.sp = player.maxSp; player.shoutMaxCd *= 0.8; player.stats.CON += 2;
    }
    audio.playFanfare(false);
    openGrimoire();
  });
});

document.getElementById('vol-master').addEventListener('input', e => audio.setMasterVolume(parseFloat(e.target.value)));
document.getElementById('vol-music').addEventListener('input', e => audio.setMusicVolume(parseFloat(e.target.value)));
document.getElementById('mouse-sens').addEventListener('input', e => { mouseSens = parseFloat(e.target.value); });

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (!gameStarted || player.dead) return;

  if (e.code === 'Tab') {
    e.preventDefault();
    if (activeModal === 'grimoire') closeModals();
    else if (!activeModal) openGrimoire();
    return;
  }
  if (e.code === 'Escape' && activeModal) {
    closeModals();
    return;
  }
  if (activeModal) return;

  if (e.code === 'Digit1') selectSpell(0);
  if (e.code === 'Digit2') selectSpell(1);
  if (e.code === 'Digit3') selectSpell(2);
  if (e.code === 'Digit4') selectSpell(3);
  if (e.code === 'Digit5') selectSpell(4);
  if (e.code === 'Digit6') selectSpell(5);
  if (e.code === 'Digit7') selectSpell(6);
  if (e.code === 'KeyG') toggleHorseMount();
  if (e.code === 'KeyR') cycleWeapon();
  if (e.code === 'KeyC' || e.code === 'AltLeft') performDodge();
  if (e.code === 'KeyQ') performDragonShout();
  if (e.code === 'KeyH') drinkPotion();
  if (e.code === 'KeyF') viewmodel.isBlocking = true;
  if (e.code === 'KeyM' && minimapCanvas) {
    minimapVisible = !minimapVisible;
    minimapCanvas.classList.toggle('hidden', !minimapVisible);
  }
  if (e.code === 'KeyV') {
    const w = engine.cycleWeather();
    pushFeed(`Weather shifted: ${w.toUpperCase()}`);
  }
  if (e.code === 'KeyT') {
    engine.advanceTime(3.0);
    pushFeed(`Passed 3 hours — ${engine.getTimeLabel()}`);
  }
  if (e.code === 'KeyE' && currentNearestInteractable) {
    interactWith(currentNearestInteractable);
  }
}, true);

document.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyF') viewmodel.isBlocking = false;
}, true);

let lmbDownTime = 0;
let lmbHeld = false;

document.addEventListener('mousedown', e => {
  if (!gameStarted || activeModal) return;
  // Request pointer lock on first click, but keep the click's game action.
  if (document.pointerLockElement !== canvas) safeLockPointer();
  if (e.button === 0) {
    lmbHeld = true;
    lmbDownTime = performance.now();
    viewmodel.isCharging = true;
  } else if (e.button === 2) {
    performSpellCast();
  }
}, true);

document.addEventListener('mouseup', e => {
  if (!gameStarted || activeModal) return;
  if (e.button === 0 && lmbHeld) {
    lmbHeld = false;
    viewmodel.isCharging = false;
    const heldMs = performance.now() - lmbDownTime;
    performMeleeStrike(heldMs > 260);
  }
}, true);

window.addEventListener('contextmenu', e => e.preventDefault());

let lastFreeMouseX = null;
let lastFreeMouseY = null;
window.addEventListener('pointerlockchange', () => {
  lastFreeMouseX = null;
  lastFreeMouseY = null;
});
document.addEventListener('mousemove', e => {
  if (!gameStarted || activeModal) return;
  const locked = document.pointerLockElement === canvas;
  let dx = 0, dy = 0;
  if (locked) {
    dx = e.movementX || 0;
    dy = e.movementY || 0;
  } else {
    // The WebGL canvas has pointer-events:none so the browser reports the
    // underlying page element as the target. Track viewport-relative movement
    // across the game view instead of requiring the canvas to be the event target.
    if (lastFreeMouseX === null || lastFreeMouseY === null) {
      lastFreeMouseX = e.clientX;
      lastFreeMouseY = e.clientY;
      return;
    }
    dx = THREE.MathUtils.clamp(e.clientX - lastFreeMouseX, -120, 120);
    dy = THREE.MathUtils.clamp(e.clientY - lastFreeMouseY, -120, 120);
    lastFreeMouseX = e.clientX;
    lastFreeMouseY = e.clientY;
  }
  const sens = 0.0021 * mouseSens;
  player.yaw -= dx * sens;
  player.pitch = THREE.MathUtils.clamp(player.pitch - dy * sens, -1.38, 1.38);
  viewmodel.addLookSway(dx, dy);
}, true);

// =========================================================================
// MAIN ANIMATION & SIMULATION LOOP
// =========================================================================
let lastTime = performance.now();
let currentNearestInteractable = null;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now / 1000;

  // Cinematic orbiting camera on Title Screen!
  if (!gameStarted) {
    const camAngle = elapsed * 0.11;
    engine.camera.position.set(
      Math.sin(camAngle) * 34,
      19 + Math.sin(elapsed * 0.25) * 3,
      36 + Math.cos(camAngle) * 18
    );
    engine.camera.lookAt(0, 7, -38);
    viewmodel.root.visible = false;

    const atmo = engine.updateAtmosphere(dt * 0.5, elapsed, new THREE.Vector3(0, 4, 0));
    terrain.updateWater(elapsed, engine.sky.material.uniforms.uSunDir.value, engine.sky.material.uniforms.uHorizonColor.value);
    structures.update(dt, elapsed);
    // Keep Fell-Drake soaring majestically on the title screen!
    const drake = enemies.find(e => e.type === 'drake');
    if (drake) drake.update(dt, elapsed, new THREE.Vector3(0, 4, 48), magic, () => {}, null);
    engine.render();
    return;
  }

  viewmodel.root.visible = true;
  if (player.hitstopTimer > 0) {
    player.hitstopTimer -= dt;
    engine.render();
    return;
  }
  const simActive = !activeModal && !player.dead;

  if (simActive) {
    if (player.dodgeCd > 0) player.dodgeCd = Math.max(0, player.dodgeCd - dt);
    if (player.dodgeTimer > 0) {
      player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
      player.pos.x += player.dodgeDir.x * 19.5 * dt;
      player.pos.z += player.dodgeDir.z * 19.5 * dt;
    }
    // Player Movement (Keyboard WASD + Mobile Virtual Joystick)
    const moveFwd = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) + (touchMove.active ? touchMove.y : 0);
    const moveRight = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + (touchMove.active ? touchMove.x : 0);
    const joyMag = Math.hypot(touchMove.x, touchMove.y);
    const wantsSprint = ((keys['ShiftLeft'] || keys['ShiftRight']) || (touchMove.active && joyMag > 0.88 && touchMove.y > 0.4))
      && moveFwd > 0.1 && player.sp > 5 && !viewmodel.isBlocking;
    const baseSpeed = horse.mounted
      ? (wantsSprint ? 17.5 : 11.8)
      : (wantsSprint ? 10.6 : viewmodel.isBlocking ? 3.8 : 6.5);

    const forwardFlat = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const rightFlat = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const moveDir = new THREE.Vector3()
      .addScaledVector(forwardFlat, moveFwd)
      .addScaledVector(rightFlat, moveRight);

    let horizontalSpeed = 0;
    if (moveDir.lengthSq() > 0.001) {
      moveDir.normalize();
      const inWater = player.pos.y - player.eyeHeight < WATER_LEVEL + 0.1;
      const spd = baseSpeed * (inWater ? 0.65 : 1.0);
      player.pos.x += moveDir.x * spd * dt;
      player.pos.z += moveDir.z * spd * dt;
      horizontalSpeed = spd;
      if (wantsSprint) player.sp = Math.max(0, player.sp - 16 * dt);

      // Stride-synced surface footsteps
      if (player.isGrounded) {
        player.footstepDist += spd * dt;
        const stride = wantsSprint ? 2.55 : 2.15;
        if (player.footstepDist >= stride) {
          player.footstepDist = 0;
          audio.playFootstep(getSurfaceType(player.pos.x, player.pos.z), wantsSprint);
        }
      }
    }

    // Clamp to valley mountain rim OR dungeon floors & resolve colliders
    if (player.zone === 'dungeon') {
      const prevX = player.pos.x - moveDir.x * horizontalSpeed * dt;
      const prevZ = player.pos.z - moveDir.z * horizontalSpeed * dt;
      if (!dungeon.isWalkable(player.pos.x, player.pos.z)) {
        player.pos.x = prevX;
        player.pos.z = prevZ;
      }
      for (const c of dungeon.colliders) {
        const dx = player.pos.x - c.x;
        const dz = player.pos.z - c.z;
        const minD = c.r + 0.6;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          player.pos.x = c.x + (dx / d) * minD;
          player.pos.z = c.z + (dz / d) * minD;
        }
      }
    } else {
      const rad = Math.hypot(player.pos.x, player.pos.z);
      if (rad > WORLD_RADIUS) {
        player.pos.x *= WORLD_RADIUS / rad;
        player.pos.z *= WORLD_RADIUS / rad;
      }
      for (const c of structures.colliders) {
        const dx = player.pos.x - c.x;
        const dz = player.pos.z - c.z;
        const minD = c.r + 0.55;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          player.pos.x = c.x + (dx / d) * minD;
          player.pos.z = c.z + (dz / d) * minD;
        }
      }
    }

    // Gravity & Jump
    if (keys['Space'] && player.isGrounded && player.sp >= 8) {
      player.vel.y = horse.mounted ? 9.8 : 8.4;
      player.isGrounded = false;
      player.sp -= 8;
    }
    player.vel.y -= 21.5 * dt;
    player.pos.y += player.vel.y * dt;

    const groundY = player.zone === 'dungeon'
      ? dungeon.getFloorY()
      : Math.max(getTerrainHeight(player.pos.x, player.pos.z), WATER_LEVEL - 0.65);
    if (player.pos.y <= groundY + player.eyeHeight) {
      player.pos.y = groundY + player.eyeHeight;
      player.vel.y = 0;
      player.isGrounded = true;
    }

    // Mounted Cavalry Trample & Hoofbeats
    horse.update(dt, elapsed, horizontalSpeed, player.isGrounded, player.zone === 'dungeon' ? 'stone' : getSurfaceType(player.pos.x, player.pos.z), audio);
    if (horse.mounted && horizontalSpeed > 12) {
      for (const e of enemies) {
        if (e.dead || e.isFlying || e.zone !== player.zone) continue;
        if (e.pos.distanceTo(player.pos) < e.hitRadius + 1.4 && e.state !== 'stagger') {
          const push = e.pos.clone().sub(player.pos).normalize();
          const killed = e.takeDamage(24, 'steel', push, 16);
          e.stagger(1.3);
          spawnFloatingDamage(e.getHitCenter(), 'TRAMPLE 24!', 'crit');
          audio.playSwordHit(true);
          if (killed) onEnemyKilled(e);
        }
      }
    }

    // Ward duration countdown
    if (player.wardTimer > 0) {
      player.wardTimer = Math.max(0, player.wardTimer - dt);
      if (player.wardTimer <= 0 && wardOverlay) wardOverlay.classList.remove('active');
    }

    // Cooldowns & Vitals Regeneration
    if (player.spellCd > 0) player.spellCd -= dt;
    if (player.meleeCd > 0) player.meleeCd -= dt;
    if (player.shoutCd > 0) player.shoutCd = Math.max(0, player.shoutCd - dt);
    if (player.camShake > 0) player.camShake = Math.max(0, player.camShake - dt * 1.8);

    player.mp = Math.min(player.maxMp, player.mp + (8.5 + player.stats.INT * 0.35) * dt);
    if (!wantsSprint && !viewmodel.isBlocking) {
      player.sp = Math.min(player.maxSp, player.sp + 15.5 * dt);
    }
    player.hp = Math.min(player.maxHp, player.hp + 1.2 * dt);

    // Landmark Discovery Check
    for (const lm of LANDMARKS) {
      if (!lm.discovered && Math.hypot(player.pos.x - lm.x, player.pos.z - lm.z) < lm.radius) {
        lm.discovered = true;
        audio.playFanfare(false);
        showLocationBanner(lm.name, 'LOCATION DISCOVERED');
        grantXP(30, `Discovered ${lm.name}`);
      }
    }

    // Update Camera Transform + subtle combat shake
    const shakeX = (Math.random() - 0.5) * player.camShake * 0.25;
    const shakeY = (Math.random() - 0.5) * player.camShake * 0.25;
    engine.camera.position.set(player.pos.x + shakeX, player.pos.y + shakeY, player.pos.z);
    const euler = new THREE.Euler(player.pitch + shakeY * 0.4, player.yaw + shakeX * 0.4, 0, 'YXZ');
    engine.camera.quaternion.setFromEuler(euler);

    // Update Viewmodel, Enemies, Magic & Interactables
    viewmodel.update(dt, elapsed, horizontalSpeed, player.isGrounded);

    let inCombat = false;
    let focusedEnemy = null;
    let bestFocusDist = 32;
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(engine.camera.quaternion);

    for (const e of enemies) {
      if (e.zone !== player.zone) continue;
      e.update(dt, elapsed, player.pos, magic, (attacker, dmg) => onPlayerDamaged(attacker, dmg), audio);
      if (!e.dead) {
        const d = e.pos.distanceTo(player.pos);
        if ((e.state === 'chase' || e.state === 'windup' || e.provoked) && d < 42) inCombat = true;
        const toE = e.getHitCenter().sub(player.pos).normalize();
        if (d < (e.isFlying ? 68 : 30) && camFwd.dot(toE) > 0.84 && d < bestFocusDist + (e.isFlying ? 40 : 0)) {
          bestFocusDist = d;
          focusedEnemy = e;
        }
      }
    }

    magic.update(
      dt,
      enemies,
      player.pos,
      (enemy, dmg, elem, dir) => {
        const killed = enemy.takeDamage(Math.round(dmg), elem, dir, elem === 'arcane' ? 8 : 5);
        flashHitMarker(false);
        spawnFloatingDamage(enemy.getHitCenter(), `${Math.round(dmg)}`, 'magic');
        pushFeed(`${elem.toUpperCase()} spell deals ${Math.round(dmg)} to ${enemy.name}`);
        if (killed) onEnemyKilled(enemy);
      },
      (dmg) => onPlayerDamaged(null, dmg),
      audio
    );

    // Spatial proximity for crackling campfire & lapping Mirror-Mere Lake ambience
    const campFireDist = Math.hypot(player.pos.x - 3.2, player.pos.z - 44.5);
    const fireProx = THREE.MathUtils.clamp(1 - campFireDist / 16, 0, 1);
    const lakeEdgeDist = Math.abs(Math.hypot(player.pos.x, player.pos.z - 12) - 24);
    const lakeProx = THREE.MathUtils.clamp(1 - lakeEdgeDist / 18, 0, 1);
    audio.update(dt, inCombat, fireProx, lakeProx, engine.weather, player.zone === 'dungeon');
    engine.setChromaticPunch(player.camShake);
    renderMinimap();

    // Nearest Interactable Prompt
    currentNearestInteractable = null;
    let bestIntDist = Infinity;
    for (const it of interactables.items) {
      if (it.zone && it.zone !== player.zone) continue;
      if (it.done && it.kind !== 'npc' && it.kind !== 'lore' && it.kind !== 'enter_dungeon' && it.kind !== 'exit_dungeon') continue;
      const d = it.pos.distanceTo(player.pos);
      if (d < it.radius && d < bestIntDist) {
        bestIntDist = d;
        currentNearestInteractable = it;
      }
    }
    const mInteract = document.getElementById('mbtn-interact');
    if (currentNearestInteractable) {
      interactPrompt.classList.remove('hidden');
      interactText.textContent = currentNearestInteractable.label;
      if (mInteract) mInteract.classList.remove('hidden');
    } else {
      interactPrompt.classList.add('hidden');
      if (mInteract) mInteract.classList.add('hidden');
    }

    // Target / Boss Health Bar
    if (focusedEnemy) {
      targetBarWrap.classList.remove('hidden');
      targetNameEl.textContent = focusedEnemy.name.toUpperCase();
      targetSubEl.textContent = focusedEnemy.sub;
      targetHpFill.style.width = `${(focusedEnemy.hp / focusedEnemy.maxHp) * 100}%`;
    } else {
      targetBarWrap.classList.add('hidden');
    }

    // Sync HUD Vitals, Shout, Level & Compass
    hpFill.style.width = `${(player.hp / player.maxHp) * 100}%`;
    mpFill.style.width = `${(player.mp / player.maxMp) * 100}%`;
    spFill.style.width = `${(player.sp / player.maxSp) * 100}%`;
    hpVal.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
    mpVal.textContent = `${Math.ceil(player.mp)}/${player.maxMp}`;
    spVal.textContent = `${Math.ceil(player.sp)}/${player.maxSp}`;

    const shoutPct = 1 - player.shoutCd / player.shoutMaxCd;
    shoutFill.style.width = `${shoutPct * 100}%`;
    shoutStatus.textContent = player.shoutCd <= 0 ? 'READY' : `${player.shoutCd.toFixed(1)}s`;
    hudLevel.textContent = `LV ${player.level}${player.unspentPerks > 0 ? ' ★' : ''}`;
    hudGold.textContent = `${player.gold} GP`;
    hudPotions.textContent = `[H] ${player.potions} Potions`;
    timeDisplay.textContent = engine.getTimeLabel();
    updateCompass();
  }

  // World, Dungeon, Skeletal Mixers & Atmosphere Visuals always tick smoothly
  if (player.zone === 'surface') {
    engine.updateAtmosphere(dt, elapsed, player.pos, () => audio.playThunderRumble());
    terrain.updateWater(elapsed, engine.sky.material.uniforms.uSunDir.value, engine.sky.material.uniforms.uHorizonColor.value);
    structures.update(dt, elapsed);
  } else {
    dungeon.update(dt, elapsed);
  }
  interactables.update(dt, elapsed);
  gltfManager.update(dt);

  engine.render();
}

requestAnimationFrame(animate);

