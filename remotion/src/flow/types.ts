export interface FlowSegment {
  /** staticFile name, e.g. 'plates/plate-00.png'. Empty string renders a painterly gradient fallback. */
  plateFile: string;
  startSec: number;
  endSec: number;
}

export interface FlowCaptionCue {
  text: string;
  startSec: number;
  endSec: number;
  highlight?: string[];
}

export interface FlowEndCardProps {
  startSec: number;
  name: string;
  tagline: string;
  services: string;
  website: string;
  phone: string;
  email: string;
  tele: string;
}

export interface FlowReelProps {
  runId: string;
  durationSec: number;
  /** staticFile name of the voiceover, e.g. 'voiceover.wav'. */
  audioFile: string;
  /** Optional staticFile name of a looping ambient bed (played at low volume). */
  ambientFile?: string;
  /** Optional staticFile name of a soft pop played at each segment boundary. */
  popFile?: string;
  segments: FlowSegment[];
  captions: FlowCaptionCue[];
  endCard: FlowEndCardProps;
}
