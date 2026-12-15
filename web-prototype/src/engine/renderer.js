import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
    val += amp * tileableNoise(u, v, freq, seed + i * 19);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

function createNormalFromHeight(heightData, size, strength = 3.2) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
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
  tex.anisotropy = 16;
  return tex;
}

// High-Resolution (512x512) Photorealistic Procedural PBR Texture Generator
export function createPBRTextureSet(kind, repeat = 1, maxAniso = 16) {
  const size = 512;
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
        // Photorealistic weathered medieval/Elven dressed masonry with deep mortar, chips & lichen moss
        const rows = 6;
        const cols = 3;
        const row = Math.floor(v * rows);
        const uOff = (row % 2) * 0.5 + hash2(row, 1, 7) * 0.12;
        const bx = (((u + uOff) * cols) % 1 + 1) % 1;
        const by = (v * rows) % 1;
        const warp = (fbmTile(u, v, 14, 3, 21) - 0.5) * 0.035;
        const seam = Math.min(bx + warp, 1 - bx - warp, by + warp, 1 - by - warp);
        const mortar = seam < 0.042 ? Math.pow(1 - Math.max(0, seam) / 0.042, 1.4) : 0;

        const blockTint = (hash2(Math.floor((u + uOff) * cols), row, 33) - 0.5) * 26;
        const grain = fbmTile(u, v, 12, 5, 11);
        const pores = fbmTile(u, v, 36, 3, 91);
        const moss = Math.max(0, fbmTile(u, v, 7, 4, 29) - 0.52 + mortar * 0.22) * 1.9;

        h = (1 - mortar * 0.82) * (0.58 + grain * 0.3 + pores * 0.12);
        const base = 148 + blockTint + grain * 44 - pores * 18 - mortar * 76;
        const mClamped = Math.min(0.85, moss);
        r = base * (1 - mClamped * 0.62) + 46 * mClamped;
        g = (base - 2) * (1 - mClamped * 0.36) + 74 * mClamped;
        b = (base - 8) * (1 - mClamped * 0.72) + 36 * mClamped;
        rough = 0.66 + mortar * 0.28 + mClamped * 0.22 - grain * 0.16;
      } else if (kind === 'rock') {
        // Stratified alpine granite cliff rock with dark crevices & mineral flecks
        const strata = fbmTile(u * 0.7, v * 2.6, 6, 5, 5);
        const fracture = Math.abs(fbmTile(u, v, 10, 4, 41) - 0.5) * 2.0;
        const micro = fbmTile(u, v, 32, 3, 77);
        const crevice = Math.pow(Math.max(0, 1 - fracture * 2.2), 2.0);
        h = strata * 0.55 + fracture * 0.3 + micro * 0.15 - crevice * 0.45;
        const val = 64 + h * 86 - crevice * 36;
        r = val * 0.96 + micro * 10;
        g = val * 0.97 + micro * 8;
        b = val * 1.03 + micro * 12;
        rough = 0.78 + crevice * 0.18 - micro * 0.08;
      } else if (kind === 'grass') {
        // Rich dark-Nordic alpine turf, soil patches, mossy loam & fine dry grass blades
        const macro = fbmTile(u, v, 6, 4, 7);
        const med = fbmTile(u, v, 18, 4, 55);
        const micro = fbmTile(u, v, 48, 3, 83);
        const soil = Math.max(0, 0.44 - macro) * 2.1;
        h = macro * 0.35 + med * 0.4 + micro * 0.25;
        const grR = 46 + med * 34 + micro * 18;
        const grG = 70 + macro * 38 + med * 28 + micro * 14;
        const grB = 34 + med * 16 + micro * 10;
        r = grR * (1 - soil) + 76 * soil;
        g = grG * (1 - soil) + 62 * soil;
        b = grB * (1 - soil) + 46 * soil;
        rough = 0.86 + micro * 0.1;
      } else if (kind === 'bark') {
        // Deep furrowed ancient pine bark
        const ridge = Math.abs(fbmTile(u * 3.0, v * 0.45, 8, 5, 19) - 0.48) * 2.0;
        const fine = fbmTile(u * 2.0, v, 24, 3, 61);
        h = ridge * 0.72 + fine * 0.28;
        r = 46 + h * 58;
        g = 36 + h * 42;
        b = 29 + h * 30;
        rough = 0.92;
      } else if (kind === 'wood') {
        // Weathered timber planks with woodgrain knots
        const plank = Math.abs(((v * 6) % 1) - 0.5) > 0.475 ? 0.15 : 1.0;
        const grain = fbmTile(u * 0.35, v * 5.0, 10, 4, 73);
        const fine = fbmTile(u, v * 2, 28, 3, 15);
        h = plank * (0.5 + grain * 0.35 + fine * 0.15);
        r = (78 + grain * 48) * (0.45 + 0.55 * plank);
        g = (56 + grain * 34) * (0.45 + 0.55 * plank);
        b = (38 + grain * 22) * (0.45 + 0.55 * plank);
        rough = 0.76 + (1 - grain) * 0.18;
      } else if (kind === 'mithril') {
        // Forged Damascus steel / hammered Mithril with subtle battle scratches
        const damascus = Math.sin(u * 38 + fbmTile(u, v, 8, 4, 88) * 9.5) * 0.5 + 0.5;
        const brushed = fbmTile(u * 6, v * 0.5, 14, 3, 97);
        h = damascus * 0.4 + brushed * 0.6;
        r = 168 + h * 64;
        g = 176 + h * 62;
        b = 192 + h * 54;
        rough = 0.18 + (1 - brushed) * 0.22;
      } else if (kind === 'snow') {
        const drift = fbmTile(u, v, 6, 4, 109);
        const sparkle = fbmTile(u, v, 44, 3, 127);
        h = drift * 0.75 + sparkle * 0.25;
        r = 212 + h * 38;
        g = 220 + h * 32;
        b = 234 + h * 20;
        rough = 0.42 + (1 - sparkle) * 0.35;
      }

      heights[y * size + x] = h;
      aImg.data[idx]     = Math.max(0, Math.min(255, r));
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
  const normalMap = createNormalFromHeight(heights, size, kind === 'mithril' ? 1.4 : kind === 'rock' ? 4.2 : 3.2);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  for (const t of [map, normalMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = maxAniso;
  }
  return { map, normalMap, roughnessMap };
}

