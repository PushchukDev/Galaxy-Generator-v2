export type GalaxyType =
  | 'custom'
  | 'elliptical'
  | 'spiral'
  | 'barred'
  | 'irregular';

export const GALAXY_TYPES: GalaxyType[] = [
  'custom',
  'elliptical',
  'spiral',
  'barred',
  'irregular',
];

export const GALAXY_TYPE_LABELS: Record<GalaxyType, string> = {
  custom: 'Custom',
  elliptical: 'Elliptical',
  spiral: 'Spiral',
  barred: 'Barred Spiral',
  irregular: 'Irregular',
};

export const LAYER_DISK = 0;
export const LAYER_BULGE = 1;
export const LAYER_CLUSTER = 3;

export interface GalaxyParams {
  seed: string;
  galaxyType: GalaxyType;
  count: number;
  size: number;
  radius: number;
  branches: number;
  spin: number;
  /** 0 = round, 1 = highly elongated (oval/cigar axis ratio) */
  eccentricity: number;
  randomness: number;
  randomnessPower: number;
  insideColor: string;
  outsideColor: string;
  /** Live galaxy rotation (view animation, not arm wind) */
  rotationEnabled: boolean;
  /** Animation spin rate when rotation is enabled */
  rotationSpeed: number;
  /** Fraction of particles in the bulge */
  bulgeStrength: number;
  /** Fraction of particles in star clusters */
  clusterStrength: number;
  /** Number of cluster centers */
  clusterCount: number;
  /** How large each clump is */
  clusterSize: number;
  /** Mean orbital radius of clusters (fraction of galaxy radius) */
  clusterDistance: number;
  /** How widely clusters spread in radius around clusterDistance */
  clusterOrbitSpread: number;
  /** Vertical thickness of clusters (independent of disk) */
  clusterThickness: number;
  /** Cluster star brightness (independent of core emphasis) */
  clusterBrightness: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  /** Master switch for nebula haze */
  nebulaEnabled: boolean;
  nebulaIntensity: number;
  /** Vertical extent of volumetric nebula */
  nebulaHeight: number;
  /** Edge falloff of nebula volume */
  nebulaSoftness: number;
  /** Cloud fill / step opacity */
  nebulaDensity: number;
  /** Noise advection with spin/time */
  nebulaSwirl: number;

  // —— Arms (spiral / barred) ——
  /** How far arms extend (fraction of radius) */
  armLength: number;
  /** Base arm thickness at the root */
  armWidth: number;
  /** How fast arms thin toward tips */
  armTaper: number;
  /** Tip thickness: 0 = needle-sharp, 1 = full root width (blunt) */
  armTipWidth: number;
  /** Where arms meet the core (0 = deep, 1 = outer bulge rim) */
  armAttach: number;
  /** 0 = evenly spaced, 1 = clustered toward one side */
  armSpread: number;
  /** 0 = uniform arm cross-section, 1 = spine/vein concentration */
  armFill: number;
  /**
   * Barred only: pinch left/right of the arm ring into an oval
   * (0 = circle, 1 = tall oval — tips stay on the bar ends).
   */
  armEccentricity: number;

  // —— Core ——
  /** Bulge radius vs galaxy radius */
  coreSize: number;
  /** 0 = circular, mid = oval, 1 = boxy/square */
  coreShape: number;
  /** 0 = showcase (arms ≈ core), 1 = realistic hot core */
  coreEmphasis: number;

  // —— Color ——
  /** Curve of inside→outside mix along arms (lower = more mid blend) */
  colorFalloff: number;

  /**
   * Radial mass balance: -100 = arm tips / core edge, 0 = even,
   * +100 = concentrated in the core.
   */
  starDistribution: number;

  // —— Disk / bar ——
  diskThickness: number;
  barLength: number;
  barWidth: number;
}

/** Fallback only — real defaults come from each type’s first preset. */
export const DEFAULT_PARAMS: GalaxyParams = {
  seed: 'frost-wake-77',
  galaxyType: 'custom',
  count: 178_000,
  size: 0.0057,
  radius: 5.54,
  branches: 4,
  spin: 0.44,
  eccentricity: 0.36,
  randomness: 0.25,
  randomnessPower: 4.8,
  insideColor: '#0d1fce',
  outsideColor: '#8a24df',
  rotationEnabled: true,
  rotationSpeed: 0.51,
  bulgeStrength: 0.12,
  clusterStrength: 0.01,
  clusterCount: 0,
  clusterSize: 0,
  clusterDistance: 0,
  clusterOrbitSpread: 0,
  clusterThickness: 0,
  clusterBrightness: 0,
  bloomStrength: 0.53,
  bloomRadius: 0.4,
  bloomThreshold: 0.13,
  nebulaEnabled: false,
  nebulaIntensity: 0.12,
  nebulaHeight: 0.3,
  nebulaSoftness: 0.5,
  nebulaDensity: 0.4,
  nebulaSwirl: 0,
  armLength: 1.56,
  armWidth: 0.47,
  armTaper: 2.56,
  armTipWidth: 0.08,
  armAttach: 0.97,
  armSpread: 0.13,
  armFill: 0.43,
  armEccentricity: 0,
  coreSize: 0.26,
  coreShape: 0,
  coreEmphasis: 0.35,
  colorFalloff: 0.99,
  starDistribution: 47,
  diskThickness: 0.15,
  barLength: 0,
  barWidth: 0,
};

