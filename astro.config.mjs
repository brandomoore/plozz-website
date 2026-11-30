// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import { homeCopyPlugin } from './tools/home-copy-plugin.mjs';

// https://astro.build
export default defineConfig({
  site: 'https://plozz.app',
  integrations: [sitemap(), icon()],
  vite: { plugins: [homeCopyPlugin()] },
});
