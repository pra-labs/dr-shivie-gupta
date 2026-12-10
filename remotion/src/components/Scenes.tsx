import React from 'react';
import { AbsoluteFill, interpolate, spring } from 'remotion';
import { CharacterLayer, CharacterRole } from './Characters';

export interface SceneRendererProps {
  sceneType: string;
  frame: number;
  fps: number;
  runId?: string;
}

const hashRunId = (runId?: string): number => {
  if (!runId) return 0;
  let hash = 0;
  for (let i = 0; i < runId.length; i++) {
    hash = (hash * 31 + runId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
};

const STARS = [
  { x: 120, y: 180, r: 2.2, speed: 0.08, phase: 0 },
  { x: 280, y: 310, r: 1.6, speed: 0.11, phase: 1.2 },
  { x: 450, y: 140, r: 2.5, speed: 0.06, phase: 2.4 },
  { x: 640, y: 260, r: 1.8, speed: 0.09, phase: 0.7 },
  { x: 820, y: 190, r: 2.4, speed: 0.07, phase: 1.9 },
  { x: 960, y: 340, r: 1.5, speed: 0.12, phase: 3.1 },
  { x: 180, y: 520, r: 2.0, speed: 0.1, phase: 0.4 },
  { x: 390, y: 460, r: 1.4, speed: 0.08, phase: 2.1 },
  { x: 740, y: 490, r: 2.2, speed: 0.07, phase: 1.5 },
  { x: 910, y: 610, r: 1.7, speed: 0.11, phase: 2.8 },
  { x: 140, y: 820, r: 1.9, speed: 0.09, phase: 0.9 },
  { x: 560, y: 760, r: 1.5, speed: 0.1, phase: 3.5 },
  { x: 860, y: 880, r: 2.1, speed: 0.06, phase: 1.1 },
  { x: 310, y: 1080, r: 1.6, speed: 0.08, phase: 2.3 },
  { x: 710, y: 1120, r: 2.3, speed: 0.07, phase: 0.2 },
  { x: 950, y: 1260, r: 1.8, speed: 0.1, phase: 1.7 },
];

const LIGHT_MOTES = [
  { x: 160, y: 1480, r: 3.2, speedY: 0.45, sway: 18, phase: 0.3, color: '#C5A059' },
  { x: 320, y: 1220, r: 2.4, speedY: 0.35, sway: 14, phase: 1.4, color: '#FFF8E7' },
  { x: 490, y: 1560, r: 3.8, speedY: 0.52, sway: 22, phase: 2.2, color: '#C5A059' },
  { x: 670, y: 1340, r: 2.6, speedY: 0.38, sway: 16, phase: 0.8, color: '#FFF8E7' },
  { x: 840, y: 1620, r: 3.4, speedY: 0.48, sway: 20, phase: 1.9, color: '#C5A059' },
  { x: 240, y: 880, r: 2.2, speedY: 0.32, sway: 12, phase: 2.9, color: '#FFF8E7' },
  { x: 780, y: 940, r: 2.8, speedY: 0.4, sway: 15, phase: 3.4, color: '#C5A059' },
  { x: 540, y: 1100, r: 2.5, speedY: 0.36, sway: 14, phase: 4.1, color: '#FFF8E7' },
];

const DriftingMotes: React.FC<{ frame: number; opacityScale?: number; seed?: number }> = ({
  frame,
  opacityScale = 1,
  seed = 0,
}) => (
  <g>
    {LIGHT_MOTES.map((m, idx) => {
      const phase = m.phase + seed * 0.29;
      const y = ((m.y + seed * 47 - frame * m.speedY) % 1750 + 1750) % 1750 + 80;
      const x = m.x + Math.sin(frame * 0.025 + phase) * m.sway;
      const pulse = interpolate(Math.sin(frame * 0.04 + phase), [-1, 1], [0.18, 0.55]);
      return (
        <g key={idx} opacity={pulse * opacityScale}>
          <circle cx={x} cy={y} r={m.r * 3.2} fill={m.color} opacity="0.18" />
          <circle cx={x} cy={y} r={m.r} fill={m.color} />
        </g>
      );
    })}
  </g>
);

const StarryBackdrop: React.FC<{ frame: number; seed?: number }> = ({ frame, seed = 0 }) => {
  const glowScale = interpolate(Math.sin(frame * 0.025), [-1, 1], [0.96, 1.05]);
  const orbitRotation = (frame * 0.2) % 360;
  const counterOrbit = (-frame * 0.14) % 360;

  return (
    <AbsoluteFill style={{ backgroundColor: '#1A143B', overflow: 'hidden' }}>
      {/* Background atmospheric depth */}
      <div
        style={{
          position: 'absolute',
          inset: -140,
          background:
            'radial-gradient(circle at 50% 42%, rgba(92, 68, 178, 0.38) 0%, rgba(45, 32, 102, 0.24) 42%, rgba(26, 20, 59, 0) 74%)',
          transform: `scale(${glowScale})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: -80,
          background:
            'radial-gradient(circle at 50% 78%, rgba(197, 160, 89, 0.12) 0%, rgba(26, 20, 59, 0) 58%)',
        }}
      />
      <svg
        width="1080"
        height="1920"
        viewBox="0 0 1080 1920"
        style={{ position: 'absolute', inset: 0 }}
      >
        {/* Subtle minimalistic-graphics orbit rings */}
        <circle
          cx="540"
          cy="820"
          r="350"
          fill="none"
          stroke="#C5A059"
          strokeWidth="1.2"
          strokeDasharray="6 14"
          opacity="0.2"
          transform={`rotate(${orbitRotation} 540 820)`}
        />
        <circle
          cx="540"
          cy="820"
          r="460"
          fill="none"
          stroke="#FFF8E7"
          strokeWidth="0.9"
          strokeDasharray="3 18"
          opacity="0.1"
          transform={`rotate(${counterOrbit} 540 820)`}
        />
        {STARS.map((star, idx) => {
          const opacity = interpolate(
            Math.sin(frame * star.speed + star.phase + seed * 0.37),
            [-1, 1],
            [0.2, 0.92]
          );
          if (idx % 4 === 0) {
            const s = star.r * 3.2;
            return (
              <path
                key={idx}
                d={`M ${star.x} ${star.y - s} Q ${star.x} ${star.y} ${star.x + s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y + s} Q ${star.x} ${star.y} ${star.x - s} ${star.y} Q ${star.x} ${star.y} ${star.x} ${star.y - s} Z`}
                fill="#FFF8E7"
                opacity={opacity}
              />
            );
          }
          return (
            <circle
              key={idx}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill="#FFF8E7"
              opacity={opacity}
            />
          );
        })}
        <DriftingMotes frame={frame} opacityScale={0.85} seed={seed} />
      </svg>
    </AbsoluteFill>
  );
};

const FilmGrainOverlay: React.FC<{ frame: number }> = ({ frame }) => {
  const seed = (frame % 12) + 1;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.05, mixBlendMode: 'overlay' }}>
      <svg width="1080" height="1920" viewBox="0 0 1080 1920">
        <filter id="film-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="2"
            seed={seed}
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="1080" height="1920" filter="url(#film-grain)" />
      </svg>
    </AbsoluteFill>
  );
};

const NightMountainsScene: React.FC<{ frame: number }> = ({ frame }) => {
  const driftBack = interpolate(frame, [0, 150], [0, -18], { extrapolateRight: 'clamp' });
  const driftMid = interpolate(frame, [0, 150], [0, -32], { extrapolateRight: 'clamp' });
  const driftFront = interpolate(frame, [0, 150], [0, -48], { extrapolateRight: 'clamp' });
  const moonFloat = interpolate(Math.sin(frame * 0.035), [-1, 1], [-8, 8]);
  const ridgeDraw = interpolate(frame, [0, 45], [1400, 0], { extrapolateRight: 'clamp' });

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF8E7" stopOpacity="0.52" />
          <stop offset="52%" stopColor="#C5A059" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mountainMist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B2D7A" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g transform={`translate(0, ${moonFloat})`}>
        <circle cx="540" cy="640" r="280" fill="url(#moonGlow)" />
        <circle cx="540" cy="640" r="112" fill="#FFF8E7" />
        <circle cx="585" cy="618" r="96" fill="#1A143B" />
      </g>

      <g transform={`translate(${driftBack}, 0)`}>
        <path
          d="M-80 1520 L210 1120 L480 1390 L760 1060 L1160 1520 L1160 1920 L-80 1920 Z"
          fill="#261D54"
        />
        <path
          d="M-80 1520 L210 1120 L480 1390 L760 1060 L1160 1520"
          fill="none"
          stroke="#C5A059"
          strokeWidth="2"
          strokeDasharray="1400"
          strokeDashoffset={ridgeDraw}
          opacity="0.35"
        />
      </g>
      <rect x="0" y="1240" width="1080" height="320" fill="url(#mountainMist)" />
      <g transform={`translate(${driftMid}, 0)`}>
        <path
          d="M-80 1640 L140 1280 L420 1510 L690 1210 L960 1460 L1180 1260 L1180 1920 L-80 1920 Z"
          fill="#32266B"
        />
      </g>
      <g transform={`translate(${driftFront}, 0)`}>
        <path
          d="M-80 1760 L260 1420 L540 1630 L840 1380 L1180 1710 L1180 1920 L-80 1920 Z"
          fill="#140F30"
        />
      </g>
    </svg>
  );
};

const HeartHalvesScene: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const join = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 80, mass: 0.9 },
  });
  const leftX = interpolate(join, [0, 1], [-170, -6]);
  const rightX = interpolate(join, [0, 1], [170, 6]);
  const pulse = interpolate(Math.sin(frame * 0.06), [-1, 1], [0.97, 1.03]);
  const seamDraw = interpolate(frame, [12, 48], [520, 0], { extrapolateRight: 'clamp' });
  const aura1 = (frame % 100) / 100;

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="heartGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C5A059" stopOpacity="0.28" />
          <stop offset="45%" stopColor="#E07A5F" stopOpacity="0.22" />
          <stop offset="75%" stopColor="#2EC4B6" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="540" cy="940" r="360" fill="url(#heartGlow)" />
      <circle
        cx="540"
        cy="940"
        r={210 + aura1 * 150}
        fill="none"
        stroke="#C5A059"
        strokeWidth="2.5"
        opacity={interpolate(aura1, [0, 1], [0.38, 0])}
      />

      <g transform={`translate(540, 940) scale(${pulse}) translate(-540, -940)`}>
        <g transform={`translate(${leftX}, 0)`}>
          <path
            d="M540 1160 C540 1160 280 990 280 800 C280 700 355 630 445 630 C495 630 525 655 540 685 L540 1160 Z"
            fill="#E07A5F"
          />
        </g>
        <g transform={`translate(${rightX}, 0)`}>
          <path
            d="M540 1160 L540 685 C555 655 585 630 635 630 C725 630 800 700 800 800 C800 990 540 1160 540 1160 Z"
            fill="#2EC4B6"
          />
        </g>
        <line
          x1="540"
          y1="685"
          x2="540"
          y2="1160"
          stroke="#FFF8E7"
          strokeWidth="3"
          strokeDasharray="520"
          strokeDashoffset={seamDraw}
          opacity="0.7"
        />
      </g>
    </svg>
  );
};

const UmbrellaRainScene: React.FC<{ frame: number }> = ({ frame }) => {
  const breathe = interpolate(Math.sin(frame * 0.04), [-1, 1], [-4, 4]);
  const thoughtDrift = interpolate(Math.sin(frame * 0.03), [-1, 1], [-10, 10]);
  const rippleProgress = (frame % 84) / 84;

  const windowRain = Array.from({ length: 18 }, (_, i) => {
    const x = 310 + ((i * 37) % 460);
    const speed = 10 + (i % 4) * 2.5;
    const y = 550 + ((frame * speed + i * 73) % 520);
    return { x, y, len: 28 + (i % 3) * 12 };
  });

  const ambientRain = Array.from({ length: 12 }, (_, i) => {
    const x = 130 + ((i * 83) % 820);
    const speed = 12 + (i % 3) * 3;
    const y = 520 + ((frame * speed + i * 110) % 820);
    return { x, y, len: 24 + (i % 3) * 10 };
  });

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="windowGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFF8E7" stopOpacity="0.32" />
          <stop offset="45%" stopColor="#C5A059" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="horizonGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#282056" stopOpacity="0.85" />
          <stop offset="65%" stopColor="#3B2E7A" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#C5A059" stopOpacity="0.28" />
        </linearGradient>
        <clipPath id="archWindowClip">
          <path d="M 290 1120 L 290 770 A 250 250 0 0 1 790 770 L 790 1120 Z" />
        </clipPath>
      </defs>

      {/* Subtle ambient rain streaks in middle band */}
      {ambientRain.map((d, idx) => (
        <line
          key={`amb-${idx}`}
          x1={d.x}
          y1={d.y}
          x2={d.x - 8}
          y2={d.y + d.len}
          stroke="#FFF8E7"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.14"
        />
      ))}

      {/* Soft glowing arched window & horizon */}
      <circle cx="540" cy="840" r="390" fill="url(#windowGlow)" />
      <path
        d="M 290 1120 L 290 770 A 250 250 0 0 1 790 770 L 790 1120 Z"
        fill="url(#horizonGrad)"
        stroke="#C5A059"
        strokeWidth="3"
        opacity="0.92"
      />

      {/* Inside window: moon/horizon, hills, and gentle rain */}
      <g clipPath="url(#archWindowClip)">
        <circle cx="635" cy="725" r="48" fill="#FFF8E7" opacity="0.22" />
        <circle cx="635" cy="725" r="28" fill="#FFF8E7" opacity="0.55" />
        <path
          d="M 270 1030 Q 410 955 540 1015 T 810 990 L 810 1130 L 270 1130 Z"
          fill="#2EC4B6"
          opacity="0.22"
        />
        <path
          d="M 270 1075 Q 450 1020 610 1065 T 810 1055 L 810 1130 L 270 1130 Z"
          fill="#1A143B"
          opacity="0.55"
        />
        {windowRain.map((d, idx) => (
          <line
            key={`win-${idx}`}
            x1={d.x}
            y1={d.y}
            x2={d.x - 9}
            y2={d.y + d.len}
            stroke="#2EC4B6"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.48"
          />
        ))}
      </g>

      {/* Window mullion crossbars */}
      <line x1="540" y1="520" x2="540" y2="1120" stroke="#C5A059" strokeWidth="2" opacity="0.35" />
      <line x1="290" y1="880" x2="790" y2="880" stroke="#C5A059" strokeWidth="2" opacity="0.35" />

      {/* Drifting thought lines rising gently */}
      <g transform={`translate(0, ${thoughtDrift})`} opacity="0.72">
        <path
          d="M 410 855 C 360 790, 425 720, 385 650"
          fill="none"
          stroke="#FFF8E7"
          strokeWidth="2.5"
          strokeDasharray="10 10"
          strokeLinecap="round"
        />
        <path
          d="M 455 835 C 430 760, 495 700, 470 615"
          fill="none"
          stroke="#C5A059"
          strokeWidth="2.5"
          strokeDasharray="8 12"
          strokeLinecap="round"
        />
        <circle cx="385" cy="632" r="5" fill="#FFF8E7" opacity="0.65" />
        <circle cx="470" cy="596" r="6" fill="#C5A059" opacity="0.75" />
      </g>

      {/* Calm seated figure beside the window */}
      <g transform={`translate(0, ${breathe})`}>
        {/* Cushion / sill base */}
        <rect x="240" y="1120" width="600" height="22" rx="11" fill="#282056" stroke="#C5A059" strokeWidth="2" />
        {/* Seated body */}
        <path
          d="M 355 1290 C 355 1125, 415 1030, 495 1030 C 560 1030, 600 1095, 620 1195 L 675 1260 C 695 1285, 680 1315, 645 1315 L 385 1315 C 362 1315, 355 1302, 355 1290 Z"
          fill="#E07A5F"
        />
        {/* Warm shawl / wrap accent */}
        <path
          d="M 415 1065 C 460 1110, 520 1135, 585 1130 C 570 1195, 520 1240, 430 1245 Z"
          fill="#2EC4B6"
          opacity="0.78"
        />
        {/* Head */}
        <circle cx="490" cy="955" r="56" fill="#E07A5F" />
        <path
          d="M 452 930 A 48 48 0 0 1 536 935"
          fill="none"
          stroke="#FFF8E7"
          strokeWidth="2.5"
          opacity="0.45"
        />
      </g>

      {/* Ground calm ripple */}
      <ellipse
        cx="540"
        cy="1350"
        rx={120 + rippleProgress * 180}
        ry={14 + rippleProgress * 18}
        fill="none"
        stroke="#C5A059"
        strokeWidth="2"
        opacity={interpolate(rippleProgress, [0, 1], [0.42, 0])}
      />
    </svg>
  );
};

const SilhouetteTalkScene: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 80 } });
  const leftOffset = interpolate(enter, [0, 1], [-120, 0]);
  const rightOffset = interpolate(enter, [0, 1], [120, 0]);
  const breathe = interpolate(Math.sin(frame * 0.045), [-1, 1], [-5, 5]);
  const bridgeDraw = interpolate(frame, [8, 46], [420, 0], { extrapolateRight: 'clamp' });
  const wave = interpolate(Math.sin(frame * 0.065), [-1, 1], [0.94, 1.06]);
  const ringProgress1 = (frame % 96) / 96;
  const ringProgress2 = ((frame + 48) % 96) / 96;

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="talkAuraLeft" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E07A5F" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="talkAuraRight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2EC4B6" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="talkCenterGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C5A059" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Background empathy auras */}
      <circle cx="320" cy="960" r="280" fill="url(#talkAuraLeft)" />
      <circle cx="760" cy="960" r="280" fill="url(#talkAuraRight)" />
      <circle cx="540" cy="830" r="240" fill="url(#talkCenterGlow)" />

      {/* Soft energy ripples radiating between the two figures */}
      <circle
        cx="540"
        cy="820"
        r={90 + ringProgress1 * 210}
        fill="none"
        stroke="#C5A059"
        strokeWidth="2.5"
        opacity={interpolate(ringProgress1, [0, 1], [0.42, 0])}
      />
      <circle
        cx="540"
        cy="820"
        r={90 + ringProgress2 * 210}
        fill="none"
        stroke="#2EC4B6"
        strokeWidth="2"
        opacity={interpolate(ringProgress2, [0, 1], [0.34, 0])}
      />

      {/* Supportive connection arc */}
      <path
        d="M 355 830 Q 540 660 725 830"
        fill="none"
        stroke="#C5A059"
        strokeWidth="3"
        strokeDasharray="420"
        strokeDashoffset={bridgeDraw}
        opacity="0.65"
      />

      {/* Grounding cushion / shared space line */}
      <line x1="170" y1="1335" x2="910" y2="1335" stroke="#C5A059" strokeWidth="2.5" opacity="0.35" />

      {/* Left figure (sharing / leaning gently forward) */}
      <g transform={`translate(${leftOffset}, ${breathe})`}>
        <circle cx="315" cy="845" r="82" fill="#E07A5F" />
        <path
          d="M 272 812 A 54 54 0 0 1 362 820"
          fill="none"
          stroke="#FFF8E7"
          strokeWidth="2.5"
          opacity="0.4"
        />
        <path
          d="M 165 1335 C 165 1085, 225 965, 315 965 C 405 965, 455 1085, 465 1335 Z"
          fill="#E07A5F"
        />
        {/* Expressive open hand gesture */}
        <path
          d="M 380 1085 Q 455 1055 490 1020"
          fill="none"
          stroke="#E07A5F"
          strokeWidth="26"
          strokeLinecap="round"
        />
      </g>

      {/* Right figure (calm guidance / attentive listening) */}
      <g transform={`translate(${rightOffset}, ${-breathe})`}>
        <circle cx="765" cy="845" r="82" fill="#2EC4B6" />
        <path
          d="M 718 820 A 54 54 0 0 1 808 812"
          fill="none"
          stroke="#FFF8E7"
          strokeWidth="2.5"
          opacity="0.4"
        />
        <path
          d="M 615 1335 C 625 1085, 675 965, 765 965 C 855 965, 915 1085, 915 1335 Z"
          fill="#2EC4B6"
        />
        {/* Supportive hand gesture */}
        <path
          d="M 700 1085 Q 625 1055 590 1020"
          fill="none"
          stroke="#2EC4B6"
          strokeWidth="26"
          strokeLinecap="round"
        />
      </g>

      {/* Foreground calm resonance speech bubble */}
      <g transform={`translate(540, 680) scale(${wave}) translate(-540, -680)`}>
        <rect
          x="450"
          y="635"
          width="180"
          height="90"
          rx="45"
          fill="#241D4D"
          stroke="#C5A059"
          strokeWidth="3"
        />
        {[500, 540, 580].map((cx, i) => {
          const dotOp = interpolate(
            Math.sin(frame * 0.12 - i * 0.9),
            [-1, 1],
            [0.35, 1]
          );
          return <circle key={cx} cx={cx} cy="680" r="8" fill="#FFF8E7" opacity={dotOp} />;
        })}
      </g>
    </svg>
  );
};

const CalendarCtaScene: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const badges = [
    { num: '6', bubble: 'मेरी 6', x: 240, delay: 0, accent: '#E07A5F' },
    { num: '15', bubble: 'मेरी 15', x: 540, delay: 8, accent: '#2EC4B6' },
    { num: '24', bubble: 'मेरी 24', x: 840, delay: 16, accent: '#C5A059' },
  ];
  const lineDraw = interpolate(frame, [6, 42], [600, 0], { extrapolateRight: 'clamp' });

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="calGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C5A059" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="540" cy="940" r="440" fill="url(#calGlow)" />
      {/* Welcoming arched sanctuary frame (y: 540-1340) */}
      <path
        d="M 160 1320 L 160 880 A 380 340 0 0 1 920 880 L 920 1320"
        fill="none"
        stroke="#C5A059"
        strokeWidth="2.2"
        strokeDasharray="10 12"
        opacity="0.32"
      />
      {/* Calm grounding horizon line */}
      <line x1="200" y1="1320" x2="880" y2="1320" stroke="#C5A059" strokeWidth="2.5" opacity="0.38" />
      {/* Subtle lotus crest at top of arch */}
      <circle cx="540" cy="560" r="10" fill="#C5A059" opacity="0.65" />
      <circle cx="540" cy="560" r="24" fill="none" stroke="#C5A059" strokeWidth="1.5" opacity="0.35" />
      {/* Progressive connecting timeline behind cards */}
      <line
        x1="240"
        y1="955"
        x2="840"
        y2="955"
        stroke="#C5A059"
        strokeWidth="2.5"
        strokeDasharray="600"
        strokeDashoffset={lineDraw}
        opacity="0.45"
      />

      {false && badges.map((b, idx) => {
        const pop = spring({
          frame: Math.max(0, frame - b.delay),
          fps,
          config: { damping: 14, stiffness: 105 },
        });
        const scale = interpolate(pop, [0, 1], [0.8, 1]);
        const floatY = Math.sin(frame * 0.04 + idx * 1.2) * 5;

        return (
          <g
            key={b.num}
            transform={`translate(${b.x}, ${950 + floatY}) scale(${scale}) translate(${-b.x}, -950)`}
            opacity={pop}
          >
            <rect
              x={b.x - 102}
              y="720"
              width="204"
              height="68"
              rx="34"
              fill="#241D4D"
              stroke="#C5A059"
              strokeWidth="2"
            />
            <text
              x={b.x}
              y="765"
              textAnchor="middle"
              fill="#FFF8E7"
              fontSize="32"
              fontWeight="700"
              fontFamily="Noto Sans Devanagari, Poppins, sans-serif"
            >
              {b.bubble}
            </text>

            <rect
              x={b.x - 110}
              y="835"
              width="220"
              height="240"
              rx="28"
              fill="#221B49"
              stroke={b.accent}
              strokeWidth="4"
            />
            <rect
              x={b.x - 110}
              y="835"
              width="220"
              height="64"
              rx="24"
              fill={b.accent}
            />
            <text
              x={b.x}
              y="1010"
              textAnchor="middle"
              fill="#FFF8E7"
              fontSize="94"
              fontWeight="800"
              fontFamily="Poppins, sans-serif"
            >
              {b.num}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

const TarotLanternScene: React.FC<{ frame: number }> = ({ frame }) => {
  const glow = 0.85 + Math.sin(frame * 0.08) * 0.15;
  const sway = Math.sin(frame * 0.035) * 6;
  const frameDraw = interpolate(frame, [0, 42], [2120, 0], { extrapolateRight: 'clamp' });

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <rect
        x="330"
        y="640"
        width="420"
        height="640"
        rx="32"
        fill="#221B49"
        stroke="#C5A059"
        strokeWidth="4"
        strokeDasharray="2120"
        strokeDashoffset={frameDraw}
      />
      <rect x="355" y="665" width="370" height="590" rx="20" fill="none" stroke="#2EC4B6" strokeWidth="2" opacity="0.45" />
      <g transform={`translate(${sway}, 0)`}>
        <circle cx="540" cy="920" r="155" fill="#C5A059" opacity={0.16 * glow} />
        <line x1="540" y1="680" x2="540" y2="810" stroke="#C5A059" strokeWidth="5" />
        <polygon points="480,820 600,820 620,960 460,960" fill="#E07A5F" opacity="0.9" />
        <circle cx="540" cy="895" r="34" fill="#FFF8E7" opacity={glow} />
        <polygon points="540,740 550,765 575,775 550,785 540,810 530,785 505,775 530,765" fill="#C5A059" />
      </g>
    </svg>
  );
};

const MythologyWavesScene: React.FC<{ frame: number }> = ({ frame }) => {
  const waveShift = Math.sin(frame * 0.045) * 26;
  const sunPulse = 1 + Math.sin(frame * 0.05) * 0.045;
  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <g transform={`translate(540, 820) scale(${sunPulse}) translate(-540, -820)`}>
        <circle cx="540" cy="820" r="165" fill="#C5A059" opacity="0.18" />
        <circle cx="540" cy="820" r="95" fill="#E07A5F" opacity="0.92" />
        <circle cx="540" cy="820" r="55" fill="#FFF8E7" opacity="0.92" />
      </g>
      <path d={`M0,1040 Q270,${980 + waveShift} 540,1040 T1080,1040 L1080,1920 L0,1920 Z`} fill="#2EC4B6" opacity="0.28" />
      <path d={`M0,1130 Q270,${1190 - waveShift} 540,1130 T1080,1130 L1080,1920 L0,1920 Z`} fill="#251C54" opacity="0.92" />
    </svg>
  );
};

const ReikiLotusScene: React.FC<{ frame: number }> = ({ frame }) => {
  const rProgress1 = (frame % 96) / 96;
  const rProgress2 = ((frame + 48) % 96) / 96;
  const breathe = interpolate(Math.sin(frame * 0.045), [-1, 1], [0.97, 1.035]);
  const flameFlicker = interpolate(Math.sin(frame * 0.18), [-1, 1], [0.92, 1.08]);
  const flameTilt = interpolate(Math.sin(frame * 0.11), [-1, 1], [-3, 3]);

  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <defs>
        <radialGradient id="lotusAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#C5A059" stopOpacity="0.34" />
          <stop offset="48%" stopColor="#2EC4B6" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="diyaGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF8E7" stopOpacity="0.7" />
          <stop offset="40%" stopColor="#C5A059" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#1A143B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Background radial aura */}
      <circle cx="540" cy="910" r="390" fill="url(#lotusAura)" />

      {/* Staggered expanding ripple rings */}
      <circle
        cx="540"
        cy="910"
        r={140 + rProgress1 * 240}
        fill="none"
        stroke="#2EC4B6"
        strokeWidth="3.5"
        opacity={interpolate(rProgress1, [0, 1], [0.48, 0])}
      />
      <circle
        cx="540"
        cy="910"
        r={140 + rProgress2 * 240}
        fill="none"
        stroke="#C5A059"
        strokeWidth="2.5"
        opacity={interpolate(rProgress2, [0, 1], [0.44, 0])}
      />

      {/* Blooming lotus petals behind seated silhouette */}
      <g transform={`translate(540, 960) scale(${breathe}) translate(-540, -960)`}>
        <ellipse
          cx="340"
          cy="1040"
          rx="58"
          ry="140"
          transform="rotate(-55 340 1040)"
          fill="#2EC4B6"
          opacity="0.35"
        />
        <ellipse
          cx="740"
          cy="1040"
          rx="58"
          ry="140"
          transform="rotate(55 740 1040)"
          fill="#2EC4B6"
          opacity="0.35"
        />
        <ellipse
          cx="405"
          cy="995"
          rx="62"
          ry="155"
          transform="rotate(-32 405 995)"
          fill="#2EC4B6"
          opacity="0.62"
        />
        <ellipse
          cx="675"
          cy="995"
          rx="62"
          ry="155"
          transform="rotate(32 675 995)"
          fill="#2EC4B6"
          opacity="0.62"
        />
        <ellipse
          cx="475"
          cy="965"
          rx="60"
          ry="165"
          transform="rotate(-14 475 965)"
          fill="#E07A5F"
          opacity="0.55"
        />
        <ellipse
          cx="605"
          cy="965"
          rx="60"
          ry="165"
          transform="rotate(14 605 965)"
          fill="#E07A5F"
          opacity="0.55"
        />
        <ellipse cx="540" cy="940" rx="68" ry="185" fill="#C5A059" opacity="0.28" />
      </g>

      {/* Serene seated meditation silhouette */}
      <g transform={`translate(540, 930) scale(${breathe}) translate(-540, -930)`}>
        {/* Crown / third-eye soft halo */}
        <circle cx="540" cy="705" r="78" fill="none" stroke="#C5A059" strokeWidth="2" opacity="0.55" />
        {/* Head */}
        <circle cx="540" cy="705" r="54" fill="#1F1948" stroke="#C5A059" strokeWidth="3" />
        {/* Torso & crossed legs in lotus pose */}
        <path
          d="M 540 768 C 482 775, 452 840, 442 935 L 340 1055 C 315 1085, 338 1125, 385 1125 L 695 1125 C 742 1125, 765 1085, 740 1055 L 638 935 C 628 840, 598 775, 540 768 Z"
          fill="#1F1948"
          stroke="#C5A059"
          strokeWidth="3"
        />
        {/* Heart chakra light */}
        <circle cx="540" cy="875" r="22" fill="#FFF8E7" opacity="0.75" />
        <circle cx="540" cy="875" r="42" fill="#2EC4B6" opacity="0.28" />
      </g>

      {/* Warm glowing diya / candle flame in foreground */}
      <g>
        <circle cx="540" cy="1245" r="115" fill="url(#diyaGlow)" />
        {/* Diya bowl */}
        <path
          d="M 465 1295 Q 540 1355 615 1295 Q 540 1315 465 1295 Z"
          fill="#E07A5F"
          stroke="#C5A059"
          strokeWidth="2.5"
        />
        {/* Flickering flame */}
        <g transform={`translate(540, 1290) rotate(${flameTilt}) scale(${flameFlicker}) translate(-540, -1290)`}>
          <path
            d="M 540 1205 C 566 1245, 564 1282, 540 1295 C 516 1282, 514 1245, 540 1205 Z"
            fill="#C5A059"
          />
          <path
            d="M 540 1230 C 554 1254, 553 1280, 540 1290 C 527 1280, 526 1254, 540 1230 Z"
            fill="#FFF8E7"
          />
        </g>
      </g>
    </svg>
  );
};

const AstrologyOrbitScene: React.FC<{ frame: number }> = ({ frame }) => {
  const angle = frame * 1.1;
  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <circle cx="540" cy="920" r="220" fill="none" stroke="#C5A059" strokeWidth="2.5" strokeDasharray="10 10" opacity="0.55" />
      <circle cx="540" cy="920" r="135" fill="none" stroke="#2EC4B6" strokeWidth="3" opacity="0.65" />
      <circle cx="540" cy="920" r="55" fill="#FFF8E7" opacity="0.92" />
      <g transform={`rotate(${angle} 540 920)`}>
        <circle cx="540" cy="700" r="26" fill="#E07A5F" />
      </g>
      <g transform={`rotate(${-angle * 1.4} 540 920)`}>
        <circle cx="675" cy="920" r="18" fill="#2EC4B6" />
      </g>
    </svg>
  );
};

const CommentCtaScene: React.FC<{ frame: number; fps: number; label?: string }> = ({ frame, fps, label }) => {
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const scale = interpolate(pop, [0, 1], [0.85, 1]);
  return (
    <svg width="1080" height="1920" viewBox="0 0 1080 1920">
      <g transform={`translate(540, 920) scale(${scale}) translate(-540, -920)`} opacity={pop}>
        <rect x="240" y="800" width="600" height="220" rx="36" fill="#221B49" stroke="#C5A059" strokeWidth="4" />
        <text x="540" y="925" textAnchor="middle" fill="#FFF8E7" fontSize="48" fontWeight="800" fontFamily="Noto Sans Devanagari, Poppins, sans-serif">
          {label || 'कमेंट में बताएं 👇'}
        </text>
      </g>
    </svg>
  );
};

export const SceneRenderer: React.FC<{
  sceneType: string;
  frame: number;
  fps: number;
  characterRole?: CharacterRole;
  flowType?: string;
  transitionType?: string;
  beatFrame?: number;
  runId?: string;
}> = ({
  sceneType,
  frame,
  fps,
  characterRole = 'none',
  flowType = 'reflective_drift',
  transitionType = 'smooth_fade',
  beatFrame = 0,
  runId,
}) => {
  const seed = hashRunId(runId);
  const driftDir = seed % 2 === 0 ? 1 : -1;

  const kenBurnsScale =
    flowType === 'hook_open'
      ? interpolate(beatFrame, [0, 90], [1.08, 1], { extrapolateRight: 'clamp' })
      : flowType === 'insight_focus'
        ? interpolate(beatFrame, [0, 120], [1, 1.07], { extrapolateRight: 'clamp' })
        : interpolate(frame, [0, 180], [1, 1.05], { extrapolateRight: 'clamp' });

  const panX =
    (flowType === 'scroll_pan'
      ? interpolate(beatFrame, [0, 180], [-22, 22], { extrapolateRight: 'clamp' })
      : Math.sin(beatFrame * 0.04 + seed) * 14) * driftDir;

  const panY = Math.cos(beatFrame * 0.03 + seed) * 10 * driftDir;

  const transProgress = interpolate(beatFrame, [0, 14], [0, 1], { extrapolateRight: 'clamp' });
  const transOpacity = transitionType === 'smooth_fade' ? transProgress : 1;
  const transX = transitionType === 'slide_pan' ? interpolate(transProgress, [0, 1], [60, 0]) : 0;

  const renderScene = () => {
    switch (sceneType) {
      case 'editorial_typography':
        return (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 96px' }}>
            <div style={{ textAlign: 'center', transform: `scale(${interpolate(beatFrame, [0, 20], [0.94, 1], { extrapolateRight: 'clamp' })})` }}>
              <div style={{ width: interpolate(beatFrame, [0, 30], [0, 220], { extrapolateRight: 'clamp' }), height: 4, backgroundColor: '#C5A059', margin: '0 auto 28px', borderRadius: 2 }} />
              <div style={{ color: '#FFF8E7', fontSize: 54, fontWeight: 800, lineHeight: 1.35, fontFamily: 'Noto Sans Devanagari, Poppins, sans-serif' }}>
                शांत मन • स्पष्ट संवाद
              </div>
            </div>
          </AbsoluteFill>
        );
      case 'split_contrast':
        return (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 72px' }}>
            <div style={{ display: 'flex', gap: 24, width: '100%' }}>
              <div style={{ flex: 1, backgroundColor: 'rgba(224,122,95,0.16)', border: '1px solid #E07A5F', borderRadius: 24, padding: 28, textAlign: 'center', color: '#FFF8E7', fontSize: 34, fontWeight: 700 }}>
                अतिरिक्त दबाव
              </div>
              <div style={{ flex: 1, backgroundColor: 'rgba(46,196,182,0.16)', border: '1px solid #2EC4B6', borderRadius: 24, padding: 28, textAlign: 'center', color: '#FFF8E7', fontSize: 34, fontWeight: 700 }}>
                सहज ठहराव
              </div>
            </div>
          </AbsoluteFill>
        );
      case 'step_reveal':
        return (
          <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 96px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
              {['1. रुकें और सांस लें', '2. बिना जजमेंट सुनें', '3. शांत कदम चुनें'].map((label, idx) => {
                const op = interpolate(beatFrame, [idx * 14, idx * 14 + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                return (
                  <div key={label} style={{ opacity: op, backgroundColor: 'rgba(26,20,59,0.9)', border: '1px solid #C5A059', borderRadius: 20, padding: '20px 28px', color: '#FFF8E7', fontSize: 34, fontWeight: 700 }}>
                    {label}
                  </div>
                );
              })}
            </div>
          </AbsoluteFill>
        );
      case 'night_mountains':
        return <NightMountainsScene frame={frame} />;
      case 'heart_halves':
        return <HeartHalvesScene frame={frame} fps={fps} />;
      case 'umbrella_rain':
        return <UmbrellaRainScene frame={frame} />;
      case 'silhouette_talk':
        return <SilhouetteTalkScene frame={frame} fps={fps} />;
      case 'calendar_cta':
        return <CalendarCtaScene frame={frame} fps={fps} />;
      case 'tarot_lantern':
        return <TarotLanternScene frame={frame} />;
      case 'mythology_waves':
        return <MythologyWavesScene frame={frame} />;
      case 'reiki_lotus':
        return <ReikiLotusScene frame={frame} />;
      case 'astrology_orbit':
        return <AstrologyOrbitScene frame={frame} />;
      case 'comment_cta':
        return <CommentCtaScene frame={frame} fps={fps} />;
      default:
        return <NightMountainsScene frame={frame} />;
    }
  };

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <StarryBackdrop frame={frame} seed={seed} />
      <AbsoluteFill
        style={{
          opacity: transOpacity,
          transform: `translate(${panX + transX}px, ${panY}px) scale(${kenBurnsScale})`,
          transformOrigin: '50% 50%',
        }}
      >
        <AbsoluteFill>{renderScene()}</AbsoluteFill>
        <AbsoluteFill>
          <CharacterLayer role={characterRole} frame={beatFrame} fps={fps} />
        </AbsoluteFill>
      </AbsoluteFill>
      {/* Subtle foreground vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(circle at 50% 50%, rgba(26, 20, 59, 0) 58%, rgba(16, 12, 38, 0.45) 100%)',
        }}
      />
      <FilmGrainOverlay frame={frame} />
    </AbsoluteFill>
  );
};
