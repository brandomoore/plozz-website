import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { audit } from '../../tools/visibility.mjs';
import { anilistImplicitPage, errorPage, successPage } from '../../functions/_lib/relay.js';
import { onRequestGet as pairingPage } from '../../functions/publicmetadb.js';

// This suite runs through test:site, after Astro has rendered the HTML.
const built = (path) => readFileSync(new URL(`../../dist/${path}`, import.meta.url), 'utf8');
const landing = built('infuse-alternative/index.html');
const comparisons = built('apple-tv-media-players/index.html');
const formats = built('formats/index.html');
const liveTv = built('live-tv/index.html');
const home = built('index.html');
const homeCopy = JSON.parse(readFileSync(new URL('../../src/data/home-copy.json', import.meta.url), 'utf8'));
const plain = (html) => html
  .replace(/<[^>]+>/g, '')
  .replaceAll('&lt;', '<')
  .replaceAll('&gt;', '>')
  .replaceAll('&#39;', "'")
  .replaceAll('&quot;', '"')
  .replaceAll('&amp;', '&')
  .replace(/\s+/g, ' ')
  .trim();
const metadata = (html, key) => {
  const tag = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => tag)
    .find((tag) => tag.includes(`name="${key}"`) || tag.includes(`property="${key}"`));
  assert(tag, `Missing ${key}`);
  return plain(tag.match(/content="([^"]*)"/)[1]);
};
const structured = (html) => [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json));

