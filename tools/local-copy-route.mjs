import { saveCopy } from './local-copy-save.mjs';
import { optionalCopyFields, siteDefaults } from './site-copy.mjs';

export const prerender = false;
export async function POST({ request, clientAddress, url }) {
  const site = url.pathname.replace(/\/$/, '') === '/__site-copy';
  const name = site ? 'site-copy.json' : 'home-copy.json';
  return saveCopy(request, clientAddress, new URL(`../src/data/${name}`, import.meta.url), site ? siteDefaults : undefined, optionalCopyFields);
}
