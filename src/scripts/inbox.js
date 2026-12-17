import { REPOSITORY, SEVERITIES } from '../../shared/roadmap.mjs';
import { groups, ranked, move, priorities, copilotLink, issuePrompt } from '../../shared/bug-queue.mjs';

const $ = id => document.getElementById(id);
const api = '/api/roadmap/editor/';
const narrow = matchMedia('(max-width: 820px)');
const names = { blocking: 'Blocking', major: 'Major', normal: 'Normal', unassessed: 'Unassessed' };
const entries = new Map();
const seen = {};
let view = 'focus', selected, csrf, revision, order = [], complete = false, loading = false;
let epoch = 0, reading = 0, newest = '', drag, undo, saving = false, signedOut = false;
let explicit = false, selectedReason, lastRender, lastSummary, searchTimer;
const pending = [];

function node(tag, text, style) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (style) el.className = style;
  return el;
}

function link(label, href, style) {
  const el = node('a', label, style);
  el.href = href;
  if (el.protocol === 'https:') el.target = '_blank';
  el.rel = 'noopener noreferrer';
  return el;
}

function icon(source) {
  return $('inbox-icons').content.querySelector(`[data-source="${source}"]`).cloneNode(true);
}

function iconAction(action, name, source) {
  action.classList.add('icon-action');
  action.setAttribute('aria-label', name);
  action.dataset.tip = name;
  action.append(icon(source));
  return action;
}

function error(message) {
  $('error').textContent = message;
  $('error').hidden = !message;
}

function signOut() {
  signedOut = true;
  epoch++;
  reading++;
  entries.clear();
  $('content').hidden = $('logout').hidden = $('undo').hidden = $('refresh').hidden = true;
  $('login').hidden = false;
  $('status').textContent = 'Maintainer access';
  $('list').replaceChildren();
  $('summary').replaceChildren();
  $('messages').replaceChildren();
}

