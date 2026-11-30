import '../src/data/home-copy.json';

const editing = new URLSearchParams(location.search).has('edit') && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
// Update previews without reloading the editor or resetting its selection and undo history.
if (import.meta.hot) import.meta.hot.accept('../src/data/home-copy.json', (updated) => {
  if (!editing && updated) {
    for (const el of document.querySelectorAll('[data-home-copy]')) el.textContent = updated.default[el.dataset.homeCopy];
  }
});

if (editing) {
  await import('./home-copy-editor.css');
  enableEditor();
}

function enableEditor() {
  const fields = [...document.querySelectorAll('[data-home-copy]')];
  const storageKey = 'plozz:homepage-copy-draft';
  const originals = new Map(fields.map(el => [el.dataset.homeCopy, el.textContent]));
  const edits = new Map(JSON.parse(sessionStorage.getItem(storageKey) || '[]').map(edit => [edit.key, edit]));
  const toolbar = document.createElement('aside');
  toolbar.className = 'copy-tools';
  toolbar.setAttribute('aria-label', 'Local copy editor');
  toolbar.innerHTML = `<span role="status"></span><button type="button" class="retry" hidden>Retry</button><button type="button" class="discard" hidden>Discard draft</button><a target="_blank" rel="noopener">Preview ↗</a>`;
  document.body.append(toolbar);
  const status = toolbar.querySelector('[role=status]');
  const retry = toolbar.querySelector('.retry');
  const discard = toolbar.querySelector('.discard');
  toolbar.querySelector('a').href = '/' + location.hash;
  let timer;
  let sending;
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
    if (edits.size && !composing && !sending) timer = setTimeout(flush, 650);
  }
  function flushPending() {
    if (timer !== undefined) flush();
  }
  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (sending || composing || !edits.size) return;
    sending = [...edits.values()];
    refresh('Saving…');
    let error;
    try {
      const response = await fetch('/__home-copy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sending),
      });
      if (!response.ok) {
        error = await response.text() || 'Could not save your draft. Try again.';
      } else {
        for (const { key, value } of sending) {
          originals.set(key, value);
          const pending = edits.get(key);
          if (pending?.value === value) edits.delete(key);
          else if (pending) pending.before = value;
        }
      }
    } catch {
      error = 'Could not reach the dev server. Your draft is still here.';
    }
    const sameDraft = sending.length === edits.size && sending.every(edit => edits.get(edit.key)?.value === edit.value);
    sending = null;
    if (error && sameDraft) refresh(error, true);
    else schedule();
  }
  for (const el of fields) {
    const key = el.dataset.homeCopy;
    const restored = edits.get(key);
    if (restored?.value === el.textContent) edits.delete(key);
    else if (restored) el.textContent = restored.value;
    el.closest('a')?.removeAttribute('href');
    const faqRow = el.closest('#faq summary')?.closest('details');
    if (faqRow) {
      faqRow.open = true;
      el.addEventListener('focus', () => { faqRow.open = true; });
      el.addEventListener('click', event => event.preventDefault());
    }
    el.contentEditable = 'plaintext-only';
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-label', `Edit ${key.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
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
