import * as THREE from 'three';
import { type GalaxyParams, isGalaxyType } from '../galaxy/types';
import { getDefaultPreset } from '../galaxy/presets';
import {
  generateGalaxy,
  type GalaxyHandle,
} from '../galaxy/generateGalaxy';
import { createRenderer } from '../scene/createRenderer';
import { createCamera } from '../scene/createCamera';
import { createControls } from '../scene/createControls';
import { frameGalaxy } from '../scene/frameGalaxy';
import { createNebula, type NebulaHandle } from '../scene/createNebula';
import {
  createPostprocessing,
  type PostprocessingHandle,
} from '../scene/createPostprocessing';
import { createStudioPanel } from '../ui/createStudioPanel';
import {
  defaultCountForTier,
  detectPerformanceTier,
} from '../utils/performance';
import { readParamsFromUrl, writeParamsToUrl } from '../utils/urlState';
import {
  applyViewLayoutCss,
  measureViewLayout,
} from '../utils/viewportLayout';

function resolveInitialParams(): GalaxyParams {
  const urlPartial = readParamsFromUrl();
  const type =
    urlPartial.galaxyType && isGalaxyType(urlPartial.galaxyType)
      ? urlPartial.galaxyType
      : 'custom';

  const tier = detectPerformanceTier();
  const base = { ...getDefaultPreset(type).params };

  // Device tier only overrides count when URL didn't specify it
  if (urlPartial.count === undefined) {
    base.count = defaultCountForTier(tier);
  }

  return { ...base, ...urlPartial, galaxyType: type };
}

export function createApp(canvas: HTMLCanvasElement): void {
  const params = resolveInitialParams();

  const scene = new THREE.Scene();
  let layout = applyViewLayoutCss(measureViewLayout());
  const sizes = { width: layout.width, height: layout.height };
  const camera = createCamera(sizes.width / sizes.height);
  scene.add(camera);

  const controls = createControls(camera, canvas);
  const renderer = createRenderer(canvas);
  renderer.setSize(sizes.width, sizes.height, false);

  let galaxy: GalaxyHandle | null = null;
  let nebula: NebulaHandle | null = null;
  let post: PostprocessingHandle | null = null;
  let firstBuild = true;
  let framedKey = '';

  const frameView = (force = false) => {
    const key = `${params.radius.toFixed(3)}|${params.eccentricity.toFixed(3)}|${camera.aspect.toFixed(3)}`;
    if (!force && key === framedKey) return;
    framedKey = key;
    frameGalaxy(camera, controls, params);
  };

  const applyLayout = () => {
    layout = applyViewLayoutCss(measureViewLayout());
    sizes.width = layout.width;
    sizes.height = layout.height;
    camera.aspect = layout.aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(layout.width, layout.height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    post?.setSize(layout.width, layout.height);
    galaxy?.updateUniforms(params, renderer.getPixelRatio());
    frameView();
  };

  const rebuildGalaxy = (morph = false) => {
    galaxy = generateGalaxy(
      scene,
      params,
      renderer.getPixelRatio(),
      galaxy,
      { morph: morph && !firstBuild },
    );
    firstBuild = false;
  };

  nebula = createNebula(scene, params);

  const applyVisuals = () => {
    galaxy?.updateUniforms(params, renderer.getPixelRatio());
    nebula?.updateFromParams(params);
    post?.updateFromParams(params);
  };

  rebuildGalaxy(false);
  post = createPostprocessing(renderer, scene, camera, params);
  post.setSize(sizes.width, sizes.height);
  writeParamsToUrl(params);

  createStudioPanel(params, {
    onRegenerate: (options) => {
      rebuildGalaxy(options?.morph ?? true);
      applyVisuals();
      frameView();
    },
    onVisualUpdate: applyVisuals,
    onParamsApplied: (options) => {
      rebuildGalaxy(options?.morph ?? true);
      applyVisuals();
      frameView(true);
    },
    onLayoutChange: applyLayout,
  });

  applyLayout();
  frameView(true);

  window.addEventListener('resize', applyLayout);

  const clock = new THREE.Clock();

  const tick = () => {
    const elapsed = clock.getElapsedTime();
    galaxy?.setTime(elapsed);
    galaxy?.tickMorph(performance.now());
    nebula?.setTime(elapsed);
    nebula?.setCameraPosition(camera.position);
    controls.update();
    post?.render();
    window.requestAnimationFrame(tick);
  };

  tick();
}
