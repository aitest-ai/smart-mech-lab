// 本機開發：提供 public/ 靜態檔（照 vercel.json 的轉址），/api/* 轉給 wrangler dev
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
const ROOT = new URL('../public/', import.meta.url).pathname;
const PORT = +process.argv[2] || 8620, API = process.env.API || 'http://127.0.0.1:8787';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.hex': 'text/plain', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary' };
const rewrite = p => {
  if (/^\/(chunks|static|libraries)\//.test(p)) return '/editor' + p;
  if (p === '/extension-worker.js') return '/editor/extension-worker.js';
  if (/^\/[0-9a-f]{32}\.hex$/.test(p)) return '/editor' + p;
  if (p === '/') return '/index.html';
  if (p === '/teacher') return '/teacher.html';
  return p;
};
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    try {
      const r = await fetch(API + u.pathname + u.search, { method: req.method, headers: { 'content-type': 'application/json', authorization: req.headers.authorization || '' }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined });
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/json' }); res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: 'API 沒有啟動：' + e.message })); }
    return;
  }
  const f = join(ROOT, decodeURIComponent(rewrite(u.pathname)));
  try { const s = await stat(f); if (!s.isFile()) throw 0; res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
  catch { res.writeHead(404); res.end('not found'); }
}).listen(PORT, () => console.log('dev on', PORT));
