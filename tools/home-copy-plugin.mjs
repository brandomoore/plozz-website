import { readFileSync, renameSync, writeFileSync } from 'node:fs';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const source = new URL('../src/data/home-copy.json', import.meta.url);

/** @returns {import('vite').Plugin} */
export function homeCopyPlugin(file = source) {
  return {
    name: 'local-home-copy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__home-copy', async (req, res) => {
        function reply(status, message) {
          res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(message);
        }
        if (req.method !== 'POST') return reply(405, 'Use the local homepage editor.');
        const origin = URL.parse(req.headers.origin ?? '');
        if (!origin || origin.origin !== `http://${req.headers.host}` || !localHosts.has(origin.hostname) ||
            !loopback.has(req.socket.remoteAddress) || req.headers['content-type'] !== 'application/json') {
          return reply(403, 'Open the editor on localhost to save changes.');
        }
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 128_000) return reply(413, 'Copy changes are too large.');
            chunks.push(chunk);
          }
          let edits;
          try { edits = JSON.parse(Buffer.concat(chunks).toString()); }
          catch { return reply(400, 'Invalid copy changes.'); }
          if (!Array.isArray(edits) || !edits.length) return reply(400, 'No changes to save.');
          // Keep the compare-and-replace synchronous so two tabs cannot interleave saves.
          const copy = JSON.parse(readFileSync(file, 'utf8'));
          for (const edit of edits) {
            if (!edit || typeof edit.key !== 'string' || !Object.hasOwn(copy, edit.key) ||
                typeof edit.value !== 'string' || !edit.value.trim() || edit.value.length > 2000) {
              return reply(400, 'Each editable field needs 1–2,000 characters.');
            }
            if (copy[edit.key] !== edit.before && copy[edit.key] !== edit.value) {
              return reply(409, 'This text changed on disk. Copy your wording, then discard your draft and reload.');
            }
            copy[edit.key] = edit.value.trim();
          }
          const temporary = new URL(`${file.href}.tmp`);
          writeFileSync(temporary, `${JSON.stringify(copy, null, 2)}\n`);
          renameSync(temporary, file);
          return reply(200, 'Saved locally.');
        } catch (error) {
          server.config.logger.error(`Could not save homepage copy: ${error.message}`);
          return reply(500, 'Could not write homepage copy. Check the dev server.');
        }
      });
    },
  };
}
