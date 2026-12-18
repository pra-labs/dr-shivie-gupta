import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Palette, SceneRecipe } from './types';
import { getPalette } from './palettes';
import { BackdropRenderer } from './backdrops';
import { MotifRenderer } from './motifs';
import { CharacterLayer, type CharacterRole } from '../components/Characters';
import { END_STAGE_CY, END_STAGE_H, FONT_FAMILY, STAGE_CY, STAGE_H } from './safe';

export interface LayoutRendererProps {
  recipe: SceneRecipe;
  headline?: string;
  subline?: string;
  /** Run-level deterministic seed. */
  seed?: number;
  beatIndex?: number;
  /** Beat length in frames (drives timeline progress). */
  beatFrames?: number;
  characterRole?: CharacterRole;
  /** Beat narration; clauses feed split-contrast / step-checklist content. */
  narration?: string;
}

// ---------- helpers ----------

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const splitClauses = (text: string | undefined, max: number): string[] =>
  (text || '')
    .split(/[।.?!,;:\n]+|\s[-–—]\s/u)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3)
    .slice(0, max)
    .map((s) => (s.length > 44 ? `${s.slice(0, 42).trimEnd()}…` : s));

const fitFont = (len: number, steps: Array<[number, number]>, min: number): number => {
  for (const [maxLen, size] of steps) if (len <= maxLen) return size;
  return min;
};

const clampLines = (lines: number): React.CSSProperties => ({
  display: '-webkit-box',
  WebkitLineClamp: lines,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
});

const Stage: React.FC<{ cy?: number; h?: number; children: React.ReactNode }> = ({
  cy = STAGE_CY,
  h = STAGE_H,
  children,
}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: cy - h / 2,
      height: h,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {children}
  </div>
);

const Motif: React.FC<{
  recipe: SceneRecipe;
  motif?: string;
  palette: Palette;
  frame: number;
  phase: number;
  size: number;
  style?: React.CSSProperties;
}> = ({ recipe, motif, palette, frame, phase, size, style }) => (
  <div style={{ width: size, height: size, flexShrink: 0, ...style }}>
    <MotifRenderer id={motif ?? recipe.motif} palette={palette} frame={frame} beatFrame={frame} phase={phase} />
  </div>
);

const useEnter = (delay = 0, config = { damping: 16, stiffness: 110, mass: 0.9 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: Math.max(0, frame - delay), fps, config });
};

// ---------- layouts ----------

interface LayoutProps {
  recipe: SceneRecipe;
  palette: Palette;
  frame: number;
  fps: number;
  phase: number;
  headline: string;
  narration: string;
  beatFrames: number;
  characterRole: CharacterRole;
}

const FocalIllustration: React.FC<LayoutProps> = ({ recipe, palette, frame, phase }) => {
  const enter = useEnter();
  const breathe = 1 + Math.sin((frame + phase) * 0.035) * 0.025;
  const spin = frame * 0.18 + phase * 20;
  return (
    <Stage>
      <div
        style={{
          position: 'relative',
          width: 560,
          height: 560,
          transform: `scale(${interpolate(enter, [0, 1], [0.86, 1]) * breathe})`,
          opacity: enter,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: -40,
            borderRadius: 999,
            background: `radial-gradient(circle, ${palette.highlight}33 0%, transparent 68%)`,
          }}
        />
        <svg viewBox="0 0 560 560" style={{ position: 'absolute', inset: 0, transform: `rotate(${spin}deg)` }}>
          <circle cx={280} cy={280} r={272} fill="none" stroke={palette.accent} strokeWidth={2} strokeDasharray="6 14" opacity={0.65} />
        </svg>
        <svg viewBox="0 0 560 560" style={{ position: 'absolute', inset: 0, transform: `rotate(${-spin * 0.6}deg)` }}>
          <circle cx={280} cy={280} r={246} fill="none" stroke={palette.secondary} strokeWidth={1.5} strokeDasharray="2 10" opacity={0.5} />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 44,
            borderRadius: 999,
            backgroundColor: `${palette.bg}A6`,
            border: `1.5px solid ${palette.accent}66`,
            boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Motif recipe={recipe} palette={palette} frame={frame} phase={phase} size={400} />
        </div>
      </div>
    </Stage>
  );
};

