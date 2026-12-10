import React from 'react';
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
import { SceneRenderer } from './components/Scenes';
import { OverlayUI } from './components/OverlayUI';
import { LayoutRenderer } from './scenes/layouts';
import { resolveBeatRecipe } from './scenes/resolver';
import type { LayoutGrammar, Pillar } from './scenes/types';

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

export const ReelComposition: React.FC<ReelCompositionProps> = ({ spec, timestamps, runId }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeBeat =
    spec.beats.find((b) => currentSec >= b.startSec && currentSec < b.endSec) ||
    spec.beats[spec.beats.length - 1];

  const activeCaption =
    timestamps.captions.find((c) => currentSec >= c.startSec && currentSec < c.endSec) || null;

  const beatStartFrame = Math.floor((activeBeat?.startSec || 0) * fps);
  const showBottomPill = activeBeat?.type === 'cta';

  const beatFrame = Math.max(0, frame - beatStartFrame);
  const captionFrame = activeCaption
    ? Math.max(0, frame - Math.floor(activeCaption.startSec * fps))
    : 0;
  const dynamicSceneType =
    activeBeat?.sceneType || (activeBeat as unknown as { scene?: string })?.scene || 'reiki_lotus';
  const defaultRole = 'none';
  const defaultFlow =
    activeBeat?.type === 'hook'
      ? 'hook_open'
      : activeBeat?.type === 'story'
        ? 'scroll_pan'
        : activeBeat?.type === 'examples'
          ? 'insight_focus'
          : 'calm_close';
  const defaultTransition = activeBeat?.type === 'story' ? 'slide_pan' : 'smooth_fade';
  const activeTransition = activeBeat?.transitionType ?? defaultTransition;
  const transitionStyle = getBeatTransitionStyle(activeTransition, beatFrame, fps);

  const rawIdx = spec.beats.findIndex((b) => currentSec >= b.startSec && currentSec < b.endSec);
  const beatIndex = rawIdx >= 0 ? rawIdx : Math.max(0, spec.beats.length - 1);
  const usedPresetIds: string[] = [];
  const usedLayouts: LayoutGrammar[] = [];
  let resolvedRecipe = resolveBeatRecipe({
    sceneType: dynamicSceneType,
    pillar: ((spec as unknown as { pillar?: string }).pillar || 'counselling') as Pillar,
    topic: spec.topic || '',
    beatIndex: 0,
    runId: runId || 'default',
    usedPresetIds,
    usedLayouts,
  });
  for (let i = 0; i <= beatIndex; i++) {
    const b = spec.beats[i];
    resolvedRecipe = resolveBeatRecipe({
      sceneType: b?.sceneType || dynamicSceneType,
      pillar: ((spec as unknown as { pillar?: string }).pillar || 'counselling') as Pillar,
      topic: spec.topic || '',
      beatIndex: i,
      runId: runId || 'default',
      usedPresetIds,
      usedLayouts,
    });
    usedPresetIds.push(resolvedRecipe.id);
    usedLayouts.push(resolvedRecipe.layout);
  }

  return (
    <AbsoluteFill style={{ backgroundColor: '#1A143B' }}>
      <AbsoluteFill style={transitionStyle}>
        <LayoutRenderer
          recipe={resolvedRecipe}
          headline={activeBeat?.calloutPill || spec.topic}
        />
      </AbsoluteFill>

      <OverlayUI
        topic={spec.topPill || ''}
        bottomPill={showBottomPill ? spec.bottomPill || undefined : undefined}
        callout={activeBeat?.calloutPill || ''}
        caption={activeCaption?.text || ''}
        highlightWords={activeCaption?.highlightWords || []}
        beatFrame={beatFrame}
        captionFrame={captionFrame}
        isCtaBeat={activeBeat?.type === 'cta'}
      />

      {/* Voiceover at 0 dB */}
      <Audio src={staticFile('voiceover.wav')} volume={1} />

      {/* Subtle ambient background loop at -24 dB */}
      <Audio src={staticFile('ambient.wav')} volume={0.063} loop />

      {/* Soft pop SFX on beat transitions */}
      {spec.beats.slice(1).map((beat) => (
        <Sequence key={beat.id} from={Math.floor(beat.startSec * fps)} durationInFrames={15}>
          <Audio src={staticFile('pop.wav')} volume={0.25} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
