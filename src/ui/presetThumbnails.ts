import {
  getArmOuterRadius,
  getArmStartRadius,
} from '../galaxy/distributions';
import type { GalaxyParams } from '../galaxy/types';
import { mix } from '../galaxy/types';

/** Params used to sketch a face-on silhouette close to the live galaxy. */
export type ThumbnailStyle = Pick<
  GalaxyParams,
  | 'insideColor'
  | 'outsideColor'
  | 'galaxyType'
  | 'eccentricity'
  | 'branches'
  | 'spin'
  | 'armSpread'
  | 'armLength'
  | 'armWidth'
  | 'armTaper'
  | 'armTipWidth'
  | 'armAttach'
  | 'armEccentricity'
  | 'coreSize'
  | 'coreShape'
  | 'bulgeStrength'
  | 'radius'
  | 'barLength'
  | 'barWidth'
>;

export function paintPresetThumbnail(
  canvas: HTMLCanvasElement,
  style: ThumbnailStyle,
): void {
  const size = 72;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#020308';
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);

  const e = Math.max(0, style.eccentricity ?? 0);
  ctx.scale(1 + e * 0.55, Math.max(0.35, 1 - e * 0.4));

  switch (style.galaxyType) {
    case 'barred':
      drawBarred(ctx, size, style);
      break;
    case 'elliptical':
      drawElliptical(ctx, size, style);
      break;
    case 'irregular':
      drawIrregular(ctx, size, style);
      break;
    case 'custom':
    case 'spiral':
    default:
      drawSpiral(ctx, size, style);
      break;
  }

  ctx.restore();
}

function branchBaseAngle(arm: number, arms: number, spread: number): number {
  const n = Math.max(arms, 1);
  const t = Math.min(1, Math.max(0, spread));
  const even = (arm / n) * Math.PI * 2;
  const span = mix(Math.PI * 2, 0.85, t);
  const clustered = -span / 2 + ((arm + 0.5) / n) * span;
  return mix(even, clustered, t);
}

function worldScale(size: number, style: ThumbnailStyle): number {
  const params = style as GalaxyParams;
  const outer = Math.max(
    Math.max(0.8, style.radius || 5) * 0.55,
    getArmOuterRadius(params),
  );
  return (size * 0.42) / outer;
}

