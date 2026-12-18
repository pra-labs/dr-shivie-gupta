import React from 'react';
import { BackdropId, Palette } from './types';

function seededRandom(seed: number, index: number): number {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const fullCover: React.CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  overflow: 'hidden',
  pointerEvents: 'none',
};

const IMPLEMENTED_BACKDROPS = [
  'organic-blobs',
  'radial-glow',
  'grain-mist',
  'horizon-waves',
  'floating-particles',
  'concentric-ripples',
  'editorial-grid',
  'diagonal-wash',
  'aurora-drift',
  'botanical-shadow',
  'warm-vignette',
  'minimal-horizon',
];

// Preset-library ids -> implemented renderers.
const BACKDROP_ALIASES: Record<string, string> = {
  'warm-linen': 'grain-mist',
  'sage-mist': 'botanical-shadow',
  'dusk-gradient': 'diagonal-wash',
  'midnight-velvet': 'floating-particles',
  'rose-glow': 'radial-glow',
  'auric-violet': 'aurora-drift',
  'terracotta-earth': 'minimal-horizon',
  'ocean-depth': 'horizon-waves',
  'sacred-saffron': 'concentric-ripples',
  'crimson-ember': 'warm-vignette',
};

export function resolveBackdropId(id: string): string {
  if (IMPLEMENTED_BACKDROPS.includes(id)) return id;
  if (BACKDROP_ALIASES[id]) return BACKDROP_ALIASES[id];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return IMPLEMENTED_BACKDROPS[h % IMPLEMENTED_BACKDROPS.length];
}

