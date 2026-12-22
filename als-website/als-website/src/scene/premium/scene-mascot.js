/**
 * The Golden Quill mascot inside the 3D scene (the same GLB, unchanged), for the moments when it
 * flies into a learning planet: unlike the page overlay it is lit by the planet's light, it casts a
 * shadow and the planet's shells and buildings hide it when it passes behind them.
 *
 * update(dt, { show, pos, scale, toCam }) - pos in the parent's space; the attitude follows the
 * velocity: upright hover when slow, head-first flight (belly down, turned a little to the viewer) when fast.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const URL = '/models/als-hero.glb?v=5';
const UP = new THREE.Vector3(0, 1, 0);

export function createSceneMascot() {
  const group = new THREE.Group();
  group.visible = false;
  const pivot = new THREE.Group();
  group.add(pivot);
  let mixer = null, actions = null, mats = [], ready = false;
  const draco = new DRACOLoader().setDecoderPath('/draco/');
  new GLTFLoader().setDRACOLoader(draco).loadAsync(URL).then((gltf) => {
    draco.dispose();
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const unit = 1 / size.y; // one unit tall, centred
    model.scale.setScalar(unit);
    model.position.copy(centre).multiplyScalar(-unit);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = true;
      o.material = o.material.clone();
      o.material.transparent = true;
      mats.push(o.material);
    });
    pivot.add(model);
    mixer = new THREE.AnimationMixer(model);
    actions = {};
    for (const c of gltf.animations) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); actions[c.name] = a; }
    ready = !!(actions.Flight && actions.Hover);
  }).catch((e) => { console.warn('[ALS] in-scene mascot unavailable', e && e.message); });

  const last = new THREE.Vector3(), vel = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), tmp = new THREE.Vector3();
  let has = false, fly = 0;
  return {
    group,
    get ready() { return ready; },
    update(dt, { show, pos, scale = 1, toCam, opacity = 1 }) {
      group.visible = ready && show && opacity > 0.01;
      if (!group.visible) { has = false; return; }
      if (has && dt > 0) { tmp.copy(pos).sub(last).divideScalar(dt); vel.lerp(tmp, Math.min(1, dt * 6)); }
      last.copy(pos); has = true;
      group.position.copy(pos);
      group.scale.setScalar(scale);
      // flight blend from the speed relative to its size
      const sp = vel.length() / Math.max(1e-3, scale);
      fly += (THREE.MathUtils.smoothstep(sp, 0.6, 2.4) - fly) * Math.min(1, dt * 4);
      const dir = vel.lengthSq() > 1e-8 ? tmp.copy(vel).normalize() : tmp.copy(toCam).cross(UP).normalize();
      Y.copy(UP).lerp(dir, fly).normalize();
      // belly down and a little towards the viewer in flight; facing the viewer while hovering
      Z.copy(toCam).multiplyScalar(0.75).addScaledVector(UP, -fly * 0.9).addScaledVector(dir, (1 - fly) * 0.3);
      Z.addScaledVector(Y, -Z.dot(Y)).normalize();
      X.crossVectors(Y, Z).normalize();
      m.makeBasis(X, Y, Z);
      q.setFromRotationMatrix(m);
      pivot.quaternion.slerp(q, Math.min(1, dt * 5));
      if (mixer) {
        actions.Flight.setEffectiveWeight(fly);
        actions.Hover.setEffectiveWeight(1 - fly);
        mixer.update(dt);
      }
      for (const mt of mats) { mt.opacity = opacity; mt.depthWrite = opacity > 0.98; }
    },
  };
}
