import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Deterministic hash & smooth 2D fBM noise for procedural PBR textures
function hash2(x, y, seed = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileableNoise(u, v, freq, seed) {
  const x = u * freq;
  const y = v * freq;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y0 = ((yi % freq) + freq) % freq;
  const y1 = (y0 + 1) % freq;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function fbmTile(u, v, baseFreq, octaves, seed) {
  let val = 0;
  let amp = 0.5;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    val += amp * tileableNoise(u, v, freq, seed + i * 17);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

// Convert a scalar heightfield canvas into a tangent-space NormalMap texture
function createNormalFromHeight(heightData, size, strength = 2.4) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const out = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightData[ym * size + xm];
      const t  = heightData[ym * size + x];
      const tr = heightData[ym * size + xp];
      const l  = heightData[y * size + xm];
      const r  = heightData[y * size + xp];
      const bl = heightData[yp * size + xm];
      const b  = heightData[yp * size + x];
      const br = heightData[yp * size + xp];

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      const dz = 1.0 / strength;
      const len = Math.hypot(dx, dy, dz) || 1;

      const idx = (y * size + x) * 4;
      out[idx]     = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((( dz / len) * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Procedural PBR Texture Set Builder (Albedo + Normal + Roughness)
export function createPBRTextureSet(kind, repeat = 1) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      let r = 128, g = 128, b = 128, h = 0.5, rough = 0.8;

      if (kind === 'elven_stone') {
        // Ashlar Elven marble blocks with mossy mortar seams
        const rows = 4;
        const cols = 2;
        const row = Math.floor(v * rows);
        const uOff = (row % 2) * 0.5;
        const bx = ((u + uOff) * cols) % 1;
        const by = (v * rows) % 1;
        const seam = Math.min(bx, 1 - bx, by, 1 - by);
        const mortar = seam < 0.045 ? 1 - seam / 0.045 : 0;
        const grain = fbmTile(u, v, 8, 4, 11);
        const moss = Math.max(0, fbmTile(u, v, 6, 3, 29) - 0.54) * 2.2;

        h = (1 - mortar * 0.72) * (0.65 + grain * 0.35);
        const base = 186 + grain * 42 - mortar * 68;
        r = base * (1 - moss * 0.55) + 48 * moss;
        g = (base + 4) * (1 - moss * 0.3) + 92 * moss;
        b = (base + 10) * (1 - moss * 0.65) + 42 * moss;
        rough = 0.58 + mortar * 0.32 + moss * 0.25 - grain * 0.14;
      } else if (kind === 'rock') {
        const n1 = fbmTile(u, v, 6, 4, 3);
        const n2 = fbmTile(u, v, 16, 3, 41);
        const crag = Math.abs(n1 - 0.5) * 2;
        h = n1 * 0.7 + n2 * 0.3 - crag * 0.22;
        const shade = 78 + h * 76;
        r = shade * 0.96;
        g = shade * 0.98;
        b = shade * 1.05;
        rough = 0.78 + (1 - h) * 0.18;
      } else if (kind === 'grass') {
        const n1 = fbmTile(u, v, 8, 4, 7);
        const blade = fbmTile(u, v, 24, 3, 55);
        h = n1 * 0.45 + blade * 0.55;
        r = 52 + n1 * 34 + blade * 16;
        g = 86 + n1 * 48 + blade * 24;
        b = 42 + n1 * 20;
        rough = 0.85 + blade * 0.12;
      } else if (kind === 'bark') {
        const ridge = fbmTile(u * 2.5, v * 0.6, 8, 4, 19);
        const fine = fbmTile(u, v, 20, 3, 61);
        h = ridge * 0.75 + fine * 0.25;
        r = 66 + h * 48;
        g = 52 + h * 36;
        b = 42 + h * 26;
        rough = 0.88;
      } else if (kind === 'wood') {
        const plank = Math.abs(((v * 5) % 1) - 0.5) > 0.47 ? 0.2 : 1.0;
        const grain = fbmTile(u * 0.5, v * 4.0, 8, 4, 73);
        h = plank * (0.55 + grain * 0.45);
        r = (86 + grain * 45) * (0.6 + 0.4 * plank);
        g = (62 + grain * 34) * (0.6 + 0.4 * plank);
        b = (40 + grain * 22) * (0.6 + 0.4 * plank);
        rough = 0.72 + (1 - grain) * 0.2;
      } else if (kind === 'mithril') {
        const brushed = fbmTile(u * 4, v * 0.5, 12, 3, 88);
        const etch = fbmTile(u, v, 10, 3, 97);
        h = brushed * 0.5 + etch * 0.5;
        r = 188 + h * 48;
        g = 198 + h * 46;
        b = 216 + h * 36;
        rough = 0.22 + (1 - brushed) * 0.16;
      }

      heights[y * size + x] = h;
      aImg.data[idx] = Math.max(0, Math.min(255, r));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, g));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, b));
      aImg.data[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, rough * 255));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = createNormalFromHeight(heights, size, kind === 'mithril' ? 1.1 : 2.6);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  for (const t of [map, normalMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
  }

  return { map, normalMap, roughnessMap };
}