function drawCore(
  ctx: CanvasRenderingContext2D,
  r0: number,
  style: ThumbnailStyle,
): void {
  const bulge = Math.min(1.5, Math.max(0, style.bulgeStrength ?? 0.5));
  const coreShape = Math.min(1, Math.max(0, style.coreShape ?? 0));
  const glow = Math.max(1.5, r0 * mix(1.05, 1.35, Math.min(1, bulge)));

  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, glow);
  g.addColorStop(
    0,
    withAlpha(style.insideColor, mix(0.5, 0.95, Math.min(1, bulge))),
  );
  g.addColorStop(0.55, withAlpha(style.insideColor, 0.22));
  g.addColorStop(1, withAlpha(style.insideColor, 0));
  ctx.fillStyle = g;

  if (coreShape > 0.05) {
    const n = 2 + coreShape * 4;
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const rr =
        glow *
        Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
      if (i === 0) ctx.moveTo(c * rr, s * rr);
      else ctx.lineTo(c * rr, s * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, glow, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpiral(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: ThumbnailStyle,
): void {
  const arms = Math.max(0, Math.min(8, Math.round(style.branches ?? 0)));
  const s = worldScale(size, style);
  const params = style as GalaxyParams;
  const r0World = getArmStartRadius(params);
  const rMaxWorld = Math.max(r0World + 0.05, getArmOuterRadius(params));
  const r0 = r0World * s;
  const rMax = rMaxWorld * s;
  const spin = Number.isFinite(style.spin) ? style.spin! : 1;
  const spread = style.armSpread ?? 0;
  const widthT = Math.min(1.2, Math.max(0, style.armWidth ?? 0.4));
  const taperT = Math.min(1, Math.max(0, style.armTaper ?? 0.5));
  const tipWidth = Math.min(1, Math.max(0, style.armTipWidth ?? 0));
  const tipScale = mix(0.08, 1, tipWidth);
  const rootStroke = mix(0.9, 3.2, widthT);
  const taperStart = mix(0.2, 0.78, Math.min(1, taperT));

  drawCore(ctx, Math.max(r0, size * 0.04), style);

  if (arms < 1) {
    ctx.beginPath();
    ctx.strokeStyle = withAlpha(style.outsideColor, 0.45);
    ctx.lineWidth = 1.2;
    ctx.arc(0, 0, rMax * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  for (let arm = 0; arm < arms; arm++) {
    const base = branchBaseAngle(arm, arms, spread);

    const strokeArm = (
      t0: number,
      t1: number,
      width: number,
      alpha: number,
    ) => {
      ctx.beginPath();
      const steps = 48;
      const i0 = Math.floor(t0 * steps);
      const i1 = Math.ceil(t1 * steps);
      for (let i = i0; i <= i1; i++) {
        const t = i / steps;
        const rWorld = r0World + t * (rMaxWorld - r0World);
        const r = rWorld * s;
        const a = base + Math.max(0, rWorld - r0World) * spin;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === i0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = withAlpha(
        iLerpColor(style.insideColor, style.outsideColor, 0.2 + arm * 0.07),
        alpha,
      );
      ctx.lineWidth = Math.max(0.45, width);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    strokeArm(0, Math.max(taperStart, 0.55), rootStroke * 2.0, 0.22);
    strokeArm(0, Math.max(taperStart, 0.55), rootStroke, 0.9);
    strokeArm(Math.min(taperStart, 0.95), 1, rootStroke * tipScale * 0.95, 0.8);
  }
}

function drawBarred(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: ThumbnailStyle,
): void {
  const s = worldScale(size, style);
  const R = style.radius || 5;
  const barHalf = R * mix(0.22, 0.52, style.barLength ?? 0.55) * s;
  const barW = mix(1.4, 3.4, style.barWidth ?? 0.22);
  const arms = Math.max(2, Math.min(6, Math.round(style.branches ?? 2)));
  const spin = Number.isFinite(style.spin) ? style.spin! : 1;
  const attach = Math.min(1, Math.max(0, style.armAttach ?? 0.9));
  const barHalfWorld = R * mix(0.22, 0.52, style.barLength ?? 0.55);
  const r0World = barHalfWorld * mix(1, 0.98, attach);
  const rMaxWorld = Math.max(
    r0World + Math.max(0.12, barHalfWorld * 0.08),
    getArmOuterRadius(style as GalaxyParams),
  );
  const widthT = Math.min(1.2, Math.max(0, style.armWidth ?? 0.4));
  const tipWidth = Math.min(1, Math.max(0, style.armTipWidth ?? 0));
  const tipScale = mix(0.1, 1, tipWidth);
  const rootStroke = mix(0.9, 2.8, widthT);
  const armEcc = Math.min(1, Math.max(0, style.armEccentricity ?? 0));
  const tall = mix(1, 1.75, armEcc);
  const coreScale = mix(0.14, 0.36, style.coreSize ?? 0.5);
  const bulgeR = R * coreScale * s;

  drawCore(ctx, Math.max(bulgeR, size * 0.05), style);

  // Straight bar through the core
  ctx.strokeStyle = withAlpha(style.insideColor, 0.92);
  ctx.lineWidth = barW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-barHalf, 0);
  ctx.lineTo(barHalf, 0);
  ctx.stroke();

  for (let arm = 0; arm < arms; arm++) {
    const base =
      (style.armSpread ?? 0) < 0.05 && arms === 2
        ? arm % 2 === 0
          ? 0
          : Math.PI
        : branchBaseAngle(arm, arms, style.armSpread ?? 0);
    const strokeArm = (t0: number, t1: number, width: number, alpha: number) => {
      ctx.beginPath();
      const steps = 44;
      const i0 = Math.floor(t0 * steps);
      const i1 = Math.ceil(t1 * steps);
      for (let i = i0; i <= i1; i++) {
        const t = i / steps;
        const rWorld = r0World + t * (rMaxWorld - r0World);
        const wind = Math.max(0, rWorld - r0World) * spin;
        const a = base + wind;
        const x = Math.cos(a) * rWorld * s;
        const y = Math.sin(a) * rWorld * s * tall;
        if (i === i0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = withAlpha(
        iLerpColor(style.insideColor, style.outsideColor, 0.35 + arm * 0.08),
        alpha,
      );
      ctx.lineWidth = Math.max(0.5, width);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    };

    strokeArm(0, 0.55, rootStroke * 1.9, 0.25);
    strokeArm(0, 0.6, rootStroke, 0.9);
    strokeArm(0.55, 1, rootStroke * tipScale * 0.9, 0.8);
  }
}

function drawElliptical(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: ThumbnailStyle,
): void {
  const eps = Math.min(0.96, Math.max(0, style.eccentricity ?? 0));
  const coreSize = Math.min(1, Math.max(0, style.coreSize ?? 0.7));
  const scale = size * mix(0.28, 0.4, coreSize);
  const a = scale;
  const b = scale * Math.max(0.04, 1 - eps);
  const shape = Math.min(1, Math.max(0, style.coreShape ?? 0));
  const n = 2 + shape * 6;

  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(a, b));
  g.addColorStop(0, withAlpha(style.insideColor, 0.9));
  g.addColorStop(0.55, withAlpha(style.insideColor, 0.35));
  g.addColorStop(1, withAlpha(style.outsideColor, 0.15));
  ctx.fillStyle = g;

  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const ang = (i / 72) * Math.PI * 2;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const x = a * Math.sign(c || 1) * Math.pow(Math.abs(c), 2 / n);
    const y = b * Math.sign(s || 1) * Math.pow(Math.abs(s), 2 / n);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = withAlpha(style.outsideColor, 0.4);
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawIrregular(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: ThumbnailStyle,
): void {
  const branches = Math.max(2, Math.round(style.branches ?? 5));
  const clumpCount = 4 + Math.round(branches % 4);
  const spin = style.spin ?? 0.4;
  const e = style.eccentricity ?? 0.35;

  for (let i = 0; i < clumpCount; i++) {
    const ang = (i / clumpCount) * Math.PI * 2 + spin * 0.3;
    const anchorR = size * (0.1 + (i / clumpCount) * 0.22);
    const cx = Math.cos(ang) * anchorR + e * size * 0.08;
    const cy = Math.sin(ang) * anchorR * (0.7 + (i % 3) * 0.1);
    const rr = size * (0.07 + (i % 3) * 0.02);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    g.addColorStop(0, withAlpha(style.insideColor, 0.7));
    g.addColorStop(1, withAlpha(style.outsideColor, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function withAlpha(hex: string, alpha: number): string {
  const c = hexToRgb(hex);
  if (!c) return hex;
  return `rgba(${c.r},${c.g},${c.b},${Math.min(1, Math.max(0, alpha))})`;
}

function iLerpColor(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const r = Math.round(ca.r + (cb.r - ca.r) * t);
  const g = Math.round(ca.g + (cb.g - ca.g) * t);
  const bl = Math.round(ca.b + (cb.b - ca.b) * t);
  return `rgb(${r},${g},${bl})`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return null;
  return {
    r: parseInt(cleaned.slice(0, 2), 16),
    g: parseInt(cleaned.slice(2, 4), 16),
    b: parseInt(cleaned.slice(4, 6), 16),
  };
}
