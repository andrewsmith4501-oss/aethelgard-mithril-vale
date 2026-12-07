import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * Skeletal 3D glTF / GLB Model Loader & AnimationMixer Manager
 * Drop any rigged .glb file into web-prototype/assets/models/ (e.g. elder_dragon.glb,
 * orc_warrior.glb, alden_ranger.glb, warhorse.glb, balrog_boss.glb) and this manager
 * automatically loads, clones with skeleton preservation, and plays its animations!
 * Gracefully falls back to Aethelgard's sculpted procedural rigs when custom .glb files aren't placed yet.
 */
export class GLTFModelManager {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.mixers = [];
    this._manifestPromise = fetch('./assets/models/manifest.json')
      .then(r => (r.ok ? r.json() : { models: {} }))
      .catch(() => ({ models: {} }));
  }

  async tryLoadModel(key, url) {
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const manifest = await this._manifestPromise;
      const fileName = url.split('/').pop();
      if (!manifest?.models?.[key] && !manifest?.models?.[fileName]) {
        this.cache.set(key, null);
        return null;
      }
      const gltf = await this.loader.loadAsync(url);
      gltf.scene.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      this.cache.set(key, gltf);
      return gltf;
    } catch (_) {
      this.cache.set(key, null);
      return null;
    }
  }

  // Instantiate a skeletal clone + AnimationMixer controller for an entity
  spawnRiggedInstance(gltf, scale = 1.0) {
    if (!gltf) return null;
    const clone = SkeletonUtils.clone(gltf.scene);
    clone.scale.setScalar(scale);

    const mixer = new THREE.AnimationMixer(clone);
    const actions = {};
    for (const clip of gltf.animations || []) {
      actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
    }
    const firstClip = Object.values(actions)[0];
    if (firstClip) firstClip.play();

    this.mixers.push(mixer);
    return {
      root: clone,
      mixer,
      actions,
      play(nameHint) {
        const key = Object.keys(actions).find(k => k.includes(nameHint));
        if (!key) return;
        Object.values(actions).forEach(a => { if (a !== actions[key]) a.fadeOut(0.18); });
        actions[key].reset().fadeIn(0.18).play();
      },
    };
  }

  async attachOptionalGLTF(targetGroup, key, fileName, scale = 1.0, yOffset = 0) {
    const gltf = await this.tryLoadModel(key, `./assets/models/${fileName}`);
    if (!gltf) return null;
    const inst = this.spawnRiggedInstance(gltf, scale);
    if (!inst) return null;
    // Hide procedural placeholder children and mount the skeletal glTF mesh cleanly
    targetGroup.children.forEach(c => { if (!c.isLight) c.visible = false; });
    inst.root.position.y = yOffset;
    targetGroup.add(inst.root);
    return inst;
  }

  update(dt) {
    for (const m of this.mixers) m.update(dt);
  }
}
