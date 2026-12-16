// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import { fileURLToPath } from 'node:url';

// https://astro.build
export default defineConfig({
  site: 'https://plozz.app',
  integrations: [sitemap({ filter: url => new URL(url).pathname !== '/inbox/' }), icon(), {
    name: 'local-copy-editor',
    hooks: {
      'astro:config:setup': ({ command, injectRoute }) => {
        if (command !== 'dev') return;
        const entrypoint = fileURLToPath(new URL('./tools/local-copy-route.mjs', import.meta.url));
        for (const pattern of ['/__home-copy', '/__site-copy']) injectRoute({ pattern, entrypoint, prerender: false });
      },
    },
  }],
});