// Custom GLSL Atmospheric Sky Dome with Sun Disc, Twilight Scattering & Starfield
function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(520, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.7).normalize() },
      uTopColor: { value: new THREE.Color(0x1b3a6b) },
      uHorizonColor: { value: new THREE.Color(0xc9d9ec) },
      uSunColor: { value: new THREE.Color(0xfff1cc) },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float cloudNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash3(vec3(i, 1.0));
        float b = hash3(vec3(i + vec2(1.0, 0.0), 1.0));
        float c = hash3(vec3(i + vec2(0.0, 1.0), 1.0));
        float d = hash3(vec3(i + vec2(1.0, 1.0), 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        float horizonPow = pow(1.0 - h, 2.4);
        vec3 col = mix(uTopColor, uHorizonColor, horizonPow);

        // Mie forward-scattering glow around sun
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float mie = pow(sunDot, 7.0) * 0.45 + pow(sunDot, 48.0) * 0.55;
        float sunDisc = smoothstep(0.9985, 0.9994, sunDot);
        col += uSunColor * (mie * (1.0 - uNightFactor * 0.7) + sunDisc * 2.2 * (1.0 - uNightFactor));

        // Subtle high-altitude wispy clouds
        if (dir.y > 0.04) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
          float c = cloudNoise(uv) * 0.6 + cloudNoise(uv * 2.3 + 4.1) * 0.4;
          float cloudMask = smoothstep(0.52, 0.85, c) * smoothstep(0.04, 0.25, dir.y);
          vec3 cloudCol = mix(uHorizonColor * 1.15, uSunColor, pow(sunDot, 3.0) * 0.6);
          cloudCol = mix(cloudCol, vec3(0.14, 0.18, 0.28), uNightFactor * 0.85);
          col = mix(col, cloudCol, cloudMask * 0.48);
        }

        // Moon & Tolkien Starfield (Varda's stars) at night
        if (uNightFactor > 0.02 && dir.y > 0.02) {
          vec3 moonDir = normalize(-uSunDir);
          float moonDot = max(dot(dir, moonDir), 0.0);
          float moonDisc = smoothstep(0.997, 0.9985, moonDot);
          float moonHalo = pow(moonDot, 22.0) * 0.35;
          col += vec3(0.75, 0.86, 1.0) * (moonDisc * 1.5 + moonHalo) * uNightFactor;

          vec3 starGrid = floor(dir * 220.0);
          float s = hash3(starGrid);
          if (s > 0.994) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 3.0 + s * 100.0);
            col += vec3(0.88, 0.93, 1.0) * twinkle * uNightFactor * smoothstep(0.05, 0.3, dir.y);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

export class GameEngine {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9fb5cc, 0.0042);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 720);
    this.scene.add(this.camera);

    // Post-processing with subtle cinematic UnrealBloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.32, // strength
      0.55, // radius
      0.86  // threshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Sky Dome
    this.sky = createSkyDome();
    this.scene.add(this.sky);

    // Primary Sun/Moon Directional Light with dynamic shadow frustum
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.5);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 220;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky/Ground bounce fill
    this.hemiLight = new THREE.HemisphereLight(0x88b4e6, 0x3b4832, 0.75);
    this.scene.add(this.hemiLight);

    // Procedural PMREM Sky Environment Map so Mithril steel, gold & armor reflect rich sky highlights
    this._setupEnvironmentMap();

    // Shared procedural PBR material cache
    this.textures = {
      elven_stone: createPBRTextureSet('elven_stone', 2),
      rock: createPBRTextureSet('rock', 3),
      grass: createPBRTextureSet('grass', 18),
      bark: createPBRTextureSet('bark', 2),
      wood: createPBRTextureSet('wood', 2),
      mithril: createPBRTextureSet('mithril', 1),
    };

    // Time of day in hours (0-24), starts at crisp golden morning (9.0)
    this.timeOfDay = 9.0;
    this.daySpeed = 0.055; // hours per second

    // Dynamic AAA Weather System: 'clear' | 'mist' | 'storm'
    this.weatherModes = ['clear', 'mist', 'storm'];
    this.weatherIndex = 0;
    this.weather = 'clear';
    this.stormFactor = 0;
    this.mistFactor = 0;
    this.lightningFlash = 0;
    this.lightningTimer = 7;

    // Lightning directional flash light
    this.lightningLight = new THREE.DirectionalLight(0xcbe6ff, 0);
    this.lightningLight.position.set(-40, 90, -50);
    this.scene.add(this.lightningLight);

    // Volumetric Sun Shafts (God Rays) & Falling Weather Particles (Rain/Snow)
    this._buildAtmosphereEffects();

    window.addEventListener('resize', () => this.onResize());
  }

  cycleWeather() {
    this.weatherIndex = (this.weatherIndex + 1) % this.weatherModes.length;
    this.weather = this.weatherModes[this.weatherIndex];
    return this.weather;
  }

  _buildAtmosphereEffects() {
    // Volumetric God-Ray light shafts streaming across the valley
    this.godRayGroup = new THREE.Group();
    const rayGeo = new THREE.ConeGeometry(8.5, 62, 12, 1, true);
    this.godRayMat = new THREE.MeshBasicMaterial({
      color: 0xffe9b5,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rayOffsets = [
      [-18, 22, -24], [14, 24, -42], [-42, 20, -10], [34, 21, 6], [0, 28, -68],
    ];
    for (const [rx, ry, rz] of rayOffsets) {
      const ray = new THREE.Mesh(rayGeo, this.godRayMat);
      ray.position.set(rx, ry, rz);
      ray.rotation.z = 0.34;
      ray.rotation.x = -0.22;
      this.godRayGroup.add(ray);
    }
    this.scene.add(this.godRayGroup);

    // Falling Alpine Snow / Storm Rain Particle Curtain around player
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 76;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.weatherParticleMat = new THREE.PointsMaterial({
      color: 0xd8ecff,
      size: 0.16,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.weatherParticles = new THREE.Points(pGeo, this.weatherParticleMat);
    this.scene.add(this.weatherParticles);
  }

  _setupEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(20, 24, 16);
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vPos;
        void main() { vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        varying vec3 vPos;
        void main() {
          float y = vPos.y;
          vec3 sky = mix(vec3(0.76, 0.84, 0.94), vec3(0.24, 0.44, 0.72), clamp(y, 0.0, 1.0));
          vec3 ground = vec3(0.20, 0.24, 0.18);
          vec3 col = y >= 0.0 ? sky : mix(vec3(0.55, 0.58, 0.55), ground, clamp(-y * 2.5, 0.0, 1.0));
          float sun = pow(max(dot(vPos, normalize(vec3(0.45, 0.55, -0.7))), 0.0), 18.0);
          col += vec3(1.0, 0.92, 0.72) * sun * 1.6;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(envGeo, envMat));
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environmentIntensity = 0.95;
    pmrem.dispose();
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  advanceTime(hours) {
    this.timeOfDay = (this.timeOfDay + hours) % 24;
  }

  getTimeLabel() {
    const h = Math.floor(this.timeOfDay);
    const m = Math.floor((this.timeOfDay - h) * 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    let phase = 'NIGHT';
    if (h >= 5 && h < 8) phase = 'DAWN';
    else if (h >= 8 && h < 12) phase = 'MORNING';
    else if (h >= 12 && h < 17) phase = 'HIGH SUN';
    else if (h >= 17 && h < 20) phase = 'GOLDEN DUSK';
    else if (h >= 20 && h < 22) phase = 'TWILIGHT';
    return `${hh}:${mm} · ${phase}`;
  }

  updateAtmosphere(dt, elapsed, playerPos, onThunder = null) {
    this.timeOfDay = (this.timeOfDay + dt * this.daySpeed) % 24;
    // Map timeOfDay (6 = sunrise, 12 = zenith, 18 = sunset) to sun angle
    const angle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sunAzim = Math.cos(angle);

    // Smoothly transition weather factors
    const targetStorm = this.weather === 'storm' ? 1 : 0;
    const targetMist = this.weather === 'mist' ? 1 : 0;
    this.stormFactor = THREE.MathUtils.lerp(this.stormFactor, targetStorm, Math.min(1, dt * 1.2));
    this.mistFactor = THREE.MathUtils.lerp(this.mistFactor, targetMist, Math.min(1, dt * 1.2));

    const sunDir = new THREE.Vector3(sunAzim * 0.78, sunElev, -0.62).normalize();
    const isNight = sunElev < 0.02;
    const nightFactor = THREE.MathUtils.clamp((-sunElev + 0.08) / 0.25, 0, 1);
    const duskFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.06) / 0.26, 0, 1);

    // Light tracks player for sharp local shadows
    const activeDir = isNight ? sunDir.clone().negate() : sunDir;
    this.sunLight.position.copy(playerPos).addScaledVector(activeDir, 95);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    // Sky palette interpolation (Clear / Dusk / Night / Arcane Storm)
    const dayTop = new THREE.Color(0x1f4b82);
    const dayHor = new THREE.Color(0xbad2e8);
    const duskTop = new THREE.Color(0x2d2448);
    const duskHor = new THREE.Color(0xe6844e);
    const nightTop = new THREE.Color(0x050814);
    const nightHor = new THREE.Color(0x121d33);
    const stormTop = new THREE.Color(0x121926);
    const stormHor = new THREE.Color(0x3a4759);

    const topCol = dayTop.clone().lerp(duskTop, duskFactor * 0.85).lerp(nightTop, nightFactor).lerp(stormTop, this.stormFactor * 0.85);
    const horCol = dayHor.clone().lerp(duskHor, duskFactor * 0.92).lerp(nightHor, nightFactor).lerp(stormHor, this.stormFactor * 0.82);
    const sunCol = new THREE.Color(0xfff4d6).lerp(new THREE.Color(0xff8c42), duskFactor);

    // Storm Lightning Flashes
    if (this.stormFactor > 0.35) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 8.5;
        this.lightningFlash = 1.0;
        if (onThunder) onThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.6);
    }
    this.lightningLight.intensity = this.lightningFlash * 8.5;
    if (this.lightningFlash > 0.1) {
      topCol.lerp(new THREE.Color(0x9ecaff), this.lightningFlash * 0.45);
      horCol.lerp(new THREE.Color(0xdcf0ff), this.lightningFlash * 0.45);
    }

    this.sky.position.copy(playerPos);
    this.sky.material.uniforms.uSunDir.value.copy(sunDir);
    this.sky.material.uniforms.uTopColor.value.copy(topCol);
    this.sky.material.uniforms.uHorizonColor.value.copy(horCol);
    this.sky.material.uniforms.uSunColor.value.copy(sunCol);
    this.sky.material.uniforms.uNightFactor.value = nightFactor;
    this.sky.material.uniforms.uTime.value = elapsed;

    // Volumetric God-Rays visibility (brightest at dawn/morning/dusk in clear air)
    const rayAlpha = Math.max(0, (1 - nightFactor) * (1 - this.stormFactor * 0.9) * (0.045 + duskFactor * 0.04));
    this.godRayMat.opacity = rayAlpha;
    this.godRayMat.color.copy(sunCol);

    // Weather Particles (soft snow flurries in clear/mist, brisk rain streaks in storm)
    const posAttr = this.weatherParticles.geometry.attributes.position;
    const fallSpd = this.stormFactor > 0.4 ? 26.0 : 2.1;
    const windX = this.stormFactor > 0.4 ? 5.5 : 0.7;
    this.weatherParticles.position.set(playerPos.x, playerPos.y - 6, playerPos.z);
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) - fallSpd * dt;
      let x = posAttr.getX(i) + (windX + Math.sin(elapsed + i) * 0.35) * dt;
      if (y < 0) y += 34;
      if (x > 38) x -= 76;
      posAttr.setXYZ(i, x, y, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;
    this.weatherParticleMat.opacity = 0.22 + this.mistFactor * 0.2 + this.stormFactor * 0.48;
    this.weatherParticleMat.size = this.stormFactor > 0.4 ? 0.14 : 0.2;

    // Directional & Hemisphere intensities
    const weatherDim = 1 - this.stormFactor * 0.48 - this.mistFactor * 0.16;
    if (isNight) {
      this.sunLight.color.setHex(0x88a8e6);
      this.sunLight.intensity = (0.65 + (1 - nightFactor) * 0.35) * weatherDim;
      this.hemiLight.color.setHex(0x26395c);
      this.hemiLight.groundColor.setHex(0x10141c);
      this.hemiLight.intensity = 0.55;
      this.scene.fog.color.copy(nightHor);
      this.scene.fog.density = 0.0052 + this.mistFactor * 0.0045 + this.stormFactor * 0.0038;
    } else {
      this.sunLight.color.copy(sunCol);
      this.sunLight.intensity = (1.65 + Math.max(0, sunElev) * 1.45) * weatherDim;
      this.hemiLight.color.copy(horCol);
      this.hemiLight.groundColor.setHex(0x3a4830).lerp(new THREE.Color(0x4a3525), duskFactor * 0.5);
      this.hemiLight.intensity = (0.72 + Math.max(0, sunElev) * 0.25) * (1 - this.stormFactor * 0.2);
      this.scene.fog.color.copy(horCol);
      this.scene.fog.density = 0.0034 + duskFactor * 0.001 + this.mistFactor * 0.0055 + this.stormFactor * 0.0045;
    }

    return { nightFactor, duskFactor, sunElev, stormFactor: this.stormFactor, weather: this.weather };
  }

  render() {
    this.composer.render();
  }
}
