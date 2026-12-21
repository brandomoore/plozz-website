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

test('privacy paragraphs retain spaces around inline links and emphasis', () => {
  const content = plain(built('privacy/index.html').match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const phrase of [
    'The app code and website code are public.',
    'choose Share Diagnostics or Don’t Share.',
    'With sharing enabled, “Send to Developer” sends filtered technical details',
    'Sentry processes and stores reports for Plozz',
    'a pre-filled GitHub issue with app, device',
    'under GitHub’s privacy policy. For private feedback, email feedback@plozz.app.',
    'Cloudflare hosts this website',
    'requests, email feedback@plozz.app.',
  ]) {
    assert(content.includes(phrase), `Missing whitespace in rendered privacy text: ${phrase}`);
  }
});

test('privacy copy describes current diagnostics and sync boundaries', () => {
  const privacy = built('privacy/index.html');
  const content = plain(privacy.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const phrase of [
    'iCloud Keychain',
    'Apple TV doesn’t use that path',
    'fresh labels instead of saved account or media identifiers',
    'Your message stays attached to the report and is sent as written',
    'This policy describes the current version of Plozz',
    'configured to expire after ten minutes',
    'temporarily count requests by IP address',
    'PublicMetaDB browser pairing encrypts your key before sending it',
    'removed after completion or cancellation',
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
  const content = plain(html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  assert(content.split(/\s+/).length <= 850, 'Keep the policy readable without restoring implementation detail');
  assert.match(html, /href="https:\/\/github\.com\/brandomoore\/Plozz"/);
  assert.match(html, /href="https:\/\/github\.com\/brandomoore\/plozz-website"/);
  for (const phrase of [
    'This doesn’t make your media or private reports public',
    'Crash reporting is optional. I’ll never sell your data.',
    'Automatic crash reports omit your identity, IP address, server addresses and media titles.',
    'You can send an in-app bug report anonymously.',
    'only to investigate problems, fix bugs and improve Plozz',
    'not for advertising, marketing, profiling users or selling their data',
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
    assert(metadata(html, 'og:image:alt').includes(homeCopy.hero));
  }
  assert.equal(structured(home).find((item) => item['@type'] === 'SoftwareApplication').image, url);
});

test('homepage search and share titles include every supported device', () => {
  const title = plain(home.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.match(title, /Apple TV, iPhone and iPad/);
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
  assert.equal([...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(([, line]) => plain(line)).join(' '), homeCopy.hero);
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
  assert.equal(title, 'Free, open-source Infuse alternative for Apple TV — Plozz');
  assert.equal(metadata(landing, 'og:title'), title);
  assert.equal(metadata(landing, 'twitter:title'), title);
  assert.match(metadata(landing, 'description'), /free Infuse alternative.*open-source Apple TV/);
  assert.equal(metadata(landing, 'og:description'), metadata(landing, 'description'));
  assert.equal(metadata(landing, 'twitter:description'), metadata(landing, 'description'));
  assert.match(landing, /<link rel="canonical" href="https:\/\/plozz\.app\/infuse-alternative\/"/);
  assert.match(metadata(landing, 'robots'), /^index, follow/);
  assert.equal(metadata(landing, 'og:url'), 'https://plozz.app/infuse-alternative/');
  const headings = [...landing.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.equal(headings.length, 1);
  assert.equal(plain(headings[0][1]), 'A free, open-source Infuse alternative.');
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

test('internal page links point directly to sitemap URLs, including links with fragments', () => {
  const pages = new Set([...built('sitemap-0.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  for (const page of pages) {
    const html = built(`${new URL(page).pathname.slice(1)}index.html`);
    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
      const url = new URL(href, page);
      const canonical = url.origin + url.pathname;
      assert(!pages.has(`${canonical}/`), `${page} links to ${href} without its trailing slash`);
    }
    if (/^https:\/\/plozz\.app\/(features|formats|live-tv|network-shares|roadmap)\/$/.test(page)) {
      assert(html.includes(`href="${new URL(page).pathname}" aria-current="page"`), page);
    }
  }
});

test('resource pages share one disclosure while Features stays directly reachable', () => {
  for (const file of readdirSync(new URL('../../dist/', import.meta.url), { recursive: true }).filter(file => file.endsWith('.html'))) {
    const html = built(file);
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/)[0];
    assert.match(footer, /href="https:\/\/docs\.plozz\.app"[^>]*>\s*Docs\s*<\/a>/);
    if (file === 'privacy/index.html') continue;
    const nav = html.match(/<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const disclosure = nav.match(/<details\b[^>]*>[\s\S]*?<\/details>/)[0];
    assert.match(disclosure, /<summary>\s*Resources\s*<\/summary>/);
    assert.deepEqual([...disclosure.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(([, href]) => href).sort(),
      ['/formats/', '/live-tv/', '/network-shares/', '/roadmap/', 'https://docs.plozz.app']);
    const direct = nav.replace(disclosure, '');
    assert.match(direct, /href="\/features\/"/);
    assert.equal([...direct.matchAll(/<a\b/g)].length, file === 'index.html' ? 1 : 2, file);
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

test('homepage distinguishes Dolby Vision playback from Profile 7 fallback and links the format guide', () => {
  const section = home.match(/<section\b[^>]*id="format-support"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(section, /<h3>Dolby Vision<\/h3>/);
  assert.match(plain(section), /Profile 7 plays in HDR10/);
  assert.match(section, /href="\/formats\/"/);
  assert.match(plain(formats), /Profiles 8\.2 and AV1 10\.2 play in SDR/);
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
    const images = [...html.matchAll(/\/screenshots\/([^"\s,<>]+)/g)].map(match => match[1]);
    for (const image of images) assert.match(image, /^plozz-demo-[a-z0-9-]+-[0-9]+\.[a-f0-9]{8}\.(avif|webp)$/);
    assert.doesNotMatch(html, /Oppenheimer|The Last of Us|Super Mario|Lord of the Rings|The Fellowship|Cillian Murphy|Breaking Bad|The One Where They Find Out/i);
  }
});

test('one source grid immediately follows the studio and distinguishes servers, shares and live TV', () => {
  const sections = [...home.matchAll(/<section\b([^>]*)>/g)].map(([, attrs]) => attrs);
  assert.match(sections[0], /class="hero"/);
  assert.match(sections[1], /id="sources"/);
  assert.doesNotMatch(home, /hero-sources|data-home-copy|home-copy-editor|__home-copy/);
  const sources = home.match(/<section\b[^>]*id="sources"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.equal(plain(sources.match(/<div class="source-intro">[\s\S]*?<p>(.*?)<\/p>/)[1]), homeCopy.libraryBody);
  for (const name of ['Plex', 'Jellyfin', 'Emby']) assert(sources.includes(`alt="${name}"`), name);
  for (const name of ['Silo', 'Shares', 'Live TV', 'SMB', 'NFS', 'WebDAV', 'SFTP', 'FTP']) {
    assert(plain(sources).includes(name), name);
  }
  assert.match(sources, /href="\/network-shares\/"/);
  const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  for (const route of ['/network-shares/', '/plex/', '/jellyfin/', '/emby/', '/silo/', '/live-tv/']) {
    assert(footer.includes(`href="${route}"`), `Missing source page: ${route}`);
  }
  assert(plain(built('features/index.html')).includes('Movies, shows and music on Apple TV, iPhone and iPad.'));
  const faq = structured(home).find((item) => item['@type'] === 'FAQPage');
  assert(faq.mainEntity.some((item) => item.name === homeCopy.faqInfuseQuestion));
});

test('all six source guides identify the same free app and link to relevant instructions', async () => {
  const app = structured(home).find(item => item['@type'] === 'SoftwareApplication');
  assert.equal(app['@id'], 'https://plozz.app/#app');
  const sources = home.match(/<ul class="confluence-sources"[^>]*>([\s\S]*?)<\/ul>/)[1];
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

test('the hero keeps the App Store primary and links directly to the Intel Mac beta', () => {
  const hero = home.match(/<section\b[^>]*class="hero"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.equal(plain(hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]), homeCopy.hero);
  assert.match(plain(hero), /free, open-source media player for Apple TV, iPhone and iPad/i);
  assert(home.indexOf('<header') < home.indexOf('<main'), 'Navigation must not interrupt the feature grid');
  const stage = hero.match(/<div\b[^>]*class="studio-stage"[^>]*>/)[0];
  assert.match(stage, /role="img"[^>]*aria-label="[^"]*Apple TV, iPhone and iPad/);
  const poster = hero.match(/<img\b[^>]*class="studio-poster"[^>]*>/)[0];
  const preload = home.match(/<link\b[^>]*\bimagesrcset="([^"]+)"[^>]*\bimagesizes="([^"]+)"/);
  assert(poster.includes(`srcset="${preload[1]}"`) && poster.includes(`sizes="${preload[2]}"`));
  for (const [, path] of preload[1].matchAll(/(\/_astro\/[^,\s]+\.webp) \d+w/g)) {
    assert.equal(readFileSync(new URL(`../../dist${path}`, import.meta.url)).toString('ascii', 8, 12), 'WEBP');
  }
  const controls = [...hero.matchAll(/<button\b[^>]*>/g)];
  assert.equal(controls.length, 1);
  assert.match(controls[0][0], /aria-label="Pause animation"[^>]*hidden/);
  assert.doesNotMatch(home.match(/<header\b[\s\S]*?<\/header>/)[0], /apps\.apple\.com/);
  const links = [...hero.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, 2);
  assert.equal(plain(links[0][2]), 'Download on the App Store');
  assert.equal(plain(links[1][2]), 'Download for Intel Mac');
  assert.match(links[1][1], /href="https:\/\/github\.com\/brandomoore\/Plozz\/releases\/download\/release\/\d+(\.\d+)*\/Plozz-Intel\.dmg"/);
  assert.match(plain(hero), /Beta · macOS 15\+/);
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
    "don't install side by side", '90 days', 'iPhone and iPad', 'Apple TV',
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

test('Apple TV passthrough links to indexed setup instructions and qualifies lossless output', () => {
  const path = '/apple-tv-audio-passthrough/';
  const section = home.match(/<section\b[^>]*id="playback"[^>]*>([\s\S]*?)<\/section>/)[1];
  for (const term of ['Lossless audio passthrough on Apple TV', 'TrueHD', 'DTS-HD Master Audio', 'compatible AV receiver', 'experimental']) {
    assert(plain(section).toLowerCase().includes(term.toLowerCase()), term);
  }
  for (const html of [section, formats, built('features/index.html')]) {
    assert(html.includes(`href="${path}"`));
  }
  assert(built('sitemap-0.xml').includes(`<loc>https://plozz.app${path}</loc>`));
  const guide = built('apple-tv-audio-passthrough/index.html');
  const content = plain(guide.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  assert.match(content, /Lower the volume.*loud static.*Continuous Audio Connection.*Standard \+ lossless/);
  assert.match(content, /Off \(default\)/);
  assert.match(content, /lossy DTS core/);
  assert.doesNotMatch(plain(section) + content, /TestFlight/i);
  const faq = structured(guide).find(item => item['@type'] === 'FAQPage');
  for (const question of faq.mainEntity) {
    assert(content.includes(question.name) && content.includes(question.acceptedAnswer.text));
  }
});

test('both comparison pages are connected through content links, footer and sitemap', () => {
  assert.match(home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/infuse-alternative\/"/);
  assert.match(home.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1], /href="\/apple-tv-media-players\/"/);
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
  assert.equal(title, 'Apple TV media player comparisons — Plozz vs Infuse & more');
  assert.equal(metadata(comparisons, 'og:title'), title);
  assert.equal(metadata(comparisons, 'twitter:title'), title);
  assert.equal(metadata(comparisons, 'description'), metadata(comparisons, 'og:description'));
  assert.equal(metadata(comparisons, 'description'), metadata(comparisons, 'twitter:description'));
  assert.match(metadata(comparisons, 'description'), /Infuse, VLC, Plex, Emby and Swiftfin/);
  assert.match(comparisons, /<link rel="canonical" href="https:\/\/plozz\.app\/apple-tv-media-players\/"/);
  assert.equal(metadata(comparisons, 'og:url'), 'https://plozz.app/apple-tv-media-players/');
  assert.match(metadata(comparisons, 'robots'), /^index, follow/);
  assert.equal([...comparisons.matchAll(/<h1\b/g)].length, 1);
});

test('each app gets a sourced, substantive comparison with Infuse first', () => {
  const apps = [
    ['infuse', 'Infuse', 'https://firecore.com/infuse'],
    ['vlc', 'VLC', 'https://www.videolan.org/vlc/download-appletv.html'],
    ['plex', 'Plex', 'https://www.plex.tv/your-media/'],
    ['emby', 'Emby', 'https://emby.media/emby-for-appletv.html'],
    ['swiftfin', 'Swiftfin', 'https://github.com/jellyfin/Swiftfin'],
  ];
  let lastIndex = -1;
  for (const [id, name, source] of apps) {
    const index = comparisons.indexOf(`id="${id}"`);
    assert(index > lastIndex, `${name} comparison order`);
    lastIndex = index;
    const section = comparisons.slice(index, comparisons.indexOf('</section>', index));
    assert(section.includes(`href="${source}"`));
    const content = plain(section);
    for (const label of [`Plozz vs ${name}`, `When ${name} fits`, 'Why try Plozz', 'Before switching']) {
      assert(content.includes(label), `${name}: ${label}`);
    }
    const descriptions = [...section.matchAll(/<dd\b[^>]*>([\s\S]*?)<\/dd>/g)];
    assert.equal(descriptions.length, 3);
    assert(descriptions.every(([, content]) => plain(content).length > 100));
    assert(comparisons.includes(`href="#${id}"`));
  }
  const content = plain(comparisons);
  assert(content.includes('VLC and Swiftfin are also free and open source.'));
  assert(content.includes('not an independent ranking'));
  assert(content.includes('not affiliated'));
  assert.doesNotMatch(content, /most popular|Plozz is the only free|Infuse Pro|\$\d/i);
});

test('positioning stays factual and retains free/open-source and platform qualifications', () => {
  const content = plain(landing.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1]);
  for (const term of ['GPL-3.0', 'no subscription', 'Infuse', 'VLC', 'Plex', 'Emby', 'Jellyfin', 'Silo', 'SMB', 'not affiliated', 'on the App Store']) {
    assert(content.includes(term), `Missing qualification or relevant context: ${term}`);
  }
  assert.match(content, /not a replacement media server|does not replace a server/i);
  assert.match(content, /not an import of your Infuse settings|connect to them again using Plozz/i);
  assert.match(plain(comparisons), /offline downloads and movie\/episode streaming-quality controls are iPhone\/iPad features/i);
  assert.match(landing, /href="https:\/\/firecore\.com\/infuse"/);
  assert.match(landing, /href="https:\/\/www\.videolan\.org\/vlc\/download-appletv\.html"/);
  assert(content.includes('Infuse is another player for personal media. VLC for Apple TV is also free and open source.'));
  assert.doesNotMatch(content, /Plozz is the only free|better than Infuse|Infuse Pro|\$\d/i);
  assert.equal(structured(landing).some((item) => item.aggregateRating || item.review), false);
  const software = structured(home).find((item) => item['@type'] === 'SoftwareApplication');
  assert.equal(software.isAccessibleForFree, true);
  assert.equal(software.offers.price, '0');
  assert.equal(software.license, 'https://www.gnu.org/licenses/gpl-3.0.html');
});
