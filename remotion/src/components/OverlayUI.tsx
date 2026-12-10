import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export interface OverlayUIProps {
  topic?: string;
  caption?: string;
  highlightWords?: string[];
  callout?: string;
  bottomPill?: string;
  beatFrame?: number;
  captionFrame?: number;
  isCtaBeat?: boolean;
}

const FONT_FAMILY = 'Noto Sans Devanagari, Poppins, sans-serif';

const normalizeText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const renderHighlightedCaption = (
  caption: string,
  highlightWords: string[] = []
) => {
  if (!highlightWords.length) {
    return caption;
  }

  const normalized = highlightWords.filter(Boolean);
  const pattern = new RegExp(`(${normalized.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  const parts = caption.split(pattern);

  return parts.map((part, index) => {
    const isHighlighted = normalized.includes(part);
    return (
      <span
        key={index}
        style={{
          color: isHighlighted ? '#FFD60A' : '#FFFFFF',
        }}
      >
        {part}
      </span>
    );
  });
};

export const OverlayUI: React.FC<OverlayUIProps> = ({
  topic = '',
  caption = '',
  highlightWords = [],
  callout = '',
  bottomPill = '',
  beatFrame,
  captionFrame,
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
    config: {
      damping: 14,
      stiffness: 160,
      mass: 0.75,
    },
  });
  const topicScale = interpolate(topicSpring, [0, 1], [0.9, 1]);
  const topicY = interpolate(topicSpring, [0, 1], [-8, 0]);
  const topicOpacity = interpolate(topicSpring, [0, 1], [0, 1]);

  const captionSpring = spring({
    frame: activeCaptionFrame,
    fps,
    config: {
      damping: 16,
      stiffness: 180,
      mass: 0.7,
    },
  });
  const captionScale = interpolate(captionSpring, [0, 1], [0.96, 1]);
  const captionY = interpolate(captionSpring, [0, 1], [10, 0]);
  const captionOpacity = interpolate(captionSpring, [0, 1], [0, 1]);

  const calloutSpring = spring({
    frame: Math.max(0, activeBeatFrame - 6),
    fps,
    config: {
      damping: 14,
      stiffness: 140,
      mass: 0.8,
    },
  });
  const calloutScale = interpolate(calloutSpring, [0, 1], [0.88, 1]);
  const calloutY = interpolate(calloutSpring, [0, 1], [10, 0]);
  const calloutOpacity = interpolate(calloutSpring, [0, 1], [0, 1]);

  const bottomSpring = spring({
    frame: Math.max(0, activeBeatFrame - 10),
    fps,
    config: {
      damping: 14,
      stiffness: 150,
      mass: 0.75,
    },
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
      {/* Top safe-zone topic pill (y: 13%, clear of Reels/Shorts top chrome) */}
      {topic ? (
        <div
          style={{
            position: 'absolute',
            top: '13%',
            left: '50%',
            transform: `translate(-50%, calc(-50% + ${topicY}px)) scale(${topicScale})`,
            opacity: topicOpacity,
            backgroundColor: 'rgba(18, 14, 42, 0.88)',
            border: '1px solid #C5A059',
            borderRadius: 999,
            padding: '12px 34px',
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: 0.5,
            whiteSpace: 'nowrap',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          }}
        >
          {topic}
        </div>
      ) : null}

      {/* Upper-middle bold Devanagari captions (safe 82% width) */}
      {caption ? (
        <div
          style={{
            position: 'absolute',
            top: '19%',
            left: '50%',
            transform: `translate(-50%, ${captionY}px) scale(${captionScale})`,
            opacity: captionOpacity,
            width: '82%',
            textAlign: 'center',
            color: '#FFFFFF',
            fontSize: 54,
            fontWeight: 800,
            lineHeight: 1.32,
            textShadow: '0 4px 18px rgba(0, 0, 0, 0.55)',
          }}
        >
          {renderHighlightedCaption(caption, highlightWords)}
        </div>
      ) : null}

      {/* Closing Dr. Shivie Gupta End-Card on CTA beat */}
      {isCtaBeat ? (
        <div
          style={{
            position: 'absolute',
            bottom: '28%',
            left: '50%',
            transform: `translate(-50%, 0) scale(${calloutScale})`,
            opacity: calloutOpacity,
            width: '82%',
            backgroundColor: 'rgba(26, 20, 59, 0.94)',
            border: '1.5px solid #C5A059',
            borderRadius: 24,
            padding: '22px 28px',
            textAlign: 'center',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div style={{ color: '#FFD60A', fontSize: 32, fontWeight: 800 }}>
            Dr. Shivie Gupta • डॉ. शिवी गुप्ता
          </div>
          <div style={{ color: '#FFF8E7', fontSize: 23, fontWeight: 600, marginTop: 6 }}>
            Voice Counselling & Optional Reiki
          </div>
          <div style={{ color: '#C5A059', fontSize: 25, fontWeight: 700, marginTop: 10 }}>
            drshiviegupta.com  •  +91 98378 91692
          </div>
          <div style={{ color: 'rgba(255,248,231,0.78)', fontSize: 19, marginTop: 8 }}>
            Non-emergency • Tele-MANAS: 14416
          </div>
        </div>
      ) : null}

      {/* Lower-third dark rounded callout pill (safe 22% from bottom) */}
      {shouldShowCallout ? (
        <div
          style={{
            position: 'absolute',
            bottom: '22%',
            left: '50%',
            transform: `translate(-50%, ${calloutY}px) scale(${calloutScale})`,
            opacity: calloutOpacity,
            maxWidth: '80%',
            backgroundColor: 'rgba(18, 14, 42, 0.9)',
            border: '1px solid #C5A059',
            borderRadius: 24,
            padding: '18px 36px',
            color: '#FFFFFF',
            fontSize: 34,
            fontWeight: 600,
            textAlign: 'center',
            lineHeight: 1.35,
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
          }}
        >
          {callout}
        </div>
      ) : null}

      {/* Bottom pill (safe 15% from bottom, clear of Reels/Shorts caption bar) */}
      {bottomPill ? (
        <div
          style={{
            position: 'absolute',
            bottom: '15%',
            left: '50%',
            transform: `translate(-50%, ${bottomY}px) scale(${bottomScale})`,
            opacity: bottomOpacity,
            backgroundColor: 'rgba(18, 14, 42, 0.88)',
            border: '1px solid #C5A059',
            borderRadius: 999,
            padding: '10px 30px',
            color: '#FFD60A',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 2,
            whiteSpace: 'nowrap',
          }}
        >
          {bottomPill}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
