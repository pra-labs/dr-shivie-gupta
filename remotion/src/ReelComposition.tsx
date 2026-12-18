import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { OverlayUI } from './components/OverlayUI';
import { LayoutRenderer } from './scenes/layouts';
import { hashString, resolveBeatRecipe } from './scenes/resolver';
import { PALETTE_IDS } from './scenes/palettes';
import type { CharacterRole } from './components/Characters';
import type { LayoutGrammar, Pillar, SceneRecipe } from './scenes/types';

export interface CaptionFrame {
  beatId: string;
  text: string;
  highlightWords: string[];
  startSec: number;
  endSec: number;
}

export interface BeatSpec {
  id: string;
  type: 'hook' | 'story' | 'examples' | 'cta';
  startSec: number;
  endSec: number;
  sceneType: string;
  calloutPill: string;
  narration: string;
  characterRole?: 'guide' | 'seeker' | 'companion' | 'none';
  flowType?: string;
  transitionType?: string;
}

export interface ReelSpec {
  topic: string;
  pillar?: string;
  totalDurationSec: number;
  topPill: string;
  bottomPill: string;
  beats: BeatSpec[];
}

export interface TimestampsSpec {
  durationSec: number;
  captions: CaptionFrame[];
}

export interface ReelCompositionProps {
  spec: ReelSpec;
  timestamps: TimestampsSpec;
  runId?: string;
}

const getBeatTransitionStyle = (
  transitionType: string,
  beatFrame: number,
  fps: number
): React.CSSProperties => {
  const progress = spring({
    frame: beatFrame,
    fps,
    config: {
      damping: 16,
      stiffness: 180,
      mass: 0.75,
    },
  });

  switch (transitionType) {
    case 'slide_pan':
      return {
        transform: `translateX(${interpolate(progress, [0, 1], [48, 0])}px)`,
        opacity: interpolate(progress, [0, 0.4, 1], [0.2, 0.85, 1]),
      };
    case 'soft_wipe':
      return {
        clipPath: `inset(0 ${interpolate(progress, [0, 1], [100, 0])}% 0 0)`,
        opacity: interpolate(progress, [0, 0.3, 1], [0.4, 0.9, 1]),
      };
    case 'scale_settle':
      return {
        transform: `scale(${interpolate(progress, [0, 1], [1.06, 1])})`,
        opacity: interpolate(progress, [0, 1], [0.2, 1]),
      };
    case 'smooth_fade':
    default:
      return {
        opacity: interpolate(progress, [0, 1], [0.15, 1]),
      };
  }
};

const PILLARS: Pillar[] = ['counselling', 'numerology', 'reiki', 'tarot', 'astrology', 'mythology'];

const toPillar = (value?: string): Pillar =>
  (PILLARS.find((p) => p === (value || '').toLowerCase()) ?? 'counselling') as Pillar;

const defaultTransitionFor = (type: BeatSpec['type']) => (type === 'story' ? 'slide_pan' : 'smooth_fade');

interface BeatPlan {
  beat: BeatSpec;
  index: number;
  from: number;
  duration: number;
  recipe: SceneRecipe;
}

/** One beat: mounted in its own <Sequence>, so useCurrentFrame() is beat-local (draw-on/pop replay each beat). */
const BeatScene: React.FC<{
  plan: BeatPlan;
  seed: number;
  topic: string;
}> = ({ plan, seed, topic }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { beat, recipe, index, duration } = plan;
  const transitionStyle = getBeatTransitionStyle(
    beat.transitionType ?? defaultTransitionFor(beat.type),
    frame,
    fps
  );
  return (
    <AbsoluteFill style={transitionStyle}>
      <LayoutRenderer
        recipe={recipe}
        headline={beat.calloutPill || topic}
        narration={beat.narration}
        seed={seed}
        beatIndex={index}
        beatFrames={duration}
        characterRole={(beat.characterRole ?? 'none') as CharacterRole}
      />
    </AbsoluteFill>
  );
};

