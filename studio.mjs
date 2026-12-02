import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inside, newWorkspace, readReview, readWorkspace, writeReview } from './lib/workspace.mjs';
import { mediaPath } from './ui/format.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const demo = path.join(here, 'examples/fieldnotes');
const ui = new Set(['index.html', 'studio.css', 'studio.mjs', 'format.mjs']);
const mime = {
  html: 'text/html',
  css: 'text/css',
  mjs: 'text/javascript',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  md: 'text/plain',
  txt: 'text/plain',
};
const limit = 4 * 1024 * 1024;
export function serverFor(root) {
  return http.createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(body);
    };
    try {
      const host = '127.0.0.1:' + req.socket.localPort;
      if (req.headers.host !== host) return send(403, 'text/plain', 'Use the printed loopback URL.');
      const route = req.url.split('?')[0];
      if (route === '/api/workspace' && req.method === 'GET') {
        const workspace = readWorkspace(root);
        return send(
          200,
          'application/json',
          JSON.stringify({ workspace, ...readReview(root, workspace.id) }),
        );
      }
      if (route === '/api/review' && req.method === 'PUT') {
        if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
          return send(403, 'text/plain', 'Expected a local Studio request.');
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) return send(413, 'text/plain', 'Review exceeds 4 MiB.');
          chunks.push(chunk);
        }
        const { review, revision } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        return send(
          200,
          'application/json',
          JSON.stringify({ revision: writeReview(root, review, revision) }),
        );
      }
      if (req.method !== 'GET') return send(405, 'text/plain', 'Unsupported method.');
      const name = route === '/' ? 'index.html' : route.slice(1);
      let file;
      if (ui.has(name)) file = path.join(here, 'ui', name);
      else if (name.startsWith('files/')) {
        const rel = name.slice(6);
        if (mediaPath(rel, 'image') || mediaPath(rel, 'evidence')) file = inside(root, rel);
      }
      if (!file) return send(404, 'text/plain', 'File not found.');
      return send(200, mime[path.extname(name).slice(1).toLowerCase()], fs.readFileSync(file));
    } catch (error) {
      send(error.status || (error.code === 'ENOENT' ? 404 : 400), 'text/plain', error.message);
    }
  });
}
function main([command, directory, option, ...extra]) {
  if (extra.length) throw new Error('Too many arguments.');
  if (command === 'new' && directory) {
    newWorkspace(path.resolve(directory), option ?? path.basename(path.resolve(directory)));
    return console.log('Created ' + path.resolve(directory));
  }
  if (!['check', 'serve'].includes(command))
    throw new Error('Usage: node studio.mjs new DIR [TITLE] | check [DIR] | serve [DIR] [PORT]');
  const root = fs.realpathSync(directory ?? demo);
  const ws = readWorkspace(root);
  readReview(root, ws.id);
  if (command === 'check')
    return console.log(ws.title + ' · ' + ws.groups.length + ' groups · ' + ws.screens.length + ' screens');
  const port = Number(option ?? 0);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port.');
  const server = serverFor(root);
  server.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () =>
    console.log(ws.title + ' → http://127.0.0.1:' + server.address().port + '/'),
  );
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