async function request(path, method = 'GET', body, headers = {}) {
  const response = await fetch(api + path, {
    method, cache: 'no-store', signal: AbortSignal.timeout(22000),
    headers: method === 'GET' ? headers : { 'Content-Type': 'application/json', 'X-Roadmap-CSRF': csrf },
    body: body && JSON.stringify(body),
  });
  if (response.status === 401 || (response.status === 403 && method === 'GET')) {
    signOut();
    throw new Error('Sign in to view feedback.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Could not update the inbox. Refresh to retry.');
  return data;
}

const bugs = () => ranked([...entries.values()].filter(item => item.bug), order);
const dates = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const timestamp = at => dates.format(new Date(at));
const day = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const unread = item => item.latest && item.latest.author !== 'brandomoore' && item.latest.at > (seen[item.number] || '');

function rows() {
  const all = [...entries.values()];
  if (view === 'bugs') return bugs();
  if (view === 'all') return all.filter(item => item.latest).sort((a, b) => b.latest.at.localeCompare(a.latest.at));
  return priorities([...bugs(), ...all.filter(item => !item.bug)], seen, Date.now(), selectedReason);
}

function label(item) {
  const badge = node('span', item.conflict ? 'Label conflict' : names[item.severity], 'level');
  badge.dataset.level = item.severity;
  return badge;
}

function render() {
  if (signedOut) return;
  const active = document.activeElement?.id;
  const list = $('list');
  const fragment = document.createDocumentFragment();
  const query = $('search').value.trim().toLowerCase().split(/\s+/);
  const all = rows();
  const filtered = all.filter(item => {
    const text = `#${item.number} ${item.title} ${item.latest?.text} ${item.latest?.source} ${item.kind} ${item.triage}`.toLowerCase();
    return query.every(word => /^#\d+$/.test(word) ? Number(word.slice(1)) === item.number : text.includes(word));
  });
  $('undo').hidden = !undo;
  const key = JSON.stringify([view, selected, complete, query, filtered.map(item =>
    [item.number, item.updated, item.reason, item.severity, item.severity_override, !!unread(item)])]);
  if (key === lastRender) return;
  lastRender = key;
  if (view === 'bugs') {
    fragment.append(node('p', 'Order is private. Moving between groups changes GitHub severity.', 'hint'));
  }
  let section, groupIndex = 0;
  const showGroups = through => {
    while (groupIndex <= through) {
      const group = groups[groupIndex++];
      const title = node('h2', names[group], 'group');
      title.dataset.group = group;
      fragment.append(title);
    }
  };
  const positions = new Map();
  const counts = {};
  for (const item of all) {
    counts[item.severity] = (counts[item.severity] || 0) + 1;
    positions.set(item.number, counts[item.severity]);
  }
  for (const item of filtered) {
    const heading = view === 'bugs' ? names[item.severity] : item.reason;
    if (view === 'bugs' && !query[0]) showGroups(groups.indexOf(item.severity));
    else if (heading && heading !== section) {
      section = heading;
      const title = node('h2', heading, 'group');
      if (view === 'bugs') title.dataset.group = item.severity;
      fragment.append(title);
    }
    const row = node('div', '', 'entry');
    row.dataset.number = item.number;
    if (view === 'bugs') {
      const handle = node('span', String(positions.get(item.number)).padStart(2, '0'), 'grip');
      handle.title = 'Drag to rank';
      if (complete && !item.conflict) handle.onpointerdown = event => startDrag(event, item, row);
      row.append(handle);
    }
    const button = node('button', '', 'subject');
    button.id = `issue-${item.number}`;
    button.onclick = () => open(item.number, false, item.reason);
    if (selected === item.number) button.setAttribute('aria-current', 'true');
    const source = item.latest?.source || 'GitHub';
    const origin = node('span', '', 'origin');
    origin.title = source;
    origin.append(icon(source), node('span', `${source} #${item.number}`, 'sr-only'));
    if (unread(item)) origin.append(node('span', 'Unread', 'unread'));
    button.append(origin, node('strong', item.title));
    const meta = node('span', '', 'meta');
    if (item.conflict || (item.bug && view !== 'bugs')) meta.append(label(item));
    else if (!item.bug) meta.append(node('span', item.state === 'closed' ? 'Closed' : item.kind));
    if (item.latest) {
      const date = new Date(item.latest.at);
      const time = node('time', (date.toDateString() === new Date().toDateString() ? clock : day).format(date));
      time.dateTime = item.latest.at;
      time.title = timestamp(item.latest.at);
      meta.append(time);
    }
    button.append(meta);
    row.append(button);
    fragment.append(row);
  }
  if (view === 'bugs' && !query[0] && filtered.length) showGroups(groups.length - 1);
  if (!filtered.length) fragment.append(node('p', !complete ? 'Loading…' : query[0] ? 'No matches in this view.'
    : view === 'focus' ? 'Nothing needs attention. See Latest for all feedback.' : 'No conversations.', 'hint'));
  list.replaceChildren(fragment);
  if (active?.startsWith('issue-')) ($(active) || list).focus({ preventScroll: true });
}

function choice(name, options, value, change) {
  const select = node('select');
  select.setAttribute('aria-label', name);
  for (const [key, title] of options) select.add(new Option(title, key));
  select.value = value;
  select.disabled = !complete;
  select.onchange = () => change(select.value);
  return select;
}

function summary() {
  const item = entries.get(selected);
  $('reader').hidden = !item;
  if (!item) {
    lastSummary = null;
    $('content').classList.remove('reading');
    return;
  }
  const key = JSON.stringify([item, view, complete, bugs().map(other => [other.number, other.severity])]);
  if (key === lastSummary) return;
  lastSummary = key;
  const focused = [...$('summary').querySelectorAll('select')].indexOf(document.activeElement);
  const header = node('div', '', 'choices');
  const url = `https://github.com/${REPOSITORY}/issues/${item.number}`;
  header.append(node('span', `#${item.number}`, 'number'));
  if (item.state === 'closed') header.append(node('span', 'Closed'));
  else if (item.triage) header.append(node('span', item.triage));
  const sources = node('div', '', 'source-links');
  if (item.latest?.source === 'Discord') sources.append(iconAction(link('', item.latest.url), 'Open in Discord', 'Discord'));
  sources.append(iconAction(link('', url), 'Open in GitHub', 'GitHub'));
  header.append(sources);
  const title = node('h2', item.title);
  title.id = 'subject';
  const actions = node('div', '', 'choices');
  const copy = node('button', 'Copy prompt', 'start');
  copy.setAttribute('aria-live', 'polite');
  let reset;
  copy.onclick = async () => {
    const prompt = issuePrompt(item);
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(prompt);
      copy.textContent = 'Copied';
      reset = setTimeout(() => { copy.textContent = 'Copy prompt'; }, 1800);
    } catch {
      copy.textContent = 'Copy prompt';
      if (copy.isConnected) window.prompt('Clipboard unavailable. Copy this prompt manually:', prompt);
    }
  };
  actions.append(copy, link('Open in Copilot', copilotLink(item.number)));
  const controls = node('div', '', 'choices editor');
  if (item.bug && !item.conflict) {
    controls.id = 'rank-editor';
    if (view !== 'bugs') {
      const toggle = iconAction(node('button'), 'Severity and rank', 'rank');
      toggle.id = 'rank-toggle';
      toggle.setAttribute('aria-controls', controls.id);
      controls.hidden = $('subject')?.dataset.issue !== String(item.number) || $('rank-toggle')?.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(!controls.hidden));
      toggle.onclick = () => {
        controls.hidden = !controls.hidden;
        toggle.setAttribute('aria-expanded', String(!controls.hidden));
      };
      actions.append(toggle);
    }
    const siblings = bugs().filter(other => other.severity === item.severity);
    const others = siblings.filter(other => other.number !== item.number);
    controls.append(choice('GitHub severity', [
      ['', `Auto · ${names[item.automatic]}`], ...SEVERITIES.map(key => [key, names[key]]),
    ], item.severity_override || '', value => change(item, value || null,
      (value || item.automatic) === item.severity ? siblings[siblings.indexOf(item) + 1]?.number : null)));
    controls.append(choice(`Rank in ${names[item.severity]}`, siblings.map((_, i) => [i, `Rank ${i + 1}`]),
      siblings.indexOf(item), index => change(item, item.severity_override, others[index]?.number)));
  } else if (item.conflict) actions.append(label(item));
  title.dataset.issue = item.number;
  $('summary').replaceChildren(header, title, actions);
  if (controls.childElementCount) $('summary').append(controls);
  if (focused >= 0) controls.querySelectorAll('select')[focused]?.focus({ preventScroll: true });
}

