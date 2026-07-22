import * as THREE from 'three';
import galaxyVertexShader from '../shaders/galaxy.vert.glsl?raw';
import galaxyFragmentShader from '../shaders/galaxy.frag.glsl?raw';
import {
  getArmOuterRadius,
  getArmStartRadius,
  sampleDiskPosition,
} from './distributions';
import {
  applyLayerPlacement,
  createClusterCenters,
  layerBrightness,
  layerColorMix,
  layerScaleBoost,
  pickLayer,
} from './layers';
import { beginMorph, createMorphState, updateMorphProgress } from './morph';
import { createRng } from './seed';
import {
  LAYER_BULGE,
  LAYER_CLUSTER,
  smoothstep,
  type GalaxyParams,
} from './types';

export interface GalaxyHandle {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  dispose: () => void;
  setTime: (t: number) => void;
  updateUniforms: (params: GalaxyParams, pixelRatio: number) => void;
  tickMorph: (nowMs: number) => void;
  isMorphing: () => boolean;
}

export interface GenerateGalaxyOptions {
  morph?: boolean;
}

interface ParticleBuffers {
  positions: Float32Array;
  colors: Float32Array;
  scales: Float32Array;
  randomness: Float32Array;
  layers: Float32Array;
}

function randomnessAmount(layer: number, params: GalaxyParams): number {
  if (layer === LAYER_CLUSTER) return params.randomness * 0.15;
  if (layer === LAYER_BULGE) return params.randomness * 0.2;
  return params.randomness * 0.85;
}

function colorMixT(
  layer: number,
  placedRadius: number,
  params: GalaxyParams,
  random: () => number,
): number {
  const r0 = getArmStartRadius(params);
  const rMax = Math.max(r0 + 0.05, getArmOuterRadius(params));
  const spiralLike =
    params.galaxyType === 'spiral' ||
    params.galaxyType === 'barred' ||
    params.galaxyType === 'custom';

  let t: number;
  const layerMix = layerColorMix(
    layer,
    Math.min(1, placedRadius / Math.max(params.radius, 0.001)),
  );

  if (layerMix >= 0 && layer === LAYER_BULGE) {
    t = layerMix;
  } else if (spiralLike && Math.round(params.branches) >= 1) {
    t = (placedRadius - r0) / Math.max(rMax - r0, 0.001);
    t = Math.min(1, Math.max(0, t));
  } else {
    t =
      layerMix >= 0
        ? layerMix
        : Math.min(1, placedRadius / Math.max(params.radius, 0.001));
  }

  const falloff = Math.max(
    0.25,
    Number.isFinite(params.colorFalloff) ? params.colorFalloff : 1,
  );
  t = Math.pow(t, falloff);
  t = smoothstep(0, 1, t);
  t = Math.min(1, Math.max(0, t + (random() - 0.5) * 0.04));
  return t;
}

