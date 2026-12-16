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
    this.pendingLoads = new Map();
    this.mixers = [];
    this._manifestPromise = fetch('./assets/models/manifest.json')
      .then(r => (r.ok ? r.json() : { models: {} }))
      .catch(() => ({ models: {} }));
  }

  async tryLoadModel(key, url) {
    if (this.cache.has(key)) return this.cache.get(key);
    if (this.pendingLoads.has(key)) return this.pendingLoads.get(key);
    const load = (async () => {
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
    })();
    this.pendingLoads.set(key, load);
    try {
      return await load;
    } finally {
      this.pendingLoads.delete(key);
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
      current: firstClip ? Object.keys(actions)[0] : null,
      play(nameHint, once = false) {
        const hints = Array.isArray(nameHint) ? nameHint : [nameHint];
        const key = Object.keys(actions).find(k => hints.some(h => k.includes(h)));
        if (!key || key === this.current) return;
        Object.values(actions).forEach(a => { if (a !== actions[key]) a.fadeOut(0.18); });
        actions[key].setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        actions[key].clampWhenFinished = once;
        actions[key].reset().fadeIn(0.18).play();
        this.current = key;
      },
    };
  }

  async attachOptionalGLTF(targetGroup, key, fileName, scale = 1.0, yOffset = 0) {
    const gltf = await this.tryLoadModel(key, `./assets/models/${fileName}`);
    if (!gltf) return null;
    const inst = this.spawnRiggedInstance(gltf, scale);
    if (!inst) return null;
    // Hide procedural placeholder children and mount the skeletal glTF mesh cleanly
    targetGroup.children.forEach(c => {
      if (!c.isLight && !c.userData.keepWhenGLTF) c.visible = false;
    });
    inst.root.position.y = yOffset;
    targetGroup.add(inst.root);
    targetGroup.userData.gltfInstance = inst;
    const faceOverlay = targetGroup.children.find(c => c.userData.faceOverlay);
    if (faceOverlay) {
      let head = null;
      inst.root.traverse(obj => {
        if (!head && obj.name.toLowerCase() === 'head') head = obj;
      });
      if (head) {
        targetGroup.updateMatrixWorld(true);
        const headPosition = head.getWorldPosition(new THREE.Vector3());
        const headRotation = head.getWorldQuaternion(new THREE.Quaternion());
        const faceOffset = new THREE.Vector3(0, 0, 0.1).applyQuaternion(headRotation);
        faceOverlay.position.copy(targetGroup.worldToLocal(headPosition.add(faceOffset)));
        const parentRotation = targetGroup.getWorldQuaternion(new THREE.Quaternion());
        faceOverlay.quaternion.copy(parentRotation.invert().multiply(headRotation));
      }
    }
    return inst;
  }

  update(dt) {
    for (const m of this.mixers) m.update(dt);
  }
}

