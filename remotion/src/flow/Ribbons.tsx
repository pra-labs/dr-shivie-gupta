import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { seededRange } from './seed';

type Pt = [number, number];

const COLORS = ['#F3E3C3', '#E8CFA0'];
const POINTS = 6;
const TAU = Math.PI * 2;

const f = (n: number): string => n.toFixed(1);

/** Catmull-Rom through the points, emitted as cubic segments (no leading M). */
const smoothCurves = (pts: Pt[]): string => {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
};

/** Closed ribbon: smooth upper edge left->right, then smooth lower edge right->left. */
const ribbonPath = (upper: Pt[], lower: Pt[]): string => {
  const lowerRev = [...lower].reverse();
  const last = lowerRev[lowerRev.length - 1];
  return (
    `M${f(upper[0][0])} ${f(upper[0][1])}` +
    smoothCurves(upper) +
    ` L${f(lowerRev[0][0])} ${f(lowerRev[0][1])}` +
    smoothCurves(lowerRev) +
    ` L${f(last[0])} ${f(last[1])} Z`
  );
};

interface RibbonParams {
  period: number;
  baseY: number;
  amp: number;
  thick: number;
  opacity: number;
  blend: 'screen' | 'soft-light';
  phases: number[];
  wobblePhases: number[];
}

const buildParams = (seed: number, r: number): RibbonParams => {
  const salt = r * 100;
  const phases: number[] = [];
  const wobblePhases: number[] = [];
  for (let k = 0; k < POINTS; k++) {
    phases.push(seededRange(seed, salt + k, 0, TAU));
    wobblePhases.push(seededRange(seed, salt + 50 + k, 0, TAU));
  }
  return {
    period: seededRange(seed, salt + 1, 6, 11),
    // Spread ribbons through the upper two-thirds, wrapping the centre.
    // Two gentle ribbons hugging the top and bottom edges, clear of the face, hands and lap.
    baseY: [250, 1560][r] + seededRange(seed, salt + 2, -30, 30),
    amp: seededRange(seed, salt + 3, 30, 55),
    thick: seededRange(seed, salt + 4, 60, 90),
    opacity: seededRange(seed, salt + 5, 0.12, 0.2),
    blend: 'soft-light',
    phases,
    wobblePhases,
  };
};

const RIBBON_COUNT = 2;

/**
 * Soft translucent ribbon swirls. Driven by absolute frame so motion is continuous
 * across plate segments. Fully deterministic for a given seed.
 */
export const Ribbons: React.FC<{ seed: number }> = ({ seed }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;

  const params = Array.from({ length: RIBBON_COUNT }, (_, r) => buildParams(seed, r));
  const driftX = 18 * Math.sin((TAU * t) / 9);
  const driftY = 12 * Math.sin((TAU * t) / 13 + 1);
  const xs = Array.from({ length: POINTS }, (_, k) => -120 + (k * (width + 240)) / (POINTS - 1));

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <defs>
        {params.map((p, r) => (
          <linearGradient
            key={`ribbon-grad-${r}`}
            id={`flow-ribbon-grad-${r}`}
            gradientUnits="userSpaceOnUse"
            x1={0}
            x2={width}
            y1={0}
            y2={0}
          >
            <stop offset="0%" stopColor={COLORS[r]} stopOpacity={0} />
            <stop offset="45%" stopColor={COLORS[r]} stopOpacity={1} />
            <stop offset="100%" stopColor={COLORS[r]} stopOpacity={0.35} />
          </linearGradient>
        ))}
      </defs>
      <g transform={`translate(${f(driftX)} ${f(driftY)})`}>
        {params.map((p, r) => {
          const upper: Pt[] = [];
          const lower: Pt[] = [];
          for (let k = 0; k < POINTS; k++) {
            const phase = (TAU * t) / p.period + p.phases[k];
            const yc =
              p.baseY +
              p.amp * Math.sin(phase) +
              0.35 * p.amp * Math.sin(phase * 1.7 + p.wobblePhases[k]);
            const xc = xs[k] + 30 * Math.sin((TAU * t) / (p.period * 1.3) + p.wobblePhases[k]);
            const w = p.thick * (0.8 + 0.2 * Math.sin(phase + k * 0.5));
            upper.push([xc, yc - w / 2]);
            lower.push([xc, yc + w / 2]);
          }
          return (
            <path
              key={`ribbon-${r}`}
              d={ribbonPath(upper, lower)}
              fill={`url(#flow-ribbon-grad-${r})`}
              opacity={p.opacity}
              style={{ mixBlendMode: p.blend }}
            />
          );
        })}
      </g>
    </svg>
  );
};