function investigation(brief, latest) {
  const panel = node('section', '', 'brief');
  const meta = node('div', '', 'meta');
  const stale = Date.parse(latest?.at) > Date.parse(brief.at);
  meta.append(link('Automated assessment ↗', brief.url), node('time', timestamp(brief.at)));
  if (stale) panel.append(node('strong', 'Newer feedback since this assessment.'));
  const details = node('details');
  details.append(node('summary', 'Investigation'), meta);
  panel.append(node('h3', 'Next step'), node('p', brief.next), details);
  for (const [label, value] of [['Possible cause', brief.hypothesis], ['Approach', brief.change],
    ['Check', brief.check], ['Impact', brief.impact]]) {
    if (!value) continue;
    const line = node('p');
    line.append(node('strong', `${label} `), value);
    details.append(line);
  }
  details.append(link(`Checked ${brief.sha.slice(0, 8)} ↗`, `https://github.com/${REPOSITORY}/commit/${brief.sha}`));
  return panel;
}

async function open(number, auto = false, reason) {
  if (!auto) {
    explicit = true;
    selectedReason = reason ? { number, reason } : null;
  }
  const same = selected === number;
  selected = number;
  const item = entries.get(number);
  const ticket = ++reading;
  if (!auto) $('content').classList.add('reading');
  render();
  summary();
  const box = $('messages');
  if (!same || !auto) {
    box.replaceChildren(node('p', 'Loading conversation…', 'hint'));
    $('reader').scrollTop = 0;
  }
  if (!auto && narrow.matches) $('back').focus();
  try {
    const { messages, brief } = await request(`inbox/${number}`);
    if (ticket !== reading) return;
    const posts = document.createDocumentFragment();
    if (brief) posts.append(investigation(brief, messages[0]));
    for (const message of messages) {
      const post = node('article');
      const meta = node('div', '', 'meta');
      const author = link(message.author, message.url);
      if (message.author) author.prepend(icon(message.source));
      else iconAction(author, `Open ${message.source} message`, message.source);
      meta.append(author, node('time', timestamp(message.at)));
      post.append(meta, node('p', message.text.replace(/^### /gm, '').replace(/\n{3,}/g, '\n\n') || 'No message text.'));
      posts.append(post);
    }
    box.replaceChildren(posts);
    if (!messages.length) box.append(node('p', 'No human replies yet.', 'hint'));
    if (!auto && unread(item)) {
      const { at } = await request('inbox/read', 'PUT', { number, at: item.latest.at });
      if (!seen[number] || seen[number] < at) seen[number] = at;
      if (!drag) render();
    }
  } catch (err) {
    if (ticket === reading) {
      if (box.querySelector('.hint')) box.replaceChildren(node('p', 'Select the conversation to retry.', 'hint'));
      error(err.message);
    }
  }
}

function change(item, override, before, reversing = false) {
  item = entries.get(item.number);
  if (!complete || !item?.bug || item.conflict) return;
  const current = bugs();
  const next = move(current, item.number, override, before);
  const ids = next.map(row => row.number);
  if (current.every((row, i) => row.number === ids[i]) && override === item.severity_override) return;
  const oldNext = current[current.indexOf(item) + 1];
  undo = reversing ? null : { number: item.number, override: item.severity_override, before: oldNext?.number };
  epoch++;
  pending.push({ item, override, ids, previous: order });
  order = ids;
  entries.set(item.number, next.find(row => row.number === item.number));
  render();
  summary();
  save();
}

async function save() {
  if (saving) return;
  saving = true;
  $('logout').disabled = true;
  $('status').textContent = 'Saving…';
  error('');
  try {
    while (pending.length) {
      const { item, override, ids } = pending[0];
      if (override !== item.severity_override) {
        const result = await request(`bugs/${item.number}`, 'PATCH', {
          expectedOverride: item.severity_override, expectedAutomatic: item.automatic, severityOverride: override,
        });
        if (result.automatic !== item.automatic) throw new Error('Triage changed while saving.');
      }
      const saved = await request('bugs/order', 'PUT', { order: ids, revision });
      revision = saved.revision;
      pending.shift();
    }
    $('status').textContent = 'Saved';
  } catch (err) {
    if (signedOut) return;
    order = pending[0].previous;
    for (const { item } of pending.reverse()) entries.set(item.number, item);
    pending.length = 0;
    undo = null;
    complete = false;
    render();
    summary();
    error(`${err.message} Some changes may not have saved. Check the refreshed queue.`);
  } finally {
    saving = false;
    $('logout').disabled = false;
    if (!complete && !signedOut) refresh(true);
  }
}

function startDrag(event, item, row) {
  if (!event.isPrimary || event.button !== 0) return;
  const grip = event.currentTarget;
  grip.setPointerCapture(event.pointerId);
  drag = { item };
  let marker, frame, y = event.clientY;
  const list = $('list');
  function mark() {
    const rect = list.getBoundingClientRect();
    if (y < rect.top + 32 || y > rect.bottom - 32) list.scrollTop += y < rect.top + 32 ? -10 : 10;
    const target = document.elementFromPoint(x, y)?.closest('[data-number],[data-group]');
    marker?.classList.remove('above', 'below');
    marker = null;
    if (target && list.contains(target) && target !== row) {
      const hit = entries.get(Number(target.dataset.number));
      const group = hit?.severity || target.dataset.group;
      if (group !== 'unassessed' || item.automatic === 'unassessed') {
        const below = !hit || y > target.getBoundingClientRect().top + target.offsetHeight / 2;
        marker = target;
        target.classList.add(below ? 'below' : 'above');
        drag.override = item.severity === group ? item.severity_override : group === 'unassessed' ? null : group;
        const siblings = bugs().filter(other => other.number !== item.number && other.severity === group);
        drag.before = siblings[hit ? siblings.indexOf(hit) + Number(below) : 0]?.number;
      }
    }
    frame = requestAnimationFrame(mark);
  }
  let x = event.clientX;
  grip.onpointermove = moveEvent => {
    x = moveEvent.clientX;
    y = moveEvent.clientY;
    if (!frame && Math.abs(y - event.clientY) > 5) {
      row.classList.add('dragging');
      mark();
    }
  };
  grip.onpointerup = grip.onlostpointercapture = grip.onpointercancel = end => {
    cancelAnimationFrame(frame);
    if (frame && end.type === 'pointerup') {
      x = end.clientX;
      y = end.clientY;
      mark();
      cancelAnimationFrame(frame);
    }
    row.classList.remove('dragging');
    marker?.classList.remove('above', 'below');
    grip.onpointermove = grip.onpointerup = grip.onlostpointercapture = grip.onpointercancel = null;
    const target = drag;
    drag = null;
    if (marker && end.type === 'pointerup') change(item, target.override, target.before);
  };
}

async function refresh(full = false) {
  if (loading || saving || drag || signedOut || document.hidden) return;
  loading = true;
  const start = epoch;
  const initial = full || !complete;
  const incoming = new Map();
  let cursor, state;
  try {
    do {
      const headers = {};
      if (cursor) headers['X-Inbox-Cursor'] = cursor;
      if (!initial) headers['X-Inbox-Updates'] = '1';
      const page = await request('inbox', 'GET', null, headers);
      if (start !== epoch || drag) return;
      if (!cursor) {
        state = page;
        csrf = state.csrf;
      }
      for (const item of page.items) incoming.set(item.number, item);
      cursor = page.cursor;
      if (!initial && page.oldest < newest) break;
      if (!complete && cursor && !entries.size) {
        for (const [id, item] of incoming) entries.set(id, item);
        $('content').hidden = $('logout').hidden = false;
        $('status').textContent = 'Loading history…';
        render();
      }
    } while (cursor);
    const previous = entries.get(selected);
    if (revision !== state.revision) undo = null;
    revision = state.revision;
    order = state.order;
    for (const [id, at] of Object.entries(state.seen)) if (!seen[id] || seen[id] < at) seen[id] = at;
    if (state.newest) newest = state.newest;
    if (undo && incoming.has(undo.number)) {
      const current = entries.get(undo.number), next = incoming.get(undo.number);
      if (!next.bug || current?.automatic !== next.automatic || current?.severity_override !== next.severity_override) undo = null;
    }
    if (initial) entries.clear();
    for (const [id, item] of incoming) {
      entries.set(id, item);
      if (item.updated > newest) newest = item.updated;
    }
    complete = true;
    $('content').hidden = $('logout').hidden = false;
    $('status').textContent = '';
    $('refresh').dataset.tip = 'Refresh · Updated ' + clock.format(new Date());
    render();
    if (!entries.has(selected) || !$(`issue-${selected}`)) selectVisible();
    else if (previous?.updated !== entries.get(selected)?.updated || full) open(selected, true);
    else summary();
  } catch (err) {
    if (!signedOut) {
      $('status').textContent = 'Refresh failed';
      error(err.message);
    }
  } finally {
    loading = false;
    if (!complete && start !== epoch && !signedOut) refresh(true);
  }
}

function selectVisible() {
  const first = $('list').querySelector('[data-number]');
  if (first && !narrow.matches) open(Number(first.dataset.number), true);
  else {
    selected = null;
    reading++;
    summary();
  }
}

function filter() {
  selectedReason = null;
  explicit = false;
  $('list').scrollTop = 0;
  render();
  clearTimeout(searchTimer);
  if (!$(`issue-${selected}`)) {
    selected = null;
    reading++;
    summary();
    searchTimer = setTimeout(() => { if (!explicit) selectVisible(); }, 180);
  } else summary();
}

$('views').onclick = event => {
  if (!event.target.dataset.view) return;
  view = event.target.dataset.view;
  for (const tab of $('views').children) tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
  filter();
};
$('search').oninput = filter;
narrow.addEventListener('change', () => { if (!narrow.matches && !selected) selectVisible(); });
$('back').onclick = () => {
  $('content').classList.remove('reading');
  ($(`issue-${selected}`) || $('list')).focus();
};
$('undo').onclick = () => {
  if (undo && entries.get(undo.number)?.bug) change(entries.get(undo.number), undo.override, undo.before, true);
};
$('refresh').onclick = () => { error(''); refresh(true); };
$('logout').onclick = async () => {
  try { await request('logout', 'POST'); signOut(); }
  catch (err) { error(err.message); }
};
window.addEventListener('beforeunload', event => { if (saving) { event.preventDefault(); event.returnValue = true; } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
setInterval(() => refresh(), 15000);
refresh();