test('the private design studio and its local media never ship with the public site', () => {
  const files = readdirSync(new URL('../../dist/', import.meta.url), { recursive: true });
  for (const file of files) {
    assert.doesNotMatch(file, /^(?:\.build|studio)(?:\/|$)/);
    if (/\.(?:html|css|js|json|xml)$/.test(file)) {
      assert.doesNotMatch(built(file), /\/\.build\/studio\/|(?:\b(?:src|href)=["']|https:\/\/plozz\.app)\/studio\//, file);
    }
  }
});

test('all pages, including standalone account screens, load the shared design stylesheet from the build', async () => {
  const pages = readdirSync(new URL('../../dist/', import.meta.url), { recursive: true })
    .filter((file) => file.endsWith('.html')).map((file) => [file, built(file)]);
  const stylesheets = new Set();
  for (const [name, html] of [
    ...pages, ['pairing', await pairingPage().text()], ['connecting', anilistImplicitPage()],
    ['connected', successPage('0123', 'mal')], ['error', errorPage('Expired')],
  ]) {
    const styles = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => tag)
      .filter((tag) => tag.includes('rel="stylesheet"')).map((tag) => tag.match(/href="([^"]+)"/)[1]);
    assert(styles.includes('/design.css'), name);
    for (const href of styles.filter((href) => href.startsWith('/'))) stylesheets.add(href);
  }
  for (const href of stylesheets) assert(built(new URL(href, 'https://plozz.app').pathname.slice(1)).trim(), href);
});

test('Community Insights offers public data and keeps examples out of the initial results', () => {
  const page = built('stats/index.html');
  const main = page.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(main, /href="\/stats\/weekly.json"/);
  assert.match(main, /href="\/privacy\/#diagnostics"/);
  assert.match(main, /id="dashboard"[^>]*hidden/);
  assert.match(main, /<summary[^>]*>How these numbers work<\/summary>/);
  assert.match(plain(main), /no published figure, not zero use/);
});

test('privacy paragraphs retain spaces around inline links and emphasis', () => {
  const content = plain(built('privacy/index.html').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const phrase of [
    'The app code and website code are public.',
    'I also publish community statistics so anyone can help improve Plozz.',
    'anytime in Settings → Help & Diagnostics → Share Diagnostics.',
    'Sentry stores reports in the United States.',
    'before posting a GitHub issue.',
    'public under GitHub’s privacy policy.',
    'Cloudflare hosts this site',
    'Questions? Get in touch.',
  ]) {
    assert(content.includes(phrase), `Missing whitespace in rendered privacy text: ${phrase}`);
  }
});

test('privacy copy describes current diagnostics and sync boundaries', () => {
  const privacy = built('privacy/index.html');
  const content = plain(privacy.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const phrase of [
    'iCloud Keychain',
    'on iPhone and iPad, not Apple TV',
    'temporary labels instead of account or media identifiers',
    'Your message is sent as written',
    'Weekly totals expire after 15 weeks and monthly totals after 13 months. Backups may last up to 30 more days.',
    'temporary IP counts used to prevent abuse expire after ten minutes',
    'may keep it for network security',
    'Plozz doesn’t store individual submissions or IP addresses',
    'PublicMetaDB browser pairing encrypts your key before sending it',
    'removes it when you finish or cancel',
    'saved device identifier',
    'independently of Plozz’s iCloud Sync setting',
    'Silo must pair again',
    'It doesn’t delete reports already sent',
  ]) assert(content.includes(phrase), `Missing privacy boundary: ${phrase}`);
  assert.match(privacy, /href="https:\/\/docs\.plozz\.app\/parental-controls\/"/);
  assert.match(privacy, /id="diagnostics"/);
  assert.match(built('features/index.html'), /href="\/privacy\/#diagnostics"/);
  for (const html of [privacy, built('features/index.html')]) {
    assert.doesNotMatch(html, /older beta|older TestFlight|build-differences/i);
  }
  for (const html of [home, built('features/index.html'), privacy]) {
    const text = plain(html);
    assert(text.includes('iCloud Keychain'));
    assert.doesNotMatch(text, /credentials (?:aren[’']t|are not) cloud-synced|without cloud-syncing server credentials|does not knowingly collect data from anyone|anonymous diagnostic report/i);
  }
});

test('privacy policy stays concise and distinguishes public code from private data', () => {
  const html = built('privacy/index.html');
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const content = plain(main);
  assert.equal(main.match(/<details\b/g)?.length, 1);
  assert.doesNotMatch(main, /<details\b[^>]*\bopen\b/);
  assert.match(main, /<summary\b[^>]*>How your information is handled<\/summary>/);
  const summary = plain(main.split('<details')[0]);
  assert(summary.split(/\s+/).length <= 150);
  assert.match(summary, /Even if you share diagnostics, I don’t collect your viewing history, what you search for or the contents of your library/);
  assert.match(summary, /Sharing is opt-in\. You can change your choice anytime in Settings/);
  assert.match(summary, /Your data will never be sold/);
  assert.match(main.split('<details')[0], /href="mailto:feedback@plozz.app"/);
  assert(content.split(/\s+/).length <= 850);
  assert.match(html, /href="https:\/\/github\.com\/brandomoore\/Plozz"/);
  assert.match(html, /href="https:\/\/github\.com\/brandomoore\/plozz-website"/);
  for (const phrase of [
    'Your media and in-app reports aren’t.',
    'They omit your identity, IP address, server addresses and media titles.',
    'I use reports only to fix problems and improve Plozz, never for advertising or profiling.',
    'Turning sharing off stops automatic reports, disables in-app submissions and clears pending counts.',
  ]) assert(content.includes(phrase));
  assert.doesNotMatch(content, /sign-in and security records|redemption secret|public keys|no data collected|never leaves your device/i);
});

test('refreshed screenshot credits include cover sources and TMDB attribution', () => {
  const html = built('media-credits/index.html');
  const content = plain(html);
  for (const phrase of [
    'Sintel (2010)', 'Elephants Dream (2006)', 'Sprite Fright (2021)',
    'The Daily Dweebs (2017)', 'Hero (2018)', 'Big Buck Bunny (2008)',
    'Caminandes: Llama Drama (2013)', 'Caminandes: Llamigos (2016)',
    '© 2008, Blender Foundation | www.bigbuckbunny.org', 'isolated from the title card and converted to white',
    'CC BY 2.5', 'high-contrast white',
    'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    'not a blanket grant for every cover variant or title graphic',
  ]) assert(content.includes(phrase), `Missing refreshed attribution: ${phrase}`);
  assert.match(html, /src="\/attribution\/tmdb\.svg"/);
  assert.equal((html.match(/Library cover source<\/a>/g) ?? []).length, 11);
  assert.match(built('attribution/tmdb.svg'), /viewBox="0 0 273\.42 35\.52"/);
});

test('screenshot media credits are public, linked and explicit about adaptations', () => {
  const html = built('media-credits/index.html');
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const content = plain(main);
  for (const text of [
    'Sol Levante (2020)', 'Meridian (2016)', 'Nocturne (2018)', 'Sparks (2017)',
    'Netflix / Production I.G.', 'Nina Paley', 'Cândido de Faria',
    'cropped and resized', 'not service integrations or endorsements',
    'CC BY 4.0', 'CC BY 3.0', 'CC0 1.0',
  ]) {
    assert(content.includes(text), `Missing media attribution: ${text}`);
  }
  const credits = main.match(/<ul\b[^>]*class="credits-list"[^>]*>([\s\S]*?)<\/ul>/)[1];
  assert.equal([...credits.matchAll(/<h2\b/g)].length, 32);
  assert.doesNotMatch(content, /guaranteed clearance|copyright-free worldwide/i);
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    assert.match(built(file).match(/<footer\b[\s\S]*?<\/footer>/)[0], /href="\/media-credits\/"/, file);
  }
});

test('every page uses the current image revision for Open Graph and Twitter', () => {
  const png = readFileSync(new URL('../../public/og-image.png', import.meta.url));
  const revision = createHash('sha256').update(png).digest('hex').slice(0, 16);
  const url = `https://plozz.app/og-image.png?v=${revision}`;
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter((file) => file.endsWith('.html'))) {
    const html = built(file);
    assert.equal(metadata(html, 'og:image'), url, file);
    assert.equal(metadata(html, 'twitter:image'), url, file);
    assert.equal(metadata(html, 'og:image:type'), 'image/png');
    assert.equal(metadata(html, 'og:image:width'), String(png.readUInt32BE(16)));
    assert.equal(metadata(html, 'og:image:height'), String(png.readUInt32BE(20)));
    assert.equal(metadata(html, 'og:image:alt'), metadata(html, 'twitter:image:alt'));
    assert(metadata(html, 'og:image:alt').includes(plain(homeCopy.hero)));
  }
  assert.equal(structured(home).find((item) => item['@type'] === 'SoftwareApplication').image, url);
});

test('homepage search and share titles include every supported device', () => {
  const title = plain(home.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.match(title, /Apple TV, Mac, iPhone and iPad/);
  assert.equal(metadata(home, 'og:title'), title);
  assert.equal(metadata(home, 'twitter:title'), title);
});

test('social card embeds the site wordmark, iPad home screen, Manrope and homepage tagline', () => {
  const png = readFileSync(new URL('../../public/og-image.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 1280);
  assert.equal(png.readUInt32BE(20), 640);
  assert(png.length < 1_000_000);
  const svg = readFileSync(new URL('../../public/og-image.svg', import.meta.url), 'utf8');
  const logo = readFileSync(new URL('../../public/plozz-wordmark.svg', import.meta.url), 'utf8')
    .replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  const font = readFileSync(new URL('../../public/fonts/manrope-v20-latin.woff2', import.meta.url)).toString('base64');
  assert(svg.includes(logo), 'Embed the current canonical mark without changing its artwork');
  assert(svg.includes(`data:font/woff2;base64,${font}`));
  assert.match(svg, /font-family: Manrope/);
  assert.match(svg, /xmlns:xlink="http:\/\/www.w3.org\/1999\/xlink"/);
  const ipad = readFileSync(new URL('../../src/assets/hero/ipad-home.webp', import.meta.url)).toString('base64');
  assert(svg.includes(`data:image/webp;base64,${ipad}`));
  assert.equal([...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(([, line]) => plain(line)).join(' '), plain(homeCopy.hero));
});

test('every page uses the supplied wordmark for site identity and its favicon', () => {
  const wordmark = readFileSync(new URL('../../public/plozz-wordmark.svg', import.meta.url));
  const wordmarkPath = `/plozz-wordmark.svg?v=${createHash('sha256').update(wordmark).digest('hex').slice(0, 16)}`;
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter((file) => file.endsWith('.html'))) {
    const html = built(file);
    const icon = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => tag).find((tag) => tag.includes('rel="icon"'));
    assert(icon?.includes(`href="${wordmarkPath}"`), file);
    assert.doesNotMatch(html, /<img\b[^>]*src="\/logo\.svg/);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)[0];
    assert(footer.includes(`src="${wordmarkPath}"`), `${file}: expected footer wordmark`);
    const brand = html.match(/<a\b[^>]*class="(?:site-brand|legal-home)"[^>]*>[\s\S]*?<\/a>/)[0];
    assert(brand.includes(`src="${wordmarkPath}"`), `${file}: expected header wordmark`);
    assert(brand.includes('aria-label="Plozz home"'));
  }
});

test('alternative landing page is indexable with focused, consistent search and social metadata', () => {
  const title = plain(landing.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.match(title, /Free Infuse alternative for Apple TV, Mac, iPhone and iPad/);
  assert.equal(metadata(landing, 'og:title'), title);
  assert.equal(metadata(landing, 'twitter:title'), title);
  assert.match(metadata(landing, 'description'), /free Infuse alternative.*open-source.*AetherEngine/);
  assert.equal(metadata(landing, 'og:description'), metadata(landing, 'description'));
  assert.equal(metadata(landing, 'twitter:description'), metadata(landing, 'description'));
  assert.match(landing, /<link rel="canonical" href="https:\/\/plozz\.app\/infuse-alternative\/"/);
  assert.match(metadata(landing, 'robots'), /^index, follow/);
  assert.equal(metadata(landing, 'og:url'), 'https://plozz.app/infuse-alternative/');
  const headings = [...landing.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.equal(headings.length, 1);
  assert.match(plain(headings[0][1]), /free Infuse alternative/);
});

test('visible FAQ answers and structured data stay identical on home and comparison pages', () => {
  for (const html of [home, landing, comparisons, formats, liveTv]) {
    const faq = structured(html).find((item) => item['@type'] === 'FAQPage');
    assert(faq);
    const region = html.match(/<section\b[^>]*aria-labelledby="faq-heading"[^>]*>([\s\S]*?)<\/section>/)[1];
    const details = [...region.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)];
    assert.equal(faq.mainEntity.length, details.length);
    for (const [index, [, content]] of details.entries()) {
      assert.equal(plain(content.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)[1]), faq.mainEntity[index].name);
      assert.equal(plain(content.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)[1]), faq.mainEntity[index].acceptedAnswer.text);
    }
  }
});

test('IPTV is prominent in navigation, home sources, social metadata and its own page', () => {
  for (const html of [home, landing, comparisons, formats, liveTv]) {
    assert.match(html.match(/<nav\b[^>]*aria-label="Main navigation"[\s\S]*?<\/nav>/)[0], /href="\/live-tv\/"/);
  }
  const sources = home.match(/<section\b[^>]*id="sources"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(sources, /href="\/live-tv\/"/);
  assert.match(home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/live-tv\/"/);
  assert.match(metadata(home, 'description'), /IPTV \/ Live TV/);
  assert.equal(metadata(home, 'og:description'), metadata(home, 'description'));
  assert.match(liveTv, /<link rel="canonical" href="https:\/\/plozz\.app\/live-tv\/"/);
  assert.equal(metadata(liveTv, 'og:title'), 'Free IPTV & Live TV player for Apple TV — Plozz');
  assert.equal(metadata(liveTv, 'og:description'), metadata(liveTv, 'description'));
  assert.equal(metadata(liveTv, 'twitter:title'), metadata(liveTv, 'og:title'));
  assert.match(built('sitemap-0.xml'), /<loc>https:\/\/plozz\.app\/live-tv\/<\/loc>/);
  const content = plain(liveTv);
  for (const term of ['M3U', 'Xtream', 'XMLTV', 'Multiview', 'four channels', 'Plex', 'Jellyfin', 'Emby', 'Experimental', 'iPhone and iPad', 'does not provide a channel catalog', 'up to 30 minutes', 'IPTV catch-up and matching listings', 'Neither option saves a recording', 'Imported playlist files remain on the importing device']) {
    assert(content.includes(term), `Missing IPTV capability or boundary: ${term}`);
  }
});

test('every video uses a smaller mobile source and immutable, content-versioned URLs', () => {
  const files = new Map();
  for (const name of readdirSync(new URL('../../dist/videos/', import.meta.url))) {
    const bytes = readFileSync(new URL(`../../dist/videos/${name}`, import.meta.url));
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    assert(name.endsWith(`.${hash}.mp4`), name);
    assert(bytes.length < 3_000_000, name);
    assert(bytes.indexOf('moov') > 0 && bytes.indexOf('moov') < bytes.indexOf('mdat'), name);
    files.set(`/videos/${name}`, bytes.length);
  }
  assert.match(built('_headers'), /\/videos\/\*\s+Cache-Control: public, max-age=31536000, immutable/);
  for (const route of ['features', 'plex', 'jellyfin', 'emby', 'silo', 'network-shares', 'live-tv']) {
    const html = built(`${route}/index.html`);
    for (const [tag] of html.matchAll(/<video\b[^>]*>[\s\S]*?<\/video>|<(?:button|input)\b[^>]*data-src="[^"]+\.mp4"[^>]*>/g)) {
      const urls = [...tag.matchAll(/(?:data-small|data-src|src)="(\/videos\/[^"]+)"/g)].map(m => m[1]);
      assert.equal(urls.length, 2, route);
      if (tag.startsWith('<video')) {
        assert.match(tag, /<source\b[^>]*media="\(max-width: 767px\)"/);
        urls.reverse();
      }
      const [desktop, mobile] = urls;
      assert.equal(mobile.split('.')[0], `${desktop.split('.')[0]}-small`);
      assert(files.get(mobile) < files.get(desktop), mobile);
    }
  }
});

test('Multiview includes four distinct muted video loops and stills inside the TV', () => {
  const frame = liveTv.match(/<figure\b[^>]*data-frame="tv"[^>]*>[\s\S]*?<\/figure>/)[0];
  const videos = [...frame.matchAll(/<video\b[^>]*>[\s\S]*?<\/video>/g)].map(([tag]) => tag);
  assert.equal(videos.length, 4);
  for (const attribute of ['src', 'poster']) {
    const paths = videos.map(tag => tag.match(new RegExp(`${attribute}="(/(?:videos|multiview)/[^"]+)"`))[1]);
    assert.equal(new Set(paths).size, 4);
    for (const path of paths) assert(readFileSync(new URL(`../../dist${path}`, import.meta.url)).length, path);
  }
  for (const tag of videos) {
    for (const attr of ['muted', 'playsinline', 'loop', 'preload="none"']) assert(tag.includes(attr));
    assert.doesNotMatch(tag, /\bautoplay\b/);
  }
  assert.match(liveTv, /aria-label="Play Multiview preview"/);
  const credits = plain(built('media-credits/index.html'));
  assert.match(credits, /Multiview preview.*Artemis I.*Helheim.*aurora.*NOAA Ocean Exploration/);
});

test('internal page links point directly to sitemap URLs, including links with fragments', () => {
  const pages = new Set([...built('sitemap-0.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  for (const page of pages) {
    const html = built(`${new URL(page).pathname.slice(1)}index.html`);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const url = new URL(href, page);
      const canonical = url.origin + url.pathname;
      assert(!pages.has(`${canonical}/`), `${page} links to ${href} without its trailing slash`);
    }
    if (/^https:\/\/plozz\.app\/(features|formats|live-tv|network-shares|roadmap|stats)\/$/.test(page)) {
      assert(html.includes(`href="${new URL(page).pathname}" aria-current="page"`), page);
    }
  }
});

test('navigation is organized by feature rather than singling out a platform', () => {
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    const html = built(file);
    const page = new URL(file.replace(/index\.html$/, ''), 'https://plozz.app/');
    for (const [menu] of html.matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/g)) {
      for (const [, href] of menu.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
        const link = new URL(href, page);
        assert(!(link.origin === page.origin && link.pathname === page.pathname && link.hash), `${file}: ${href}`);
      }
    }
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)[0];
    assert.match(footer, /href="https:\/\/docs\.plozz\.app"[^>]*>\s*Docs\s*<\/a>/);
    if (file === 'privacy/index.html') continue;
    const nav = html.match(/<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const disclosure = nav.match(/<details\b[^>]*>[\s\S]*?<\/details>/)[0];
    assert.match(disclosure, /<summary>.*Resources.*Menu.*<\/summary>/);
    assert.deepEqual([...disclosure.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href).sort(),
      ['/emby/', '/features/', '/formats/', '/jellyfin/', '/live-tv/', '/network-shares/', '/plex/', '/roadmap/', '/silo/', '/stats/', 'https://docs.plozz.app']);
    const direct = nav.replace(disclosure, '');
    assert.match(direct, /href="\/features\/"/);
    assert.match(direct, /href="\/live-tv\/"/);
    assert.match(direct, /href="\/formats\/"/);
    assert.doesNotMatch(nav, /href="\/mac\/"/);
    assert.doesNotMatch(html, /view source/i);
  }
});

test('provider and source pages link readers to useful setup documentation', () => {
  for (const [route, destination, label] of [
    ['plex', 'servers', 'Plex setup guide'],
    ['jellyfin', 'servers', 'Jellyfin setup guide'],
    ['emby', 'servers', 'Emby setup guide'],
    ['silo', 'servers', 'Silo setup guide'],
    ['network-shares', 'network-shares', 'Network share guide'],
    ['live-tv', 'live-tv', 'IPTV and Live TV guide'],
  ]) {
    const html = built(`${route}/index.html`);
    const closer = html.match(/<section\b[^>]*aria-labelledby="closer-heading"[\s\S]*?<\/section>/)[0];
    assert(closer.includes(`href="https://docs.plozz.app/${destination}/"`), route);
    assert(plain(closer).includes(label), route);
    assert(closer.includes('ph:book-open'), `${route}: use the docs icon, not GitHub branding`);
  }
});

test('published pages and social artwork stay within the audio editorial scope', () => {
  const excluded = /height[\s-]*(?:channels?|audio|rendering|positioning)|\bheights\b|overhead (?:audio|effects)|TrueHD[\s-]*Atmos|DTS[\s:-]*X\b|Apple Positional Audio|\bAPAC\b|Dolby MAT|object[\s-]*audio/iu;
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true })
    .filter(file => /\.(?:html|json|xml|svg|txt)$/.test(file))) {
    assert.doesNotMatch(built(file), excluded, file);
  }
});

test('the closing download callout leaves GitHub in the footer', () => {
  const closer = formats.match(/<section\b[^>]*aria-labelledby="closer-heading"[\s\S]*?<\/section>/)[0];
  assert.match(closer, /apps\.apple\.com/);
  assert.match(closer, /href="\/features\/"/);
  assert.doesNotMatch(closer, /github\.com|Read the source/i);
  assert.match(formats.match(/<footer\b[\s\S]*?<\/footer>/)[0], /href="https:\/\/github\.com\/brandomoore\/Plozz"/);
});

test('homepage links directly to playback details without a search form or certification badges', () => {
  const section = home.match(/<section\b[^>]*id="format-support"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.doesNotMatch(section, /<form\b|type="search"/);
  assert.doesNotMatch(section, /simple-icons:(dolby|dts)|logo-grid|class="mark\b/);
  const links = new Map();
  for (const [, id, body] of section.matchAll(/<a\b[^>]*href="\/formats\/#([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    assert(formats.includes(`id="${id}"`), id);
    links.set(id, plain(body));
  }
  assert.match(links.get('mkv'), /4K Blu-ray remuxes.*MKV/);
  assert.match(links.get('av1'), /Apple TV decodes AV1 in software/i);
  assert.match(links.get('high-dynamic-range'), /Dolby Vision.*Profile 7 plays in HDR10/);
  const audio = section.match(/<a\b[^>]*href="\/apple-tv-audio-passthrough\/"[^>]*>([\s\S]*?)<\/a>/)?.[1];
  assert.match(plain(audio ?? ''), /Lossless HDMI audio passthrough.*compatible AV receiver.*TrueHD.*DTS-HD Master Audio.*Experimental.*Apple TV beta/i);
  assert.match(links.get('subtitles'), /Dual subtitles.*SRT/);
  assert.match(section, /<video\b[^>]*preload="none"[^>]*muted/);
  assert.match(section, /aria-label="Play H\.264 preview"/);
  assert.doesNotMatch(section, /<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?<button\b/);
  assert.match(section, /href="\/formats\/"/);
  assert.match(plain(formats), /Profiles 8\.2 and AV1 10\.2 play in SDR/);
});

test('homepage serves the original PQ image only for HDR displays and keeps an SDR fallback', () => {
  const picture = home.match(/<picture\b[^>]*>\s*<source\b[^>]*media="\(dynamic-range: high\)"[^>]*>[\s\S]*?<\/picture>/)?.[0];
  assert(picture);
  const hdr = picture.match(/srcset="([^"]+\.avif)"/)?.[1];
  const sdr = picture.match(/<img\b[^>]*src="([^"]+\.webp)"/)?.[1];
  assert(hdr && sdr);
  // Re-encoding through the standard image pipeline can strip the PQ transfer characteristics.
  assert.deepEqual(readFileSync(new URL(`../../dist${hdr}`, import.meta.url)),
    readFileSync(new URL('../../src/assets/formats/venice-hdr.avif', import.meta.url)));
  assert(readFileSync(new URL(`../../dist${sdr}`, import.meta.url)).length);
  assert.match(plain(built('media-credits/index.html')), /Venice Sunset.*Greg Zaal.*CC0/);
});

test('formats guide filters its categories in place and preserves links to device limits', () => {
  assert.doesNotMatch(formats, /<search\b|type="search"|data-aliases=/);
  const filter = formats.match(/<fieldset\b[^>]*id="format-filter"[^>]*>([\s\S]*?)<\/fieldset>/)[1];
  assert.match(filter, /value="all"[^>]*checked/);
  for (const id of ['containers-and-sources', 'video', 'high-dynamic-range', 'audio', 'subtitles', 'caveats']) {
    assert(filter.includes(`value="${id}"`) && formats.includes(`aria-labelledby="${id}"`), id);
  }
  const av1 = formats.match(/<li\b[^>]*id="av1"[^>]*>([\s\S]*?)<\/li>/)[1];
  assert.match(plain(av1), /AV1.*[Ss]oftware decoding.*Apple TV 4K \(1st gen\).*4K files may stutter/);
  assert.doesNotMatch(plain(formats), /No Apple TV chip has AV1/);
});

test('the NAS hero shows the Plozz library and leads into folder browsing, not a film picker', () => {
  const shares = built('network-shares/index.html');
  const hero = shares.match(/<section\b[^>]*\bpage-hero\b[\s\S]*?<\/section>/)[0];
  assert.match(hero, /<img\b[^>]*src="\/screenshots\/plozz-demo-tv-store-library-/);
  assert.match(hero, /href="https:\/\/apps\.apple\.com\//);
  assert.doesNotMatch(hero, /<video\b|\/films\/|\.mkv/i);
  assert.match(shares, /id="can-a-folder-look-like-a-library"[\s\S]*id="trailers-before-playback"/);
});

test('share setup matches the app’s sign-in options, not underlying transport capabilities', () => {
  const shares = built('network-shares/index.html');
  const text = plain(shares);
  assert.match(text, /username and password, not an SSH key/);
  assert.match(text, /ftps:\/\/ for implicit TLS/);
  assert.match(text, /NFSv3/);
  assert.doesNotMatch(text + metadata(shares, 'description'), /OpenSSH key|PEM key|explicit TLS|SFTP with key auth/i);
});

test('screenshots reference only the reviewed capture inventory', () => {
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    const html = built(file);
    // Quoted CSS URLs in inline styles use HTML entities for their delimiters.
    const images = [...html.replaceAll('&quot;', '"').matchAll(/\/screenshots\/([^"\s,<>]+)/g)].map(match => match[1]);
    for (const image of images) assert.match(image, /^plozz-demo-[a-z0-9-]+-[0-9]+\.[a-f0-9]{8}\.(avif|webp)$/);
    assert.doesNotMatch(html, /Oppenheimer|The Last of Us|Super Mario|Lord of the Rings|The Fellowship|Cillian Murphy|Breaking Bad|The One Where They Find Out/i);
  }
});

test('the opening links all seven source families and leads into device sync', () => {
  const sections = [...home.matchAll(/<section\b([^>]*)>/g)].map(([, attrs]) => attrs);
  assert.match(sections[0], /class="hero"/);
  assert.match(sections[0], /id="sources"/);
  assert.match(sections[1], /id="devices"/);
  assert.doesNotMatch(home, /hero-sources|data-home-copy|home-copy-editor|__home-copy/);
  const sources = home.match(/<section\b[^>]*id="sources"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert(plain(sources).includes(homeCopy.libraryBody));
  for (const name of ['Plex', 'Jellyfin', 'Emby']) assert(sources.includes(`alt="${name}"`), name);
  for (const name of ['Silo', 'Shares', 'Live TV', 'Navidrome', 'Beta']) {
    assert(plain(sources).includes(name), name);
  }
  assert.match(sources, /href="\/network-shares\/"/);
  assert.match(sources, /href="\/features\/#music"/);
  assert.match(sources, /aria-label="Pause animation"/);
  assert.match(plain(home), /SMB, NFS, WebDAV, SFTP or FTP/);
  const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  for (const route of ['/network-shares/', '/plex/', '/jellyfin/', '/emby/', '/silo/', '/live-tv/']) {
    assert(footer.includes(`href="${route}"`), `Missing source page: ${route}`);
  }
  const faq = structured(home).find((item) => item['@type'] === 'FAQPage');
  assert(faq.mainEntity.some((item) => item.name === homeCopy.faqInfuseQuestion));
});

test('all six source guides identify the same free app and link to relevant instructions', async () => {
  const app = structured(home).find(item => item['@type'] === 'SoftwareApplication');
  assert.equal(app['@id'], 'https://plozz.app/#app');
  const sources = home.match(/<ul class="orbit-sources"[^>]*>([\s\S]*?)<\/ul>/)[1];
  const servers = await audit(false);
  for (const page of servers) {
    assert.deepEqual([...page.missing, ...page.deviceGaps], [], page.url);
  }
  for (const path of [...servers.map(page => new URL(page.url).pathname), '/network-shares/', '/live-tv/']) {
    assert(sources.includes(`href="${path}"`));
    const html = built(`${path.slice(1)}index.html`);
    const guide = structured(html).find(item => item['@id'] === app['@id']);
    assert.match(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="https:\/\/docs\.plozz\.app\/[^"]+\/#[^"]+"/, path);
    assert.equal(guide.installUrl, app.installUrl);
    assert.equal(guide.isAccessibleForFree, true);
    assert.deepEqual(guide.sameAs, app.sameAs);
  }
});

test('the hero describes the free player alongside the source links and download choices', () => {
  const hero = home.match(/<section\b[^>]*class="hero"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.equal(plain(hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]), plain(homeCopy.hero));
  assert.match(plain(hero), /free, open[-‑]source media player/i);
  assert.match(plain(hero), /Apple TV, Mac, iPhone and iPad/);
  assert.match(plain(hero), /movies, music and live TV/i);
  assert(home.indexOf('<header') < home.indexOf('<main'), 'Navigation must not interrupt the feature grid');
  assert.doesNotMatch(hero, /studio-stage|<picture\b|<video\b|type="radio"/);
  const beta = built('testflight/index.html');
  assert.match(beta, /class="studio-stage"[^>]*aria-label="[^"]*Apple TV, iPhone and iPad/);
  assert.match(beta, /aria-label="Pause animation"[^>]*hidden/);
  assert.doesNotMatch(home.match(/<header\b[\s\S]*?<\/header>/)[0], /apps\.apple\.com/);
  const links = [...hero.matchAll(/<a\b([^>]*href="https:\/\/apps\.apple\.com\/[^>]*)>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, 1);
  assert.equal(plain(links[0][2]), 'Download on the App Store');
  assert.match(links[0][1], /\bbtn-primary\b/);
  assert.match(links[0][1], /href="https:\/\/apps\.apple\.com\/app\/plozz-player\/id6782668147"/);
  const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  assert.match(footer, /href="https:\/\/github\.com\/brandomoore\/Plozz"/);
  assert.match(footer, /href="https:\/\/plozz\.app\/discord"/);
});

test('App Store stays primary except for the explicit beta-page invitation', () => {
  const store = 'https://apps.apple.com/app/plozz-player/id6782668147';
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    const html = built(file);
    for (const [, attributes] of html.matchAll(/<a\b([^>]*class="[^"]*(?:header-cta|btn-cta)[^"]*"[^>]*)>/g)) {
      const betaButton = file === 'testflight/index.html' && attributes.includes('btn-cta');
      const destination = betaButton ? 'https://testflight.apple.com/join/EKfReNMu' : store;
      assert(attributes.includes(`href="${destination}"`), `${file}: incorrect primary destination`);
    }
    if (file !== 'testflight/index.html') assert.doesNotMatch(html, /Join the TestFlight beta|distributed through TestFlight|through TestFlight; beta availability/);
  }
  const software = structured(home).find(item => item['@type'] === 'SoftwareApplication');
  assert.equal(software.downloadUrl, store);
  assert.equal(software.installUrl, store);
  assert(software.sameAs.includes(store));
  const install = [...home.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/g)]
    .map(([, row]) => row).find(row => plain(row.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)[1]) === homeCopy.faqInstallQuestion);
  assert(install?.includes(`href="${store}"`) && install.includes('href="/testflight/"'),
    'Keep the App Store and optional beta links in the editable install answer');
});

test('TestFlight page explains the beta and provides verified device-specific joining steps', () => {
  const html = built('testflight/index.html');
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  const content = plain(main);
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<link rel="canonical" href="https:\/\/plozz\.app\/testflight\/"/);
  assert(metadata(html, 'description').includes('beta'));
  for (const phrase of [
    'These are test builds.', 'Expect bugs', 'replaces the App Store copy',
    "don't install side by side", '90 days', 'iPhone and iPad', 'Apple TV', 'native macOS beta',
    'same App Store account', "waiting for Apple's review", 'Stop Testing',
    'Discord bug reports sync to public GitHub issues.', 'beta usage, crash information',
  ]) assert(content.includes(phrase), `Missing beta guidance: ${phrase}`);
  assert.match(main, /href="https:\/\/testflight\.apple\.com\/join\/EKfReNMu"/);
  assert.match(main, /href="https:\/\/apps\.apple\.com\/app\/testflight\/id899247664"/);
  assert.match(main, /href="https:\/\/apps\.apple\.com\/app\/plozz-player\/id6782668147"/);
  assert.match(main, /href="https:\/\/github\.com\/brandomoore\/Plozz\/issues"/);
  assert(built('sitemap-0.xml').includes('<loc>https://plozz.app/testflight/</loc>'));
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    assert.match(built(file).match(/<footer\b[\s\S]*?<\/footer>/)[0], /href="\/testflight\/"/);
  }
});

test('all public Discord links use the stable app-owned shortcut', () => {
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    const html = built(file);
    assert.match(html, /href="https:\/\/plozz\.app\/discord"/, file);
    assert.doesNotMatch(html, /https:\/\/(?:discord\.gg\/|discord\.com\/invite\/)/, `${file}: direct invite must stay in the redirect service only`);
  }
});

test('audio formats retain channel-based playback and output qualifications', () => {
  const content = plain(formats);
  for (const term of [
    'Dolby Digital Plus (E-AC-3)', 'including JOC metadata', 'Dolby TrueHD and MLP',
    'DTS, DTS-HD MA', 'Channel-based playback', 'lossless FLAC',
    'Output depends on the whole playback chain',
  ]) {
    assert(content.includes(term), `Missing audio qualification: ${term}`);
  }
  const faq = structured(formats).find(item => item['@type'] === 'FAQPage');
  const surround = faq.mainEntity.find(item => item.name.includes('surround sound'));
  assert.match(surround?.acceptedAnswer.text ?? '', /native playback.*JOC metadata.*Software playback decodes it to PCM.*channel-based audio/);
});

test('each homepage tracker logo has a searchable name and links to its matching feature', () => {
  const section = home.match(/<section\b[^>]*id="trackers"[^>]*>([\s\S]*?)<\/section>/)[1];
  const features = built('features/index.html');
  const claims = structured(home).find(item => item['@type'] === 'SoftwareApplication').featureList;
  const links = [...section.matchAll(/<a\b[^>]*href="\/features\/#(tracker-[^"]+)"[^>]*>(.*?)<\/a>/gs)];
  const names = ['MDBList', 'Trakt', 'Simkl', 'WeTrakr', 'PublicMetaDB', 'AniList', 'MyAnimeList', 'Last.fm'];
  const label = body => plain(body) || body.match(/alt="([^"]+)"/)?.[1];
  assert.deepEqual(links.map(([, , body]) => label(body)).sort(), names.sort());
  for (const [, anchor, body] of links) {
    const name = label(body);
    const logo = body.match(/<img\b[^>]*src="(\/trackers\/[^"]+)"/)?.[1];
    if (logo) assert(built(logo.slice(1)).length, name);
    const entry = features.split(`id="${anchor}"`)[1]?.split('</li>')[0];
    assert(entry && plain(entry.match(/<h3\b[^>]*>(.*?)<\/h3>/s)[1]) === name, anchor);
    const detail = plain(entry.match(/<p\b[^>]*>(.*?)<\/p>/s)[1]);
    assert(claims.includes(`${name}: ${detail}`), name);
  }
});

test('feature and source pages name the features visitors can try', () => {
  const features = built('features/index.html');
  const hero = plain(features.match(/<section\b[^>]*class="page-section page-hero[^"]*"[\s\S]*?<\/section>/)[0]);
  for (const term of ['native', 'free', 'Plex', 'Jellyfin', 'Emby', 'Silo', 'network shares', 'IPTV', 'Apple TV, Mac, iPhone and iPad']) {
    assert(hero.includes(term), term);
  }
  for (const route of ['features', 'plex', 'jellyfin', 'emby', 'silo', 'network-shares']) {
    const main = built(`${route}/index.html`).match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
    const headings = [...main.matchAll(/<h[123]\b[^>]*>(.*?)<\/h[123]>/gs)].map(([, text]) => plain(text));
    assert(!headings.some(title => title.endsWith('?')), route);
    if (main.includes('aria-label="Subtitle preview"')) {
      assert(headings.some(title => /dual subtitles/i.test(title)), route);
      assert.match(main, /<input\b[^>]*name="dual"[^>]*checked/, route);
    }
    for (const [, id] of main.matchAll(/aria-controls="((?:library-view|engine)-[^"]+)"/g)) {
      assert.equal(main.split(`id="${id}"`).length, 2, id);
    }
  }
});

test('the feature map and incoming links lead to unique destinations in the feature tour', () => {
  const main = built('features/index.html').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.doesNotMatch(main, /<details\b|No Plozz account required|north-sound-/);
  const map = main.match(/<nav\b[^>]*class="feature-map"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.match(map, /href="https:\/\/docs\.plozz\.app\/profiles-and-sync\/"/);
  assert.match(map, /href="\/formats\/"/);
  const ids = [...main.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length, 'Illustrations must not shadow selector or section IDs');
  for (const [, fragment] of home.matchAll(/href="\/features\/#([^"]+)"/g)) {
    assert.equal(main.split(`id="${fragment}"`).length, 2, fragment);
  }
  assert.match(main, /AetherEngine/);
  assert.match(main, /<video\b[^>]*aria-label="Ambient Mode preview/);
  assert.match(main, /<input\b[^>]*type="range"[^>]+aria-label="Seek in movie preview"/);
  for (const route of ['jellyfin', 'plex', 'emby', 'network-shares']) {
    const guide = built(`${route}/index.html`);
    assert.doesNotMatch(guide, /<form\b[^>]*aria-label="Subtitle preview"/, route);
    assert.match(plain(guide), /dual subtitles/i, route);
  }
});

test('the tour and every video library guide demonstrate skippable pre-rolls for that source', () => {
  const lineups = new Set();
  for (const [route, wording] of [
    ['features', /server pre-rolls.*Plozz pick.*Plex, Jellyfin, Emby, Silo and network shares/i],
    ['plex', /Plex Cinema Trailers.*custom Plex pre-roll.*five trailers before the movie.*episodes, Plozz/i],
    ['jellyfin', /intros from your Jellyfin server.*pick a trailer from another library/i],
    ['emby', /Emby Cinema Intros on Apple TV.*movies and episodes.*local trailers and custom intros/i],
    ['silo', /Silo library.*Plozz pick a local trailer.*movie or episode/i],
    ['network-shares', /pre-roll trailers from your NAS.*local trailers.*no media server needed/i],
  ]) {
    const html = built(`${route}/index.html`);
    const anchor = route === 'emby' ? 'cinema-intros' : 'trailers-before-playback';
    const container = route === 'features' ? 'article' : 'section';
    const section = html.match(new RegExp(`<${container}\\b[^>]*id="${anchor}"[^>]*>([\\s\\S]*?)</${container}>`))?.[1];
    assert(section, `${route}: missing trailer section`);
    assert.match(metadata(html, 'description'), /pre-roll/i, route);
    assert.match(plain(section), wording, route);
    assert.doesNotMatch(plain(section), /only (?:third-party )?(?:Apple TV )?(?:client|player)/i);
    const demo = section.match(/<div class="film-preview preroll"[\s\S]*?<span class="notice"/)?.[0];
    assert(demo, `${route}: missing pre-roll demo`);
    const trailer = demo.match(/<video\b[^>]*>[\s\S]*?<\/video>/)[0];
    assert.match(trailer, /preload="none"[^>]*muted[^>]*playsinline/);
    assert.doesNotMatch(trailer, /\b(?:loop|autoplay)\b/);
    const movie = demo.match(/<button\b[^>]*data-src="[^"]+"[^>]*>\s*Skip trailer\s*<\/button>/)[0];
    for (const key of ['src', 'poster']) {
      const paths = [trailer, movie].map(tag => tag.match(new RegExp(`${key}="(/(?:videos|films|multiview)/[^"]+)"`))[1]);
      assert.notEqual(paths[0], paths[1], route);
      for (const path of paths) assert(readFileSync(new URL(`../../dist${path}`, import.meta.url)).length, path);
      if (key === 'src') lineups.add(paths.join('|'));
    }
  }
  assert.equal(lineups.size, 6, 'Vary the examples rather than repeating the same trailer and movie');
  const credits = plain(built('media-credits/index.html'));
  assert.match(credits, /Blender Studio.*silent pre-roll from the Charge teaser and a still from Spring.*CC BY 4\.0/);
  assert.match(credits, /silent excerpt from the Sintel trailer.*Blender Foundation.*durian\.blender\.org, CC BY 3\.0/);
});

test('the film used for dialogue is named only in its attribution, not demo text, labels or URLs', () => {
  for (const page of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true })) {
    if (page.endsWith('.html') && page !== 'media-credits/index.html') {
      assert.doesNotMatch(built(page), /meridian/i, page);
    }
  }
  assert.match(plain(built('media-credits/index.html')), /Meridian \(2016\).*stereo mix.*Danish subtitles.*CC BY 4\.0/);
});

test('sample channel choices reference distinct local footage and matching posters', () => {
  const features = built('features/index.html');
  for (const [html, count] of [[features, 6], [liveTv, 3]]) {
    assert.match(html, /<span\b[^>]*>Live TV preview<\/span>/);
    assert.match(html, /<video\b[^>]*aria-label="Live TV preview:[^"]*"[^>]*preload="none"[^>]*muted/);
    const choices = [...html.matchAll(/<input\b[^>]*name="guide-program"[^>]*>/g)].map(([tag]) => tag);
    assert.equal(choices.length, count);
    assert.equal(choices.filter(tag => tag.includes(' checked')).length, 1);
    const sources = new Set();
    for (const choice of choices) {
      const src = choice.match(/data-src="(\/videos\/[\w.-]+\.mp4)"/)[1];
      const poster = choice.match(/data-poster="(\/(?:films|multiview)\/[\w-]+\.(?:jpg|webp))"/)[1];
      for (const path of [src, poster]) assert(readFileSync(new URL(`../../dist${path}`, import.meta.url)).length, path);
      sources.add(src);
    }
    assert.equal(sources.size, count);
  }
  const credits = plain(built('media-credits/index.html'));
  assert.match(credits, /Nocturne \(2018\).*silent video excerpt.*CC BY 4\.0/);
  assert.match(credits, /NASA Explorers.*Journey to Space.*On Station/);
});

test('movie and narration previews ship matching timed tracks and start without sound', () => {
  for (const [page, secondLanguage] of [['features', 'da'], ['jellyfin', 'es'], ['network-shares', 'es']]) {
    const preview = built(`${page}/index.html`).match(/<div class="film-preview dialogue"[^>]*>[\s\S]*?<span class="notice"/)[0];
    checkSubtitlePair(preview, secondLanguage);
  }
});

test('each NAS subtitle switch names the file actually used for that language', () => {
  const preview = built('network-shares/index.html').match(/<fieldset class="caption-sample"[\s\S]*?<\/fieldset>/)[0];
  const labels = [...preview.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g)].map(([label]) => label);
  for (const [track] of preview.matchAll(/<track\b[^>]*>/g)) {
    const lang = track.match(/srclang="([^"]+)"/)[1];
    const file = track.match(/src="\/([^"]+)"/)[1];
    const control = labels.find(label => label.includes(`name="subtitle-${lang}"`));
    assert.match(control, /role="switch" checked/);
    assert(plain(control).includes(file), file);
  }
});

