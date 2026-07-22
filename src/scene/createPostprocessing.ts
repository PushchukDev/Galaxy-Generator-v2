import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Vector2 } from 'three';
import type { GalaxyParams } from '../galaxy/types';

export interface PostprocessingHandle {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  setSize: (width: number, height: number) => void;
  updateFromParams: (params: GalaxyParams) => void;
  render: () => void;
}

export function createPostprocessing(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  params: GalaxyParams,
): PostprocessingHandle {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new Vector2(window.innerWidth, window.innerHeight),
    params.bloomStrength,
    params.bloomRadius,
    params.bloomThreshold,
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return {
    composer,
    bloomPass,
    setSize(width: number, height: number) {
      composer.setSize(width, height);
      bloomPass.resolution.set(width, height);
    },
    updateFromParams(next: GalaxyParams) {
      bloomPass.strength = next.bloomStrength;
      bloomPass.radius = next.bloomRadius;
      bloomPass.threshold = next.bloomThreshold;
    },
    render() {
      composer.render();
    },
  };
}