export function isGalaxyType(value: string): value is GalaxyType {
  return (GALAXY_TYPES as string[]).includes(value);
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Map starDistribution (-100..100) → -1 (outer) .. +1 (core). */
export function starDistributionBias(params: { starDistribution?: number }): number {
  const d = Number.isFinite(params.starDistribution)
    ? (params.starDistribution as number)
    : 0;
  return Math.min(1, Math.max(-1, d / 100));
}

/** Sharpness of the radial curve; 0 at even, strong at ±100. */
export function starDistributionK(bias: number): number {
  const a = Math.abs(Math.min(1, Math.max(-1, bias)));
  return mix(0, 9, a * a);
}

/**
 * Unnormalized radial weight on s = r / rGalaxy ∈ [0, 1].
 * +bias → core (small s), −bias → outer (large s), 0 → flat.
 */
export function starDistributionWeight(s: number, bias: number): number {
  const b = Math.min(1, Math.max(-1, bias));
  const t = Math.min(1, Math.max(0, s));
  if (Math.abs(b) < 1e-6) return 1;
  const k = starDistributionK(b);
  if (b > 0) return Math.pow(Math.max(1e-8, 1 - t), k);
  return Math.pow(Math.max(1e-8, t), k);
}

/** ∫_{s0}^{s1} weight(s) ds (analytical). */
export function starDistributionIntegral(
  s0: number,
  s1: number,
  bias: number,
): number {
  const a = Math.min(1, Math.max(0, Math.min(s0, s1)));
  const c = Math.min(1, Math.max(0, Math.max(s0, s1)));
  if (c - a < 1e-12) return 0;
  const b = Math.min(1, Math.max(-1, bias));
  if (Math.abs(b) < 1e-6) return c - a;
  const k = starDistributionK(b);
  if (b > 0) {
    const F = (s: number) => -Math.pow(Math.max(0, 1 - s), k + 1) / (k + 1);
    return Math.max(0, F(c) - F(a));
  }
  const F = (s: number) => Math.pow(s, k + 1) / (k + 1);
  return Math.max(0, F(c) - F(a));
}

/**
 * Sample s ∈ [s0, s1] proportional to starDistributionWeight.
 * At bias ≈ 0 returns uniform in s (caller may prefer area-uniform for disks).
 */
export function sampleStarDistributionS(
  random: () => number,
  bias: number,
  s0: number,
  s1: number,
): number {
  const a = Math.min(1, Math.max(0, Math.min(s0, s1)));
  const c = Math.min(1, Math.max(0, Math.max(s0, s1)));
  if (c - a < 1e-10) return a;
  const b = Math.min(1, Math.max(-1, bias));
  const u = Math.min(1 - 1e-9, Math.max(1e-9, random()));
  if (Math.abs(b) < 1e-6) return mix(a, c, u);

  const k = starDistributionK(b);
  if (b > 0) {
    const Fa = Math.pow(Math.max(0, 1 - a), k + 1);
    const Fc = Math.pow(Math.max(0, 1 - c), k + 1);
    const y = Fa - u * (Fa - Fc);
    return 1 - Math.pow(Math.max(y, 0), 1 / (k + 1));
  }
  const Fa = Math.pow(a, k + 1);
  const Fc = Math.pow(c, k + 1);
  const y = Fa + u * (Fc - Fa);
  return Math.pow(Math.max(y, 0), 1 / (k + 1));
}

/**
 * Sample a radius in [rMin, rMax] using the global distribution curve on
 * s = r / rGalaxy. At bias ≈ 0: area-uniform if segment starts at 0, else
 * uniform along the segment (arm length measure).
 */
export function sampleRadiusWithDistribution(
  random: () => number,
  bias: number,
  rMin: number,
  rMaxSeg: number,
  rGalaxy: number,
): number {
  const lo = Math.min(rMin, rMaxSeg);
  const hi = Math.max(rMin, rMaxSeg);
  const R = Math.max(rGalaxy, hi, 1e-6);
  if (hi - lo < 1e-8) return lo;

  const b = Math.min(1, Math.max(-1, bias));
  if (Math.abs(b) < 1e-6) {
    if (lo <= R * 1e-6) return hi * Math.sqrt(Math.min(1 - 1e-9, Math.max(1e-9, random())));
    return mix(lo, hi, random());
  }

  const s = sampleStarDistributionS(random, b, lo / R, hi / R);
  return Math.min(hi, Math.max(lo, s * R));
}

/**
 * Unit-disk radius factor in [0, 1] for elliptical / core shapes.
 * bias ≈ 0 → area-uniform (sqrt).
 */
export function sampleUnitDiskRadius(random: () => number, bias: number): number {
  const b = Math.min(1, Math.max(-1, bias));
  if (Math.abs(b) < 1e-6) {
    return Math.sqrt(Math.min(1 - 1e-9, Math.max(1e-9, random())));
  }
  return sampleStarDistributionS(random, b, 0, 1);
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
