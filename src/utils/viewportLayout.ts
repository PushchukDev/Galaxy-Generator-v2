const MOBILE_MQ = '(max-width: 860px)';

export interface ViewLayout {
  /** Drawable CSS width (window minus studio when it docks on the side). */
  width: number;
  /** Drawable CSS height (window minus studio when it docks on the bottom). */
  height: number;
  aspect: number;
  studioWidth: number;
  studioHeight: number;
}

/** How much of the window the Studio panel currently covers. */
export function measureStudioOccupy(): {
  width: number;
  height: number;
} {
  const studio = document.getElementById('studio');
  if (!studio || studio.classList.contains('is-collapsed')) {
    return { width: 0, height: 0 };
  }

  const rect = studio.getBoundingClientRect();
  const mobile = window.matchMedia(MOBILE_MQ).matches;
  if (mobile) {
    return { width: 0, height: Math.max(0, Math.round(rect.height)) };
  }
  return { width: Math.max(0, Math.round(rect.width)), height: 0 };
}

/** Visible galaxy viewport — excludes the Studio panel dock. */
export function measureViewLayout(): ViewLayout {
  const occupy = measureStudioOccupy();
  const width = Math.max(1, window.innerWidth - occupy.width);
  const height = Math.max(1, window.innerHeight - occupy.height);
  return {
    width,
    height,
    aspect: width / height,
    studioWidth: occupy.width,
    studioHeight: occupy.height,
  };
}

/** Publish CSS vars so the canvas can sit in the free region. */
export function applyViewLayoutCss(layout: ViewLayout = measureViewLayout()): ViewLayout {
  const root = document.documentElement;
  root.style.setProperty('--studio-occupy-x', `${layout.studioWidth}px`);
  root.style.setProperty('--studio-occupy-y', `${layout.studioHeight}px`);
  root.style.setProperty('--view-width', `${layout.width}px`);
  root.style.setProperty('--view-height', `${layout.height}px`);
  return layout;
}
