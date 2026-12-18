// Shared 1080x1920 safe-zone geometry + type stack (platform UI eats ~250px top, ~420px bottom).
export const W = 1080;
export const H = 1920;
export const SAFE_TOP = 250;
export const SAFE_BOTTOM_INSET = 420;
export const SAFE_BOTTOM = H - SAFE_BOTTOM_INSET; // 1500

export const TOP_PILL_TOP = 282;
export const CAPTION_TOP = 388;
export const STAGE_TOP = 620;
export const STAGE_BOTTOM = 1180;
export const STAGE_CY = (STAGE_TOP + STAGE_BOTTOM) / 2; // 900
export const STAGE_H = STAGE_BOTTOM - STAGE_TOP; // 560
/** CTA beats stack an end-card at the bottom; lift the artwork stage clear of it. */
export const END_STAGE_CY = 840;
export const END_STAGE_H = 480;
/** Bottom of the callout / CTA / pill flex column (>= 440 from canvas bottom). */
export const BOTTOM_STACK_INSET = 440;

export const FONT_FAMILY =
  "'Noto Sans Devanagari', 'Noto Sans', 'Kohinoor Devanagari', 'Devanagari Sangam MN', Poppins, sans-serif";
