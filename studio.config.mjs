// @ts-check
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import config from './astro.config.mjs';
import { designs } from './src/studio/designs.ts';

// Keep private, working design alternatives out of the marketing build and sitemap.
export default defineConfig({
  ...config,
  devToolbar: { enabled: false },
  cacheDir: './.build/studio/cache',
  integrations: [...(config.integrations ?? []), {
    name: 'local-design-studio',
    hooks: {
      'astro:config:setup': ({ command, injectRoute }) => {
        if (command !== 'dev') return;
        // Astro follows every dynamic import when collecting CSS and client scripts.
        // Give each design its own entry so a theme never affects another preview.
        for (const id of ['', 'precision', ...designs.map(design => design.id)]) {
          const entrypoint = fileURLToPath(new URL(`./src/studio/${id ? `${id}/` : ''}index.astro`, import.meta.url));
          injectRoute({
            pattern: id ? `/studio/${id}` : '/studio',
            entrypoint,
            prerender: false,
          });
        }
        injectRoute({
          pattern: '/studio/compare/[left]/[right]',
          entrypoint: fileURLToPath(new URL('./src/studio/index.astro', import.meta.url)),
          prerender: false,
        });
        injectRoute({
          pattern: '/studio/wordmarks',
          entrypoint: fileURLToPath(new URL('./src/studio/wordmarks.astro', import.meta.url)),
          prerender: false,
        });
        injectRoute({
          pattern: '/studio/wordmarks/[ink].svg',
          entrypoint: fileURLToPath(new URL('./src/studio/ink.svg.ts', import.meta.url)),
          prerender: false,
        });
        injectRoute({
          pattern: '/studio/[design]/[topic]',
          entrypoint: fileURLToPath(new URL('./src/studio/Topic.astro', import.meta.url)),
          prerender: false,
        });
      },
    },
  }],
});
