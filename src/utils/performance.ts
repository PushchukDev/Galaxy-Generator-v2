export type PerformanceTier = 'low' | 'medium' | 'high';

export function detectPerformanceTier(): PerformanceTier {
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const isMobile =
    /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
    window.innerWidth < 768;

  if (isMobile || cores <= 4 || memory <= 4 || dpr >= 2.5) {
    return 'low';
  }
  if (cores >= 8 && memory >= 8) {
    return 'high';
  }
  return 'medium';
}

export function defaultCountForTier(tier: PerformanceTier): number {
  switch (tier) {
    case 'low':
      return 50_000;
    case 'high':
      return 200_000;
    default:
      return 120_000;
  }
}
