/**
 * Cinematic post-processing for the universe: controlled bloom, then tone mapping and
 * colour space (OutputPass). Loaded lazily, only on tiers that use it.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function createPost(renderer, scene, camera, { strength = 0.75, radius = 0.55, threshold = 0.82, samples = 0 } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  // a multisampled target keeps edges anti-aliased under the bloom pass
  const rt = new THREE.WebGLRenderTarget(size.x * pr, size.y * pr, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    bloom,
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); },
    render() { composer.render(); },
    dispose() { composer.dispose(); bloom.dispose(); },
  };
}
