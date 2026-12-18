import React from 'react';
import { MotifId, Palette } from './types';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function drawProgress(beatFrame: number, duration = 36): number {
  return clamp01(beatFrame / duration);
}

function dash(
  length: number,
  progress: number
): { strokeDasharray: number; strokeDashoffset: number } {
  return {
    strokeDasharray: length,
    strokeDashoffset: length * (1 - progress),
  };
}

// Preset-library ids -> implemented motifs. Unlisted ids fall through to the hash-variant default.
const MOTIF_ALIASES: Record<string, string> = {
  'breath-waves': 'rippling-pond',
  'boundary-shield': 'protective-shield',
  'lotus-bloom': 'blooming-lotus',
  'chakra-lotus': 'blooming-lotus',
  'unwinding-spiral': 'spiral-calm',
  'open-hands': 'hands-cradle',
  'wave-horizon': 'anchored-boat',
  'two-orbits': 'orbiting-moons',
  'saturn-rings': 'orbiting-moons',
  'heart-pulse': 'sound-wave',
  'cracked-vessel': 'unraveling-knot',
  'compass-rose': 'compass-needle',
  'root-tree': 'growing-vine',
  'sunburst-arch': 'rising-sun',
  'balance-scales': 'balance-scale',
  'feather-calm': 'feather-float',
  'swan-feather': 'feather-float',
  'peacock-feather': 'feather-float',
  'aura-rings': 'interlocking-rings',
  'chakra-column': 'staircase-ascent',
  'bow-arrow': 'key-unlock',
  'trident-moon': 'lighthouse-beam',
  'lotus-flame': 'lantern-glow',
  'tarot-arch': 'open-window',
  'lightning-arch': 'prism-light',
  'star-compass': 'neural-network',
  'eclipse-ring': 'breathing-circle',
};

