import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { BOTTOM_STACK_INSET, CAPTION_TOP, FONT_FAMILY, TOP_PILL_TOP } from '../scenes/safe';

export interface OverlayUIProps {
  topic?: string;
  caption?: string;
  highlightWords?: string[];
  callout?: string;
  bottomPill?: string;
  beatFrame?: number;
  captionFrame?: number;
  /** Frames until the caption ends (negative = lingering after end, for a short fade-out). */
  captionRemaining?: number;
  isCtaBeat?: boolean;
}

const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Highlight whole whitespace-delimited words (punctuation ignored); no regex built from user text. */
const renderHighlightedCaption = (caption: string, highlightWords: string[] = []) => {
  const wanted = new Set(
    highlightWords
      .filter(Boolean)
      .flatMap((w) => normalizeText(w).split(' '))
      .filter(Boolean)
  );
  if (wanted.size === 0) return caption;

  return caption.split(/(\s+)/u).map((part, index) => {
    const isHighlighted = !/^\s*$/u.test(part) && wanted.has(normalizeText(part));
    return (
      <span key={index} style={{ color: isHighlighted ? '#FFD60A' : '#FFFFFF' }}>
        {part}
      </span>
    );
  });
};

const captionFontSize = (len: number): number => (len <= 40 ? 54 : len <= 80 ? 48 : 42);
const CAPTION_LINES = 5;

