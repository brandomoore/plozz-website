import { createHash } from 'node:crypto';
import { parseFragment } from 'parse5';

// Only fields actually rendered by this dev server can be saved.
export const siteDefaults = new Map();
export const optionalCopyFields = new Set();
const excluded = new Set(['script', 'style', 'svg', 'template', 'noscript', 'textarea', 'select', 'code']);
const skipClasses = new Set(['sr-only', 'github-stars', 'denselab', 'spoillab', 'donate-amounts']);
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const escapeText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const escapeAttr = text => escapeText(text).replaceAll('"', '&quot;');
const normalize = text => text.replace(/[ \t\r\n\f]+/g, ' ').trim();

/** Apply wording to text runs, not elements: links, emphasis, icons and IDs stay intact. */
export function renderSiteCopy(html, path, overrides, dev = false) {
  if (!dev && !Object.keys(overrides).length) return html;
  const page = path.replace(/^\/|\/$/g, '') || 'home';
  const changes = [];
  const counts = new Map();
  const faqRows = [];
  let faqEdited = false;
  const schemas = [];
  const root = parseFragment(html, { sourceCodeLocationInfo: true });

  function walk(node, scope, region, inFaq = false) {
    const tag = node.tagName;
    if (tag === 'script' && attr(node, 'type') === 'application/ld+json') schemas.push(node);
    if (excluded.has(tag) || attr(node, 'aria-hidden') === 'true') return;
    const homeField = attr(node, 'data-home-copy');
    if (homeField !== undefined) {
      if (dev && attr(node, 'data-copy-optional') !== undefined) optionalCopyFields.add(homeField);
      return;
    }
    const classes = (attr(node, 'class') ?? '').split(/\s+/);
    if (classes.some(c => skipClasses.has(c)) || attr(node, 'role') === 'status') return;

    if (tag === 'main') region = 'page';
    if (classes.includes('home-menu') || classes.includes('site-header')) region = scope = 'header';
    if (classes.includes('site-footer')) region = scope = 'footer';
    if (classes.includes('closer')) region = scope = 'closer';
    if (region === 'page' && (attr(node, 'id') || attr(node, 'aria-labelledby'))) {
      scope = `${page}/${attr(node, 'id') || attr(node, 'aria-labelledby')}`;
    }
    if (classes.includes('faq-list')) inFaq = true;
    if (inFaq && tag === 'details') faqRows.push(node);
    const href = attr(node, 'href');
    if (tag === 'a' && ['header', 'footer'].includes(region)) scope = `navigation/${href}`;
    // Homepage body fields already have their own editable source (including FAQ schema).
    if (node.nodeName === '#text' && region && !(page === 'home' && region === 'page')) {
      const source = normalize(node.value);
      if (!/[\p{L}\p{N}]/u.test(source)) return;
      const digest = createHash('sha256').update(source).digest('hex').slice(0, 20);
      const base = `site:${scope}:${digest}`;
      const count = counts.get(base) ?? 0;
      counts.set(base, count + 1);
      // Desktop, mobile and footer instances of a navigation label share one field.
      const key = count && !scope.startsWith('navigation/') ? `${base}:${count + 1}` : base;
      if (dev) siteDefaults.set(key, source);
      const edited = overrides[key];
      if (!dev && edited === undefined) return;
      const { startOffset: start, endOffset: end } = node.sourceCodeLocation;
      const owner = node.parentNode;
      const optional = owner.tagName === 'p' && owner.childNodes.length === 1 &&
        (attr(owner, 'class') ?? '').split(/\s+/).some(c => c === 'page-hero-eyebrow' || c === 'page-hero-lead');
      if (optional) {
        if (dev) {
          optionalCopyFields.add(key);
          const insertAt = owner.sourceCodeLocation.startTag.endOffset - 1;
          changes.push([insertAt, insertAt, ` data-home-copy="${escapeAttr(key)}" data-copy-optional="${escapeAttr(source)}"${edited === '' ? ' hidden' : ''}`]);
          if (edited !== undefined) changes.push([start, end, escapeText(edited)]);
        } else if (edited === '') {
          changes.push([owner.sourceCodeLocation.startOffset, owner.sourceCodeLocation.endOffset, '']);
        } else {
          changes.push([start, end, escapeText(edited)]);
        }
        return;
      }
      const raw = html.slice(start, end);
      const [, leading, inner, trailing] = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
      const text = edited === undefined ? inner : escapeText(edited);
      // Comments leave the preview's DOM layout intact. Only the editor adds a text span.
      const marker = dev ? `<!--plozz-copy:${encodeURIComponent(key).replaceAll('-', '%2D')}-->` : '';
      changes.push([start, end, `${leading}${marker}${text}${trailing}`]);
      if (inFaq && edited !== undefined) {
        node.value = node.value.replace(node.value.trim(), () => edited);
        faqEdited = true;
      }
    }
    for (const child of node.childNodes ?? []) walk(child, scope, region, inFaq);
  }
  walk(root, page, '');
  if (faqEdited) {
    const textOf = node => node.value ?? (node.childNodes ?? []).map(textOf).join('');
    for (const script of schemas) {
      const text = script.childNodes[0];
      const data = JSON.parse(text.value);
      if (data['@type'] !== 'FAQPage') continue;
      for (const [i, row] of faqRows.entries()) {
        const q = data.mainEntity[i];
        q.name = normalize(textOf(row.childNodes.find(node => node.tagName === 'summary')));
        q.acceptedAnswer.text = normalize(textOf(row.childNodes.find(node => node.tagName === 'p')));
      }
      const { startOffset, endOffset } = text.sourceCodeLocation;
      changes.push([startOffset, endOffset, JSON.stringify(data).replaceAll('<', '\\u003c')]);
    }
  }
  const parts = [];
  let cursor = 0;
  for (const [start, end, text] of changes.sort((a, b) => a[0] - b[0])) {
    parts.push(html.slice(cursor, start), text);
    cursor = end;
  }
  return parts.join('') + html.slice(cursor);
}
