import {
  applyPreset,
  getDefaultPreset,
  getPresetsForType,
} from '../galaxy/presets';
import { randomizeCurrentGalaxy } from '../galaxy/randomizeVariation';

import {
  GALAXY_TYPE_LABELS,
  GALAXY_TYPES,
  type GalaxyParams,
  type GalaxyType,
} from '../galaxy/types';
import { buildShareUrl, writeParamsToUrl } from '../utils/urlState';
import { paintPresetThumbnail } from './presetThumbnails';

export interface PanelCallbacks {
  onRegenerate: (options?: { morph?: boolean }) => void;
  onVisualUpdate: () => void;
  onParamsApplied: (options?: { morph?: boolean }) => void;
  /** Fired when the Studio panel opens, closes, or changes dock size. */
  onLayoutChange?: () => void;
}

function debounce(fn: () => void, ms: number): () => void {
  let timer = 0;
  return () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fn, ms);
  };
}

function formatValue(value: number, step: number): string {
  if (step >= 1) return String(Math.round(value));
  const decimals = String(step).split('.')[1]?.length ?? 2;
  return value.toFixed(Math.min(decimals, 3));
}

function clampToRange(
  value: number,
  minAttr: string,
  maxAttr: string,
): number {
  let next = value;
  const min = Number(minAttr);
  const max = Number(maxAttr);
  if (Number.isFinite(min)) next = Math.max(min, next);
  if (Number.isFinite(max)) next = Math.min(max, next);
  return next;
}

function ensureNumberInput(
  range: HTMLInputElement,
  id: string,
): HTMLInputElement {
  const existing = range
    .closest('.field')
    ?.querySelector<HTMLInputElement>(`input.studio__num[data-num="${id}"]`);
  if (existing) return existing;

  const readout = range
    .closest('.field')
    ?.querySelector<HTMLElement>(`[data-readout="${id}"]`);
  const num = document.createElement('input');
  num.type = 'number';
  num.className = 'studio__num';
  num.dataset.num = id;
  num.min = range.min;
  num.max = range.max;
  num.step = range.step || 'any';
  num.setAttribute('aria-label', `${id} value`);
  if (readout) readout.replaceWith(num);
  else range.insertAdjacentElement('beforebegin', num);
  return num;
}