export const BackdropRenderer: React.FC<{
  id: BackdropId;
  palette: Palette;
  frame: number;
  seed: number;
}> = ({ id, palette, frame, seed: rawSeed }) => {
  const t = frame * 0.025;
  const seed = rawSeed % 997; // keep sin() arguments well-conditioned for 32-bit hashes

  switch (resolveBackdropId(id)) {
    case 'organic-blobs': {
      const dx1 = Math.sin(t + seed) * 35;
      const dy1 = Math.cos(t * 0.8 + seed) * 28;
      const dx2 = Math.cos(t * 0.7 + seed * 2) * 40;
      const dy2 = Math.sin(t * 0.9 + seed * 2) * 32;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover} preserveAspectRatio="xMidYMid slice">
            <defs>
              <filter id={`blur-${seed}`} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="80" />
              </filter>
            </defs>
            <g filter={`url(#blur-${seed})`} opacity={0.45}>
              <circle cx={280 + dx1} cy={460 + dy1} r={340} fill={palette.bgAlt} />
              <circle cx={820 + dx2} cy={1380 + dy2} r={420} fill={palette.secondary} opacity={0.35} />
              <circle cx={540 - dx1 * 0.6} cy={960 + dy2 * 0.5} r={260} fill={palette.highlight} opacity={0.22} />
            </g>
          </svg>
        </div>
      );
    }

    case 'radial-glow': {
      const pulse = 1 + Math.sin(t * 1.1 + seed) * 0.08;
      const cx = 50 + Math.sin(t * 0.5 + seed) * 6;
      const cy = 42 + Math.cos(t * 0.4 + seed) * 5;
      return (
        <div
          style={{
            ...fullCover,
            backgroundColor: palette.bg,
            backgroundImage: `radial-gradient(circle at ${cx}% ${cy}%, ${palette.highlight}33 0%, ${palette.bgAlt}88 ${38 * pulse}%, ${palette.bg} 78%)`,
          }}
        />
      );
    }

    case 'grain-mist':
    default: {
      const shiftX = Math.sin(t * 0.6 + seed) * 24;
      const shiftY = Math.cos(t * 0.5 + seed) * 24;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <div
            style={{
              ...fullCover,
              background: `linear-gradient(155deg, ${palette.bg} 0%, ${palette.bgAlt} 55%, ${palette.secondary}33 100%)`,
              transform: `translate(${shiftX}px, ${shiftY}px) scale(1.06)`,
            }}
          />
          <svg viewBox="0 0 400 400" style={{ ...fullCover, opacity: 0.08, mixBlendMode: 'multiply' }}>
            <filter id={`noise-${seed}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed={seed} />
            </filter>
            <rect width="100%" height="100%" filter={`url(#noise-${seed})`} />
          </svg>
        </div>
      );
    }

    case 'horizon-waves': {
      const phase = t * 1.2 + seed;
      const wavePath = (yBase: number, amp: number, freq: number, offset: number) => {
        const y1 = yBase + Math.sin(phase + offset) * amp;
        const y2 = yBase + Math.cos(phase * 0.9 + offset + 1.5) * amp;
        const y3 = yBase + Math.sin(phase * 1.1 + offset + 3) * amp;
        return `M 0 ${y1} Q 270 ${y2} 540 ${yBase} T 1080 ${y3} L 1080 1920 L 0 1920 Z`;
      };
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover} preserveAspectRatio="none">
            <path d={wavePath(1120, 48, 1, 0)} fill={palette.bgAlt} opacity={0.8} />
            <path d={wavePath(1320, 56, 1, 1.4)} fill={palette.secondary} opacity={0.28} />
            <path d={wavePath(1520, 42, 1, 2.8)} fill={palette.accent} opacity={0.14} />
          </svg>
        </div>
      );
    }

    case 'floating-particles': {
      const particles = Array.from({ length: 18 }, (_, i) => {
        const baseX = seededRandom(seed, i * 3) * 1080;
        const baseY = seededRandom(seed, i * 3 + 1) * 1920;
        const r = 4 + seededRandom(seed, i * 3 + 2) * 14;
        const speed = 0.4 + seededRandom(seed, i * 5) * 0.8;
        const y = ((baseY - frame * speed * 1.4) % 1980 + 1980) % 1980 - 30;
        const x = baseX + Math.sin(t * speed + i) * 28;
        const opacity = 0.14 + (i % 4) * 0.08;
        return { x, y, r, opacity };
      });
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover}>
            {particles.map((p, idx) => (
              <circle
                key={idx}
                cx={p.x}
                cy={p.y}
                r={p.r}
                fill={idx % 3 === 0 ? palette.highlight : palette.secondary}
                opacity={p.opacity}
              />
            ))}
          </svg>
        </div>
      );
    }

    case 'concentric-ripples': {
      const rings = [0, 1, 2, 3, 4];
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover}>
            {rings.map((idx) => {
              const progress = ((t * 0.22 + idx * 0.2 + seed * 0.1) % 1);
              const radius = 80 + progress * 760;
              const opacity = (1 - progress) * 0.25;
              return (
                <circle
                  key={idx}
                  cx={540}
                  cy={840}
                  r={radius}
                  fill="none"
                  stroke={idx % 2 === 0 ? palette.secondary : palette.accent}
                  strokeWidth={2.5}
                  opacity={opacity}
                />
              );
            })}
          </svg>
        </div>
      );
    }

    case 'editorial-grid': {
      const offset = (frame * 0.35) % 90;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover}>
            <defs>
              <pattern
                id={`grid-${seed}`}
                width="90"
                height="90"
                patternUnits="userSpaceOnUse"
                patternTransform={`translate(0, ${offset})`}
              >
                <path
                  d="M 90 0 L 0 0 0 90"
                  fill="none"
                  stroke={palette.secondary}
                  strokeWidth="1"
                  opacity="0.18"
                />
              </pattern>
            </defs>
            <rect width="1080" height="1920" fill={`url(#grid-${seed})`} />
          </svg>
        </div>
      );
    }

    case 'diagonal-wash': {
      const angle = 132 + Math.sin(t * 0.5 + seed) * 6;
      const stop = 48 + Math.cos(t * 0.6 + seed) * 8;
      return (
        <div
          style={{
            ...fullCover,
            background: `linear-gradient(${angle}deg, ${palette.bg} 0%, ${palette.bgAlt} ${stop}%, ${palette.secondary}38 100%)`,
          }}
        />
      );
    }

    case 'aurora-drift': {
      const x1 = 30 + Math.sin(t * 0.7 + seed) * 20;
      const x2 = 70 + Math.cos(t * 0.6 + seed) * 20;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <div
            style={{
              ...fullCover,
              background: `
                radial-gradient(ellipse 70% 45% at ${x1}% 25%, ${palette.accent}33, transparent 70%),
                radial-gradient(ellipse 65% 50% at ${x2}% 70%, ${palette.highlight}2E, transparent 72%)
              `,
            }}
          />
        </div>
      );
    }

    case 'botanical-shadow': {
      const sway = Math.sin(t * 0.8 + seed) * 4;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <svg viewBox="0 0 1080 1920" style={fullCover}>
            <g
              transform={`translate(900, 120) rotate(${sway})`}
              fill={palette.secondary}
              opacity={0.14}
            >
              <ellipse cx="-180" cy="240" rx="220" ry="65" transform="rotate(-28 -180 240)" />
              <ellipse cx="-260" cy="440" rx="250" ry="72" transform="rotate(-14 -260 440)" />
              <ellipse cx="-140" cy="640" rx="200" ry="58" transform="rotate(-36 -140 640)" />
            </g>
          </svg>
        </div>
      );
    }

    case 'warm-vignette': {
      const breathe = 62 + Math.sin(t * 0.9 + seed) * 5;
      return (
        <div
          style={{
            ...fullCover,
            backgroundColor: palette.bg,
            backgroundImage: `radial-gradient(circle at 50% 50%, ${palette.bg} ${breathe - 25}%, ${palette.bgAlt} ${breathe}%, ${palette.secondary}44 100%)`,
          }}
        />
      );
    }

    case 'minimal-horizon': {
      const lineY = 1180 + Math.sin(t * 0.6 + seed) * 10;
      return (
        <div style={{ ...fullCover, backgroundColor: palette.bg }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${(lineY / 1920) * 100}%`,
              bottom: 0,
              backgroundColor: palette.bgAlt,
              opacity: 0.75,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '12%',
              right: '12%',
              top: `${(lineY / 1920) * 100}%`,
              height: 2,
              backgroundColor: palette.secondary,
              opacity: 0.35,
            }}
          />
        </div>
      );
    }
  }
};