const EditorialTypography: React.FC<LayoutProps> = ({ recipe, palette, frame, fps, phase, headline }) => {
  const words = headline.split(/\s+/).filter(Boolean);
  const size = fitFont(headline.length, [[22, 96], [44, 80], [84, 64]], 52);
  const lineW = interpolate(frame, [0, 26], [0, 240], clamp);
  return (
    <Stage>
      <div style={{ width: 880, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
        <div style={{ width: lineW, height: 5, borderRadius: 3, backgroundColor: palette.accent }} />
        <div
          style={{
            textAlign: 'center',
            color: '#FFF8E7',
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: size,
            lineHeight: 1.4,
            maxHeight: size * 1.4 * 5,
            overflow: 'hidden',
            overflowWrap: 'anywhere',
            textShadow: '0 4px 20px rgba(0,0,0,0.5)',
          }}
        >
          {words.map((w, i) => {
            const s = spring({ frame: Math.max(0, frame - 4 - i * 4), fps, config: { damping: 15, stiffness: 140, mass: 0.7 } });
            return (
              <span
                key={i}
                style={{
                  display: 'inline-block',
                  marginRight: '0.28em',
                  opacity: s,
                  transform: `translateY(${interpolate(s, [0, 1], [26, 0])}px)`,
                  color: i === words.length - 1 ? palette.highlight : '#FFF8E7',
                }}
              >
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ width: lineW * 0.5, height: 3, borderRadius: 2, backgroundColor: palette.secondary, opacity: 0.8 }} />
        <Motif
          recipe={recipe}
          palette={palette}
          frame={frame}
          phase={phase}
          size={190}
          style={{ opacity: interpolate(frame, [18, 40], [0, 0.9], clamp) }}
        />
      </div>
    </Stage>
  );
};

const SplitContrast: React.FC<LayoutProps> = ({ recipe, palette, frame, fps, phase, narration }) => {
  const [a, b] = splitClauses(narration, 2);
  const left = spring({ frame, fps, config: { damping: 15, stiffness: 120, mass: 0.8 } });
  const right = spring({ frame: Math.max(0, frame - 7), fps, config: { damping: 15, stiffness: 120, mass: 0.8 } });
  const divider = interpolate(frame, [4, 30], [520, 0], clamp);
  const gem = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 11, stiffness: 150 } });
  const panel: React.CSSProperties = {
    width: 440,
    height: 520,
    borderRadius: 36,
    padding: '28px 24px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontFamily: FONT_FAMILY,
  };
  const label: React.CSSProperties = {
    color: '#FFF8E7',
    fontSize: 30,
    fontWeight: 700,
    lineHeight: 1.5,
    textAlign: 'center',
    minHeight: 90,
    ...clampLines(3),
  };
  return (
    <Stage>
      <div style={{ position: 'relative', display: 'flex', gap: 40 }}>
        <div
          style={{
            ...panel,
            backgroundColor: `${palette.secondary}14`,
            border: `1.5px solid ${palette.secondary}77`,
            transform: `translateX(${interpolate(left, [0, 1], [-140, 0])}px)`,
            opacity: left,
          }}
        >
          <Motif
            recipe={recipe}
            motif="unraveling-knot"
            palette={palette}
            frame={frame}
            phase={phase}
            size={300}
            style={{ opacity: 0.6, filter: 'grayscale(0.6)' }}
          />
          <div style={label}>{a || ''}</div>
        </div>
        <div
          style={{
            ...panel,
            backgroundColor: `${palette.accent}1F`,
            border: `2px solid ${palette.accent}`,
            boxShadow: `0 0 48px ${palette.accent}33`,
            transform: `translateX(${interpolate(right, [0, 1], [140, 0])}px)`,
            opacity: right,
          }}
        >
          <Motif recipe={recipe} palette={palette} frame={frame} phase={phase + 11} size={300} />
          <div style={label}>{b || ''}</div>
        </div>
        <svg
          viewBox="0 0 40 520"
          style={{ position: 'absolute', left: 440, top: 0, width: 40, height: 520, overflow: 'visible' }}
        >
          <line x1={20} y1={0} x2={20} y2={520} stroke={palette.highlight} strokeWidth={3} strokeDasharray={520} strokeDashoffset={divider} />
          <g transform={`translate(20 260) scale(${gem}) rotate(45)`}>
            <rect x={-13} y={-13} width={26} height={26} rx={4} fill={palette.highlight} />
          </g>
        </svg>
      </div>
    </Stage>
  );
};

const StepChecklist: React.FC<LayoutProps> = ({ recipe, palette, frame, fps, phase, narration, headline }) => {
  const steps = splitClauses(narration, 3);
  const rows = steps.length > 0 ? steps : [headline];
  return (
    <Stage>
      <div style={{ width: 880, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
        <Motif recipe={recipe} palette={palette} frame={frame} phase={phase} size={150} />
        {rows.map((text, i) => {
          const delay = 10 + i * 16;
          const s = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 15, stiffness: 130, mass: 0.8 } });
          const circle = interpolate(frame, [delay + 2, delay + 14], [227, 0], clamp);
          const tick = interpolate(frame, [delay + 12, delay + 24], [60, 0], clamp);
          return (
            <div
              key={i}
              style={{
                width: '100%',
                height: 110,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
                padding: '0 28px',
                borderRadius: 28,
                backgroundColor: `${palette.bg}CC`,
                border: `1.5px solid ${palette.accent}88`,
                opacity: s,
                transform: `translateX(${interpolate(s, [0, 1], [-60, 0])}px)`,
              }}
            >
              <svg viewBox="0 0 80 80" width={72} height={72} style={{ flexShrink: 0 }}>
                <circle cx={40} cy={40} r={36} fill="none" stroke={palette.accent} strokeWidth={4} strokeLinecap="round" strokeDasharray={227} strokeDashoffset={circle} transform="rotate(-90 40 40)" />
                <path d="M24 42 L36 54 L58 28" fill="none" stroke={palette.highlight} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={tick} />
              </svg>
              <div
                style={{
                  flex: 1,
                  color: '#FFF8E7',
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 34,
                  lineHeight: 1.5,
                  ...clampLines(2),
                }}
              >
                {text}
              </div>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};

const QuoteCard: React.FC<LayoutProps> = ({ recipe, palette, frame, phase, headline }) => {
  const enter = useEnter(0, { damping: 15, stiffness: 100, mass: 0.9 });
  const float = Math.sin((frame + phase) * 0.04) * 6;
  const quote = interpolate(frame, [4, 30], [180, 0], clamp);
  const size = fitFont(headline.length, [[30, 62], [60, 52]], 44);
  return (
    <Stage>
      <div
        style={{
          position: 'relative',
          width: 920,
          minHeight: 400,
          boxSizing: 'border-box',
          padding: '120px 56px 76px',
          borderRadius: 44,
          backgroundColor: `${palette.surface ?? palette.bgAlt}F0`,
          border: `2px solid ${palette.accent}`,
          boxShadow: '0 28px 70px rgba(0,0,0,0.45)',
          opacity: enter,
          transform: `translateY(${float + interpolate(enter, [0, 1], [50, 0])}px) rotate(${interpolate(enter, [0, 1], [-2, 0])}deg)`,
        }}
      >
        <svg viewBox="0 0 120 90" width={110} height={82} style={{ position: 'absolute', left: 48, top: 24 }}>
          <path d="M14 70 Q10 30 44 14 M70 70 Q66 30 100 14" fill="none" stroke={palette.highlight} strokeWidth={9} strokeLinecap="round" strokeDasharray={180} strokeDashoffset={quote} />
        </svg>
        <div
          style={{
            color: '#FFF8E7',
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            fontSize: size,
            lineHeight: 1.5,
            textAlign: 'left',
            maxHeight: size * 1.5 * 5,
            ...clampLines(5),
          }}
        >
          {headline}
        </div>
        <Motif
          recipe={recipe}
          palette={palette}
          frame={frame}
          phase={phase}
          size={150}
          style={{
            position: 'absolute',
            right: 36,
            bottom: -64,
            borderRadius: 999,
            backgroundColor: palette.bg,
            border: `2px solid ${palette.accent}`,
            padding: 14,
            boxSizing: 'border-box',
          }}
        />
        <div style={{ position: 'absolute', left: 56, bottom: 32, width: 120, height: 4, borderRadius: 2, backgroundColor: palette.accent }} />
      </div>
    </Stage>
  );
};

const TimelineProgression: React.FC<LayoutProps> = ({ recipe, palette, frame, fps, phase, beatFrames }) => {
  const line = interpolate(frame, [0, 28], [800, 0], clamp);
  const progress = interpolate(frame, [10, Math.max(20, beatFrames - 10)], [0, 1], clamp);
  const xs = [0, 1, 2, 3].map((i) => 140 + i * (800 / 3));
  const markerX = 140 + progress * 800;
  return (
    <Stage>
      <div style={{ position: 'relative', width: 1080, height: 520 }}>
        <Motif
          recipe={recipe}
          palette={palette}
          frame={frame}
          phase={phase}
          size={300}
          style={{ position: 'absolute', left: 390, top: 0 }}
        />
        <svg viewBox="0 0 1080 200" style={{ position: 'absolute', left: 0, top: 320, width: 1080, height: 200, overflow: 'visible' }}>
          <line x1={140} y1={70} x2={940} y2={70} stroke={`${palette.secondary}55`} strokeWidth={6} strokeLinecap="round" />
          <line x1={140} y1={70} x2={940} y2={70} stroke={palette.accent} strokeWidth={6} strokeLinecap="round" strokeDasharray={800} strokeDashoffset={line} />
          <line x1={140} y1={70} x2={markerX} y2={70} stroke={palette.highlight} strokeWidth={6} strokeLinecap="round" />
          {xs.map((x, i) => {
            const s = spring({ frame: Math.max(0, frame - 8 - i * 7), fps, config: { damping: 12, stiffness: 150 } });
            const reached = markerX >= x - 1;
            return (
              <g key={i} transform={`translate(${x} 70) scale(${s})`}>
                <circle r={34} fill={reached ? palette.highlight : palette.bg} stroke={palette.accent} strokeWidth={4} />
                <text
                  y={11}
                  textAnchor="middle"
                  fontSize={32}
                  fontWeight={800}
                  fontFamily={FONT_FAMILY}
                  fill={reached ? palette.bg : '#FFF8E7'}
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
          <circle cx={markerX} cy={70} r={46 + Math.sin((frame + phase) * 0.2) * 4} fill="none" stroke={palette.highlight} strokeWidth={2} opacity={0.55} />
        </svg>
      </div>
    </Stage>
  );
};

const CharacterStage: React.FC<LayoutProps> = ({ recipe, palette, frame, fps, phase, characterRole }) => {
  const enter = useEnter();
  const role: CharacterRole = characterRole === 'none' ? 'guide' : characterRole;
  return (
    <>
      <Stage>
        <div
          style={{
            width: 640,
            height: 420,
            borderRadius: '50%',
            background: `radial-gradient(ellipse, ${palette.accent}2E 0%, transparent 70%)`,
            transform: `scale(${interpolate(enter, [0, 1], [0.8, 1])})`,
          }}
        />
      </Stage>
      {/* CharacterLayer draws on the full 1080x1920 canvas (figures sit at y~720-1090); scale into the stage. */}
      <AbsoluteFill style={{ transform: `scale(1.12)`, transformOrigin: '540px 900px' }}>
        <CharacterLayer role={role} frame={frame} fps={fps} />
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 700, top: 630, opacity: interpolate(frame, [14, 34], [0, 0.95], clamp) }}>
        <Motif recipe={recipe} palette={palette} frame={frame} phase={phase} size={210} />
      </div>
      <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <ellipse cx={540} cy={1112} rx={interpolate(enter, [0, 1], [60, 300])} ry={22} fill={palette.accent} opacity={0.22} />
      </svg>
    </>
  );
};

const BrandEndcard: React.FC<LayoutProps> = ({ recipe, palette, frame, phase }) => {
  const enter = useEnter();
  const rings = [0, 1, 2].map((i) => {
    const p = ((frame * 0.012 + i / 3) % 1 + 1) % 1;
    return { r: 190 + p * 100, o: (1 - p) * 0.45 };
  });
  return (
    <Stage cy={END_STAGE_CY} h={END_STAGE_H}>
      <div style={{ position: 'relative', width: 400, height: 400, transform: `scale(${interpolate(enter, [0, 1], [0.84, 1])})`, opacity: enter }}>
        <svg viewBox="-160 -160 720 720" style={{ position: 'absolute', left: -160, top: -160, width: 720, height: 720, overflow: 'visible' }}>
          {rings.map((ring, i) => (
            <circle key={i} cx={200} cy={200} r={ring.r} fill="none" stroke={i % 2 ? palette.secondary : palette.accent} strokeWidth={2.5} opacity={ring.o} />
          ))}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 999,
            backgroundColor: `${palette.bg}B3`,
            border: `2px solid ${palette.accent}`,
            boxShadow: `0 0 64px ${palette.highlight}33`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Motif recipe={recipe} palette={palette} frame={frame} phase={phase} size={290} />
        </div>
      </div>
    </Stage>
  );
};

const CHOREO_TRANSFORM = (
  choreography: SceneRecipe['choreography'],
  frame: number,
  enter: number,
  beatFrames: number,
  phase: number
): React.CSSProperties => {
  switch (choreography) {
    case 'push-in':
      return { transform: `scale(${interpolate(frame, [0, Math.max(30, beatFrames)], [1, 1.06], clamp)})` };
    case 'focus-zoom':
      return { transform: `scale(${interpolate(enter, [0, 1], [1.12, 1])})` };
    case 'gentle-rise':
      return { transform: `translateY(${interpolate(enter, [0, 1], [40, 0])}px)` };
    case 'editorial-slide':
      return { transform: `translateX(${interpolate(enter, [0, 1], [60, 0])}px)` };
    case 'breath-pulse':
      return { transform: `scale(${1 + Math.sin((frame + phase) * 0.05) * 0.02})` };
    default:
      return {};
  }
};

// ---------- renderer ----------

export const LayoutRenderer: React.FC<LayoutRendererProps> = ({
  recipe,
  headline = '',
  seed = 0,
  beatIndex = 0,
  beatFrames = 90,
  characterRole = 'none',
  narration = '',
}) => {
  // Expected to be mounted inside a per-beat <Sequence>, so `frame` is beat-local.
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palette = getPalette(recipe.paletteId || recipe.palette, seed + beatIndex);
  const phase = ((seed % 628) / 100) * 10 + beatIndex * 37;
  const driftDir = (seed + beatIndex) % 2 === 0 ? 1 : -1;
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 110, mass: 0.9 } });

  const props: LayoutProps = {
    recipe,
    palette,
    frame,
    fps,
    phase,
    headline,
    narration,
    beatFrames,
    characterRole,
  };

  const Body: React.FC<LayoutProps> = {
    'focal-illustration': FocalIllustration,
    'editorial-typography': EditorialTypography,
    'split-contrast': SplitContrast,
    'step-checklist': StepChecklist,
    'quote-card': QuoteCard,
    'timeline-progression': TimelineProgression,
    'character-stage': CharacterStage,
    'brand-endcard': BrandEndcard,
  }[recipe.layout] ?? FocalIllustration;

  const floatY = Math.sin((frame + phase) * 0.04) * 8;

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg, overflow: 'hidden' }}>
      {/* Backdrop parallax: slow counter-drift against the stage. */}
      <AbsoluteFill style={{ transform: `translateX(${-driftDir * frame * 0.08}px) scale(1.08)` }}>
        <BackdropRenderer id={recipe.backdrop} palette={palette} frame={frame + Math.floor(phase)} seed={seed + beatIndex * 7} />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `translate(${driftDir * Math.sin((frame + phase) * 0.02) * 10}px, ${floatY}px)`,
        }}
      >
        <AbsoluteFill style={CHOREO_TRANSFORM(recipe.choreography, frame, enter, beatFrames, phase)}>
          <Body {...props} />
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