export const OverlayUI: React.FC<OverlayUIProps> = ({
  topic = '',
  caption = '',
  highlightWords = [],
  callout = '',
  bottomPill = '',
  beatFrame,
  captionFrame,
  captionRemaining,
  isCtaBeat = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeBeatFrame = beatFrame ?? frame;
  const activeCaptionFrame = captionFrame ?? frame;
  const normalizedCallout = normalizeText(callout);
  const normalizedCaption = normalizeText(caption);
  const shouldShowCallout =
    Boolean(normalizedCallout) &&
    !(
      normalizedCaption &&
      (normalizedCallout === normalizedCaption ||
        normalizedCaption.includes(normalizedCallout))
    );

  const topicSpring = spring({
    frame: activeBeatFrame,
    fps,
    config: { damping: 14, stiffness: 160, mass: 0.75 },
  });
  const topicScale = interpolate(topicSpring, [0, 1], [0.9, 1]);
  const topicY = interpolate(topicSpring, [0, 1], [-8, 0]);
  const topicOpacity = interpolate(topicSpring, [0, 1], [0, 1]);

  const captionSpring = spring({
    frame: activeCaptionFrame,
    fps,
    config: { damping: 16, stiffness: 180, mass: 0.7 },
  });
  const captionScale = interpolate(captionSpring, [0, 1], [0.96, 1]);
  const captionY = interpolate(captionSpring, [0, 1], [10, 0]);
  const captionFadeOut =
    captionRemaining === undefined
      ? 1
      : interpolate(captionRemaining, [-8, 0], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const captionOpacity = interpolate(captionSpring, [0, 1], [0, 1]) * captionFadeOut;
  const fontSize = captionFontSize(caption.length);

  const calloutSpring = spring({
    frame: Math.max(0, activeBeatFrame - 6),
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.8 },
  });
  const calloutScale = interpolate(calloutSpring, [0, 1], [0.88, 1]);
  const calloutY = interpolate(calloutSpring, [0, 1], [10, 0]);
  const calloutOpacity = interpolate(calloutSpring, [0, 1], [0, 1]);

  const bottomSpring = spring({
    frame: Math.max(0, activeBeatFrame - 10),
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.75 },
  });
  const bottomScale = interpolate(bottomSpring, [0, 1], [0.9, 1]);
  const bottomY = interpolate(bottomSpring, [0, 1], [8, 0]);
  const bottomOpacity = interpolate(bottomSpring, [0, 1], [0, 1]);

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        fontFamily: FONT_FAMILY,
      }}
    >
      {/* Top topic pill: below the ~250px platform chrome (top edge 282px). */}
      {topic ? (
        <div
          style={{
            position: 'absolute',
            top: TOP_PILL_TOP,
            left: '50%',
            transform: `translate(-50%, ${topicY}px) scale(${topicScale})`,
            opacity: topicOpacity,
            maxWidth: 920,
            boxSizing: 'border-box',
            backgroundColor: 'rgba(18, 14, 42, 0.88)',
            border: '1px solid #C5A059',
            borderRadius: 999,
            padding: '12px 34px',
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 700,
            lineHeight: 1.4,
            letterSpacing: 0.5,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          }}
        >
          {topic}
        </div>
      ) : null}

      {/* Caption: backing plate, stepped size, max 5 lines, Devanagari-safe leading. */}
      {caption ? (
        <div
          style={{
            position: 'absolute',
            top: CAPTION_TOP,
            left: '50%',
            transform: `translate(-50%, ${captionY}px) scale(${captionScale})`,
            opacity: captionOpacity,
            width: 880,
            boxSizing: 'border-box',
            padding: '16px 28px',
            borderRadius: 28,
            backgroundColor: 'rgba(18, 14, 42, 0.55)',
            textAlign: 'center',
            color: '#FFFFFF',
            fontSize,
            fontWeight: 800,
            lineHeight: 1.5,
            maxHeight: Math.ceil(fontSize * 1.5 * CAPTION_LINES) + 32,
            overflow: 'hidden',
            overflowWrap: 'anywhere',
            textShadow: '0 4px 18px rgba(0, 0, 0, 0.55)',
          }}
        >
          {renderHighlightedCaption(caption, highlightWords)}
        </div>
      ) : null}

      {/* One bottom flex column (CTA card / callout / pill) kept >= 440px above the canvas bottom. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: BOTTOM_STACK_INSET,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 18,
        }}
      >
        {shouldShowCallout ? (
          <div
            style={{
              transform: `translateY(${calloutY}px) scale(${calloutScale})`,
              opacity: calloutOpacity,
              maxWidth: 860,
              boxSizing: 'border-box',
              backgroundColor: 'rgba(18, 14, 42, 0.9)',
              border: '1px solid #C5A059',
              borderRadius: 24,
              padding: isCtaBeat ? '12px 30px' : '18px 36px',
              color: '#FFFFFF',
              fontSize: isCtaBeat ? 28 : 34,
              fontWeight: 600,
              textAlign: 'center',
              lineHeight: 1.5,
              overflowWrap: 'anywhere',
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: isCtaBeat ? 2 : 3,
              overflow: 'hidden',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
            }}
          >
            {callout}
          </div>
        ) : null}

        {/* Closing Dr. Shivie Gupta end-card on the CTA beat */}
        {isCtaBeat ? (
          <div
            style={{
              transform: `scale(${calloutScale})`,
              opacity: calloutOpacity,
              width: 886,
              boxSizing: 'border-box',
              backgroundColor: 'rgba(26, 20, 59, 0.94)',
              border: '1.5px solid #C5A059',
              borderRadius: 24,
              padding: '20px 28px',
              textAlign: 'center',
              boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div style={{ color: '#FFD60A', fontSize: 32, fontWeight: 800, lineHeight: 1.4 }}>
              Dr. Shivie Gupta • डॉ. शिवी गुप्ता
            </div>
            <div style={{ color: '#FFF8E7', fontSize: 23, fontWeight: 600, marginTop: 4, lineHeight: 1.4 }}>
              Confidential voice-only counselling
            </div>
            <div style={{ color: 'rgba(255,248,231,0.85)', fontSize: 20, fontWeight: 500, lineHeight: 1.4 }}>
              Individual • Couple • Family • Reiki on request
            </div>
            <div style={{ color: '#C5A059', fontSize: 25, fontWeight: 700, marginTop: 8, lineHeight: 1.4 }}>
              shiviehealing.com  •  +91 96345 12156
            </div>
            <div style={{ color: 'rgba(255,248,231,0.9)', fontSize: 22, fontWeight: 600, marginTop: 2, lineHeight: 1.4 }}>
              contact@shiviehealing.com
            </div>
            <div style={{ color: 'rgba(255,248,231,0.78)', fontSize: 19, marginTop: 4, lineHeight: 1.4 }}>
              Non-emergency • Tele-MANAS: 14416
            </div>
          </div>
        ) : null}

        {bottomPill ? (
          <div
            style={{
              transform: `translateY(${bottomY}px) scale(${bottomScale})`,
              opacity: bottomOpacity,
              maxWidth: 920,
              boxSizing: 'border-box',
              backgroundColor: 'rgba(18, 14, 42, 0.88)',
              border: '1px solid #C5A059',
              borderRadius: 999,
              padding: '8px 30px',
              color: '#FFD60A',
              fontSize: 26,
              fontWeight: 700,
              lineHeight: 1.4,
              letterSpacing: 1.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {bottomPill}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
