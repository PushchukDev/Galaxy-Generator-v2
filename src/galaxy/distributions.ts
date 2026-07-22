import type { GalaxyParams, GalaxyType } from './types';
import {
  mix,
  sampleRadiusWithDistribution,
  sampleUnitDiskRadius,
  starDistributionBias,
  starDistributionIntegral,
} from './types';

export interface SampledPosition {
  x: number;
  y: number;
  z: number;
  radius: number;
}

function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-6);
  const v = Math.max(random(), 1e-6);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** 0 = even around the circle, 1 = clustered in a narrow fan. */
function branchBaseAngle(
  branchIndex: number,
  branches: number,
  spread: number,
): number {
  const n = Math.max(branches, 1);
  const t = Math.min(1, Math.max(0, spread));
  const even = (branchIndex / n) * Math.PI * 2;
  const span = mix(Math.PI * 2, 0.85, t);
  const clustered = -span / 2 + ((branchIndex + 0.5) / n) * span;
  return mix(even, clustered, t);
}

function armStartRadius(params: GalaxyParams): number {
  const core = params.radius * mix(0.22, 0.52, params.coreSize);
  const attach = Math.min(1, Math.max(0, params.armAttach));
  // Arms leave from the core rim — never cut through the inner core.
  return mix(core * 1.06, core * 0.97, attach);
}

function armOuterRadius(params: GalaxyParams): number {
  return params.radius * mix(0.45, 1, params.armLength);
}

/**
 * Structure-mask sampler: filled isotropic core + arm ribbons from the rim.
 * Star Distribution only remaps radial density (via segment integrals + PDF).
 */
function sampleSpiral(
  index: number,
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  const branches = Math.max(0, Math.round(params.branches));
  const armSpread = Math.min(
    1,
    Math.max(0, Number.isFinite(params.armSpread) ? params.armSpread : 0),
  );
  const armWidth = Number.isFinite(params.armWidth) ? params.armWidth : 0.55;
  const armTaper = Number.isFinite(params.armTaper) ? params.armTaper : 0.7;
  const armTipWidth = Math.min(
    1,
    Math.max(0, Number.isFinite(params.armTipWidth) ? params.armTipWidth : 0),
  );
  const armFill = Number.isFinite(params.armFill) ? params.armFill : 0.3;
  const spin = Number.isFinite(params.spin) ? params.spin : 1;
  const thick = mix(
    0.015,
    0.12,
    Number.isFinite(params.diskThickness) ? params.diskThickness : 0.2,
  );
  const bias = starDistributionBias(params);

  // branches = 0 → featureless disk
  if (branches < 1) {
    const radius = sampleRadiusWithDistribution(
      random,
      bias,
      0,
      params.radius,
      params.radius,
    );
    const angle = random() * Math.PI * 2;
    return {
      x: Math.cos(angle) * radius,
      y: (random() - 0.5) * thick * Math.max(radius, params.radius * 0.15),
      z: Math.sin(angle) * radius,
      radius,
    };
  }

  const r0 = armStartRadius(params);
  const rMax = Math.max(r0 + 0.05, armOuterRadius(params));
  const R = rMax;
  const strength = Math.min(
    1.2,
    Math.max(0, Number.isFinite(params.bulgeStrength) ? params.bulgeStrength : 0),
  );
  const widthT = Math.min(1.2, Math.max(0, armWidth));

  // Mask weights (silhouette) — not driven by Distribution
  const coreMass = Math.PI * r0 * r0 * mix(0.55, 1.35, strength / 1.2);
  const armMass =
    branches *
    Math.max(0.05, rMax - r0) *
    params.radius *
    mix(0.025, 0.14, widthT);

  // Radial integrals fold Distribution into segment choice
  const coreRad = Math.max(1e-8, starDistributionIntegral(0, r0 / R, bias));
  const armRad = Math.max(1e-8, starDistributionIntegral(r0 / R, 1, bias));
  const coreScore = coreMass * coreRad;
  const armScore = armMass * armRad;
  const pCore = coreScore / Math.max(1e-8, coreScore + armScore);

  if (random() < pCore) {
    // Isotropic core — never steered by branch index
    const radius = sampleRadiusWithDistribution(random, bias, 0, r0, R);
    const angle = random() * Math.PI * 2;
    return {
      x: Math.cos(angle) * radius,
      y: (random() - 0.5) * thick * Math.max(radius, r0 * 0.25),
      z: Math.sin(angle) * radius,
      radius,
    };
  }

  // Arms only for r >= r0
  const branchAngle = branchBaseAngle(index % branches, branches, armSpread);
  const radius = sampleRadiusWithDistribution(random, bias, r0, rMax, R);
  const radialT = Math.min(1, (radius - r0) / Math.max(rMax - r0, 0.001));

  const physicalHalf = params.radius * mix(0.035, 0.2, widthT);
  const taperT = Math.min(1, Math.max(0, armTaper));
  const taperStart = mix(0.2, 0.78, taperT);
  const tipT = Math.max(
    0,
    (radialT - taperStart) / Math.max(1 - taperStart, 0.001),
  );
  const tipThin = Math.pow(tipT, mix(1.1, 2.2, taperT));
  // 0 tip width → needle; 1 → keep full root width at the tip
  const tipScale = mix(0.03, 1, armTipWidth);
  const halfPhysical = physicalHalf * mix(1, tipScale, tipThin);
  const branchSpacing = (Math.PI * 2) / branches;
  const maxHalfFromSpacing = branchSpacing * 0.32;
  // Mild flare just outside the rim so arms merge into the core edge
  const rootFlare = mix(1.45, 1, Math.min(1, radialT / 0.22));
  const halfWidth =
    Math.min(
      maxHalfFromSpacing,
      halfPhysical / Math.max(radius, params.radius * 0.08),
    ) * rootFlare;

  const fillPower = mix(1, 2.2, Math.min(1, Math.max(0, armFill)));
  const armOffset =
    Math.pow(random(), fillPower) * halfWidth * (random() < 0.5 ? 1 : -1);
  const spinAngle = Math.max(0, radius - r0) * spin;
  const angle = branchAngle + spinAngle + armOffset;

  return {
    x: Math.cos(angle) * radius,
    y: (random() - 0.5) * thick * radius,
    z: Math.sin(angle) * radius,
    radius,
  };
}