function buildParticleBuffers(params: GalaxyParams): ParticleBuffers {
  const positions = new Float32Array(params.count * 3);
  const colors = new Float32Array(params.count * 3);
  const scales = new Float32Array(params.count);
  const randomness = new Float32Array(params.count * 3);
  const layers = new Float32Array(params.count);

  const insideColor = new THREE.Color(params.insideColor);
  const outsideColor = new THREE.Color(params.outsideColor);
  const random = createRng(params.seed);
  // Seed sets a global facing angle — without this, arms/bar stay locked to +X
  // and Randomize only reshuffles stars on the same silhouette.
  const face = random() * Math.PI * 2;
  const cosF = Math.cos(face);
  const sinF = Math.sin(face);
  const mixedColor = new THREE.Color();
  const clusters = createClusterCenters(params, random);

  for (let i = 0; i < params.count; i++) {
    const i3 = i * 3;
    const layer = pickLayer(params, random);
    // Use i so arm index hits every branch evenly (written+attempts was always odd)
    const base = sampleDiskPosition(params.galaxyType, i, params, random);
    const placed = applyLayerPlacement(layer, base, params, random, clusters);

    const px = placed.x * cosF - placed.z * sinF;
    const pz = placed.x * sinF + placed.z * cosF;

    layers[i] = layer;
    positions[i3] = px;
    positions[i3 + 1] = placed.y;
    positions[i3 + 2] = pz;

    const randomScale = randomnessAmount(layer, params);
    const scatter = Math.min(placed.radius, params.radius * 0.55);

    const jitterX =
      Math.pow(random(), params.randomnessPower) *
      (random() < 0.5 ? 1 : -1) *
      randomScale *
      scatter;
    const jitterY =
      Math.pow(random(), params.randomnessPower) *
      (random() < 0.5 ? 1 : -1) *
      randomScale *
      scatter *
      (layer === LAYER_BULGE ? 0.9 : 0.35);
    const jitterZ =
      Math.pow(random(), params.randomnessPower) *
      (random() < 0.5 ? 1 : -1) *
      randomScale *
      scatter;

    randomness[i3] = jitterX * cosF - jitterZ * sinF;
    randomness[i3 + 1] = jitterY;
    randomness[i3 + 2] = jitterX * sinF + jitterZ * cosF;

    const t = colorMixT(layer, placed.radius, params, random);
    mixedColor.copy(insideColor).lerp(outsideColor, t);
    const brightness = layerBrightness(layer, params);

    colors[i3] = mixedColor.r * brightness;
    colors[i3 + 1] = mixedColor.g * brightness;
    colors[i3 + 2] = mixedColor.b * brightness;

    scales[i] = layerScaleBoost(layer, random, params);
  }

  return { positions, colors, scales, randomness, layers };
}

function pointSizeUniform(size: number, pixelRatio: number): number {
  return size * 7200 * pixelRatio;
}

function animationSpinFor(params: GalaxyParams): number {
  if (!params.rotationEnabled) return 0;
  const speed = Number.isFinite(params.rotationSpeed)
    ? params.rotationSpeed
    : 0.65;
  return Math.max(0, speed);
}

export function generateGalaxy(
  scene: THREE.Scene,
  params: GalaxyParams,
  pixelRatio: number,
  previous?: GalaxyHandle | null,
  options: GenerateGalaxyOptions = {},
): GalaxyHandle {
  const buffers = buildParticleBuffers(params);
  const shouldMorph =
    Boolean(options.morph) &&
    previous != null &&
    previous.points.geometry.getAttribute('position')?.count === params.count;

  let fromPositions: Float32Array;
  if (shouldMorph && previous) {
    const prevAttr = previous.points.geometry.getAttribute('position');
    fromPositions = new Float32Array(
      (prevAttr as THREE.BufferAttribute).array as Float32Array,
    );
  } else {
    fromPositions = buffers.positions.slice();
  }

  previous?.dispose();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(buffers.positions, 3),
  );
  geometry.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(buffers.scales, 1));
  geometry.setAttribute(
    'aRandomness',
    new THREE.BufferAttribute(buffers.randomness, 3),
  );
  geometry.setAttribute('aLayer', new THREE.BufferAttribute(buffers.layers, 1));
  geometry.setAttribute('aFrom', new THREE.BufferAttribute(fromPositions, 3));

  const morphState = createMorphState();
  const animSpin = animationSpinFor(params);

  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    transparent: true,
    vertexColors: true,
    vertexShader: galaxyVertexShader,
    fragmentShader: galaxyFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: pointSizeUniform(params.size, pixelRatio) },
      uSpin: { value: animSpin },
      uMorph: { value: shouldMorph ? 0 : 1 },
    },
  });

  if (shouldMorph) {
    beginMorph(morphState, performance.now());
  }

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return {
    points,
    material,
    setTime(t: number) {
      material.uniforms.uTime!.value = t;
    },
    updateUniforms(next: GalaxyParams, nextPixelRatio: number) {
      material.uniforms.uSize!.value = pointSizeUniform(
        next.size,
        nextPixelRatio,
      );
      material.uniforms.uSpin!.value = animationSpinFor(next);
    },
    tickMorph(nowMs: number) {
      if (!morphState.active) {
        material.uniforms.uMorph!.value = 1;
        return;
      }
      material.uniforms.uMorph!.value = updateMorphProgress(morphState, nowMs);
    },
    isMorphing() {
      return morphState.active;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(points);
    },
  };
}
