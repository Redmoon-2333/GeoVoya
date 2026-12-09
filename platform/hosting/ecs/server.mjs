import { createServer } from 'node:http';
import { openAccountDatabase } from './accounts-sqlite.mjs';
import { realpath, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { isIP } from 'node:net';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(process.env.GEOVOYA_DIST || join(here, 'dist'));
const client = await realpath(join(dist, 'client'));
const { default: worker } = await import(pathToFileURL(join(dist, 'server', 'index.js')).href);
const { currentUser } = await import(pathToFileURL(join(dist, 'server', 'accounts.mjs')).href);
const { isLoginDocument, isPublicAsset, loginRequired } = await import(pathToFileURL(join(dist, 'server', 'course-access.mjs')).href);
const configuredOrigin = process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN) : null;
if (configuredOrigin && (!['http:', 'https:'].includes(configuredOrigin.protocol) ||
    configuredOrigin.origin !== process.env.PUBLIC_ORIGIN.replace(/\/$/, ''))) {
  throw new Error('PUBLIC_ORIGIN must be an HTTP(S) origin, including the public port if needed.');
}
const accountDb = process.env.ACCOUNT_DB_PATH ? openAccountDatabase(process.env.ACCOUNT_DB_PATH, dist) : undefined;
const workerEnv = {
  DB: accountDb,
  GEOVR_INTERNAL_TEST_ACCOUNT: process.env.GEOVR_INTERNAL_TEST_ACCOUNT,
  GEOVR_AI_API_KEY: process.env.GEOVR_AI_API_KEY,
  GEOVR_AI_MODEL: process.env.GEOVR_AI_MODEL
};
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.py': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.zip': 'application/zip'
};

function finish(res, status, message, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
  res.end(message);
}

async function findAsset(pathname) {
  let file = resolve(client, '.' + pathname);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      file = await realpath(file);
      const child = relative(client, file);
      if (isAbsolute(child) || child === '..' || child.startsWith('..' + sep)) return;
      const info = await stat(file);
      if (info.isFile()) return { file, info, directoryIndex: attempt === 1 };
      if (!info.isDirectory()) return;
      file = join(file, 'index.html');
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return;
      throw error;
    }
  }
}

function fileRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return { start, end };
}

async function sendAsset(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return finish(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
  let asset = await findAsset(pathname);
  if (!asset && !extname(pathname) && req.headers.accept?.includes('text/html')) {
    asset = await findAsset('/index.html');
  }
  if (!asset) return finish(res, 404, 'Not found');
  if (asset.directoryIndex && !pathname.endsWith('/')) {
    const canonical = new URL(req.url, 'http://localhost');
    res.writeHead(308, { Location: canonical.pathname.replace(/^\/+/, '/') + '/' + canonical.search }).end();
    return;
  }
  const { file, info } = asset;
  const modified = info.mtime.toUTCString();
  const headers = {
    'Content-Type': mime[extname(file).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes', 'Last-Modified': modified,
    'Cache-Control': 'private, no-store', Vary: 'Cookie'
  };
  if (req.headers['if-modified-since'] === modified) {
    res.writeHead(304, headers).end();
    return;
  }
  const range = (!req.headers['if-range'] || req.headers['if-range'] === modified)
    ? fileRange(req.headers.range, info.size) : null;
  if (range && range.start > range.end) {
    return finish(res, 416, 'Range not satisfiable', { 'Content-Range': 'bytes */' + info.size });
  }
  if (range) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + info.size;
  headers['Content-Length'] = range ? range.end - range.start + 1 : info.size;
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || !info.size) return res.end();
  await pipeline(createReadStream(file, range || {}), res);
}

async function sendApi(req, res, url) {
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) return finish(res, 405, 'Method not allowed', { Allow: 'GET, HEAD, POST' });
  const headers = new Headers();
  for (const name of ['content-type', 'origin', 'sec-fetch-site', 'cookie']) {
    if (req.headers[name]) headers.set(name, req.headers[name]);
  }
  // The gateway must overwrite X-Real-IP when this switch is enabled.
  const proxyIp = process.env.TRUST_PROXY === '1' && req.headers['x-real-ip'];
  const ip = typeof proxyIp === 'string' && isIP(proxyIp) ? proxyIp : req.socket.remoteAddress;
  if (ip) headers.set('cf-connecting-ip', ip);
  const init = { method: req.method, headers };
  if (req.method === 'POST') {
    if (Number(req.headers['content-length']) > 256000) return finish(res, 413, 'Request body too large');
    init.body = Readable.toWeb(req);
    init.duplex = 'half';
  }
  const result = await worker.fetch(new Request(url, init), workerEnv);
  res.writeHead(result.status, Object.fromEntries(result.headers));
  if (req.method === 'HEAD' || !result.body) return res.end();
  await pipeline(Readable.fromWeb(result.body), res);
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    let url, pathname;
    try {
      if (!req.url?.startsWith('/') || /^\/[/\\]/.test(req.url)) return finish(res, 400, 'Invalid path');
      const origin = configuredOrigin?.origin || new URL('http://' + req.headers.host).origin;
      url = new URL(req.url, origin);
      pathname = decodeURIComponent(url.pathname);
      if (url.origin !== origin || /[\\\u0000]/.test(pathname) || pathname.split('/').some(p => p === '..')) {
        return finish(res, 400, 'Invalid path');
      }
    } catch {
      return finish(res, 400, 'Invalid URL');
    }
    if (pathname === '/api' || pathname.startsWith('/api/')) return await sendApi(req, res, url);
    if (!['GET', 'HEAD'].includes(req.method)) return finish(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    if (isLoginDocument(pathname)) return await sendAsset(req, res, '/login/index.html');
    if (!isPublicAsset(pathname)) {
      const gateRequest = new Request(url, { method: req.method, headers: { cookie: req.headers.cookie || '' } });
      if (!await currentUser(gateRequest, accountDb, workerEnv.GEOVR_INTERNAL_TEST_ACCOUNT)) {
        const denied = loginRequired(gateRequest);
        res.writeHead(denied.status, Object.fromEntries(denied.headers));
        return res.end(req.method === 'HEAD' ? undefined : await denied.text());
      }
    }
    await sendAsset(req, res, pathname);
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) res.destroy();
    else finish(res, 500, 'Internal error');
    console.error('Request failed:', error.code || error.name);
  }
});
server.on('close', () => accountDb?.close());
const port = Number(process.env.PORT || 8080);
const host = process.env.BIND_HOST || '127.0.0.1';
server.listen(port, host, () => console.log('GeoVoya listening on %s:%d', host, server.address().port));
