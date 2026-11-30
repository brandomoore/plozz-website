if (new URLSearchParams(location.search).has('edit') && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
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
  toolbar.innerHTML = `<span role="status"></span><button type="button" class="discard">Discard</button><button type="button" class="save">Save copy</button><a target="_blank" rel="noopener">Preview ↗</a>`;
  document.body.append(toolbar);
  const status = toolbar.querySelector('[role=status]');
  const save = toolbar.querySelector('.save');
  const discard = toolbar.querySelector('.discard');
  toolbar.querySelector('a').href = '/' + location.hash;
  const refresh = (message) => {
    sessionStorage.setItem(storageKey, JSON.stringify([...edits.values()]));
    save.disabled = discard.disabled = !edits.size;
    status.textContent = message || (edits.size ? `${edits.size} unsaved` : 'Click text to edit');
  };
  for (const el of fields) {
    const key = el.dataset.homeCopy;
    const restored = edits.get(key);
    if (restored?.value === el.textContent) edits.delete(key);
    else if (restored) el.textContent = restored.value;
    el.closest('a')?.removeAttribute('href');
    el.contentEditable = 'plaintext-only';
    el.setAttribute('role', 'textbox');
    el.setAttribute('aria-label', `Edit ${key.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        if ((event.metaKey || event.ctrlKey) && !save.disabled) save.click();
      }
    });
    el.addEventListener('input', () => {
      const before = edits.get(key)?.before ?? originals.get(key);
      const value = el.textContent.trim();
      if (value === originals.get(key)) edits.delete(key);
      else edits.set(key, { key, before, value });
      refresh();
    });
  }
  discard.onclick = () => {
    edits.clear();
    refresh();
    location.reload();
  };
  save.onclick = async () => {
    save.disabled = discard.disabled = true;
    const payload = [...edits.values()];
    try {
      const response = await fetch('/__home-copy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const message = await response.text();
      if (response.ok) {
        for (const { key, value } of payload) {
          originals.set(key, value);
          if (edits.get(key)?.value === value) edits.delete(key);
          else if (edits.has(key)) edits.get(key).before = value;
        }
      }
      refresh(message);
    } catch { refresh('Could not reach the dev server. Your draft is still here.'); }
  };
  refresh();
}