function checkSubtitlePair(preview, secondLanguage) {
  const video = preview.match(/<video\b[^>]*>/)[0];
  for (const attr of ['muted', 'playsinline', 'loop']) assert.match(video, new RegExp(`\\b${attr}\\b`));
  assert.doesNotMatch(video, /\bautoplay\b/);
  const tracks = [...preview.matchAll(/<track\b[^>]*>/g)].map(([tag]) => {
    const lang = tag.match(/srclang="([^"]+)"/)[1];
    const file = built(tag.match(/src="\/([^"]+)"/)[1]);
    const cues = file.trim().split(/\r?\n\r?\n/).slice(1);
    assert(cues.length > 1);
    assert.equal(plain(preview.match(new RegExp(`<span lang="${lang}"[^>]*>([^<]+)</span>`))[1]), cues[0].split('\n')[1]);
    return [lang, cues.map(cue => cue.split('\n')[0])];
  });
  const captions = Object.fromEntries(tracks);
  assert(captions.en);
  assert.deepEqual(captions[secondLanguage], captions.en);
}

test('OpenSubtitles links to subtitle downloads, not tracker setup', () => {
  const grid = home.split('id="trackers"')[1].split('</section>')[0];
  const link = grid.match(/<a\b[^>]*href="\/features\/#what-if-the-subtitle-is-missing"[^>]*>(.*?)<\/a>/s);
  assert.equal(plain(link[1]), 'OpenSubtitles');
  const features = built('features/index.html');
  const subtitles = features.split('id="what-if-the-subtitle-is-missing"')[1].split('</section>')[0];
  assert.match(plain(subtitles), /OpenSubtitles.*Download as a guest or sign in/);
  assert.doesNotMatch(features.split('id="which-trackers-does-plozz-support"')[1].split('</section>')[0], /OpenSubtitles/);
});