export const MotifRenderer: React.FC<{
  id: MotifId;
  palette: Palette;
  frame: number;
  beatFrame: number;
  /** Per-beat idle-phase offset (frames) so repeated motifs don't move in lockstep. */
  phase?: number;
}> = ({ id: rawId, palette, frame, beatFrame, phase = 0 }) => {
  const id = MOTIF_ALIASES[rawId] ?? rawId;
  const p = drawProgress(beatFrame, 34);
  const idle = (frame + phase) * 0.04;
  const floatY = Math.sin(idle) * 6;
  const breathe = 1 + Math.sin(idle * 0.85) * 0.05;

  const strokeBase = {
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  return (
    <svg
      viewBox="0 0 240 240"
      style={{
        width: '100%',
        height: '100%',
        overflow: 'visible',
        transform: `translateY(${floatY}px)`,
      }}
    >
      {(() => {
        switch (id) {
          case 'breathing-circle':
            return (
              <g transform={`translate(120,120) scale(${breathe}) translate(-120,-120)`}>
                <circle cx={120} cy={120} r={76} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(480, p)} />
                <circle cx={120} cy={120} r={48} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(302, p)} />
                <circle cx={120} cy={120} r={14} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'blooming-lotus':
            return (
              <g transform={`translate(120,130) scale(${0.96 + Math.sin(idle) * 0.04}) translate(-120,-130)`}>
                <path d="M120 52 C145 90, 145 135, 120 165 C95 135, 95 90, 120 52 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(260, p)} />
                <path d="M120 165 C80 155, 58 122, 66 86 C95 98, 112 128, 120 165 Z" {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(240, p)} />
                <path d="M120 165 C160 155, 182 122, 174 86 C145 98, 128 128, 120 165 Z" {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(240, p)} />
                <path d="M72 178 Q120 192 168 178" {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(110, p)} />
              </g>
            );

          case 'neural-network':
            return (
              <g>
                <path d="M60 80 L120 60 L180 90 L150 165 L80 155 Z" {...strokeBase} stroke={palette.secondary} strokeWidth={2.5} {...dash(460, p)} />
                <path d="M60 80 L150 165 M120 60 L80 155 M180 90 L80 155" {...strokeBase} stroke={palette.accent} strokeWidth={2} opacity={0.7} {...dash(420, p)} />
                {[
                  [60, 80],
                  [120, 60],
                  [180, 90],
                  [150, 165],
                  [80, 155],
                ].map(([cx, cy], i) => (
                  <circle key={i} cx={cx} cy={cy} r={8 + Math.sin(idle + i) * 1.5} fill={i % 2 === 0 ? palette.accent : palette.highlight} opacity={p} />
                ))}
              </g>
            );

          case 'rising-sun':
            return (
              <g>
                <path d="M40 160 L200 160" {...strokeBase} stroke={palette.secondary} strokeWidth={4} {...dash(160, p)} />
                <path d="M70 160 A50 50 0 0 1 170 160" {...strokeBase} stroke={palette.accent} strokeWidth={4.5} {...dash(160, p)} />
                {[-50, -25, 0, 25, 50].map((deg, i) => (
                  <line
                    key={i}
                    x1={120}
                    y1={92}
                    x2={120}
                    y2={72}
                    transform={`rotate(${deg + Math.sin(idle) * 2} 120 160)`}
                    {...strokeBase}
                    stroke={palette.highlight}
                    strokeWidth={3.5}
                    {...dash(24, p)}
                  />
                ))}
              </g>
            );

          case 'unraveling-knot':
            return (
              <g>
                <path
                  d="M52 120 C75 65, 165 65, 145 120 C128 165, 78 145, 98 108 C115 78, 168 108, 192 120"
                  {...strokeBase}
                  stroke={palette.accent}
                  strokeWidth={4.5}
                  {...dash(420, p)}
                />
                <circle cx={192} cy={120} r={6} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'balance-scale':
            return (
              <g>
                <line x1={120} y1={56} x2={120} y2={182} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(130, p)} />
                <line x1={82} y1={182} x2={158} y2={182} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(80, p)} />
                <g transform={`rotate(${Math.sin(idle * 0.9) * 5} 120 82)`}>
                  <line x1={62} y1={82} x2={178} y2={82} {...strokeBase} stroke={palette.secondary} strokeWidth={4} {...dash(120, p)} />
                  <path d="M48 128 Q62 146 76 128 Z" {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(90, p)} />
                  <path d="M164 128 Q178 146 192 128 Z" {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(90, p)} />
                </g>
              </g>
            );

          case 'protective-shield':
            return (
              <g transform={`scale(${0.98 + Math.sin(idle) * 0.02})`} style={{ transformOrigin: '120px 120px' }}>
                <path
                  d="M120 46 L178 70 V122 C178 158 152 184 120 198 C88 184 62 158 62 122 V70 Z"
                  {...strokeBase}
                  stroke={palette.accent}
                  strokeWidth={4.5}
                  {...dash(440, p)}
                />
                <path d="M98 122 L114 138 L146 104" {...strokeBase} stroke={palette.highlight} strokeWidth={4.5} {...dash(80, p)} />
              </g>
            );

          case 'open-window':
            return (
              <g>
                <rect x={60} y={54} width={120} height={132} rx={8} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(510, p)} />
                <line x1={120} y1={54} x2={120} y2={186} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(135, p)} />
                <line x1={60} y1={120} x2={180} y2={120} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(120, p)} />
                <circle cx={150} cy={86} r={10} fill={palette.highlight} opacity={p * (0.7 + Math.sin(idle) * 0.25)} />
              </g>
            );

          case 'compass-needle':
            return (
              <g>
                <circle cx={120} cy={120} r={74} {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(470, p)} />
                <g transform={`rotate(${Math.sin(idle * 0.8) * 14} 120 120)`}>
                  <polygon points="120,66 134,120 120,174 106,120" fill="none" stroke={palette.accent} strokeWidth={3.5} {...dash(260, p)} />
                  <circle cx={120} cy={120} r={6} fill={palette.highlight} opacity={p} />
                </g>
              </g>
            );

          case 'anchored-boat':
            return (
              <g transform={`rotate(${Math.sin(idle) * 3} 120 140)`}>
                <path d="M58 136 L182 136 L162 168 H78 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(290, p)} />
                <path d="M120 62 V136 M120 68 L162 120 H120" {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(210, p)} />
                <path d="M44 182 Q82 170 120 182 T196 182" {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(170, p)} />
              </g>
            );

          case 'growing-vine':
            return (
              <g>
                <path d="M120 192 C110 145, 138 115, 118 64" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(160, p)} />
                <path d="M118 140 C88 134, 78 112, 98 102 C112 108, 116 124, 118 140 Z" {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(110, p)} />
                <path d="M124 108 C154 102, 164 80, 144 70 C130 76, 126 92, 124 108 Z" {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(110, p)} />
              </g>
            );

          case 'rippling-pond':
            return (
              <g>
                <ellipse cx={120} cy={132} rx={78} ry={28} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(350, p)} />
                <ellipse cx={120} cy={132} rx={48 * breathe} ry={16 * breathe} {...strokeBase} stroke={palette.accent} strokeWidth={3.5} {...dash(220, p)} />
                <circle cx={120} cy={104 + Math.sin(idle * 1.4) * 5} r={7} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'interlocking-rings':
            return (
              <g>
                <circle cx={98 + Math.sin(idle) * 3} cy={120} r={44} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(280, p)} />
                <circle cx={142 - Math.sin(idle) * 3} cy={120} r={44} {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(280, p)} />
              </g>
            );

          case 'lighthouse-beam':
            return (
              <g>
                <polygon points="104,186 136,186 128,96 112,96" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(240, p)} />
                <circle cx={120} cy={84} r={10} fill={palette.highlight} opacity={p} />
                <path d="M134 80 L196 58 M134 88 L196 110" {...strokeBase} stroke={palette.secondary} strokeWidth={3} opacity={0.75 + Math.sin(idle) * 0.25} {...dash(140, p)} />
              </g>
            );

          case 'feather-float':
            return (
              <g transform={`rotate(${Math.sin(idle) * 6} 120 120)`}>
                <path d="M68 172 C92 126, 134 84, 178 62 C164 106, 132 146, 68 172 Z" {...strokeBase} stroke={palette.accent} strokeWidth={3.5} {...dash(290, p)} />
                <line x1={60} y1={180} x2={174} y2={66} {...strokeBase} stroke={palette.highlight} strokeWidth={3} {...dash(170, p)} />
              </g>
            );

          case 'hourglass-flow':
            return (
              <g>
                <path d="M74 58 H166 L120 120 L166 182 H74 L120 120 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(480, p)} />
                <line x1={120} y1={124} x2={120} y2={172} {...strokeBase} stroke={palette.highlight} strokeWidth={3} strokeDasharray="6 6" opacity={p} />
              </g>
            );

          case 'staircase-ascent':
            return (
              <g>
                <path d="M52 178 H90 V146 H128 V114 H166 V82 H194" {...strokeBase} stroke={palette.accent} strokeWidth={4.5} {...dash(260, p)} />
                <circle cx={182} cy={62 + Math.sin(idle) * 4} r={8} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'mirror-reflection':
            return (
              <g>
                <line x1={48} y1={120} x2={192} y2={120} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(145, p)} />
                <path d="M84 108 Q120 56 156 108" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(120, p)} />
                <path d="M84 132 Q120 184 156 132" {...strokeBase} stroke={palette.highlight} strokeWidth={3} opacity={0.7} {...dash(120, p)} />
              </g>
            );

          case 'candle-flame':
            return (
              <g>
                <rect x={100} y={116} width={40} height={70} rx={6} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(220, p)} />
                <path
                  d={`M120 ${54 + Math.sin(idle * 1.6) * 3} C136 78, 134 102, 120 108 C106 102, 104 78, 120 ${54 + Math.sin(idle * 1.6) * 3} Z`}
                  {...strokeBase}
                  stroke={palette.highlight}
                  strokeWidth={3.5}
                  {...dash(140, p)}
                />
              </g>
            );

          case 'bridge-arch':
            return (
              <g>
                <path d="M42 150 Q120 76 198 150" {...strokeBase} stroke={palette.accent} strokeWidth={4.5} {...dash(220, p)} />
                <line x1={42} y1={150} x2={198} y2={150} {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(160, p)} />
                <line x1={90} y1={122} x2={90} y2={150} {...strokeBase} stroke={palette.highlight} strokeWidth={3} {...dash(30, p)} />
                <line x1={150} y1={122} x2={150} y2={150} {...strokeBase} stroke={palette.highlight} strokeWidth={3} {...dash(30, p)} />
              </g>
            );

          case 'orbiting-moons':
            return (
              <g>
                <circle cx={120} cy={120} r={24} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(155, p)} />
                <ellipse cx={120} cy={120} rx={76} ry={32} transform="rotate(-24 120 120)" {...strokeBase} stroke={palette.secondary} strokeWidth={2.5} {...dash(360, p)} />
                <circle cx={120 + Math.cos(idle) * 68} cy={120 + Math.sin(idle) * 28} r={8} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'sound-wave':
            return (
              <g>
                {[64, 88, 112, 136, 160, 184].map((x, i) => {
                  const h = 24 + Math.abs(Math.sin(idle * 1.4 + i * 0.7)) * 56;
                  return (
                    <line
                      key={i}
                      x1={x}
                      y1={120 - h / 2}
                      x2={x}
                      y2={120 + h / 2}
                      {...strokeBase}
                      stroke={i % 2 === 0 ? palette.accent : palette.highlight}
                      strokeWidth={5}
                      {...dash(90, p)}
                    />
                  );
                })}
              </g>
            );

          case 'key-unlock':
            return (
              <g transform={`rotate(${Math.sin(idle * 0.7) * 5} 90 120)`}>
                <circle cx={84} cy={120} r={26} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(165, p)} />
                <path d="M110 120 H182 M158 120 V140 M176 120 V136" {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(120, p)} />
              </g>
            );

          case 'seed-sprout':
            return (
              <g>
                <path d="M56 176 H184" {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(130, p)} />
                <path d="M120 176 V106" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(75, p)} />
                <path d="M120 118 C92 108, 84 82, 108 78 C122 86, 122 104, 120 118 Z" {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(100, p)} />
              </g>
            );

          case 'mountain-peak':
            return (
              <g>
                <path d="M42 174 L104 76 L146 138 L168 106 L202 174 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(420, p)} />
                <circle cx={168} cy={68 + Math.sin(idle) * 3} r={10} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'spiral-calm':
            return (
              <g transform={`rotate(${frame * 0.6} 120 120)`}>
                <path
                  d="M120 120 C120 106, 136 106, 136 120 C136 142, 100 142, 100 120 C100 88, 154 88, 154 120 C154 162, 82 162, 82 120 C82 68, 174 68, 174 120"
                  {...strokeBase}
                  stroke={palette.accent}
                  strokeWidth={3.5}
                  {...dash(480, p)}
                />
              </g>
            );

          case 'lantern-glow':
            return (
              <g transform={`rotate(${Math.sin(idle) * 3} 120 56)`}>
                <line x1={120} y1={46} x2={120} y2={76} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(32, p)} />
                <rect x={88} y={76} width={64} height={92} rx={22} {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(300, p)} />
                <circle cx={120} cy={122} r={14 * breathe} fill={palette.highlight} opacity={p * 0.85} />
              </g>
            );

          case 'hands-cradle':
            return (
              <g>
                <path d="M52 138 C64 174, 102 182, 120 168 C138 182, 176 174, 188 138" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(210, p)} />
                <circle cx={120} cy={112 + Math.sin(idle) * 4} r={22} {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(140, p)} />
              </g>
            );

          case 'book-open':
            return (
              <g>
                <path d="M120 76 C96 66, 66 68, 48 80 V172 C66 160, 96 158, 120 168 C144 158, 174 160, 192 172 V80 C174 68, 144 66, 120 76 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(460, p)} />
                <line x1={120} y1={76} x2={120} y2={168} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(95, p)} />
              </g>
            );

          case 'crescent-moon':
            return (
              <g transform={`rotate(${Math.sin(idle * 0.8) * 4} 120 120)`}>
                <path d="M150 52 A70 70 0 1 0 150 188 A56 56 0 1 1 150 52 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(560, p)} />
                <circle cx={176} cy={84 + Math.sin(idle) * 3} r={6} fill={palette.highlight} opacity={p} />
                <circle cx={196} cy={132} r={4} fill={palette.secondary} opacity={p * 0.8} />
              </g>
            );

          case 'third-eye':
            return (
              <g>
                <path d="M36 120 Q120 48 204 120 Q120 192 36 120 Z" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(420, p)} />
                <circle cx={120} cy={120} r={28} {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(180, p)} />
                <circle cx={120} cy={120} r={9 * breathe} fill={palette.highlight} opacity={p} />
              </g>
            );

          case 'prism-light':
            return (
              <g>
                <polygon points="120,62 64,170 176,170" {...strokeBase} stroke={palette.accent} strokeWidth={4} {...dash(360, p)} />
                <line x1={40} y1={118} x2={92} y2={118} {...strokeBase} stroke={palette.secondary} strokeWidth={3.5} {...dash(55, p)} />
                <line x1={148} y1={116} x2={202} y2={96} {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(65, p)} />
                <line x1={152} y1={126} x2={202} y2={140} {...strokeBase} stroke={palette.secondary} strokeWidth={3} {...dash(60, p)} />
              </g>
            );
          default: {
            let h = 0;
            for (let i = 0; i < String(id).length; i++) h = (h * 31 + String(id).charCodeAt(i)) >>> 0;
            const variant = h % 4;
            if (variant === 0) {
              return (
                <g transform={`translate(120, 120) scale(${breathe})`}>
                  <circle cx={0} cy={0} r={86} {...strokeBase} stroke={palette.accent} strokeWidth={3} opacity={0.4} {...dash(540, p)} />
                  <circle cx={0} cy={0} r={60} fill="none" stroke={palette.secondary} strokeWidth={2.5} strokeDasharray="8 10" opacity={0.75} />
                  <path d="M 0 -54 Q 32 -14 0 32 Q -32 -14 0 -54 Z" {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(200, p)} />
                  <path d="M -44 -6 Q -14 -38 0 32 Q -38 18 -44 -6 Z" {...strokeBase} stroke={palette.accent} strokeWidth={3.5} {...dash(180, p)} />
                  <path d="M 44 -6 Q 14 -38 0 32 Q 38 18 44 -6 Z" {...strokeBase} stroke={palette.accent} strokeWidth={3.5} {...dash(180, p)} />
                </g>
              );
            }
            if (variant === 1) {
              return (
                <g transform={`translate(120, 120) scale(${breathe})`}>
                  <path d="M -80 10 Q -40 -30 0 10 T 80 10" {...strokeBase} stroke={palette.secondary} strokeWidth={4} {...dash(240, p)} />
                  <path d="M -70 36 Q -35 0 0 36 T 70 36" {...strokeBase} stroke={palette.accent} strokeWidth={3} opacity={0.75} {...dash(200, p)} />
                  <circle cx={0} cy={-38} r={24} {...strokeBase} stroke={palette.highlight} strokeWidth={3.5} {...dash(160, p)} />
                </g>
              );
            }
            if (variant === 2) {
              return (
                <g transform={`translate(120, 120) rotate(${(frame * 0.6) % 360})`}>
                  <circle cx={0} cy={0} r={78} {...strokeBase} stroke={palette.accent} strokeWidth={3} strokeDasharray="10 12" />
                  <polygon points="0,-58 14,-14 58,0 14,14 0,58 -14,14 -58,0 -14,-14" {...strokeBase} stroke={palette.highlight} strokeWidth={3} {...dash(320, p)} />
                </g>
              );
            }
            return (
              <g transform={`translate(120, 120) scale(${breathe})`}>
                <line x1={-76} y1={44} x2={76} y2={44} {...strokeBase} stroke={palette.accent} strokeWidth={3.5} {...dash(160, p)} />
                <path d="M -52 44 A 52 52 0 0 1 52 44" {...strokeBase} stroke={palette.highlight} strokeWidth={4} {...dash(180, p)} />
                <circle cx={0} cy={-16} r={16} fill={palette.secondary} opacity={0.85} />
              </g>
            );
          }
        }
      })()}
    </svg>
  );
};
