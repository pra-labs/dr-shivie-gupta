import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONT_FAMILY, SAFE_BOTTOM_INSET } from '../scenes/safe';
import type { FlowEndCardProps } from './types';

const CARD_WIDTH = 886;
const STAGGER_FRAMES = 2;
const SCRIM_FRAMES = 8;

interface Row {
  key: string;
  size: number;
  weight: number;
  color: string;
  text: (c: FlowEndCardProps) => string;
}

// Every colour is >= 7:1 against the solid #FAF4EA card.
const ROWS: Row[] = [
  { key: 'name', size: 54, weight: 800, color: '#1F1A17', text: (c) => c.name },
  { key: 'tagline', size: 36, weight: 700, color: '#352B24', text: (c) => c.tagline },
  { key: 'services', size: 32, weight: 600, color: '#2B231E', text: (c) => c.services },
  { key: 'web', size: 40, weight: 800, color: '#74300F', text: (c) => `${c.website}  •  ${c.phone}` },
  { key: 'email', size: 30, weight: 600, color: '#2B231E', text: (c) => c.email },
  { key: 'tele', size: 30, weight: 700, color: '#352B24', text: (c) => c.tele },
];

/**
 * Brand end-card. Rendered inside a Sequence that starts at endCard.startSec (frame 0 = card start).
 * The last scene plate stays visible, dimmed and softly blurred, behind a fully solid card that is
 * readable within ~0.5s. Card bottom sits SAFE_BOTTOM_INSET above the frame bottom.
 */
export const FlowEndCard: React.FC<{ card: FlowEndCardProps }> = ({ card }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();

  const scrim = interpolate(frame, [0, SCRIM_FRAMES], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cardPop = spring({ frame, fps, durationInFrames: 8, config: { damping: 20, stiffness: 260 } });
  // Opaque almost immediately; only the small slide uses the spring.
  const cardOpacity = interpolate(frame, [0, 4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <>
      <AbsoluteFill
        style={{
          background: 'rgba(30,23,19,0.42)',
          backdropFilter: `blur(${(10 * scrim).toFixed(1)}px)`,
          opacity: scrim,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: (width - CARD_WIDTH) / 2,
          width: CARD_WIDTH,
          boxSizing: 'border-box',
          bottom: SAFE_BOTTOM_INSET,
          padding: '44px 40px',
          borderRadius: 28,
          background: '#FAF4EA',
          boxShadow: '0 18px 48px rgba(10,6,4,0.4)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
          textAlign: 'center',
          fontFamily: FONT_FAMILY,
          overflow: 'hidden',
          opacity: cardOpacity,
          transform: `translateY(${interpolate(cardPop, [0, 1], [18, 0])}px)`,
        }}
      >
        {ROWS.map((row, i) => {
          const local = frame - 2 - i * STAGGER_FRAMES;
          const reveal = interpolate(local, [0, 5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return (
            <div
              key={row.key}
              style={{
                width: '100%',
                fontSize: row.size,
                fontWeight: row.weight,
                color: row.color,
                lineHeight: 1.35,
                overflowWrap: 'anywhere',
                opacity: reveal,
                transform: `translateY(${(1 - reveal) * 10}px)`,
              }}
            >
              {row.text(card)}
            </div>
          );
        })}
      </div>
    </>
  );
};
