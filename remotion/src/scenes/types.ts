export type LayoutGrammar =
  | 'focal-illustration'
  | 'editorial-typography'
  | 'split-contrast'
  | 'step-checklist'
  | 'quote-card'
  | 'timeline-progression'
  | 'character-stage'
  | 'brand-endcard';

export type BackdropId = string;

export type MotifId = string;

export type PaletteId = string;

export type ChoreographyId =
  | 'gentle-rise'
  | 'breath-pulse'
  | 'editorial-slide'
  | 'focus-zoom'
  | 'split-reveal'
  | 'cascade-stagger'
  | 'push-in';

export interface Palette {
  bg: string;
  bgAlt: string;
  accent: string;
  secondary: string;
  text: string;
  highlight: string;
  muted?: string;
  surface?: string;
  background?: string;
}

export interface SceneRecipe {
  name?: string;
  sceneType?: string;
  paletteId?: PaletteId;
  id: string;
  pillar: string;
  tags: string[];
  layout: LayoutGrammar;
  backdrop: BackdropId;
  motif: MotifId;
  palette: PaletteId;
  choreography: ChoreographyId;
  headline?: string;
  subPoints?: string[];
}

export type Pillar = "counselling" | "reiki" | "numerology" | "astrology" | "mythology" | "tarot";
export type SceneType = string;
export type ScenePalette = Palette;

export type BackdropStyle = BackdropId;
