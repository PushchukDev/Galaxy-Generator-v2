import {
  LAYER_BULGE,
  LAYER_CLUSTER,
  LAYER_DISK,
  type GalaxyParams,
} from './types';
import {
  mix,
  sampleUnitDiskRadius,
  starDistributionBias,
} from './types';
import type { SampledPosition } from './distributions';

export interface ClusterCenter {
  x: number;
  y: number;
  z: number;
}

export function pickLayer(params: GalaxyParams, random: () => number): number {
  // Spiral / custom / barred build core + arms as one radial field.
  // A separate bulge layer is what made them look like two stacked objects.
  const unified =
    params.galaxyType === 'spiral' ||
    params.galaxyType === 'custom' ||
    params.galaxyType === 'barred';

  let bulgeFrac = 0;
  if (!unified) {
    const bias = starDistributionBias(params);
    const strength = Math.max(
      0,
      Number.isFinite(params.bulgeStrength) ? params.bulgeStrength : 0,
    );
    if (bias > 0) {
      bulgeFrac = mix(0.12, mix(0.4, 0.88, Math.min(1, strength)), bias);
    }
  }

  let clusterFrac = 0.22 * Math.min(1.5, Math.max(0, params.clusterStrength));
  const sum = bulgeFrac + clusterFrac;
  if (sum > 0.92) {
    const scale = 0.92 / sum;
    bulgeFrac *= scale;
    clusterFrac *= scale;
  }
  const roll = random();

  if (roll < bulgeFrac) return LAYER_BULGE;
  if (roll < bulgeFrac + clusterFrac) return LAYER_CLUSTER;
  return LAYER_DISK;
}

/** Place cluster centers on their own ring — not tied to arms/disk sampling. */
export function createClusterCenters(
  params: GalaxyParams,
  random: () => number,
): ClusterCenter[] {
  const count = Math.max(
    0,
    Math.round(Number.isFinite(params.clusterCount) ? params.clusterCount : 6),
  );
  if (count < 1 || params.clusterStrength < 0.01) return [];

  const distance = Math.min(
    1,
    Math.max(0, Number.isFinite(params.clusterDistance) ? params.clusterDistance : 0.55),
  );
  const orbitSpread = Math.min(
    1,
    Math.max(0, Number.isFinite(params.clusterOrbitSpread) ? params.clusterOrbitSpread : 0.4),
  );
  const thickness = Math.min(
    1,
    Math.max(0, Number.isFinite(params.clusterThickness) ? params.clusterThickness : 0.25),
  );

  const centers: ClusterCenter[] = [];
  for (let i = 0; i < count; i++) {
    // Even angular spacing with slight jitter so clumps don't stack
    const baseAng = (i / count) * Math.PI * 2;
    const angle = baseAng + (random() - 0.5) * (Math.PI * 2) * 0.08;
    const rMin = Math.max(0.05, distance - orbitSpread * 0.45);
    const rMax = Math.min(1.05, distance + orbitSpread * 0.45);
    const radius = params.radius * mix(rMin, rMax, random());
    centers.push({
      x: Math.cos(angle) * radius,
      y: (random() - 0.5) * params.radius * mix(0.02, 0.16, thickness),
      z: Math.sin(angle) * radius,
    });
  }
  return centers;
}

/** Sample inside a superellipse: circle → oval → boxy. */
function sampleCoreSuperellipse(
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  const e = Math.max(0, params.eccentricity);
  const coreScale = mix(0.22, 0.52, params.coreSize);
  const a = params.radius * coreScale * (1 + e * 0.55);
  const b = params.radius * coreScale * Math.max(0.12, 1 - e * 0.4);
  const n = 2 + params.coreShape * 6;
  const exp = 2 / n;
  const theta = random() * Math.PI * 2;
  // 0 = area-ish fill; + = center; - = core rim
  const bias = starDistributionBias(params);
  const r = sampleUnitDiskRadius(random, bias);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const x = a * r * Math.sign(ct || 1) * Math.pow(Math.abs(ct) + 1e-6, exp);
  const z = b * r * Math.sign(st || 1) * Math.pow(Math.abs(st) + 1e-6, exp);
  const y =
    (random() - 0.5) *
    params.radius *
    mix(0.06, 0.18, params.diskThickness) *
    Math.min(1, params.bulgeStrength) *
    (1 - Math.min(1, e) * 0.25);
  return { x, y, z, radius: Math.hypot(x, z) };
}

export function applyLayerPlacement(
  layer: number,
  base: SampledPosition,
  params: GalaxyParams,
  random: () => number,
  clusters: ClusterCenter[],
): SampledPosition {
  if (layer === LAYER_BULGE) {
    return sampleCoreSuperellipse(params, random);
  }

  if (layer === LAYER_CLUSTER && clusters.length > 0) {
    const center = clusters[Math.floor(random() * clusters.length)]!;
    const sizeT = Math.min(
      1,
      Math.max(0, Number.isFinite(params.clusterSize) ? params.clusterSize : 0.35),
    );
    const spread = params.radius * mix(0.012, 0.09, sizeT);
    const thickness = Math.min(
      1,
      Math.max(0, Number.isFinite(params.clusterThickness) ? params.clusterThickness : 0.25),
    );
    // Spherical blob (not a cube): random direction × falloff radius
    const u = random();
    const v = random();
    const theta = u * Math.PI * 2;
    const cosPhi = 2 * v - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const r = spread * Math.pow(random(), 0.55);
    const yScale = mix(0.25, 0.7, thickness);
    return {
      x: center.x + Math.cos(theta) * sinPhi * r,
      y: center.y + cosPhi * r * yScale,
      z: center.z + Math.sin(theta) * sinPhi * r,
      radius: Math.hypot(center.x, center.z),
    };
  }

  return base;
}

export function layerScaleBoost(
  layer: number,
  random: () => number,
  params: GalaxyParams,
): number {
  const e = Math.min(
    1,
    Math.max(0, Number.isFinite(params.coreEmphasis) ? params.coreEmphasis : 0.35),
  );
  switch (layer) {
    case LAYER_BULGE:
      return mix(0.7, 1.05, e) + random() * mix(0.35, 0.55, e);
    case LAYER_CLUSTER: {
      const b = Math.min(
        1,
        Math.max(0, Number.isFinite(params.clusterBrightness) ? params.clusterBrightness : 0.7),
      );
      return mix(0.7, 1.35, b) + random() * 0.35;
    }
    case LAYER_DISK:
    default:
      return mix(0.75, 0.4, e) + random() * mix(0.55, 0.6, e);
  }
}

export function layerColorMix(layer: number, radiusNorm: number): number {
  switch (layer) {
    case LAYER_BULGE:
      return 0.04 + radiusNorm * 0.12;
    case LAYER_CLUSTER:
      return 0.12 + radiusNorm * 0.2;
    default:
      return -1;
  }
}

export function layerBrightness(layer: number, params: GalaxyParams): number {
  const e = Math.min(
    1,
    Math.max(0, Number.isFinite(params.coreEmphasis) ? params.coreEmphasis : 0.35),
  );
  switch (layer) {
    case LAYER_BULGE:
      return mix(1.05, 1.45, e);
    case LAYER_CLUSTER: {
      const b = Math.min(
        1,
        Math.max(0, Number.isFinite(params.clusterBrightness) ? params.clusterBrightness : 0.7),
      );
      return mix(0.85, 1.55, b);
    }
    default:
      return mix(1.18, 1.0, e);
  }
}
