import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SceneRecipe } from './types';
import { getPalette } from './palettes';
import { BackdropRenderer } from './backdrops';
import { MotifRenderer } from './motifs';

export interface LayoutRendererProps {
  recipe: SceneRecipe;
  headline?: string;
  subline?: string;
}

export const LayoutRenderer: React.FC<LayoutRendererProps> = ({ recipe }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palette = getPalette(recipe.paletteId || recipe.palette);

  const pop = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 110, mass: 0.9 },
  });
  const scale = interpolate(pop, [0, 1], [0.92, 1]);
  const floatY = Math.sin(frame * 0.04) * 8;

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg, overflow: 'hidden' }}>
      <BackdropRenderer id={recipe.backdrop} palette={palette} frame={frame} seed={0} />

      {/* Central safe-zone artwork stage (y: 34%–66%, clear of top/bottom pills & captions) */}
      <AbsoluteFill
        style={{
          justifyContent: 'center',
          alignItems: 'center',
          transform: `translateY(${floatY}px) scale(${scale})`,
        }}
      >
        <div
          style={{
            width: 520,
            height: 520,
            borderRadius: recipe.layout === 'quote-card' || recipe.layout === 'split-contrast' ? 36 : 999,
            backgroundColor: 'rgba(26, 20, 59, 0.35)',
            border: `1.5px solid ${palette.accent}55`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: `0 24px 64px rgba(0,0,0,0.4)`,
          }}
        >
          <MotifRenderer id={recipe.motif} palette={palette} frame={frame} beatFrame={frame} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
