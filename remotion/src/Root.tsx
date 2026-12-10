import React from 'react';
import { Composition } from 'remotion';
import { ReelComposition, ReelSpec, TimestampsSpec } from './ReelComposition';

const EMPTY_SPEC: ReelSpec = {
  topic: '',
  totalDurationSec: 25,
  topPill: '',
  bottomPill: '',
  beats: [],
};

const EMPTY_TIMESTAMPS: TimestampsSpec = {
  durationSec: 25,
  captions: [],
};

export const RemotionRoot: React.FC<{ spec?: ReelSpec; timestamps?: TimestampsSpec }> = (props) => {
  const fps = 30;
  const spec = props?.spec || EMPTY_SPEC;
  const timestamps = props?.timestamps || EMPTY_TIMESTAMPS;
  const durationSec = Math.max((timestamps.durationSec || spec.totalDurationSec || 25) + 0.8, 5);
  const durationInFrames = Math.ceil(durationSec * fps);

  return (
    <Composition
      id="ReelComposition"
      component={ReelComposition as unknown as React.FC<Record<string, unknown>>}
      durationInFrames={durationInFrames}
      calculateMetadata={({ props }) => {
        const p = props as { spec?: ReelSpec; timestamps?: TimestampsSpec };
        const sec = Math.max((p?.timestamps?.durationSec || p?.spec?.totalDurationSec || 25) + 0.8, 5);
        return { durationInFrames: Math.ceil(sec * fps) };
      }}
      fps={fps}
      width={1080}
      height={1920}
      defaultProps={{
        spec,
        timestamps,
      }}
    />
  );
};
