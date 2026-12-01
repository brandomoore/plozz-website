import '../src/data/home-copy.json';
import '../src/data/site-copy.json';

const editing = new URLSearchParams(location.search).has('edit') && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
// Update previews without reloading the editor or resetting its selection and undo history.
if (import.meta.hot) import.meta.hot.accept('../src/data/home-copy.json', (updated) => {
  if (!editing && updated) {
    for (const el of document.querySelectorAll('[data-home-copy]:not([data-home-copy^="site:"])')) {
      el.textContent = updated.default[el.dataset.homeCopy];
      if (el.hasAttribute('data-copy-optional')) el.hidden = !el.textContent;
    }
  }
});
if (import.meta.hot) import.meta.hot.accept('../src/data/site-copy.json', () => {
  if (!editing) location.reload();
});

if (editing) {
  await import('./home-copy-editor.css');
  enableEditor();
}

function enableEditor() {
  const comments = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
  while (comments.nextNode()) {
    const marker = comments.currentNode;
    if (!marker.data.startsWith('plozz-copy:')) continue;
    const node = marker.nextSibling;
    if (node?.nodeType !== Node.TEXT_NODE) continue;
    const el = document.createElement('span');
    el.dataset.homeCopy = decodeURIComponent(marker.data.slice('plozz-copy:'.length));
    const text = node.data.trimEnd();
    el.textContent = text.replace(/[ \t\r\n\f]+/g, ' ');
    node.before(el);
    node.data = node.data.slice(text.length);
  }
  const fields = [...document.querySelectorAll('[data-home-copy]')];
  const page = location.pathname.replace(/\/$/, '') || '/';
  const storageKey = page === '/' ? 'plozz:homepage-copy-draft' : `plozz:copy-draft:${page}`;
  const originals = new Map(fields.map(el => [el.dataset.homeCopy, el.textContent]));
  const edits = new Map(JSON.parse(sessionStorage.getItem(storageKey) || '[]').map(edit => [edit.key, edit]));
  const toolbar = document.createElement('aside');
  toolbar.className = 'copy-tools';
  toolbar.setAttribute('aria-label', 'Local copy editor');
  toolbar.innerHTML = `<select aria-label="Page to edit"></select><span role="status"></span><button type="button" class="retry" hidden>Retry</button><button type="button" class="discard" hidden>Discard draft</button><a target="_blank" rel="noopener">Preview ↗</a>`;
  document.body.append(toolbar);
  const status = toolbar.querySelector('[role=status]');
  const retry = toolbar.querySelector('.retry');
  const discard = toolbar.querySelector('.discard');
  const preview = new URL(location.href);
  preview.searchParams.delete('edit');
  toolbar.querySelector('a').href = preview.href;
  const pages = toolbar.querySelector('select');
  const routes = JSON.parse(document.querySelector('[data-edit-pages]').dataset.editPages);
  for (const slug of ['index', ...routes.filter(slug => slug !== 'index')]) {
    const path = slug === 'index' ? '/' : `/${slug}`;
    const name = slug === 'index' ? 'Home' : slug.replaceAll('-', ' ').replace(/^./, c => c.toUpperCase());
    pages.add(new Option(name, path, false, page === path));
  }
  pages.onchange = () => {
    const path = pages.value;
    pages.value = page;
    nextPage = `${path}?edit`;
    schedule();
  };
  let timer;
  let sending;
  let nextPage;
  let composing = false;
  const refresh = (message, failed = false) => {
    sessionStorage.setItem(storageKey, JSON.stringify([...edits.values()]));
    retry.hidden = discard.hidden = !failed;
    if (status.textContent !== message) status.textContent = message;
  };
  function schedule() {
    clearTimeout(timer);
    timer = undefined;
    refresh(edits.size || sending ? 'Saving…' : 'Saved locally.');
    if (sending || composing) return;
    if (edits.size) timer = setTimeout(flush, nextPage ? 0 : 650);
    else if (nextPage) location.assign(nextPage);
  }
  function flushPending() {
    if (timer !== undefined) flush();
  }
  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (sending || composing || !edits.size) return;
    const site = edits.keys().next().value.startsWith('site:');
    sending = [...edits.values()].filter(edit => edit.key.startsWith('site:') === site);
    refresh('Saving…');
    let error;
    try {
      const response = await fetch(site ? '/__site-copy' : '/__home-copy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sending),
      });
      if (!response.ok) {
        error = response.status < 500 ? await response.text() : 'Could not write your changes. Check the dev server.';
        error ||= 'Could not save your draft. Try again.';
      } else {
        for (const { key, value } of sending) {
          originals.set(key, value);
          const pending = edits.get(key);
          if (pending?.value === value) {
            edits.delete(key);
            if (value === '') {
              for (const el of fields) {
                if (el.dataset.homeCopy === key && el.hasAttribute('data-copy-optional') && !el.textContent.trim()) el.remove();
              }
            }
          } else if (pending) pending.before = value;
        }
      }
    } catch {
      error = 'Could not reach the dev server. Your draft is still here.';
    }
    const sameDraft = sending.every(edit => edits.get(edit.key)?.value === edit.value);
    sending = null;
    if (error && sameDraft) { nextPage = undefined; refresh(error, true); }
    else schedule();
  }
  for (const [key, restored] of edits) {
    if (restored.value === originals.get(key)) edits.delete(key);
  }
  for (const el of fields) {
    const key = el.dataset.homeCopy;
    const restored = edits.get(key);
    if (restored) el.textContent = restored.value;
    const optional = el.hasAttribute('data-copy-optional');
    if (optional) {
      if (!restored && !el.textContent.trim()) {
        el.remove();
        continue;
      }
      el.hidden = false;
      el.title = 'Clear to remove.';
    }
    el.closest('a')?.removeAttribute('href');
    const faqRow = el.closest('.faq-list summary')?.closest('details');
    if (faqRow) {
      faqRow.open = true;
      el.addEventListener('focus', () => { faqRow.open = true; });
    }
    if (el.closest('a, summary, label, button')) el.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
    });
    el.contentEditable = 'plaintext-only';
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-label', `Edit ${key.startsWith('site:') ? (el.dataset.copyOptional || originals.get(key)).slice(0, 64) : key.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
    el.addEventListener('compositionstart', () => { composing = true; });
    el.addEventListener('compositionend', () => { composing = false; schedule(); });
    el.addEventListener('blur', flushPending);
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if (event.metaKey || event.ctrlKey) flush();
      }
    });
    el.addEventListener('input', () => {
      const before = edits.get(key)?.before ?? originals.get(key);
      const value = el.textContent.trim();
      for (const other of fields) if (other !== el && other.dataset.homeCopy === key) other.textContent = value;
      if (value === originals.get(key) && !sending?.some(edit => edit.key === key)) edits.delete(key);
      else edits.set(key, { key, before, value });
      schedule();
    });
  }
  discard.onclick = () => {
    edits.clear();
    sessionStorage.removeItem(storageKey);
    location.reload();
  };
  retry.onclick = flush;
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPending(); });
  window.addEventListener('beforeunload', event => {
    if (edits.size) { event.preventDefault(); event.returnValue = true; }
  });
  if (edits.size) schedule();
  else refresh('Edits save automatically.');
}
