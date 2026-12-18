import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { FlowCaption } from './FlowCaption';
import { FlowEndCard } from './FlowEndCard';
import { Ribbons } from './Ribbons';
import { hashSeed, seededRange } from './seed';
import type { FlowReelProps, FlowSegment } from './types';

export const FLOW_FPS = 30;
export const FLOW_WIDTH = 1080;
export const FLOW_HEIGHT = 1920;
/** Short dissolve between plates: reads as a clean scene cut, never two outfits blended for long. */
const OVERLAP_FRAMES = 5;
const KEN_BURNS_FROM = 1.04;
const KEN_BURNS_TO = 1.12;
const PAN_HALF_TRAVEL = 14; // 28px total travel across the segment
const AMBIENT_VOLUME = 0.08;
const POP_VOLUME = 0.25;

/** Painterly gradient stand-ins used when a segment has no plate file. */
const FALLBACK_GRADIENTS = [
  'radial-gradient(ellipse at 30% 20%, #EBCB9F 0%, #B98762 45%, #4A3129 100%)',
  'radial-gradient(ellipse at 70% 30%, #E4C49A 0%, #9C6E55 50%, #35241F 100%)',
  'radial-gradient(ellipse at 50% 15%, #F0D4AE 0%, #A9785A 48%, #3B2A24 100%)',
];

const GRADE_OVERLAY = 'rgba(255,214,170,0.06)';
const VIGNETTE = 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(20,12,8,0.35) 100%)';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

const PlateSegment: React.FC<{
  segment: FlowSegment;
  index: number;
  isLast: boolean;
  seed: number;
  durationFrames: number;
}> = ({ segment, index, isLast, seed, durationFrames }) => {
  const localFrame = useCurrentFrame();
  const progress = clamp01(localFrame / Math.max(1, durationFrames));

  const fadeIn = index === 0 ? 1 : interpolate(localFrame, [0, OVERLAP_FRAMES], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = isLast
    ? 1
    : interpolate(localFrame, [durationFrames - OVERLAP_FRAMES, durationFrames], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const opacity = fadeIn * fadeOut;

  const scale = KEN_BURNS_FROM + (KEN_BURNS_TO - KEN_BURNS_FROM) * progress;
  const pan = PAN_HALF_TRAVEL - 2 * PAN_HALF_TRAVEL * progress; // +14 -> -14
  const dir = index % 3;
  const tx = dir === 1 ? -pan : dir === 0 ? pan : 0;
  const ty = dir === 2 ? pan : 0;

  const hasPlate = segment.plateFile.trim().length > 0;
  const fallback = FALLBACK_GRADIENTS[Math.floor(seededRange(seed, index + 7, 0, FALLBACK_GRADIENTS.length)) % FALLBACK_GRADIENTS.length];

  return (
    <AbsoluteFill style={{ opacity, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})`, transformOrigin: 'center center' }}>
        {hasPlate ? (
          <Img
            src={staticFile(segment.plateFile)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <AbsoluteFill style={{ background: fallback }} />
        )}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: GRADE_OVERLAY, pointerEvents: 'none' }} />
      <AbsoluteFill style={{ background: VIGNETTE, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};

export const FlowReel: React.FC<FlowReelProps> = (props) => {
  const { runId, audioFile, ambientFile, popFile, segments, captions, endCard } = props;
  const { fps, durationInFrames: totalFrames } = useVideoConfig();
  const seed = useMemo(() => hashSeed(`${runId || 'default'}`), [runId]);

  const ordered = useMemo(
    () => [...segments].sort((a, b) => a.startSec - b.startSec),
    [segments]
  );
  const endFrame = Math.round(endCard.startSec * fps);

  return (
    <AbsoluteFill style={{ backgroundColor: '#2E2220', overflow: 'hidden' }}>
      {/* Base painterly gradient so gaps and crossfade dips never show black. */}
      <AbsoluteFill style={{ background: FALLBACK_GRADIENTS[0] }} />

      {ordered.map((segment, index) => {
        const from = Math.round(segment.startSec * fps);
        const isLast = index === ordered.length - 1;
        const baseFrames = Math.max(1, Math.round((segment.endSec - segment.startSec) * fps));
        // The last plate holds to the final frame, so the end card never sits on a flat background.
        const durationFrames = isLast ? Math.max(baseFrames, totalFrames - from) : baseFrames + OVERLAP_FRAMES;
        return (
          <Sequence key={`plate-${index}`} from={from} durationInFrames={durationFrames} layout="none">
            <PlateSegment
              segment={segment}
              index={index}
              isLast={isLast}
              seed={seed}
              durationFrames={durationFrames}
            />
          </Sequence>
        );
      })}

      <Ribbons seed={seed} />

      {captions.map((cue, index) => {
        if (!cue.text || !cue.text.trim()) return null; // no empty pill
        const from = Math.round(cue.startSec * fps);
        if (from >= endFrame) return null; // no captions during the end card
        // A cue ends exactly where it ends, or where the next one starts, or when the end card begins.
        let end = Math.round(cue.endSec * fps);
        const next = captions[index + 1];
        if (next) end = Math.min(end, Math.round(next.startSec * fps));
        end = Math.min(end, endFrame);
        const duration = Math.max(1, end - from);
        return (
          <Sequence key={`cap-${index}`} from={from} durationInFrames={duration} layout="none">
            <FlowCaption text={cue.text} highlight={cue.highlight} />
          </Sequence>
        );
      })}

      <Sequence key="endcard" from={endFrame} layout="none">
        <FlowEndCard card={endCard} />
      </Sequence>

      <Audio src={staticFile(audioFile)} volume={1} />
      {ambientFile ? <Audio src={staticFile(ambientFile)} volume={AMBIENT_VOLUME} loop /> : null}
      {popFile
        ? ordered.slice(1).map((segment, i) => (
            <Sequence key={`pop-${i}`} from={Math.round(segment.startSec * fps)} durationInFrames={15} layout="none">
              <Audio src={staticFile(popFile)} volume={POP_VOLUME} />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};

export const FLOW_DEMO_PROPS: FlowReelProps = {
  runId: 'demo',
  durationSec: 12,
  audioFile: 'voiceover.wav',
  segments: [
    { plateFile: '', startSec: 0, endSec: 4.5 },
    { plateFile: '', startSec: 4.5, endSec: 9.5 },
  ],
  captions: [
    { text: 'मन बेचैन है?', startSec: 0.5, endSec: 3.5, highlight: ['बेचैन'] },
    { text: 'रात में सोच बहुत बढ़ जाती है', startSec: 4.6, endSec: 8.4, highlight: ['सोच'] },
  ],
  endCard: {
    startSec: 9.5,
    name: 'Dr. Shivie Gupta • डॉ. शिवी गुप्ता',
    tagline: 'Confidential voice-only counselling',
    services: 'Counselling • Reiki • Tarot • Numerology',
    website: 'shiviehealing.com',
    phone: '+91 96345 12156',
    email: 'contact@shiviehealing.com',
    tele: 'Non-emergency • Tele-MANAS: 14416',
  },
};

/** Duration rule shared with Root.tsx: ceil((durationSec + 0.8) * fps). */
export const flowDurationInFrames = (durationSec: number): number =>
  Math.ceil((durationSec + 0.8) * FLOW_FPS);
