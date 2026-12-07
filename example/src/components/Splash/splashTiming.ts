/** SVG artwork box height / width (viewBox 0 0 170 46, artwork 0 10.4074 170 25.1852). */
export const SPLASH_LOGO_ARTWORK_ASPECT = 25.1852 / 170;

export const SPLASH_BACKGROUND = '#FFFFFF';

export const SPLASH_FADE_IN_MS = 500;
export const SPLASH_FADE_OUT_START_MS = 2500;
export const SPLASH_FADE_OUT_MS = 500;
export const SPLASH_TOTAL_MS = SPLASH_FADE_OUT_START_MS + SPLASH_FADE_OUT_MS;

export const SPLASH_LOGO_WIDTH_FRACTION = 0.6;

export function getSplashLogoLayout(screenWidth: number) {
  const width = screenWidth * SPLASH_LOGO_WIDTH_FRACTION;
  const height = width * SPLASH_LOGO_ARTWORK_ASPECT;
  const horizontalMargin = (screenWidth - width) / 2;

  return { width, height, horizontalMargin };
}
