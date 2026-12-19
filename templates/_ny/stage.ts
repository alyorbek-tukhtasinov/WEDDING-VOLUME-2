// Renderer: WebGPU bo'lsa — WebGPU, aks holda WebGL2. Bu fayl three.js bilan birga alohida bo'lakda yuklanadi.
import * as THREE from 'three/webgpu';
import { type Tier, pickTier, TIER_DPR, forceWebGL } from './core';

/* ------------------------------------ Renderer ------------------------------------ */
export interface Stage {
  renderer: THREE.WebGPURenderer;
  backend: 'webgpu' | 'webgl2';
  tier: Tier;
}

/** WebGPU bo'lsa — WebGPU, aks holda WebGL2 (three.js o'zi o'tadi). Ikkalasi ham bo'lmasa — xato. */
export async function createStage(canvas: HTMLCanvasElement): Promise<Stage> {
  const hasGPU = typeof navigator === 'object' && 'gpu' in navigator && !forceWebGL;
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: !hasGPU, powerPreference: 'high-performance' });
  await renderer.init();
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
  const tier = pickTier(backend === 'webgpu');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIER_DPR[tier]));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return { renderer, backend, tier };
}

