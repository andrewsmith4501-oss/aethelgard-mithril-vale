import * as THREE from 'three';

export const WORLD_RADIUS = 135;
export const WATER_LEVEL = -1.6;

export const LANDMARKS = [
  { id: 'camp', name: "Wayfarer's Camp", x: 0, z: 48, radius: 14, icon: '⛺', discovered: true },
  { id: 'lake', name: 'Mirror-Mere Lake', x: 0, z: 12, radius: 22, icon: '〰', discovered: false },
  { id: 'ruins', name: 'Elven Barrow Ruins', x: -52, z: -8, radius: 20, icon: '🏛', discovered: false },
  { id: 'outpost', name: 'Orc Raider Outpost', x: 56, z: 8, radius: 20, icon: '⚔', discovered: false },
  { id: 'waystones', name: 'Waystone Circle', x: -34, z: -56, radius: 18, icon: '✦', discovered: false },
  { id: 'watchtower', name: 'Watchtower of Caras-Vael', x: 0, z: -72, radius: 22, icon: '♜', discovered: false },
  { id: 'khazad', name: 'Mines of Khazad-Vael', x: 34, z: -42, radius: 16, icon: '⛏', discovered: false },
];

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

// Ridged multifractal noise for sharp, jagged, realistic Tolkien alpine peaks
function ridgedFbm(x, z, octaves = 4) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    n = n * n * weight;
    weight = THREE.MathUtils.clamp(n * 1.8, 0.2, 1.0);
    sum += n * amp;
    freq *= 2.12;
    amp *= 0.48;
  }
  return sum;
}

function smoothPlateau(dx, dz, innerR, outerR, targetH, currentH) {
  const dist = Math.hypot(dx, dz);
  if (dist >= outerR) return currentH;
  const t = THREE.MathUtils.clamp((dist - innerR) / (outerR - innerR), 0, 1);
  const s = t * t * (3 - 2 * t);
  return THREE.MathUtils.lerp(targetH, currentH, s);
}

