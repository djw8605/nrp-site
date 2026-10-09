/**
 * The site's three faces as a plain stylesheet, for documents that live outside
 * the Astro pipeline -- currently static/how-it-works.html, the animation the
 * homepage opens in a dialog.
 *
 * Those documents cannot import @fontsource the way CustomStyles.astro does, and
 * the fonts are emitted under content-hashed /_astro/ names, so a static file
 * has no stable URL to point at. This endpoint resolves the same files through
 * Vite. Because the hash is of the file's content, the URLs below are the exact
 * ones the site's own CSS uses, and an iframe opened from any page gets them
 * from the browser cache instead of downloading a second copy.
 *
 * Latin subset only: it is the only one the site's copy needs, and the
 * fontsource CSS serves it under the same unicode-range.
 */
import type { APIRoute } from 'astro';

import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import spaceGrotesk from '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2?url';
import jetbrainsMono from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url';

const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';

const faces: [family: string, url: string, weight: string][] = [
  ['Inter Variable', inter, '100 900'],
  ['Space Grotesk Variable', spaceGrotesk, '300 700'],
  ['JetBrains Mono Variable', jetbrainsMono, '100 800'],
];

const css = faces
  .map(
    ([family, url, weight]) =>
      `@font-face{font-family:'${family}';font-style:normal;font-display:swap;font-weight:${weight};` +
      `src:url(${url}) format('woff2-variations');unicode-range:${LATIN};}`
  )
  .join('\n');

export const GET: APIRoute = () => new Response(css + '\n', { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