export function createStudioPanel(
  params: GalaxyParams,
  callbacks: PanelCallbacks,
): { syncFromParams: () => void } {
  const root = document.querySelector<HTMLElement>('#studio');
  const toggle = document.querySelector<HTMLButtonElement>('#studio-toggle');
  if (!root) {
    throw new Error('Missing #studio element');
  }

  const seedInput = root.querySelector<HTMLInputElement>('#seed-input')!;
  const randomizeBtn = root.querySelector<HTMLButtonElement>('#seed-randomize')!;
  const copyBtn = root.querySelector<HTMLButtonElement>('#seed-copy')!;
  const typeRow = root.querySelector<HTMLElement>('#type-row')!;
  const presetGrid = root.querySelector<HTMLElement>('#preset-grid')!;
  const presetsDetails = root.querySelector<HTMLDetailsElement>('#presets-details');
  const activeLabel = root.querySelector<HTMLElement>('#presets-active-label');

  let activePreset = getDefaultPreset(params.galaxyType).name;
  const matched = getPresetsForType(params.galaxyType).find(
    (p) => p.params.seed === params.seed,
  );
  if (matched) activePreset = matched.name;

  const persist = () => writeParamsToUrl(params);

  const regenerate = debounce(() => {
    persist();
    callbacks.onRegenerate({ morph: true });
  }, 120);

  const visualUpdate = () => {
    persist();
    callbacks.onVisualUpdate();
  };

  const updatePresetActive = () => {
    presetGrid.querySelectorAll<HTMLButtonElement>('.preset-card').forEach((card) => {
      card.classList.toggle('is-active', card.dataset.preset === activePreset);
    });
    if (activeLabel) {
      activeLabel.textContent = activePreset ? `· ${activePreset}` : '';
    }
  };

  const renderPresets = () => {
    presetGrid.innerHTML = '';
    const list = document.createElement('div');
    list.className = 'preset-group__list';

    for (const preset of getPresetsForType(params.galaxyType)) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'preset-card';
      card.dataset.preset = preset.name;

      const canvas = document.createElement('canvas');
      canvas.className = 'preset-card__thumb';
      paintPresetThumbnail(canvas, preset.params);

      const meta = document.createElement('div');
      const isDefault = preset.name === getDefaultPreset(params.galaxyType).name;
      meta.innerHTML = `<div class="preset-card__name">${preset.name}</div>
        <div class="preset-card__meta">${isDefault ? 'Default' : 'Variation'}</div>`;

      card.append(canvas, meta);
      card.addEventListener('click', () => {
        Object.assign(params, applyPreset(params, preset));
        activePreset = preset.name;
        syncFromParams();
        updatePresetActive();
        persist();
        callbacks.onParamsApplied({ morph: true });
      });
      list.appendChild(card);
    }

    presetGrid.appendChild(list);
    updatePresetActive();
  };

  const applyTypeDefault = (type: GalaxyType) => {
    const preset = getDefaultPreset(type);
    Object.assign(params, applyPreset(params, preset));
    activePreset = preset.name;
    syncTypeButtons();
    renderPresets();
    syncFromParams();
    if (presetsDetails) presetsDetails.open = true;
    persist();
    callbacks.onParamsApplied({ morph: true });
  };

  seedInput.value = params.seed;

  // Randomize: keep galaxy type, roll a full in-family variation (shape + colors + seed)
  randomizeBtn.addEventListener('click', () => {
    Object.assign(params, randomizeCurrentGalaxy(params));
    activePreset = '';
    syncFromParams();
    persist();
    callbacks.onParamsApplied({ morph: false });
  });

  copyBtn.addEventListener('click', async () => {
    persist();
    const url = buildShareUrl(params);
    try {
      await navigator.clipboard.writeText(url);
      copyBtn.textContent = 'Copied';
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy Galaxy Link';
      }, 1400);
    } catch {
      window.prompt('Copy this galaxy link:', url);
    }
  });

  typeRow.innerHTML = '';
  for (const type of GALAXY_TYPES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'type-row__btn';
    if (type === 'custom') btn.classList.add('type-row__btn--wide');
    btn.dataset.type = type;
    btn.textContent = GALAXY_TYPE_LABELS[type];
    btn.title = GALAXY_TYPE_LABELS[type];
    btn.addEventListener('click', () => {
      if (params.galaxyType === type) return;
      applyTypeDefault(type);
    });
    typeRow.appendChild(btn);
  }

  const syncTypeButtons = () => {
    typeRow.querySelectorAll<HTMLButtonElement>('.type-row__btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.type === params.galaxyType);
    });
  };

  const bindRange = (
    id: string,
    key: keyof GalaxyParams,
    mode: 'regen' | 'visual',
  ) => {
    const range = root.querySelector<HTMLInputElement>(`#${id}`)!;
    const num = ensureNumberInput(range, id);
    const step = Number(range.step) || 1;

    const commit = (raw: number, from: 'range' | 'num') => {
      if (!Number.isFinite(raw)) {
        sync();
        return;
      }
      const value = clampToRange(raw, range.min, range.max);
      (params[key] as number) = value;
      range.value = String(value);
      if (from === 'range' || document.activeElement !== num) {
        num.value = formatValue(value, step);
      } else {
        num.value = String(value);
      }
      if (mode === 'visual') visualUpdate();
      else regenerate();
    };

    const sync = () => {
      const value = params[key];
      if (typeof value !== 'number') return;
      range.value = String(value);
      if (document.activeElement !== num) {
        num.value = formatValue(value, step);
      }
    };

    range.addEventListener('input', () => {
      commit(Number(range.value), 'range');
    });

    num.addEventListener('change', () => {
      commit(Number(num.value), 'num');
    });

    num.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        num.blur();
      }
    });

    return sync;
  };

  const bindColor = (id: string, key: 'insideColor' | 'outsideColor') => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    const sync = () => {
      input.value = params[key];
    };
    input.addEventListener('input', () => {
      params[key] = input.value;
      regenerate();
    });
    return sync;
  };

  const bindToggle = (
    id: string,
    key: 'nebulaEnabled' | 'rotationEnabled',
    onChange?: () => void,
  ) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    const readout = root.querySelector<HTMLElement>(`[data-readout="${id}"]`);

    const sync = () => {
      input.checked = Boolean(params[key]);
      if (readout) readout.textContent = params[key] ? 'On' : 'Off';
    };

    input.addEventListener('change', () => {
      params[key] = input.checked;
      if (readout) readout.textContent = input.checked ? 'On' : 'Off';
      onChange?.();
      visualUpdate();
    });

    return sync;
  };

  const nebulaControls = root.querySelector<HTMLElement>('#nebula-controls');
  const rotationControls = root.querySelector<HTMLElement>('#rotation-controls');

  const syncNebulaControlsVisibility = () => {
    if (!nebulaControls) return;
    nebulaControls.classList.toggle('is-hidden', !params.nebulaEnabled);
  };

  const syncRotationControlsVisibility = () => {
    if (!rotationControls) return;
    rotationControls.classList.toggle('is-hidden', !params.rotationEnabled);
  };

  const syncers = [
    bindRange('count', 'count', 'regen'),
    bindRange('radius', 'radius', 'regen'),
    bindRange('branches', 'branches', 'regen'),
    bindRange('spin', 'spin', 'regen'),
    bindRange('eccentricity', 'eccentricity', 'regen'),
    bindRange('starDistribution', 'starDistribution', 'regen'),
    bindRange('randomness', 'randomness', 'regen'),
    bindRange('randomnessPower', 'randomnessPower', 'regen'),
    bindRange('size', 'size', 'visual'),
    bindToggle(
      'rotationEnabled',
      'rotationEnabled',
      syncRotationControlsVisibility,
    ),
    bindRange('rotationSpeed', 'rotationSpeed', 'visual'),
    bindRange('armLength', 'armLength', 'regen'),
    bindRange('armWidth', 'armWidth', 'regen'),
    bindRange('armEccentricity', 'armEccentricity', 'regen'),
    bindRange('armTaper', 'armTaper', 'regen'),
    bindRange('armTipWidth', 'armTipWidth', 'regen'),
    bindRange('armAttach', 'armAttach', 'regen'),
    bindRange('armSpread', 'armSpread', 'regen'),
    bindRange('armFill', 'armFill', 'regen'),
    bindRange('coreSize', 'coreSize', 'regen'),
    bindRange('coreShape', 'coreShape', 'regen'),
    bindRange('coreEmphasis', 'coreEmphasis', 'regen'),
    bindRange('bulgeStrength', 'bulgeStrength', 'regen'),
    bindRange('diskThickness', 'diskThickness', 'regen'),
    bindRange('barLength', 'barLength', 'regen'),
    bindRange('barWidth', 'barWidth', 'regen'),
    bindRange('clusterStrength', 'clusterStrength', 'regen'),
    bindRange('clusterCount', 'clusterCount', 'regen'),
    bindRange('clusterSize', 'clusterSize', 'regen'),
    bindRange('clusterDistance', 'clusterDistance', 'regen'),
    bindRange('clusterOrbitSpread', 'clusterOrbitSpread', 'regen'),
    bindRange('clusterThickness', 'clusterThickness', 'regen'),
    bindRange('clusterBrightness', 'clusterBrightness', 'regen'),
    bindRange('colorFalloff', 'colorFalloff', 'regen'),
    bindRange('bloomStrength', 'bloomStrength', 'visual'),
    bindRange('bloomRadius', 'bloomRadius', 'visual'),
    bindRange('bloomThreshold', 'bloomThreshold', 'visual'),
    bindToggle('nebulaEnabled', 'nebulaEnabled', syncNebulaControlsVisibility),
    bindRange('nebulaIntensity', 'nebulaIntensity', 'visual'),
    bindRange('nebulaHeight', 'nebulaHeight', 'visual'),
    bindRange('nebulaSoftness', 'nebulaSoftness', 'visual'),
    bindRange('nebulaDensity', 'nebulaDensity', 'visual'),
    bindRange('nebulaSwirl', 'nebulaSwirl', 'visual'),
    bindColor('insideColor', 'insideColor'),
    bindColor('outsideColor', 'outsideColor'),
  ];

  const syncTypeVisibility = () => {
    const type = params.galaxyType;
    root.querySelectorAll<HTMLElement>('[data-show-types]').forEach((el) => {
      const allowed = (el.dataset.showTypes ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      el.classList.toggle('is-hidden', !allowed.includes(type));
    });
  };

  const syncFromParams = () => {
    seedInput.value = params.seed;
    syncTypeButtons();
    syncTypeVisibility();
    for (const sync of syncers) sync();
    syncNebulaControlsVisibility();
    syncRotationControlsVisibility();
    updatePresetActive();
  };

  if (toggle) {
    const setCollapsed = (collapsed: boolean) => {
      root.classList.toggle('is-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.textContent = collapsed ? 'Studio' : 'Close';
      callbacks.onLayoutChange?.();
    };

    const mobile = window.matchMedia('(max-width: 860px)');
    setCollapsed(mobile.matches);

    toggle.addEventListener('click', () => {
      setCollapsed(!root.classList.contains('is-collapsed'));
    });

    mobile.addEventListener('change', (event) => {
      setCollapsed(event.matches);
    });
  } else {
    callbacks.onLayoutChange?.();
  }

  // Panel width/height can change with content; keep the canvas viewport in sync
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      callbacks.onLayoutChange?.();
    });
    ro.observe(root);
  }

  syncTypeButtons();
  renderPresets();
  syncFromParams();
  if (presetsDetails) presetsDetails.open = true;

  return { syncFromParams };
}
