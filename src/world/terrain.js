import * as THREE from 'three';

export const WORLD_RADIUS = 135;
export const WATER_LEVEL = -1.6;

// Key Landmarks / Points of Interest across The Mithril Vale
export const LANDMARKS = [
  { id: 'camp', name: "Wayfarer's Camp", x: 0, z: 48, radius: 14, icon: '⛺', discovered: true },
  { id: 'lake', name: 'Mirror-Mere Lake', x: 0, z: 12, radius: 22, icon: '〰', discovered: false },
  { id: 'ruins', name: 'Elven Barrow Ruins', x: -52, z: -8, radius: 20, icon: '🏛', discovered: false },
  { id: 'outpost', name: 'Orc Raider Outpost', x: 56, z: 8, radius: 20, icon: '⚔', discovered: false },
  { id: 'waystones', name: 'Waystone Circle', x: -34, z: -56, radius: 18, icon: '✦', discovered: false },
  { id: 'watchtower', name: 'Watchtower of Caras-Vael', x: 0, z: -72, radius: 22, icon: '♜', discovered: false },
];

// Deterministic smooth 2D noise for terrain sculpting
function hash(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.48;
  }
  return value;
}

function smoothPlateau(dx, dz, innerR, outerR, targetH, currentH) {
  const dist = Math.hypot(dx, dz);
  if (dist >= outerR) return currentH;
  const t = THREE.MathUtils.clamp((dist - innerR) / (outerR - innerR), 0, 1);
  const s = t * t * (3 - 2 * t);
  return THREE.MathUtils.lerp(targetH, currentH, s);
}

// Continuous terrain height query shared by terrain mesh, structures, player & AI
export function getTerrainHeight(x, z) {
  const distCenter = Math.hypot(x, z);

  // Rolling highland hills
  let h = fbm(x * 0.014, z * 0.014, 4) * 7.5 + fbm(x * 0.045, z * 0.045, 2) * 1.3;

  // Dramatic Tolkien "Misty Mountains" ring enclosing the valley
  if (distCenter > 88) {
    const rimT = THREE.MathUtils.clamp((distCenter - 88) / 85, 0, 1);
    const ridge = Math.abs(fbm(x * 0.022 + 3.1, z * 0.022 - 1.7, 4));
    h += Math.pow(rimT, 1.7) * (54 + ridge * 38);
  }

  // Sculpt Mirror-Mere Lake basin near center (0, 12)
  const lakeDist = Math.hypot((x - 0) * 0.9, (z - 12) * 1.15);
  if (lakeDist < 30) {
    const lt = THREE.MathUtils.clamp(lakeDist / 30, 0, 1);
    const basin = (1 - lt * lt * (3 - 2 * lt)) * 5.8;
    h -= basin;
  }

  // Gentle river gully flowing south-east from the lake
  const riverX = 14 + Math.sin(z * 0.06) * 8;
  if (z > 14 && z < 80) {
    const rd = Math.abs(x - riverX);
    if (rd < 9) {
      const rt = rd / 9;
      h -= (1 - rt * rt) * 2.5;
    }
  }

  // Flatten & elevate hero landmark plateaus cleanly
  h = smoothPlateau(x - 0, z - 48, 7, 17, 2.2, h);      // Wayfarer's Camp
  h = smoothPlateau(x + 52, z + 8, 10, 22, 3.8, h);     // Elven Barrow Ruins
  h = smoothPlateau(x - 56, z - 8, 10, 22, 3.2, h);     // Orc Raider Outpost
  h = smoothPlateau(x + 34, z + 56, 9, 20, 6.2, h);     // Waystone Circle
  h = smoothPlateau(x - 0, z + 72, 11, 26, 11.5, h);    // Watchtower Crag (Caras-Vael)

  return h;
}

export function getSurfaceType(x, z) {
  const h = getTerrainHeight(x, z);
  if (h < WATER_LEVEL + 0.35) return 'water';
  if (h > 22) return 'snow';
  // Check near stone ruins / watchtower
  if (Math.hypot(x + 52, z + 8) < 13 || Math.hypot(x, z + 72) < 14 || Math.hypot(x + 34, z + 56) < 11) {
    return 'stone';
  }
  return 'grass';
}