test('tracker features link to setup docs instead of embedding a walkthrough', () => {
  const section = built('features/index.html').split('id="which-trackers-does-plozz-support"')[1].split('</section>')[0];
  assert.match(section, /href="https:\/\/docs\.plozz\.app\/trackers\/"/);
  assert.match(plain(section), /MDBList.*public lists to Home without signing in/);
  assert.doesNotMatch(plain(section), /Settings → Trackers|Add row → Custom row/);
});

test('privacy distinguishes public MDBList access from playback reporting and watchlist sync', () => {
  const privacy = plain(built('privacy/index.html'));
  assert.match(privacy, /public MDBList link.*without enabling tracking/);
  assert.match(privacy, /Connecting MDBList starts playback reporting.*Watchlist sync requires separate confirmation/);
});

test('Apple TV passthrough links to indexed setup instructions and qualifies lossless output', () => {
  const path = '/apple-tv-audio-passthrough/';
  const section = home.match(/<a\b[^>]*id="playback"[^>]*>[\s\S]*?<\/a>/)[0];
  for (const term of ['Lossless HDMI audio passthrough', 'Apple TV beta', 'TrueHD', 'DTS-HD Master Audio', 'compatible AV receiver', 'experimental']) {
    assert(plain(section).toLowerCase().includes(term.toLowerCase()), term);
  }
  for (const html of [section, formats, built('features/index.html')]) {
    assert(html.includes(`href="${path}"`));
  }
  assert(built('sitemap-0.xml').includes(`<loc>https://plozz.app${path}</loc>`));
  const guide = built('apple-tv-audio-passthrough/index.html');
  const content = plain(guide.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  assert.match(content, /Lower the volume.*loud static.*Enhance Dialogue.*Reduce Loud Sounds.*Continuous Audio Connection.*Troubleshooting.*Start test/);
  assert.match(content, /5\.1 sample.*input display.*Enable.*off by default.*any combination/);
  assert.doesNotMatch(content, /Standard \+ lossless/);
  const formatsList = guide.match(/<ul class="proof"[^>]*>([\s\S]*?)<\/ul>/)[1];
  const switches = [...formatsList.matchAll(/<li\b[^>]*>\s*<span\b[^>]*>([^<]+)<\/span>/g)];
  assert.deepEqual(switches.map(match => match[1]), ['AC-3', 'E-AC-3', 'DTS core', 'DTS-HD', 'TrueHD']);
  assert.match(content, /7\.1 LPCM.*without changing your passthrough settings/);
  assert.match(content, /Turn all off/);
  assert.match(guide, /href="\/testflight\/#apple-tv"/);
  assert.match(built('testflight/index.html'), /id="apple-tv"/);
  assert.match(content, /lossy DTS core/);
  assert.doesNotMatch(plain(section) + content, /TestFlight/i);
  const faq = structured(guide).find(item => item['@type'] === 'FAQPage');
  for (const question of faq.mainEntity) {
    assert(content.includes(question.name) && content.includes(question.acceptedAnswer.text));
  }
});

test('both comparison pages are connected through content links, footer and sitemap', () => {
  assert.match(home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/infuse-alternative\/"/);
  assert.match(home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/apple-tv-media-players\/#native-player"/);
  assert.match(built('features/index.html').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/apple-tv-media-players\/"/);
  assert.match(built('silo/index.html').match(/<footer\b[\s\S]*?<\/footer>/)[0], /href="\/apple-tv-media-players\/"/);
  assert.match(landing.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/apple-tv-media-players\/"/);
  assert.match(comparisons.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/infuse-alternative\/"/);
  for (const path of ['infuse-alternative', 'apple-tv-media-players']) {
    assert(built('sitemap-0.xml').includes(`<loc>https://plozz.app/${path}/</loc>`));
  }
});

test('broader comparisons have their own canonical and consistent search/social metadata', () => {
  const title = plain(comparisons.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.match(title, /best Apple TV client.*Plozz vs Infuse and Native Player/i);
  assert.equal(metadata(comparisons, 'og:title'), title);
  assert.equal(metadata(comparisons, 'twitter:title'), title);
  assert.equal(metadata(comparisons, 'description'), metadata(comparisons, 'og:description'));
  assert.equal(metadata(comparisons, 'description'), metadata(comparisons, 'twitter:description'));
  assert.match(metadata(comparisons, 'description'), /free Native Player alternative for Apple TV.*AetherEngine.*iPhone and iPad/i);
  assert.match(comparisons, /<link rel="canonical" href="https:\/\/plozz\.app\/apple-tv-media-players\/"/);
  assert.equal(metadata(comparisons, 'og:url'), 'https://plozz.app/apple-tv-media-players/');
  assert.match(metadata(comparisons, 'robots'), /^index, follow/);
  assert.equal([...comparisons.matchAll(/<h1\b/g)].length, 1);
  const faq = structured(comparisons).find(item => item['@type'] === 'FAQPage');
  const client = faq.mainEntity.find(item => /best Apple TV client for Plex and Jellyfin/i.test(item.name));
  assert.match(client?.acceptedAnswer.text ?? '', /Plozz.*one poster.*choose which server/i);
});

test('each comparison selects a Plozz workflow in place and keeps external sources out of the panel', () => {
  const apps = [
    ['infuse', 'Infuse', 'https://firecore.com/infuse', '/infuse-alternative/', /layout.*poster sizes.*4K.*AetherEngine.*dual subtitles.*IPTV/i],
    ['native-player', 'Native Player', 'https://native-player.com/', '/apple-tv-audio-passthrough/', /AetherEngine.*Blu-ray.*iCloud.*offline/],
    ['vlc', 'VLC', 'https://www.videolan.org/vlc/download-appletv.html', '/network-shares/#trailers-before-playback', /free and open source.*posters.*Continue Watching.*Pre-rolls from your NAS/],
    ['plex', 'Plex', 'https://support.plex.tv/articles/202920803-extras/', '/plex/#trailers-before-playback', /shared libraries.*Plex Cinema Trailers.*Plex Media Server.*watch history/],
    ['emby', 'Emby', 'https://emby.media/support/articles/Cinema-Intros.html', '/emby/#cinema-intros', /Emby Cinema Intros.*pre-roll trailers.*folder.*watch history.*dual subtitles/i],
    ['swiftfin', 'Swiftfin', 'https://github.com/jellyfin/Swiftfin', '/jellyfin/#trailers-before-playback', /free and open source.*Jellyfin.*IPTV.*Jellyfin pre-rolls/],
  ];
  const choices = [...comparisons.matchAll(/<input\b[^>]*name="player"[^>]*>/g)].map(([tag]) => tag);
  assert.equal(choices.length, apps.length);
  const sources = comparisons.match(/<div class="comparison-sources"[^>]*>([\s\S]*?)<\/div>/)[1];
  assert.match(sources, /<time datetime="\d{4}-\d{2}-\d{2}"/);
  for (const [i, [id, name, source, path, workflow]] of apps.entries()) {
    assert(choices[i].includes(`value="${id}"`) && choices[i].includes(`aria-controls="${id}"`), name);
    assert.equal(choices[i].includes(' checked'), i === 0, name);
    const index = comparisons.indexOf(`id="${id}"`);
    assert(index >= 0, `${name} panel`);
    const section = comparisons.slice(index, comparisons.indexOf('</section>', index));
    assert(sources.includes(`href="${source}"`), `${name} source`);
    assert(section.includes(`href="${path}"`), `${name} Plozz link`);
    if (path.includes('#')) {
      const [route, anchor] = path.split('#');
      assert(built(`${route.slice(1)}index.html`).includes(`id="${anchor}"`), `${name} demo target`);
    }
    assert.doesNotMatch(section, /href="https?:/);
    const content = plain(section);
    assert(content.includes(`Plozz vs ${name}`));
    assert.match(content, workflow, name);
    assert(!content.includes(`When ${name} fits`));
    assert(!comparisons.includes(`href="#${id}"`));
  }
  const content = plain(comparisons);
  assert(content.includes('not affiliated'));
  assert.doesNotMatch(content, /most popular|Plozz is the only free|Infuse Pro|\$\d/i);
});

test('the Native Player comparison describes Plozz beta audio without speculating about other players', () => {
  const section = comparisons.split('id="native-player"')[1].split('</section>')[0];
  assert.match(plain(section), /free Native Player alternative.*compatible receiver.*Apple TV beta.*experimental HDMI passthrough/i);
  assert.match(plain(comparisons), /Native Player is a free download with in-app purchases/i);
  assert.doesNotMatch(plain(comparisons), /on-device audio decoding|patented|unlicensed|Native Player is (?:a )?paid/i);
});

test('music is a cross-platform feature on Home, Features and supported server pages', () => {
  const features = built('features/index.html');
  for (const html of [home, features, ...['jellyfin', 'plex', 'emby'].map(name => built(`${name}/index.html`))]) {
    const music = html.match(/<section\b[^>]*id="music"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert(music);
    assert.match(plain(music), /synced lyrics.*Apple TV, Mac, iPhone and iPad/i);
    const audio = music.match(/<audio\b[^>]*>/)?.[0];
    assert.match(audio, /preload="none"/);
    assert.match(audio, /data-src="https:\/\/archive\.org\/download\/polygondwanaland\/[^"]+\.mp3"/);
    assert.doesNotMatch(audio, /\s(?:src=|autoplay\b)/);
    assert.match(music, /href="https:\/\/kinggizzard\.bandcamp\.com\/track\/crumbling-castle"/);
    assert.doesNotMatch(music, /<iframe\b/);
    const tablet = music.match(/<img\b[^>]*src="([^"]*ipad-album\.[^"]+)"[^>]*alt="Crumbling Castle[^"]*synced lyrics on iPad/);
    assert(tablet);
    assert(readFileSync(new URL(`../../dist${tablet[1]}`, import.meta.url)).length);
    assert.match(music, /<button\b[^>]*aria-label="Play Crumbling Castle"/);
    assert.match(music, /<input\b[^>]*type="range"[^>]*aria-label="Seek in Crumbling Castle"/);
    const cues = [...music.matchAll(/data-time="([\d.]+)"/g)].map(([, time]) => Number(time));
    assert(cues.length > 1 && cues.every((time, i) => time < 644 && (!i || cues[i - 1] < time)));
    assert.equal(music.match(/aria-current="true"/g)?.length, 1);
    assert.match(music, /<img\b[^>]*src="[^"]*iphone-album\.[^"]+"[^>]*alt="Crumbling Castle[^"]*iPhone[^"]*Polygondwanaland/);
    if (html !== features) assert.match(music, /href="\/features\/#music"/);
  }
  assert.match(plain(features), /Apple Music.*Jellyfin.*Plex.*Emby.*Navidrome.*Subsonic.*Mac setup is still in development/);
  assert.doesNotMatch(built('silo/index.html'), /id="music"/);
  const credits = plain(built('media-credits/index.html'));
  assert.match(credits, /iPad and iPhone.*Crumbling Castle.*Polygondwanaland.*King Gizzard.*Jason Galea.*public-domain cover art/);
  assert.match(credits, /Crumbling Castle.*King Gizzard.*CC BY-ND 4\.0/);
});

test('native Mac features are discoverable without mislabeling the App Store download', () => {
  const mac = built('mac/index.html');
  assert.match(built('sitemap-0.xml'), /<loc>https:\/\/plozz\.app\/mac\/<\/loc>/);
  assert.doesNotMatch(mac, /href="\/testflight\/#mac"/);
  const hero = mac.match(/<section\b[^>]*\bpage-hero\b[\s\S]*?<\/section>/)[0];
  assert.match(hero, /<img\b[^>]*src="\/screenshots\/plozz-demo-mac-detail-/);
  assert.match(plain(hero), /free, open-source.*macOS.*local files.*NAS/i);
  assert.match(plain(mac), /Desktop widgets.*Offline downloads.*Music player.*Multiview/);
  const native = structured(mac).find(item => item['@type'] === 'SoftwareApplication');
  assert.equal(native.installUrl, 'https://plozz.app/mac/');
  const beta = built('testflight/index.html');
  assert.match(plain(beta), /Apple silicon.*macOS 15.*native macOS beta.*iPad app.*Intel DMG.*Checksums/i);
  assert.match(hero, /<a\b[^>]*href="https:\/\/github\.com\/brandomoore\/Plozz"[^>]*>[^]*?simple-icons:github[^]*?GitHub<\/a>/);
  assert.equal(native.downloadUrl.length, 2);
  for (const [index, cpu] of ['AppleSilicon', 'Intel'].entries()) {
    const url = native.downloadUrl[index];
    assert.match(url, /^https:\/\/github\.com\/brandomoore\/Plozz\/releases\/download\/release\/[\d.]+\/Plozz-/);
    assert(url.endsWith(`/Plozz-${cpu}.dmg`));
    for (const page of [home, hero, beta]) assert(page.includes(`href="${url}"`));
  }
  for (const page of [home, hero]) {
    const picker = page.match(/<details\b[^>]*class="mac-download"[^>]*>[\s\S]*?<\/details>/)[0];
    assert.match(plain(picker), /Get Plozz for Mac.*macOS 15.*Beta.*Apple silicon.*Intel.*integrations/);
  }
  assert.match(home, /href="\/mac\/"/);
  assert.match(home, /aria-label="iCloud sync between Apple TV, Mac, iPhone and iPad"/);
  for (const html of [home, comparisons, landing]) {
    const faq = structured(html).find(item => item['@type'] === 'FAQPage');
    assert(faq.mainEntity.some(item => /native Mac app/i.test(item.acceptedAnswer.text)));
    assert(faq.mainEntity.some(item => /Apple silicon.*iPad app.*App Store/i.test(item.acceptedAnswer.text)));
    const app = structured(html).find(item => item['@type'] === 'SoftwareApplication');
    assert.equal(app.offers.price, '0');
    assert.match(app.operatingSystem, /\bmacOS\b/);
  }
});

test('positioning stays factual and retains free/open-source and platform qualifications', () => {
  const content = plain(landing.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const term of ['GPL-3.0', 'No subscription', 'Infuse', 'Plex', 'Emby', 'Jellyfin', 'Silo', 'SMB', 'not affiliated', 'on the App Store']) {
    assert(content.includes(term), `Missing qualification or relevant context: ${term}`);
  }
  assert.match(content, /connect Plozz to your existing server or NAS.*watch history saved on your server/i);
  const note = plain(landing.match(/<section\b[^>]*aria-labelledby="other-players"[^>]*>([\s\S]*?)<\/section>/)[1]);
  assert.match(note, /I’d use Infuse for.*I think the interface looks better.*I help develop AetherEngine.*Brandon, Plozz developer/);
  assert.match(content, /Both players support 4K MKV.*iCloud sync.*Trakt.*dual subtitles.*Multiview/);
  assert.match(plain(comparisons), /offline on Mac, iPhone and iPad.*streaming quality limits/i);
  assert.doesNotMatch(landing, /href="https:\/\/(?:firecore\.com|www\.videolan\.org)|Infuse set the bar|Infuse.*also supports cloud drives/);
  assert.doesNotMatch(content, /Plozz is the only free|better than Infuse|Infuse Pro|\$\d/i);
  assert.equal(structured(landing).some((item) => item.aggregateRating || item.review), false);
  const software = structured(home).find((item) => item['@type'] === 'SoftwareApplication');
  assert.equal(software.isAccessibleForFree, true);
  assert.equal(software.offers.price, '0');
  assert.equal(software.license, 'https://www.gnu.org/licenses/gpl-3.0.html');
});
