import React from 'react';
import { interpolate, spring } from 'remotion';

export type CharacterRole = 'guide' | 'seeker' | 'companion' | 'none';

export const CharacterLayer: React.FC<{
  role: CharacterRole;
  frame: number;
  fps: number;
}> = ({ role, frame, fps }) => {
  if (role === 'none') return null;

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 100 } });
  const breath = Math.sin(frame * 0.08) * 3;
  const nod = Math.sin(frame * 0.06) * 2.5;
  const opacity = interpolate(enter, [0, 1], [0, 1]);
  const yOffset = interpolate(enter, [0, 1], [28, 0]);

  if (role === 'guide') {
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ opacity }}>
        <g transform={`translate(0, ${yOffset + breath})`}>
          <circle cx="540" cy="900" r="185" fill="#C5A059" opacity="0.14" />
          <g transform={`rotate(${nod} 540 820)`}>
            <circle cx="540" cy="790" r="72" fill="#E07A5F" />
          </g>
          <path d="M395,1090 C395,930 685,930 685,1090 Z" fill="#E07A5F" opacity="0.95" />
          <path d="M445,1090 C445,985 635,985 635,1090 Z" fill="#C5A059" opacity="0.32" />
        </g>
      </svg>
    );
  }

  if (role === 'seeker') {
    return (
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ opacity }}>
        <g transform={`translate(0, ${yOffset + breath})`}>
          <circle cx="540" cy="910" r="170" fill="#2EC4B6" opacity="0.14" />
          <g transform={`rotate(${-nod * 0.8} 540 825)`}>
            <circle cx="540" cy="800" r="68" fill="#2EC4B6" />
          </g>
          <path d="M405,1090 C405,940 675,940 675,1090 Z" fill="#2EC4B6" opacity="0.92" />
        </g>
      </svg>
    );
  }

  // companion: two figures in calm dialogue
  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ opacity }}>
      <g transform={`translate(0, ${yOffset + breath})`}>
        <circle cx="380" cy="810" r="58" fill="#E07A5F" />
        <path d="M265,1080 C265,945 495,945 495,1080 Z" fill="#E07A5F" opacity="0.94" />
        <circle cx="700" cy="810" r="58" fill="#2EC4B6" />
        <path d="M585,1080 C585,945 815,945 815,1080 Z" fill="#2EC4B6" opacity="0.94" />
      </g>
    </svg>
  );
};
