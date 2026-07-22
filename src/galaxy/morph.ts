export const MORPH_DURATION_MS = 800;

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export interface MorphState {
  active: boolean;
  startMs: number;
  durationMs: number;
}

export function createMorphState(): MorphState {
  return { active: false, startMs: 0, durationMs: MORPH_DURATION_MS };
}

export function beginMorph(state: MorphState, nowMs: number): void {
  state.active = true;
  state.startMs = nowMs;
}

export function updateMorphProgress(
  state: MorphState,
  nowMs: number,
): number {
  if (!state.active) return 1;
  const t = Math.min(1, (nowMs - state.startMs) / state.durationMs);
  const eased = easeInOutCubic(t);
  if (t >= 1) {
    state.active = false;
  }
  return eased;
}