/** Stretch disk into an oval footprint (face-on eccentricity). */
function applyDiskEccentricity(
  pos: SampledPosition,
  params: GalaxyParams,
): SampledPosition {
  const e = Math.max(0, params.eccentricity);
  if (e < 0.01) return pos;
  const sx = 1 + e * 0.55;
  const sz = Math.max(0.12, 1 - e * 0.4);
  const x = pos.x * sx;
  const z = pos.z * sz;
  return { x, y: pos.y, z, radius: Math.hypot(x, z) };
}

/**
 * Barred spiral: round bulge + straight bar + arms launching from bar tips.
 * Same structure-mask × starDistribution model as spirals.
 */
function sampleBarred(
  index: number,
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  const barHalf = params.radius * mix(0.22, 0.52, params.barLength);
  const barW = mix(0.025, 0.12, params.barWidth);
  const bias = starDistributionBias(params);
  const strength = Math.min(
    1.2,
    Math.max(0, Number.isFinite(params.bulgeStrength) ? params.bulgeStrength : 0),
  );
  const coreScale = mix(0.14, 0.36, params.coreSize);
  const bulgeR = params.radius * coreScale;
  const branches = Math.max(2, Math.round(params.branches));
  const attach = Math.min(1, Math.max(0, params.armAttach));
  // Arms start exactly at the bar tip (attach only pulls slightly into the tip for blend)
  const r0 = barHalf * mix(1, 0.98, attach);
  const rMax = Math.max(r0 + Math.max(0.12, barHalf * 0.08), armOuterRadius(params));
  const R = rMax;
  const widthT = Math.min(
    1.2,
    Math.max(0, Number.isFinite(params.armWidth) ? params.armWidth : 0.4),
  );
  const thick = mix(0.02, 0.1, params.diskThickness);

  // Mask masses: bulge disk + bar ribbon + arm ribbons
  const bulgeMass =
    Math.PI * bulgeR * bulgeR * mix(0.35, 1.25, strength / 1.2);
  const barMass =
    barHalf * 2 * params.radius * mix(0.035, 0.14, barW) * mix(0.55, 1.1, strength / 1.2);
  const armMass =
    branches *
    Math.max(0.05, rMax - r0) *
    params.radius *
    mix(0.04, 0.18, widthT);

  const bulgeRad = Math.max(1e-8, starDistributionIntegral(0, bulgeR / R, bias));
  const barRad = Math.max(
    1e-8,
    starDistributionIntegral(0, Math.min(1, barHalf / R), bias),
  );
  const armRad = Math.max(1e-8, starDistributionIntegral(r0 / R, 1, bias));

  const bulgeScore = bulgeMass * bulgeRad;
  const barScore = barMass * barRad;
  const armScore = armMass * armRad;
  const total = Math.max(1e-8, bulgeScore + barScore + armScore);
  const roll = random();

  // —— 1. Round central bulge ——
  if (roll < bulgeScore / total) {
    const radius = sampleRadiusWithDistribution(random, bias, 0, bulgeR, R);
    const angle = random() * Math.PI * 2;
    return {
      x: Math.cos(angle) * radius,
      y: (random() - 0.5) * thick * Math.max(radius, bulgeR * 0.3),
      z: Math.sin(angle) * radius,
      radius,
    };
  }

  // —— 2. Straight bar through the bulge ——
  if (roll < (bulgeScore + barScore) / total) {
    const along = sampleRadiusWithDistribution(random, bias, 0, barHalf, R);
    const t = (random() < 0.5 ? -1 : 1) * along;
    const taper = 1 - Math.abs(t) / Math.max(barHalf, 1e-4);
    // Slightly wider near center so bar merges into the bulge
    const spread =
      (random() * 2 - 1) *
      params.radius *
      barW *
      mix(1.15, 0.55, taper);
    return {
      x: t,
      y: (random() - 0.5) * thick * mix(1, 0.45, taper),
      z: spread,
      radius: Math.abs(t),
    };
  }

  // —— 3. Arms from bar tips — continue the bar ray, then wind (same as spirals)
  const arm = index % branches;
  const baseTip =
    params.armSpread < 0.05 && branches === 2
      ? arm % 2 === 0
        ? 0
        : Math.PI
      : branchBaseAngle(arm, branches, params.armSpread);

  const armRadius = sampleRadiusWithDistribution(random, bias, r0, rMax, R);
  const radialT = Math.min(
    1,
    (armRadius - r0) / Math.max(rMax - r0, 0.001),
  );

  // No hard hook: at r0 angle = tip (±X), then spin winds both arms the same way → S
  const wind = Math.max(0, armRadius - r0) * params.spin;

  const physicalHalf = params.radius * mix(0.035, 0.22, widthT);
  const tipWidth = Math.min(
    1,
    Math.max(0, Number.isFinite(params.armTipWidth) ? params.armTipWidth : 0),
  );
  const tipScale = mix(0.05, 1, tipWidth);
  const taperAmt = Math.min(1, Math.max(0, params.armTaper));
  // Keep the root tight so the arm reads as leaving the tip, not floating beside it
  const rootPinch = mix(0.35, 1, Math.min(1, radialT / 0.18));
  const halfWidth =
    (physicalHalf / Math.max(armRadius, params.radius * 0.08)) *
    mix(1, tipScale, Math.pow(radialT, mix(0.7, 2.4, taperAmt))) *
    rootPinch;
  const fillPower = mix(1, 2.2, Math.min(1, Math.max(0, params.armFill)));
  const armOffset =
    Math.pow(random(), fillPower) * halfWidth * (random() < 0.5 ? 1 : -1);
  const angle = baseTip + wind + armOffset;

  // Arm eccentricity: pinch left/right of the arm ring into an oval (taller).
  // Tips stay on ±X at armRadius so they remain glued to the bar ends.
  const armEcc = Math.min(
    1,
    Math.max(0, Number.isFinite(params.armEccentricity) ? params.armEccentricity : 0),
  );
  const rx = armRadius;
  const rz = armRadius * mix(1, 1.75, armEcc);
  const x = Math.cos(angle) * rx;
  const z = Math.sin(angle) * rz;

  return {
    x,
    y: (random() - 0.5) * thick * armRadius,
    z,
    radius: Math.hypot(x, z),
  };
}

