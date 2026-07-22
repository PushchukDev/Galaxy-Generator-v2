import type { GalaxyParams } from './types';
import { randomSeed } from './seed';

function rand(): number {
  return Math.random();
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Inclusive float in [lo, hi]. */
function rRange(lo: number, hi: number): number {
  return mix(lo, hi, rand());
}

/** Inclusive integer in [lo, hi]. */
function rInt(lo: number, hi: number): number {
  return Math.floor(rRange(lo, hi + 1 - 1e-9));
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** Pick a vivid CSS hex color. */
function randomHex(): string {
  const h = rRange(0, 360);
  const s = rRange(55, 100);
  const l = rRange(38, 72);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * clamp(c, 0, 1))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function randomColors(): Pick<GalaxyParams, 'insideColor' | 'outsideColor'> {
  return { insideColor: randomHex(), outsideColor: randomHex() };
}

/**
 * Strong variation of the current galaxy that keeps `galaxyType` (and the
 * overall family: arms vs ellipse vs clumps) but changes look, colors, and seed.
 */
export function randomizeCurrentGalaxy(current: GalaxyParams): GalaxyParams {
  const type = current.galaxyType;
  const next: GalaxyParams = {
    ...current,
    seed: randomSeed(),
    galaxyType: type,
    nebulaEnabled: false,
    ...randomColors(),
    rotationEnabled: true,
    rotationSpeed: rRange(0.25, 0.85),
    bloomStrength: rRange(0.35, 0.65),
    bloomRadius: rRange(0.35, 0.6),
    bloomThreshold: rRange(0.1, 0.18),
  };

  switch (type) {
    case 'elliptical':
      applyElliptical(next);
      break;
    case 'spiral':
      applySpiral(next);
      break;
    case 'barred':
      applyBarred(next);
      break;
    case 'irregular':
      applyIrregular(next);
      break;
    case 'custom':
    default:
      applyCustom(next);
      break;
  }

  return next;
}

function clearArms(p: GalaxyParams): void {
  p.branches = 0;
  p.spin = 0;
  p.armLength = 0;
  p.armWidth = 0;
  p.armTaper = 0;
  p.armTipWidth = 0;
  p.armAttach = 0;
  p.armSpread = 0;
  p.armFill = 0;
  p.armEccentricity = 0;
  p.barLength = 0;
  p.barWidth = 0;
}

function clearClustersSoft(p: GalaxyParams): void {
  p.clusterStrength = rRange(0, 0.12);
  p.clusterCount = 0;
  p.clusterSize = 0;
  p.clusterDistance = 0;
  p.clusterOrbitSpread = 0;
  p.clusterThickness = 0;
  p.clusterBrightness = 0;
}

function applyElliptical(p: GalaxyParams): void {
  clearArms(p);
  clearClustersSoft(p);
  // Hubble-ish: often near E0 / E3 / E7, sometimes in between
  const roll = rand();
  p.eccentricity =
    roll < 0.28 ? rRange(0, 0.08) : roll < 0.62 ? rRange(0.22, 0.4) : rRange(0.65, 1.15);
  p.count = rInt(150_000, 220_000);
  p.size = rRange(0.0045, 0.012);
  p.radius = rRange(6, 12);
  p.randomness = rRange(0, 0.1);
  p.randomnessPower = rRange(1, 5.5);
  p.bulgeStrength = rRange(0, 2.8);
  p.coreSize = rRange(0.75, 0.98);
  p.coreShape = rRange(0, 0.25);
  p.coreEmphasis = rRange(0.35, 0.65);
  p.colorFalloff = rRange(0.25, 1.2);
  p.starDistribution = rInt(15, 55);
  p.diskThickness = rRange(0, 0.65);
  p.nebulaIntensity = rRange(0.2, 0.45);
}

function applySpiral(p: GalaxyParams): void {
  p.barLength = 0;
  p.barWidth = 0;
  p.armEccentricity = 0;
  clearClustersSoft(p);

  p.branches = rInt(2, 6);
  // Tight / classic / open families
  const family = rand();
  if (family < 0.33) {
    p.spin = rRange(1.2, 3.5);
    p.armLength = rRange(0.45, 0.9);
    p.coreSize = rRange(0.35, 0.75);
    p.bulgeStrength = rRange(0.4, 1.2);
  } else if (family < 0.66) {
    p.spin = rRange(0.6, 1.9);
    p.armLength = rRange(0.65, 1.4);
    p.coreSize = rRange(0.15, 0.55);
    p.bulgeStrength = rRange(0.15, 0.8);
  } else {
    p.spin = rRange(0.08, 0.7);
    p.armLength = rRange(1.2, 2.9);
    p.coreSize = rRange(0, 0.35);
    p.bulgeStrength = rRange(0, 0.45);
  }

  p.count = rInt(160_000, 230_000);
  p.size = rRange(0.0045, 0.008);
  p.radius = rRange(4.5, 7);
  p.eccentricity = rRange(0, 0.45);
  p.randomness = rRange(0.02, 0.12);
  p.randomnessPower = rRange(3.5, 5.5);
  p.armWidth = rRange(0.2, 1.2);
  p.armTaper = rRange(0, 3);
  p.armTipWidth = rRange(0, 0.45);
  p.armAttach = rRange(0.75, 1);
  p.armSpread = rRange(0, 0.45);
  p.armFill = rRange(0, 0.55);
  p.coreShape = rRange(0, 0.25);
  p.coreEmphasis = rRange(0.25, 0.55);
  p.colorFalloff = rRange(0.35, 2.2);
  p.starDistribution = rInt(-20, 60);
  p.diskThickness = rRange(0, 0.25);
  p.nebulaIntensity = rRange(0.12, 0.35);
}

function applyBarred(p: GalaxyParams): void {
  clearClustersSoft(p);
  p.branches = 2;
  p.armSpread = 0;

  const family = rand();
  if (family < 0.34) {
    // SBa-like: tight ring
    p.spin = rRange(4.5, 10);
    p.armLength = rRange(0.08, 0.35);
    p.armEccentricity = rRange(0.45, 0.85);
    p.barLength = rRange(0.45, 0.85);
    p.barWidth = rRange(0.25, 0.7);
    p.coreSize = rRange(0.4, 0.75);
    p.bulgeStrength = rRange(0.4, 1.2);
  } else if (family < 0.67) {
    // SBb-like
    p.spin = rRange(1.4, 3.5);
    p.armLength = rRange(0.45, 0.9);
    p.armEccentricity = rRange(0.05, 0.4);
    p.barLength = rRange(0.45, 0.75);
    p.barWidth = rRange(0.18, 0.45);
    p.coreSize = rRange(0.35, 0.6);
    p.bulgeStrength = rRange(0.3, 0.85);
  } else {
    // SBc-like: open
    p.spin = rRange(0.25, 1.1);
    p.armLength = rRange(0.75, 1.4);
    p.armEccentricity = rRange(0, 0.2);
    p.barLength = rRange(0.55, 1.3);
    p.barWidth = rRange(0.06, 0.25);
    p.coreSize = rRange(0.15, 0.4);
    p.bulgeStrength = rRange(0.1, 0.45);
  }

  p.count = rInt(160_000, 210_000);
  p.size = rRange(0.0045, 0.0075);
  p.radius = rRange(4.8, 6.5);
  p.eccentricity = rRange(0.05, 0.55);
  p.randomness = rRange(0.02, 0.1);
  p.randomnessPower = rRange(4, 5.5);
  p.armWidth = rRange(0.15, 3);
  p.armTaper = rRange(0, 3);
  p.armTipWidth = rRange(0, 0.35);
  p.armAttach = rRange(0.85, 1);
  p.armFill = rRange(0, 0.45);
  p.coreShape = rRange(0, 0.2);
  p.coreEmphasis = rRange(0.25, 0.5);
  p.colorFalloff = rRange(0.4, 2.5);
  p.starDistribution = rInt(-10, 40);
  p.diskThickness = rRange(0.04, 0.15);
  p.nebulaIntensity = rRange(0.12, 0.3);
}

function applyIrregular(p: GalaxyParams): void {
  p.barLength = 0;
  p.barWidth = 0;
  p.armEccentricity = 0;
  p.branches = rInt(3, 8);
  p.spin = rRange(0.1, 0.8);
  p.count = rInt(110_000, 180_000);
  p.size = rRange(0.005, 0.01);
  p.radius = rRange(4.5, 7);
  p.eccentricity = rRange(0.15, 0.7);
  p.randomness = rRange(0.45, 0.95);
  p.randomnessPower = rRange(1.5, 3.5);
  p.bulgeStrength = rRange(0.05, 0.45);
  p.clusterStrength = rRange(0.15, 0.7);
  p.clusterCount = rInt(2, 8);
  p.clusterSize = rRange(0.35, 0.95);
  p.clusterDistance = rRange(0.25, 0.75);
  p.clusterOrbitSpread = rRange(0.2, 0.7);
  p.clusterThickness = rRange(0.2, 0.7);
  p.clusterBrightness = rRange(0.15, 0.8);
  p.armLength = rRange(0.3, 0.9);
  p.armWidth = rRange(0.3, 0.8);
  p.armTaper = rRange(0.2, 0.8);
  p.armTipWidth = rRange(0, 0.3);
  p.armAttach = rRange(0.2, 0.7);
  p.armSpread = rRange(0.2, 0.8);
  p.armFill = rRange(0, 0.4);
  p.coreSize = rRange(0.15, 0.5);
  p.coreShape = rRange(0, 0.5);
  p.coreEmphasis = rRange(0.2, 0.5);
  p.colorFalloff = rRange(0.35, 1);
  p.starDistribution = rInt(-30, 40);
  p.diskThickness = rRange(0.35, 0.9);
  p.nebulaIntensity = rRange(0.2, 0.5);
}

function applyCustom(p: GalaxyParams): void {
  // Custom uses the spiral sampler — vary like a free spiral playground
  applySpiral(p);
  p.galaxyType = 'custom';
  p.randomness = rRange(0.02, 0.35);
  if (rand() < 0.35) {
    p.branches = rInt(0, 8);
  }
}