export function getTerrainHeight(x, z) {
  const distCenter = Math.hypot(x, z);

  // Rolling highland meadows with subtle natural micro-undulation
  let h = fbm(x * 0.014, z * 0.014, 4) * 7.2 + fbm(x * 0.055, z * 0.055, 2) * 1.15;

  // Dramatic craggy ridged Misty Mountains ring
  if (distCenter > 84) {
    const rimT = THREE.MathUtils.clamp((distCenter - 84) / 86, 0, 1);
    const crags = ridgedFbm(x * 0.019 + 2.4, z * 0.019 - 1.3, 4);
    h += Math.pow(rimT, 1.55) * (36 + crags * 66);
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

  // Landmark plateaus
  h = smoothPlateau(x - 0, z - 48, 7, 17, 2.2, h);
  h = smoothPlateau(x + 52, z + 8, 10, 22, 3.8, h);
  h = smoothPlateau(x - 56, z - 8, 10, 22, 3.2, h);
  h = smoothPlateau(x + 34, z + 56, 9, 20, 6.2, h);
  h = smoothPlateau(x - 0, z + 72, 11, 26, 11.5, h);

  return h;
}

export function getSurfaceType(x, z) {
  const h = getTerrainHeight(x, z);
  if (h < WATER_LEVEL + 0.35) return 'water';
  if (h > 22) return 'snow';
  if (Math.hypot(x + 52, z + 8) < 13 || Math.hypot(x, z + 72) < 14 || Math.hypot(x + 34, z + 56) < 11) {
    return 'stone';
  }
  return 'grass';
}

export function buildTerrain(engine) {
  const size = 390;
  const segs = 220; // Higher mesh resolution for crisp alpine ridges
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const colWetShore = new THREE.Color(0x3f3c33);
  const colGrass = new THREE.Color(0x526341);
  const colHeather = new THREE.Color(0x635d3f);
  const colRock = new THREE.Color(0x5a5f66);
  const colSnow = new THREE.Color(0xdce4ee);
  const colPath = new THREE.Color(0x625642);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getTerrainHeight(x, z));
  }
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const slope = 1 - norm.getY(i);
    const n = noise2D(x * 0.08, z * 0.08);

    if (y < WATER_LEVEL + 0.55) {
      tmp.copy(colWetShore);
    } else if (y > 23 + n * 5) {
      // Realistic snow-capped peaks with exposed granite on steep cliff faces!
      const cliffRock = THREE.MathUtils.clamp(slope * 2.8, 0, 0.92);
      tmp.copy(colSnow).lerp(colRock, cliffRock);
    } else if (slope > 0.18 || y > 14) {
      const rockMix = THREE.MathUtils.clamp((slope - 0.12) * 4.8 + (y - 13) * 0.07, 0, 1);
      tmp.copy(colGrass).lerp(colRock, rockMix);
      if (y > 18 && slope < 0.35) tmp.lerp(colSnow, THREE.MathUtils.clamp((y - 18) / 7, 0, 0.8));
    } else {
      tmp.copy(colGrass).lerp(colHeather, n * 0.7);
    }

    // Subtle dirt path winding through the valley
    const roadDistW = Math.abs(x + Math.sin((z - 20) * 0.04) * 18 + 20);
    if (z < 46 && z > -64 && roadDistW < 2.6 && y > WATER_LEVEL + 0.5) {
      tmp.lerp(colPath, (1 - roadDistW / 2.6) * 0.58);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Multi-Biome PBR Splatting Terrain Material (blends grass, cliff granite & snow textures in world space!)
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: engine.textures.grass.map,
    normalMap: engine.textures.grass.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: engine.textures.grass.roughnessMap,
    roughness: 0.92,
    metalness: 0.03,
  });

  terrainMat.onBeforeCompile = shader => {
    shader.uniforms.uRockMap = { value: engine.textures.rock.map };
    shader.uniforms.uSnowMap = { value: engine.textures.snow.map };
    shader.uniforms.uWaterLevel = { value: WATER_LEVEL };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uRockMap;\nuniform sampler2D uSnowMap;\nuniform float uWaterLevel;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;'
      )
      .replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        // Macro world-space variation to completely eliminate visible tiling
        float macroVar = 0.86 + 0.28 * sin(vWorldPos.x * 0.045 + cos(vWorldPos.z * 0.038) * 2.0);
        vec2 rockUv = vWorldPos.xz * 0.085 + vec2(vWorldPos.y * 0.075, 0.0);
        vec3 rockTex = texture2D(uRockMap, rockUv).rgb;
        // Geological horizontal strata bands on steep mountain rock
        float strata = 0.84 + 0.24 * sin(vWorldPos.y * 1.35 + vWorldPos.x * 0.08);
        rockTex *= strata;
        vec3 snowTex = texture2D(uSnowMap, vWorldPos.xz * 0.055).rgb;
        float slopeAmt = smoothstep(0.14, 0.42, 1.0 - vWorldNorm.y);
        float heightRock = smoothstep(13.0, 24.0, vWorldPos.y);
        float rockMask = clamp(max(slopeAmt, heightRock * 0.72), 0.0, 1.0);
        float snowMask = smoothstep(19.5, 27.5, vWorldPos.y) * (1.0 - smoothstep(0.30, 0.58, 1.0 - vWorldNorm.y));
        diffuseColor.rgb *= macroVar;
        diffuseColor.rgb = mix(diffuseColor.rgb, rockTex * 1.12, rockMask * 0.88);
        diffuseColor.rgb = mix(diffuseColor.rgb, snowTex * 1.12, snowMask * 0.94);
        // Darken wet lakeside rocks/pebbles near Mirror-Mere shoreline
        float wetMask = 1.0 - smoothstep(uWaterLevel, uWaterLevel + 0.95, vWorldPos.y);
        diffuseColor.rgb *= mix(1.0, 0.58, wetMask);
        `
      );
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  engine.scene.add(terrainMesh);

  // Photorealistic Mirror-Mere Glacial Alpine Water Shader with Shoreline Depth Foam
  const waterGeo = new THREE.PlaneGeometry(170, 170, 84, 84);
  waterGeo.rotateX(-Math.PI / 2);
  // Precompute exact terrain depth beneath every water vertex for realistic lapping shoreline foam!
  const wPos = waterGeo.attributes.position;
  const depths = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i) + 6;
    const wz = wPos.getZ(i) + 20;
    depths[i] = Math.max(0, WATER_LEVEL - getTerrainHeight(wx, wz));
  }
  waterGeo.setAttribute('aDepth', new THREE.BufferAttribute(depths, 1));

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.6, -0.6).normalize() },
      uSkyColor: { value: new THREE.Color(0x9cb4c8) },
      uDeepColor: { value: new THREE.Color(0x091b26) },
      uShallowColor: { value: new THREE.Color(0x1f4952) },
    },
    vertexShader: `
      uniform float uTime;
      attribute float aDepth;
      varying vec3 vWorldPos;
      varying float vDepth;
      void main() {
        vec3 p = position;
        float w = sin(dot(p.xz, vec2(0.35, 0.22)) + uTime * 1.3) * 0.045
                + cos(dot(p.xz, vec2(-0.28, 0.41)) - uTime * 1.05) * 0.035;
        p.y += w * clamp(aDepth * 1.5, 0.15, 1.0);
        vDepth = aDepth;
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
      varying float vDepth;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec2 p = vWorldPos.xz;

        float n1 = noise(p * 0.42 + vec2(uTime * 0.35, -uTime * 0.22));
        float n2 = noise(p * 1.15 - vec2(uTime * 0.52, uTime * 0.41));
        float n3 = noise(p * 2.8 + vec2(-uTime * 0.75, uTime * 0.6));
        float eps = 0.25;
        float nx = (noise((p + vec2(eps, 0.0)) * 0.9 + uTime * 0.35) - noise((p - vec2(eps, 0.0)) * 0.9 + uTime * 0.35)) * 0.28 + (n3 - 0.5) * 0.07;
        float nz = (noise((p + vec2(0.0, eps)) * 0.9 - uTime * 0.31) - noise((p - vec2(0.0, eps)) * 0.9 - uTime * 0.31)) * 0.28 + (n2 - 0.5) * 0.07;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float cosTheta = max(dot(viewDir, N), 0.0);
        float fresnel = 0.04 + 0.96 * pow(1.0 - cosTheta, 4.2);

        float shallowMix = clamp(1.0 - vDepth * 0.38, 0.0, 1.0);
        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(0.24 + shallowMix * 0.55 + n1 * 0.22, 0.0, 1.0));
        // Keep the stylized sky reflection from bleaching the whole lake to gray
        // at grazing angles; retain a readable blue glacial-water base.
        vec3 reflectCol = mix(uSkyColor * 0.24, uSkyColor * 0.58, clamp(n1 * 0.5 + 0.4, 0.0, 1.0));
        waterCol = mix(waterCol, reflectCol, clamp(fresnel * 0.62, 0.03, 0.56));

        // Animated lapping shoreline foam where lake meets shore
        float foamWave = sin(vDepth * 14.0 - uTime * 2.6 + n2 * 4.0) * 0.5 + 0.5;
        float shoreFoam = (1.0 - smoothstep(0.0, 0.62, vDepth)) * smoothstep(0.35, 0.78, foamWave * (0.65 + n2 * 0.55));
        waterCol = mix(waterCol, vec3(0.84, 0.90, 0.94), shoreFoam * 0.62);

        // Crisp photographic sun specular sparkles
        vec3 H = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(N, H), 0.0), 260.0) * 2.5 + pow(max(dot(N, H), 0.0), 42.0) * 0.18;
        waterCol += vec3(1.0, 0.94, 0.80) * spec;

        // The lake mesh is intentionally oversized so the shoreline can follow the
        // basin. Hide every fragment over dry land instead of leaving a faint,
        // rectangular water sheet over the surrounding terrain.
        if (vDepth < 0.06) discard;
        float waterCoverage = smoothstep(0.06, 0.72, vDepth);
        float edgeAlpha = waterCoverage * (0.90 + shoreFoam * 0.22);
        gl_FragColor = vec4(waterCol, clamp(edgeAlpha, 0.0, 0.93));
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

