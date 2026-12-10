import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { extname, resolve, sep } from 'node:path';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const previewId = createHash('sha256').update(root).digest('hex');
const indexFile = resolve(root, 'index.html');
await readFile(indexFile);
const types = {
  '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};
const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  res.setHeader('X-Caveira-Preview', previewId);
  const pathname = (req.url ?? '/').split('?')[0];
  if (!pathname.startsWith('/assets/') && !pathname.startsWith('/images/') && !pathname.startsWith('/VIDEOS/')) {
    try {
      const index = req.method === 'HEAD' ? undefined : await readFile(indexFile);
      res.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' }).end(index);
    } catch {
      res.writeHead(503).end('A versão do site está sendo atualizada.');
    }
    return;
  }
  try {
    const file = resolve(root, '.' + decodeURIComponent(pathname));
    if (!file.startsWith(resolve(root) + sep)) {
      res.writeHead(404).end();
      return;
    }
    if (extname(file).toLowerCase() === '.mp4') {
      const { size } = await stat(file);
      const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' };
      let start = 0;
      let end = size - 1;
      if (req.headers.range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (match && (match[1] || match[2])) {
          start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
          end = match[1] && match[2] ? Math.min(end, Number(match[2])) : end;
        } else {
          start = size;
        }
        if (start > end || start >= size) {
          res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + size }).end();
          return;
        }
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
      }
      res.writeHead(req.headers.range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD' || size === 0) {
        res.end();
      } else {
        const stream = createReadStream(file, { start, end });
        res.on('close', () => stream.destroy());
        stream.on('error', () => res.destroy());
        stream.pipe(res);
      }
      return;
    }
    const contents = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : contents);
  } catch {
    res.writeHead(404).end();
  }
});

function showPreview(url) {
  console.log('Caveira Pronta Resposta · ' + url);
  if (!process.argv.includes('--abrir') || process.platform !== 'win32') return;
  const open = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true });
  open.on('error', () => console.log('Abra o endereço acima no navegador.'));
}

// A stable origin lets the visitor reopen their saved proposal on the next visit.
let port = 4173;
server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  const url = 'http://127.0.0.1:' + port + '/';
  try {
    const response = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(800) });
    if (response.headers.get('X-Caveira-Preview') === previewId) {
      showPreview(url);
      return;
    }
  } catch {
    // Another application may be using the port without serving HTTP.
  }
  if (port >= 4193) throw new Error('As portas de prévia local estão ocupadas.');
  server.listen(++port, '127.0.0.1');
});
server.on('listening', () => {
  showPreview('http://127.0.0.1:' + port + '/');
  console.log('Mantenha esta janela aberta enquanto visita o site. Use Ctrl+C para encerrar.');
});
server.listen(port, '127.0.0.1');
