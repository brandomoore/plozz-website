import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const reply = (status, message) => new Response(message, { status, headers: { 'Cache-Control': 'no-store' } });

export async function saveCopy(request, address, file, defaults, optionalFields) {
  const origin = URL.parse(request.headers.get('origin') ?? '');
  if (!origin || origin.origin !== new URL(request.url).origin || origin.protocol !== 'http:' ||
      !localHosts.has(origin.hostname) || !loopback.has(address) || request.headers.get('content-type') !== 'application/json') {
    return reply(403, 'Open the editor on localhost to save changes.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > 128_000) return reply(413, 'Copy changes are too large.');
    chunks.push(chunk);
  }
  let edits;
  try { edits = JSON.parse(Buffer.concat(chunks).toString()); }
  catch { return reply(400, 'Invalid copy changes.'); }
  if (!Array.isArray(edits) || !edits.length) return reply(400, 'No changes to save.');

  // No awaits between compare and rename: overlapping tabs cannot lose an update.
  const copy = JSON.parse(readFileSync(file, 'utf8'));
  for (const edit of edits) {
    if (!edit || typeof edit.key !== 'string' || !(defaults ? defaults.has(edit.key) : Object.hasOwn(copy, edit.key)) ||
        typeof edit.value !== 'string' || edit.value.length > 2000) {
      return reply(400, 'Use an editable text field with at most 2,000 characters.');
    }
    const current = copy[edit.key] ?? defaults?.get(edit.key);
    const value = edit.value.trim();
    if (!value && !optionalFields?.has(edit.key)) return reply(400, 'This field needs text. Type a label or undo the deletion.');
    if (current !== edit.before && current !== value) {
      return reply(409, 'This text changed on disk. Copy your wording, then discard your draft and reload.');
    }
    if (defaults?.get(edit.key) === value) delete copy[edit.key];
    else copy[edit.key] = value;
  }
  const temporary = new URL(`${file.href}.tmp`);
  writeFileSync(temporary, `${JSON.stringify(copy, null, 2)}\n`);
  renameSync(temporary, file);
  return reply(200, 'Saved locally.');
}
