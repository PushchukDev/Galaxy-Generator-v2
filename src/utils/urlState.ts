import type { GalaxyParams } from '../galaxy/types';
import { DEFAULT_PARAMS, isGalaxyType } from '../galaxy/types';

const KEYS: (keyof GalaxyParams)[] = [
  'seed',
  'galaxyType',
  'count',
  'size',
  'radius',
  'branches',
  'spin',
  'eccentricity',
  'randomness',
  'randomnessPower',
  'insideColor',
  'outsideColor',
  'rotationEnabled',
  'rotationSpeed',
  'bulgeStrength',
  'clusterStrength',
  'clusterCount',
  'clusterSize',
  'clusterDistance',
  'clusterOrbitSpread',
  'clusterThickness',
  'clusterBrightness',
  'bloomStrength',
  'bloomRadius',
  'bloomThreshold',
  'nebulaEnabled',
  'nebulaIntensity',
  'nebulaHeight',
  'nebulaSoftness',
  'nebulaDensity',
  'nebulaSwirl',
  'armLength',
  'armWidth',
  'armTaper',
  'armTipWidth',
  'armAttach',
  'armSpread',
  'armFill',
  'armEccentricity',
  'coreSize',
  'coreShape',
  'coreEmphasis',
  'colorFalloff',
  'starDistribution',
  'diskThickness',
  'barLength',
  'barWidth',
];

const NUMBER_KEYS = [
  'size',
  'radius',
  'branches',
  'spin',
  'eccentricity',
  'randomness',
  'randomnessPower',
  'rotationSpeed',
  'bulgeStrength',
  'clusterStrength',
  'clusterCount',
  'clusterSize',
  'clusterDistance',
  'clusterOrbitSpread',
  'clusterThickness',
  'clusterBrightness',
  'bloomStrength',
  'bloomRadius',
  'bloomThreshold',
  'nebulaIntensity',
  'nebulaHeight',
  'nebulaSoftness',
  'nebulaDensity',
  'nebulaSwirl',
  'armLength',
  'armWidth',
  'armTaper',
  'armTipWidth',
  'armAttach',
  'armSpread',
  'armFill',
  'armEccentricity',
  'coreSize',
  'coreShape',
  'coreEmphasis',
  'colorFalloff',
  'starDistribution',
  'diskThickness',
  'barLength',
  'barWidth',
] as const;

function parseNumber(value: string | null, fallback: number): number {
  if (value === null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function readParamsFromUrl(
  search: string = window.location.search,
): Partial<GalaxyParams> {
  const q = new URLSearchParams(search);
  const partial: Partial<GalaxyParams> = {};

  const seed = q.get('seed');
  if (seed) partial.seed = seed;

  const galaxyType = q.get('galaxyType');
  if (galaxyType && isGalaxyType(galaxyType)) {
    partial.galaxyType = galaxyType;
  }

  const count = q.get('count');
  if (count !== null) {
    partial.count = Math.round(parseNumber(count, DEFAULT_PARAMS.count));
  }

  for (const key of NUMBER_KEYS) {
    const raw = q.get(key);
    if (raw !== null) {
      partial[key] = parseNumber(raw, DEFAULT_PARAMS[key]);
    }
  }

  const inside = q.get('insideColor');
  if (inside) {
    partial.insideColor = inside.startsWith('#') ? inside : `#${inside}`;
  }

  const outside = q.get('outsideColor');
  if (outside) {
    partial.outsideColor = outside.startsWith('#') ? outside : `#${outside}`;
  }

  const nebulaEnabled = q.get('nebulaEnabled');
  if (nebulaEnabled !== null) {
    partial.nebulaEnabled =
      nebulaEnabled === '1' || nebulaEnabled === 'true';
  }

  const rotationEnabled = q.get('rotationEnabled');
  if (rotationEnabled !== null) {
    partial.rotationEnabled =
      rotationEnabled === '1' || rotationEnabled === 'true';
  }

  return partial;
}

function toQuery(params: GalaxyParams): URLSearchParams {
  const q = new URLSearchParams();
  for (const key of KEYS) {
    const value = params[key];
    if (typeof value === 'string') {
      q.set(key, value.replace(/^#/, ''));
    } else if (typeof value === 'boolean') {
      q.set(key, value ? '1' : '0');
    } else {
      q.set(key, String(value));
    }
  }
  return q;
}

export function writeParamsToUrl(params: GalaxyParams, replace = true): void {
  const url = `${window.location.pathname}?${toQuery(params).toString()}`;
  if (replace) {
    window.history.replaceState(null, '', url);
  } else {
    window.history.pushState(null, '', url);
  }
}

export function buildShareUrl(params: GalaxyParams): string {
  return `${window.location.origin}${window.location.pathname}?${toQuery(params).toString()}`;
}
