import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

function versionedAsset(name: string): string {
  // Astro relocates modules during prerendering; npm scripts run at the repo root.
  const bytes = readFileSync(`public/${name}`);
  const revision = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  return `/${name}?v=${revision}`;
}

export const WORDMARK_PATH = versionedAsset('plozz-wordmark.svg');
export const WORDMARK_SIZE = { width: 896, height: 464 } as const;
export const SOCIAL_IMAGE_PATH = versionedAsset('og-image.png');
export const SOCIAL_IMAGE_ALT =
  'Plozz. A free, open-source media player for Apple TV, Mac, iPhone and iPad. The Plozz home screen is shown on an iPad.';