/** Smooth ellipsoidal cloud; eccentricity ≈ Hubble ellipticity (E0=0 … E7≈0.7). */
function sampleElliptical(
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  // ε = 1 − b/a  →  E0 circle, E3 ≈0.3, E7 ≈0.7+ (slider may go past 1)
  const eps = Math.min(0.96, Math.max(0, params.eccentricity));
  const scale = params.radius * mix(0.4, 0.65, params.coreSize);
  const a = scale;
  const b = scale * Math.max(0.04, 1 - eps);
  const n = 2 + params.coreShape * 6;
  const exp = 2 / n;
  const theta = random() * Math.PI * 2;
  const bias = starDistributionBias(params);
  const r = sampleUnitDiskRadius(random, bias);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const x = a * r * Math.sign(ct || 1) * Math.pow(Math.abs(ct) + 1e-6, exp);
  const z = b * r * Math.sign(st || 1) * Math.pow(Math.abs(st) + 1e-6, exp);
  const y =
    gaussian(random) *
    scale *
    mix(0.25, 0.55, params.diskThickness) *
    mix(0.42, 0.22, eps);
  return { x, y, z, radius: Math.hypot(x, z) };
}

function sampleIrregular(
  index: number,
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  const clumpCount = 4 + Math.round(params.branches % 4);
  const clump = index % clumpCount;
  const bias = starDistributionBias(params);

  const anchorAngle = (clump / clumpCount) * Math.PI * 2 + params.spin * 0.3;
  const baseR = 0.15 + (clump / clumpCount) * 0.55;
  const radialS = sampleUnitDiskRadius(random, bias);
  const anchorR =
    params.radius * mix(baseR * 0.35, Math.min(0.95, baseR + 0.2), radialS);
  const lopside = params.eccentricity * params.radius * 0.35;

  const cx = Math.cos(anchorAngle) * anchorR + lopside * 0.6;
  const cz = Math.sin(anchorAngle) * anchorR * (0.7 + random() * 0.4);
  const cy =
    (random() - 0.5) * params.radius * mix(0.08, 0.25, params.diskThickness);

  const spread = params.radius * (0.12 + params.randomness * 0.2);
  const x = cx + gaussian(random) * spread;
  const y =
    cy + gaussian(random) * spread * mix(0.35, 0.7, params.diskThickness);
  const z = cz + gaussian(random) * spread;

  if (random() < 0.08) {
    const trail = random() * params.radius * mix(0.5, 1, params.armLength);
    return {
      x: lopside + trail * (0.5 + random()),
      y: (random() - 0.5) * mix(0.1, 0.25, params.diskThickness),
      z: (random() - 0.5) * params.radius * 0.35,
      radius: trail,
    };
  }

  return { x, y, z, radius: Math.hypot(x, z) };
}

export function sampleDiskPosition(
  type: GalaxyType,
  index: number,
  params: GalaxyParams,
  random: () => number,
): SampledPosition {
  let pos: SampledPosition;
  switch (type) {
    case 'barred':
      pos = sampleBarred(index, params, random);
      break;
    case 'elliptical':
      return sampleElliptical(params, random);
    case 'irregular':
      return sampleIrregular(index, params, random);
    case 'custom':
    case 'spiral':
    default:
      pos = sampleSpiral(index, params, random);
      break;
  }
  return applyDiskEccentricity(pos, params);
}

/** Exported for bulge/nebula alignment with arm attach. */
export function getArmStartRadius(params: GalaxyParams): number {
  return armStartRadius(params);
}

export function getArmOuterRadius(params: GalaxyParams): number {
  return armOuterRadius(params);
}