// Photorealistic Alpha-Cutout Pine Bough Foliage Texture (replaces cartoon cone trees!)
export function createPineBranchTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Central woody bough stem
  ctx.strokeStyle = '#3b2b1e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.quadraticCurveTo(size * 0.49, size * 0.5, size * 0.5, size * 0.08);
  ctx.stroke();

  let s = 9001;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // Secondary sub-branches & dense layered pine needle sprays
  for (let b = 0; b < 22; b++) {
    const t = b / 21;
    const by = size * (0.9 - t * 0.78);
    const spread = (1 - t * 0.74) * size * 0.44;
    for (const side of [-1, 1]) {
      const endX = size * 0.5 + side * spread * (0.75 + rand() * 0.35);
      const endY = by - size * (0.04 + rand() * 0.09);

      // Twig
      ctx.strokeStyle = '#3d2d20';
      ctx.lineWidth = Math.max(2, (1 - t) * 5);
      ctx.beginPath();
      ctx.moveTo(size * 0.5, by);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Dense pine needles fanning along the twig
      const needleCount = Math.floor(26 + (1 - t) * 28);
      for (let n = 0; n < needleCount; n++) {
        const nt = rand();
        const nx = size * 0.5 + (endX - size * 0.5) * nt;
        const ny = by + (endY - by) * nt;
        const angle = Math.atan2(endY - by, endX - size * 0.5) + (rand() - 0.5) * 1.45;
        const len = 14 + rand() * 24;
        const shade = Math.floor(24 + rand() * 34 + t * 18);
        const r = Math.floor(shade * 0.62);
        const g = Math.floor(shade * 1.22 + 18);
        const bl = Math.floor(shade * 0.65);
        ctx.strokeStyle = `rgb(${r},${g},${bl})`;
        ctx.lineWidth = 2.1 + rand() * 1.5;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(angle) * len, ny + Math.sin(angle) * len);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

// Photorealistic Alpha-Cutout Wild Alpine Grass & Fern Clump Texture (replaces cone grass!)
export function createGrassClumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  let s = 4421;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  for (let i = 0; i < 68; i++) {
    const baseX = size * (0.08 + rand() * 0.84);
    const height = size * (0.34 + rand() * 0.60);
    const lean = (rand() - 0.5) * size * 0.36;
    const isGolden = rand() > 0.78;
    const grad = ctx.createLinearGradient(baseX, size, baseX + lean, size - height);
    if (isGolden) {
      grad.addColorStop(0, '#363b20');
      grad.addColorStop(0.6, '#706b39');
      grad.addColorStop(1, '#a99d5e');
    } else {
      grad.addColorStop(0, '#1f2e17');
      grad.addColorStop(0.55, '#3b5729');
      grad.addColorStop(1, '#688547');
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2 + rand() * 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, size);
    ctx.quadraticCurveTo(baseX + lean * 0.35, size - height * 0.55, baseX + lean, size - height);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Reusable Volumetric Animated GLSL Plasma Fire Material (replaces cartoon yellow pyramid flames!)
export function createRealisticFireMaterial(innerHex = 0xfff3c4, midHex = 0xff7b1c, outerHex = 0xa81d08) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: new THREE.Color(innerHex) },
      uMid: { value: new THREE.Color(midHex) },
      uOuter: { value: new THREE.Color(outerHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uInner;
      uniform vec3 uMid;
      uniform vec3 uOuter;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float x = (uv.x - 0.5) * 2.0;
        float y = uv.y;
        float n = fbm(vec2(x * 2.4, y * 3.8 - uTime * 3.4));
        float n2 = fbm(vec2(x * 4.5 + 3.1, y * 6.0 - uTime * 5.2));
        float sway = (n - 0.5) * 0.45 * y;
        float width = mix(0.68, 0.05, pow(y, 0.85));
        float shape = 1.0 - smoothstep(width * 0.25, width, abs(x + sway));
        float vertical = smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(0.45, 0.98, y + (n - 0.5) * 0.35));
        float intensity = clamp(shape * vertical * (0.65 + n2 * 0.85), 0.0, 1.0);
        if (intensity < 0.03) discard;

        vec3 col = mix(uOuter, uMid, smoothstep(0.12, 0.52, intensity));
        col = mix(col, uInner, smoothstep(0.58, 0.92, intensity));
        gl_FragColor = vec4(col * 1.45, intensity * 0.92);
      }
    `
  });
}

// Cinematic Photorealistic Sky Dome with Multi-Octave Lit Cumulus Clouds & Stars
function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(560, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.7).normalize() },
      uTopColor: { value: new THREE.Color(0x16335c) },
      uHorizonColor: { value: new THREE.Color(0xbfd0df) },
      uSunColor: { value: new THREE.Color(0xfff1d0) },
      uNightFactor: { value: 0.0 },
      uStormFactor: { value: 0.0 },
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
      uniform float uStormFactor;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                   mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbmCloud(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunD = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Rayleigh atmospheric horizon gradient
        float horizonPow = pow(1.0 - h, 2.7);
        vec3 col = mix(uTopColor, uHorizonColor, horizonPow);

        // Mie scattering & crisp realistic solar disc
        float sunDot = max(dot(dir, sunD), 0.0);
        float mie = pow(sunDot, 6.0) * 0.35 + pow(sunDot, 36.0) * 0.52;
        float sunDisc = smoothstep(0.9988, 0.9995, sunDot);
        float sunVis = (1.0 - uNightFactor) * (1.0 - uStormFactor * 0.85);
        col += uSunColor * (mie * sunVis + sunDisc * 2.8 * sunVis);

        // Volumetric-lit multi-octave cumulus cloudscape
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.20) * 0.85 + vec2(uTime * 0.0045, uTime * 0.002);
          float c = fbmCloud(uv);
          float cDetail = fbmCloud(uv * 2.6 + vec2(4.2, -2.8));
          float density = smoothstep(0.46 - uStormFactor * 0.18, 0.82, c * 0.72 + cDetail * 0.28);
          density *= smoothstep(0.02, 0.22, dir.y);

          // Self-shadowing approximation toward sun for realistic silver-lined clouds
          vec2 sunStep = sunD.xz / (max(sunD.y, 0.15) + 0.2) * 0.09;
          float cTowardSun = fbmCloud(uv + sunStep);
          float lit = clamp(1.0 - (cTowardSun - c) * 2.6, 0.25, 1.25);

          vec3 cloudDark = mix(uTopColor * 0.75, vec3(0.16, 0.20, 0.27), 0.5 + uStormFactor * 0.45);
          vec3 cloudBright = mix(vec3(0.96, 0.95, 0.93), uSunColor * 1.1, pow(sunDot, 2.5) * 0.75);
          cloudBright = mix(cloudBright, vec3(0.32, 0.38, 0.48), uStormFactor * 0.65);
          cloudBright = mix(cloudBright, vec3(0.12, 0.16, 0.26), uNightFactor * 0.88);
          vec3 cloudCol = mix(cloudDark, cloudBright, lit);
          // Silver lining rim near sun
          cloudCol += uSunColor * pow(sunDot, 10.0) * (1.0 - density * 0.5) * 0.55 * sunVis;

          col = mix(col, cloudCol, density * (0.76 + uStormFactor * 0.18));
        }

        // Moon & Tolkien Starfield at night
        if (uNightFactor > 0.02 && dir.y > 0.02) {
          vec3 moonDir = normalize(-sunD);
          float moonDot = max(dot(dir, moonDir), 0.0);
          float moonDisc = smoothstep(0.9975, 0.9988, moonDot);
          float moonHalo = pow(moonDot, 24.0) * 0.28;
          col += vec3(0.78, 0.88, 1.0) * (moonDisc * 1.6 + moonHalo) * uNightFactor;

          vec3 starGrid = floor(dir * 260.0);
          float s = hash3(starGrid);
          if (s > 0.9945) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.6 + s * 95.0);
            col += vec3(0.90, 0.94, 1.0) * twinkle * uNightFactor * (1.0 - uStormFactor) * smoothstep(0.05, 0.28, dir.y);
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9fb2c4, 0.0034);

    this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.07, 780);
    this.scene.add(this.camera);

    // Subtle film-grade Bloom + Cinematic Nordic Grading / Sun Glare / Chromatic / Grain Pass
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24,
      0.45,
      0.90
    );
    this.composer.addPass(this.bloomPass);

    this.cinematicPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uSunScreenPos: { value: new THREE.Vector2(0.5, 0.7) },
        uSunVisibility: { value: 0.0 },
        uChromatic: { value: 0.0007 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform vec2 uSunScreenPos;
        uniform float uSunVisibility;
        uniform float uChromatic;
        varying vec2 vUv;

        float rand(vec2 co) {
          return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          vec2 center = vUv - 0.5;
          float dist = length(center);

          // Subtle lens chromatic dispersion near screen edges (boosted on Dragon Shout / crits)
          vec2 caOffset = center * uChromatic * (0.4 + dist * 2.2);
          float r = texture2D(tDiffuse, vUv + caOffset).r;
          float g = texture2D(tDiffuse, vUv).g;
          float b = texture2D(tDiffuse, vUv - caOffset).b;
          vec3 col = vec3(r, g, b);

          // Screen-space cinematic solar glare & anamorphic streak when looking toward the sun
          if (uSunVisibility > 0.01) {
            vec2 dSun = vUv - uSunScreenPos;
            float sunHalo = exp(-length(dSun * vec2(1.5, 1.0)) * 5.2) * 0.24;
            float streak = exp(-abs(dSun.y) * 28.0) * exp(-abs(dSun.x) * 3.8) * 0.14;
            col += vec3(1.0, 0.88, 0.68) * (sunHalo + streak) * uSunVisibility;
          }

          // HDR-safe film S-curve contrast (preserves bright fire/sun highlights > 1.0 without inversion!)
          col = max(col, vec3(0.0));
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          vec3 shadowTint = vec3(0.96, 0.98, 1.03);
          vec3 highlightTint = vec3(1.03, 1.00, 0.96);
          col *= mix(shadowTint, highlightTint, smoothstep(0.18, 0.78, clamp(luma, 0.0, 1.0)));
          vec3 ldr = min(col, vec3(1.0));
          vec3 hdrExcess = max(col - vec3(1.0), vec3(0.0));
          vec3 graded = ldr * ldr * (3.0 - 2.0 * ldr) + hdrExcess;
          col = mix(col, graded, 0.16);

          // Subtle photographic vignette + micro film grain (eliminates sky gradient banding)
          float vig = 1.0 - smoothstep(0.45, 0.96, dist * 1.12) * 0.28;
          col *= vig;
          float grain = (rand(vUv + fract(uTime * 0.17)) - 0.5) * 0.016;
          col += grain;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.composer.addPass(this.cinematicPass);
    this.composer.addPass(new OutputPass());

    this.sky = createSkyDome();
    this.scene.add(this.sky);

    // High-resolution crisp Sun/Moon Shadow Light
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 230;
    const d = 66;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Realistic cool-sky / earthy-ground Hemisphere bounce
    this.hemiLight = new THREE.HemisphereLight(0x9cbfe0, 0x323b2a, 0.68);
    this.scene.add(this.hemiLight);

    // PMREM Sky Reflection Environment Map for realistic steel, armor, wet stone & water
    this._setupEnvironmentMap();

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = {
      elven_stone: createPBRTextureSet('elven_stone', 2, maxAniso),
      rock: createPBRTextureSet('rock', 3, maxAniso),
      grass: createPBRTextureSet('grass', 22, maxAniso),
      snow: createPBRTextureSet('snow', 14, maxAniso),
      bark: createPBRTextureSet('bark', 2, maxAniso),
      wood: createPBRTextureSet('wood', 2, maxAniso),
      mithril: createPBRTextureSet('mithril', 1, maxAniso),
      pineBranch: createPineBranchTexture(),
      grassClump: createGrassClumpTexture(),
    };

    this.timeOfDay = 9.2;
    this.daySpeed = 0.045;

    this.weatherModes = ['clear', 'mist', 'storm'];
    this.weatherIndex = 0;
    this.weather = 'clear';
    this.stormFactor = 0;
    this.mistFactor = 0;
    this.lightningFlash = 0;
    this.lightningTimer = 7;

    this.lightningLight = new THREE.DirectionalLight(0xcbe6ff, 0);
    this.lightningLight.position.set(-40, 90, -50);
    this.scene.add(this.lightningLight);

    this._buildAtmosphereEffects();
    window.addEventListener('resize', () => this.onResize());
  }

  _setupEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(20, 32, 20);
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
          vec3 sky = mix(vec3(0.72, 0.79, 0.88), vec3(0.18, 0.34, 0.60), clamp(y, 0.0, 1.0));
          vec3 ground = vec3(0.14, 0.17, 0.12);
          vec3 col = y >= 0.0 ? sky : mix(vec3(0.42, 0.46, 0.44), ground, clamp(-y * 2.8, 0.0, 1.0));
          float sun = pow(max(dot(vPos, normalize(vec3(0.42, 0.52, -0.74))), 0.0), 28.0);
          col += vec3(1.0, 0.91, 0.74) * sun * 2.2;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(envGeo, envMat));
    this.scene.environment = pmrem.fromScene(envScene, 0.03).texture;
    this.scene.environmentIntensity = 0.88;
    pmrem.dispose();
  }

  cycleWeather() {
    this.weatherIndex = (this.weatherIndex + 1) % this.weatherModes.length;
    this.weather = this.weatherModes[this.weatherIndex];
    return this.weather;
  }

  _buildAtmosphereEffects() {
    // Subtle natural atmospheric god-rays (very soft, never harsh cones)
    this.godRayGroup = new THREE.Group();
    const rayGeo = new THREE.ConeGeometry(10.5, 68, 16, 1, true);
    this.godRayMat = new THREE.MeshBasicMaterial({
      color: 0xffecc2,
      transparent: true,
      opacity: 0.028,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rayOffsets = [[-22, 24, -26], [16, 26, -46], [0, 30, -70]];
    for (const [rx, ry, rz] of rayOffsets) {
      const ray = new THREE.Mesh(rayGeo, this.godRayMat);
      ray.position.set(rx, ry, rz);
      ray.rotation.z = 0.32;
      ray.rotation.x = -0.2;
      this.godRayGroup.add(ray);
    }
    this.scene.add(this.godRayGroup);

    // Rain / High-altitude Alpine Snow Particles
    const count = 420;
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
      size: 0.12,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    this.weatherParticles = new THREE.Points(pGeo, this.weatherParticleMat);
    this.scene.add(this.weatherParticles);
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
    const angle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sunAzim = Math.cos(angle);

    const targetStorm = this.weather === 'storm' ? 1 : 0;
    const targetMist = this.weather === 'mist' ? 1 : 0;
    this.stormFactor = THREE.MathUtils.lerp(this.stormFactor, targetStorm, Math.min(1, dt * 1.2));
    this.mistFactor = THREE.MathUtils.lerp(this.mistFactor, targetMist, Math.min(1, dt * 1.2));

    const sunDir = new THREE.Vector3(sunAzim * 0.76, sunElev, -0.64).normalize();
    const isNight = sunElev < 0.02;
    const nightFactor = THREE.MathUtils.clamp((-sunElev + 0.08) / 0.25, 0, 1);
    const duskFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.06) / 0.26, 0, 1);

    const activeDir = isNight ? sunDir.clone().negate() : sunDir;
    this.sunLight.position.copy(playerPos).addScaledVector(activeDir, 95);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();

    // Natural Film-Grade Nordic Sky Palettes
    const dayTop = new THREE.Color(0x1b3c68);
    const dayHor = new THREE.Color(0xb6c8d8);
    const duskTop = new THREE.Color(0x23203d);
    const duskHor = new THREE.Color(0xd88252);
    const nightTop = new THREE.Color(0x050812);
    const nightHor = new THREE.Color(0x111a2c);
    const stormTop = new THREE.Color(0x111722);
    const stormHor = new THREE.Color(0x364252);

    const topCol = dayTop.clone().lerp(duskTop, duskFactor * 0.85).lerp(nightTop, nightFactor).lerp(stormTop, this.stormFactor * 0.85);
    const horCol = dayHor.clone().lerp(duskHor, duskFactor * 0.90).lerp(nightHor, nightFactor).lerp(stormHor, this.stormFactor * 0.82);
    const sunCol = new THREE.Color(0xfff1d4).lerp(new THREE.Color(0xff944d), duskFactor);

    if (this.stormFactor > 0.35) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 8.5;
        this.lightningFlash = 1.0;
        if (onThunder) onThunder();
      }
    }
    if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.6);
    this.lightningLight.intensity = this.lightningFlash * 9.0;
    if (this.lightningFlash > 0.1) {
      topCol.lerp(new THREE.Color(0xa6ceff), this.lightningFlash * 0.45);
      horCol.lerp(new THREE.Color(0xdcf0ff), this.lightningFlash * 0.45);
    }

    this.sky.position.copy(playerPos);
    this.sky.material.uniforms.uSunDir.value.copy(sunDir);
    this.sky.material.uniforms.uTopColor.value.copy(topCol);
    this.sky.material.uniforms.uHorizonColor.value.copy(horCol);
    this.sky.material.uniforms.uSunColor.value.copy(sunCol);
    this.sky.material.uniforms.uNightFactor.value = nightFactor;
    this.sky.material.uniforms.uStormFactor.value = this.stormFactor;
    this.sky.material.uniforms.uTime.value = elapsed;

    this.godRayMat.opacity = Math.max(0, (1 - nightFactor) * (1 - this.stormFactor * 0.92) * (0.022 + duskFactor * 0.028));
    this.godRayMat.color.copy(sunCol);
    this.godRayGroup.position.copy(playerPos);
    this.godRayGroup.rotation.y = Math.atan2(sunDir.x, -sunDir.z) * 0.55;

    const posAttr = this.weatherParticles.geometry.attributes.position;
    const fallSpd = this.stormFactor > 0.4 ? 28.0 : 1.6;
    const windX = this.stormFactor > 0.4 ? 6.0 : 0.6;
    this.weatherParticles.position.set(playerPos.x, playerPos.y - 6, playerPos.z);
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) - fallSpd * dt;
      let x = posAttr.getX(i) + (windX + Math.sin(elapsed + i) * 0.3) * dt;
      if (y < 0) y += 34;
      if (x > 38) x -= 76;
      posAttr.setXYZ(i, x, y, posAttr.getZ(i));
    }
    posAttr.needsUpdate = true;
    this.weatherParticleMat.opacity = 0.025 + this.mistFactor * 0.12 + this.stormFactor * 0.24;
    this.weatherParticleMat.color.setHex(this.weather === 'storm' ? 0x9bb8ce : this.weather === 'mist' ? 0xc7d3d6 : 0xe1e8d7);

    const weatherDim = 1 - this.stormFactor * 0.5 - this.mistFactor * 0.16;
    if (isNight) {
      this.sunLight.color.setHex(0x88a8e6);
      this.sunLight.intensity = (0.62 + (1 - nightFactor) * 0.35) * weatherDim;
      this.hemiLight.color.setHex(0x26395c);
      this.hemiLight.groundColor.setHex(0x0f131a);
      this.hemiLight.intensity = 0.52;
      this.scene.fog.color.copy(nightHor);
      this.scene.fog.density = 0.0046 + this.mistFactor * 0.0045 + this.stormFactor * 0.0038;
    } else {
      this.sunLight.color.copy(sunCol);
      this.sunLight.intensity = (1.85 + Math.max(0, sunElev) * 1.55) * weatherDim;
      this.hemiLight.color.copy(horCol);
      this.hemiLight.groundColor.setHex(0x313c28).lerp(new THREE.Color(0x423123), duskFactor * 0.45);
      this.hemiLight.intensity = (0.65 + Math.max(0, sunElev) * 0.22) * (1 - this.stormFactor * 0.22);
      this.scene.fog.color.copy(horCol);
      this.scene.fog.density = 0.0029 + duskFactor * 0.0009 + this.mistFactor * 0.0052 + this.stormFactor * 0.0042;
    }

    // Update cinematic post-process sun glare & time uniforms
    if (this.cinematicPass) {
      this.cinematicPass.uniforms.uTime.value = elapsed;
      const sunWorld = playerPos.clone().addScaledVector(sunDir, 260);
      const sunProj = sunWorld.project(this.camera);
      const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const facingSun = THREE.MathUtils.clamp((camFwd.dot(sunDir) - 0.25) / 0.75, 0, 1);
      const sunVis = facingSun * (1 - nightFactor) * (1 - this.stormFactor * 0.9) * THREE.MathUtils.clamp(sunElev * 4, 0, 1);
      this.cinematicPass.uniforms.uSunScreenPos.value.set(sunProj.x * 0.5 + 0.5, sunProj.y * 0.5 + 0.5);
      this.cinematicPass.uniforms.uSunVisibility.value = sunVis;
    }

    return { nightFactor, duskFactor, sunElev, stormFactor: this.stormFactor, weather: this.weather };
  }

  setChromaticPunch(amount) {
    if (this.cinematicPass) {
      this.cinematicPass.uniforms.uChromatic.value = 0.0007 + amount * 0.009;
    }
  }

  render() {
    this.composer.render();
  }
}
