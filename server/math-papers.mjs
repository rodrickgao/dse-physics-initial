import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { root } from './catalog.mjs';

const route = '/math/past-papers';
const directory = resolve(root, 'server-data/math-papers');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.pdf': 'application/pdf',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
};

export function createMathPapersHandler(api) {
  const files = new Map();
  if (existsSync(directory)) {
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      const type = types[extname(entry.name)];
      if (!entry.isFile() || !type) continue;
      const file = join(entry.parentPath, entry.name);
      files.set(file.slice(directory.length + 1).replaceAll('\\', '/'), { file, type });
    }
  }

  return (req, res, path) => {
    if (path !== route && !path.startsWith(route + '/')) return false;
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const name = path.slice(route.length + 1) || 'index.html';
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    } else if (!api.hasStudentSession(req)) {
      if (name === 'index.html') res.writeHead(302, { Location: '/#home' }).end();
      else res.writeHead(401).end();
    } else if (path === route) {
      const search = new URL(req.url, 'http://localhost').search;
      res.writeHead(308, { Location: route + '/' + search }).end();
    } else if (!files.has(name)) {
      res.writeHead(404).end();
    } else {
      const { file, type } = files.get(name);
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': statSync(file).size });
      if (req.method === 'HEAD') res.end();
      else createReadStream(file).on('error', () => res.destroy()).pipe(res);
    }
    return true;
  };
}
