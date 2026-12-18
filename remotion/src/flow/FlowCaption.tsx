import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { FONT_FAMILY } from '../scenes/safe';

/**
 * Lower-third caption: the pill's bottom edge sits 500px (~26%) above the frame bottom, which keeps
 * faces/hands clear and stays above the Reels/Shorts bottom UI (~380px).
 */
const PILL_BOTTOM = 500;
const HIGHLIGHT = '#A4401B';
const MAX_HIGHLIGHTS = 2;
/** Kept for API compatibility. Chunks hard-cut, so no tail is added to the Sequence. */
export const TAIL_FADE_FRAMES = 0;

const normalize = (w: string): string => w.replace(/[\p{P}\p{S}]+/gu, '').trim();

export const captionFontSize = (text: string): number => {
  const len = Array.from(text).length;
  if (len <= 22) return 58;
  if (len <= 34) return 52;
  return 46;
};

/**
 * Light caption pill. Rendered inside a Sequence whose duration is exactly the cue length, so the pill
 * is fully opaque from its first frame and disappears on the cue's last frame (a crisp cut, no cross-fade).
 */
export const FlowCaption: React.FC<{ text: string; highlight?: string[] }> = ({ text, highlight = [] }) => {
  const frame = useCurrentFrame();
  const clean = (text ?? '').trim();
  if (!clean) return null; // never show an empty pill

  const highlightList: string[] = Array.isArray(highlight) ? highlight : highlight ? [String(highlight)] : [];
  const wanted = new Set(highlightList.map(normalize).filter(Boolean));
  const words = clean.split(/\s+/).filter(Boolean);

  // 2-frame settle only (opacity stays 1 so two chunks can never ghost together).
  const scale = interpolate(frame, [0, 2], [0.96, 1], { extrapolateRight: 'clamp' });
  const hits = new Set<number>();
  words.forEach((w, i) => {
    if (hits.size < MAX_HIGHLIGHTS && wanted.has(normalize(w))) hits.add(i);
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: PILL_BOTTOM,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          maxWidth: 900,
          boxSizing: 'border-box',
          background: '#F4EFE6',
          borderRadius: 16,
          padding: '18px 36px 22px',
          boxShadow: '0 8px 24px rgba(20,14,10,0.28)',
          color: '#241F1C',
          fontFamily: FONT_FAMILY,
          fontWeight: 800,
          fontSize: captionFontSize(clean),
          lineHeight: 1.45,
          textAlign: 'center',
          overflowWrap: 'anywhere',
          transform: `scale(${scale})`,
        }}
      >
        {words.map((w, i) => {
          const hit = hits.has(i);
          return (
            <React.Fragment key={`w-${i}`}>
              {i > 0 ? ' ' : null}
              <span style={{ color: hit ? HIGHLIGHT : '#241F1C' }}>{w}</span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