export const ReelComposition: React.FC<ReelCompositionProps> = ({ spec, timestamps, runId }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;

  const beats = useMemo(
    () => [...spec.beats].sort((a, b) => a.startSec - b.startSec),
    [spec.beats]
  );
  const pillar = toPillar(spec.pillar);
  const topic = spec.topic || '';
  const seed = useMemo(
    () => hashString(`${runId || 'default'}|${topic}|${beats.map((b) => b.narration).join('|')}`),
    [runId, topic, beats]
  );

  // Resolve every beat's recipe once (never repeats the previous layout/palette, never replayed per frame).
  const plans = useMemo<BeatPlan[]>(() => {
    const usedPresetIds: string[] = [];
    const usedLayouts: LayoutGrammar[] = [];
    let prevPalette = '';
    const out: BeatPlan[] = [];
    for (let index = 0; index < beats.length; index++) {
      const beat = beats[index];
      const base = resolveBeatRecipe({
        sceneType: beat.sceneType || (beat as unknown as { scene?: string }).scene || 'hook',
        pillar,
        topic,
        beatIndex: index,
        runId: runId || 'default',
        usedPresetIds,
        usedLayouts,
        prevLayout: usedLayouts[usedLayouts.length - 1],
        seed,
      });
      let paletteId = (base.paletteId || base.palette) as string;
      if (paletteId.replace(/-/g, '_') === prevPalette) {
        const ids = PALETTE_IDS.filter((id) => id !== prevPalette);
        paletteId = ids[(seed + index) % ids.length];
      }
      prevPalette = paletteId.replace(/-/g, '_');
      const recipe: SceneRecipe = { ...base, paletteId, palette: paletteId };
      usedPresetIds.push(recipe.id);
      usedLayouts.push(recipe.layout);

      const from = index === 0 ? 0 : Math.floor(beat.startSec * fps);
      const next = beats[index + 1];
      const end = next ? Math.floor(next.startSec * fps) : durationInFrames;
      out.push({ beat, index, from, duration: Math.max(1, end - from), recipe });
    }
    return out;
  }, [beats, pillar, topic, runId, seed, fps, durationInFrames]);

  const activePlan =
    [...plans].reverse().find((p) => frame >= p.from) ?? plans[0] ?? null;
  const activeBeat = activePlan?.beat;
  const beatFrame = activePlan ? Math.max(0, frame - activePlan.from) : frame;
  const isCta = activeBeat?.type === 'cta';
  // Layouts that print the headline in-stage must not repeat it as the lower-third callout.
  const calloutInStage =
    activePlan?.recipe.layout === 'editorial-typography' || activePlan?.recipe.layout === 'quote-card';

  // Active caption, lingering ~8 frames after its end so it fades instead of flickering.
  const FADE_TAIL = 8;
  const activeCaption =
    timestamps.captions.find((c) => currentSec >= c.startSec && currentSec < c.endSec) ||
    timestamps.captions.find(
      (c) => currentSec >= c.endSec && frame - Math.floor(c.endSec * fps) < FADE_TAIL
    ) ||
    null;
  const captionFrame = activeCaption
    ? Math.max(0, frame - Math.floor(activeCaption.startSec * fps))
    : 0;
  const captionRemaining = activeCaption ? Math.floor(activeCaption.endSec * fps) - frame : undefined;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1A143B' }}>
      {plans.map((plan) => (
        <Sequence key={`beat-${plan.index}`} from={plan.from} durationInFrames={plan.duration} layout="none">
          <AbsoluteFill>
            <BeatScene plan={plan} seed={seed} topic={topic} />
          </AbsoluteFill>
        </Sequence>
      ))}

      <OverlayUI
        topic={spec.topPill || ''}
        bottomPill={isCta ? spec.bottomPill || undefined : undefined}
        callout={calloutInStage ? '' : activeBeat?.calloutPill || ''}
        caption={activeCaption?.text || ''}
        highlightWords={activeCaption?.highlightWords || []}
        beatFrame={beatFrame}
        captionFrame={captionFrame}
        captionRemaining={captionRemaining}
        isCtaBeat={isCta}
      />

      {/* Voiceover at 0 dB */}
      <Audio src={staticFile('voiceover.wav')} volume={1} />

      {/* Subtle ambient background loop at -24 dB */}
      <Audio src={staticFile('ambient.wav')} volume={0.063} loop />

      {/* Soft pop SFX on beat transitions */}
      {beats.slice(1).map((beat, i) => (
        <Sequence key={`pop-${i}`} from={Math.floor(beat.startSec * fps)} durationInFrames={15}>
          <Audio src={staticFile('pop.wav')} volume={0.25} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