export function buildTerrain(engine) {
  const size = 380;
  const segs = 190;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const colSand = new THREE.Color(0x6e6a56);
  const colGrass = new THREE.Color(0x3f5e35);
  const colHeather = new THREE.Color(0x5a6337);
  const colRock = new THREE.Color(0x4e5259);
  const colSnow = new THREE.Color(0xdbe5f0);
  const colPath = new THREE.Color(0x6c614c);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - norm.getY(i); // 0 flat, 1 vertical cliff
    const n = noise2D(x * 0.08, z * 0.08);

    // Base biome color by elevation & slope
    if (y < WATER_LEVEL + 0.65) {
      tmp.copy(colSand);
    } else if (y > 24 + n * 5) {
      tmp.copy(colSnow).lerp(colRock, THREE.MathUtils.clamp(slope * 2.2, 0, 0.85));
    } else if (slope > 0.22 || y > 15) {
      const rockMix = THREE.MathUtils.clamp((slope - 0.16) * 4.5 + (y - 13) * 0.08, 0, 1);
      tmp.copy(colGrass).lerp(colRock, rockMix);
      if (y > 19) tmp.lerp(colSnow, THREE.MathUtils.clamp((y - 19) / 7, 0, 0.7));
    } else {
      tmp.copy(colGrass).lerp(colHeather, n * 0.65);
    }

    // Subtle dirt road winding from Wayfarer's Camp around lake toward Ruins & Watchtower
    const roadDistW = Math.abs(x + Math.sin((z - 20) * 0.04) * 18 + 20);
    if (z < 46 && z > -64 && roadDistW < 2.6 && y > WATER_LEVEL + 0.5) {
      tmp.lerp(colPath, (1 - roadDistW / 2.6) * 0.55);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: engine.textures.grass.map,
    normalMap: engine.textures.grass.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: engine.textures.grass.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  engine.scene.add(terrainMesh);

  // Shimmering Animated Water Shader for Mirror-Mere Lake & Stream
  const waterGeo = new THREE.PlaneGeometry(170, 170, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.6, -0.6).normalize() },
      uSkyColor: { value: new THREE.Color(0x9bc0e0) },
      uDeepColor: { value: new THREE.Color(0x0f2d42) },
      uShallowColor: { value: new THREE.Color(0x2d697a) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.35 + uTime * 1.4) * 0.07 + cos(p.z * 0.42 + uTime * 1.1) * 0.06;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Multi-directional organic water ripple normal (avoids regular banding)
        vec2 p = vWorldPos.xz;
        float w1 = sin(dot(p, vec2(0.72, 0.54)) + uTime * 1.45);
        float w2 = cos(dot(p, vec2(-0.58, 0.83)) - uTime * 1.18);
        float w3 = sin(dot(p, vec2(1.42, -0.95)) + uTime * 2.1);
        float w4 = cos(dot(p, vec2(-1.65, -1.25)) + uTime * 1.75);
        float nx = (w1 * 0.042 + w3 * 0.028 + w4 * 0.018);
        float nz = (w2 * 0.042 - w3 * 0.022 + w4 * 0.024);
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, N), 0.0), 3.6);
        vec3 waterCol = mix(uDeepColor, uShallowColor, 0.42 + (w1 + w2) * 0.08);
        waterCol = mix(waterCol, uSkyColor * 0.92, clamp(fresnel * 0.78, 0.08, 0.78));

        // Crisp sun specular glints
        vec3 H = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(N, H), 0.0), 190.0);
        waterCol += vec3(1.0, 0.95, 0.82) * spec * 1.5;

        gl_FragColor = vec4(waterCol, 0.86);
      }
    `
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(6, WATER_LEVEL, 20);
  engine.scene.add(waterMesh);

  return {
    terrainMesh,
    waterMesh,
    updateWater(elapsed, sunDir, skyHorizonColor) {
      waterMat.uniforms.uTime.value = elapsed;
      waterMat.uniforms.uSunDir.value.copy(sunDir);
      waterMat.uniforms.uSkyColor.value.copy(skyHorizonColor);
    },
  };
}
