// Server produksi untuk pm2: menyajikan build web (dist/) dan otomatis mem-build ulang saat start.
//
// Alur update di VPS: taruh kode terbaru (git pull / upload), lalu `pm2 restart tangga-juara`.
// Saat start, skrip ini:
//   1. Langsung menyajikan dist/ yang ada (versi lama tetap online selama build).
//   2. Menjalankan `npm ci` kalau package-lock.json berubah sejak pemasangan terakhir.
//   3. Mem-build ulang hanya kalau kode sumber berubah sejak build terakhir (dicek lewat hash),
//      ke dist-new/, lalu menukarnya dengan dist/ sekaligus.
// Kalau build gagal, versi lama tetap disajikan dan error tercatat di `pm2 logs tangga-juara`.
//
// Variabel lingkungan: PORT (bawaan 3000), HOST (bawaan 127.0.0.1), TJ_SKIP_BUILD=1 untuk mematikan build otomatis.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, createReadStream, existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const DIST_NEW = join(ROOT, 'dist-new');
const DIST_OLD = join(ROOT, 'dist-old');
const STATE = join(ROOT, '.tj-build.json');
const PORT = +(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const WIN = process.platform === 'win32';

const log = (...a) => console.log('[tangga-juara]', ...a);
const readState = () => { try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch (e) { return {}; } };
const writeState = (patch) => writeFileSync(STATE, JSON.stringify(Object.assign(readState(), patch), null, 2));

// ---------- Server statis ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
const BUILDING_PAGE = '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="10"><title>Tangga Juara</title>' +
  '<body style="margin:0;display:grid;place-items:center;height:100vh;background:#070B14;color:#E9EEF7;font-family:system-ui,sans-serif">' +
  '<p>Tangga Juara sedang disiapkan… halaman akan dimuat ulang otomatis.</p></body>';

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'Method Not Allowed');
  if (!existsSync(join(DIST, 'index.html'))) return send(res, 503, 'text/html; charset=utf-8', BUILDING_PAGE);
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, 'text/plain', 'Bad Request'); }
  let file = normalize(join(DIST, urlPath));
  if (file !== DIST && !file.startsWith(DIST + sep)) return send(res, 403, 'text/plain', 'Forbidden');
  let st = existsSync(file) ? statSync(file) : null;
  if (st && st.isDirectory()) { file = join(file, 'index.html'); st = existsSync(file) ? statSync(file) : null; }
  // Rute tanpa ekstensi -> index.html (SPA); file aset yang tidak ada -> 404
  if (!st) {
    if (extname(urlPath)) return send(res, 404, 'text/plain', 'Not Found');
    file = join(DIST, 'index.html');
    st = statSync(file);
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

// ---------- Build otomatis ----------
let child = null;
function run(cmd, args) {
  return new Promise((ok, fail) => {
    log('$', cmd, args.join(' '));
    child = spawn(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: WIN && cmd !== process.execPath, detached: !WIN, windowsHide: true, env: Object.assign({}, process.env, { CI: '1' }) });
    child.on('error', fail);
    child.on('exit', (code, sig) => { child = null; code === 0 ? ok() : fail(new Error(`${cmd} keluar dengan kode ${code}${sig ? ' (' + sig + ')' : ''}`)); });
  });
}

const hashFile = (h, f) => { h.update(relative(ROOT, f)); h.update(readFileSync(f)); };
function hashTree(h, dir) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) hashTree(h, p); else hashFile(h, p);
  }
}
function sourceHash() {
  const h = createHash('sha256');
  ['package-lock.json', 'App.js', 'index.js', 'app.json', 'scripts/build-game.mjs'].map((f) => join(ROOT, f)).filter(existsSync).forEach((f) => hashFile(h, f));
  ['game', 'assets', 'src'].forEach((d) => hashTree(h, join(ROOT, d)));
  return h.digest('hex');
}
function lockHash() {
  const f = join(ROOT, 'package-lock.json');
  return existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex') : null;
}

// Tukar dist-new/ -> dist/. Di Linux rename folder langsung berhasil (atomik). Di Windows folder yang
// sedang dipantau (antivirus, editor) kadang terkunci sesaat: coba ulang, lalu salin isinya sebagai cadangan.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, tries = 6) {
  for (let i = 1; ; i++) {
    try { return fn(); } catch (e) { if (i >= tries || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await wait(400 * i); }
  }
}
async function swapDist() {
  try {
    await retry(() => rmSync(DIST_OLD, { recursive: true, force: true }));
    if (existsSync(DIST)) await retry(() => renameSync(DIST, DIST_OLD));
    await retry(() => renameSync(DIST_NEW, DIST));
  } catch (e) {
    log(`Rename folder gagal (${e.code}), menyalin isi dist-new/ ke dist/…`);
    if (!existsSync(DIST) && existsSync(DIST_OLD)) renameSync(DIST_OLD, DIST);
    cpSync(DIST_NEW, DIST, { recursive: true, force: true });
    // Hapus file bundle lama yang tidak dipakai lagi (nama berhash)
    const keep = new Set();
    (function walk(d) { for (const e2 of readdirSync(d, { withFileTypes: true })) { const p = join(d, e2.name); if (e2.isDirectory()) walk(p); else keep.add(relative(DIST_NEW, p)); } })(DIST_NEW);
    (function prune(d) { for (const e2 of readdirSync(d, { withFileTypes: true })) { const p = join(d, e2.name); if (e2.isDirectory()) prune(p); else if (!keep.has(relative(DIST, p))) rmSync(p, { force: true }); } })(DIST);
    rmSync(DIST_NEW, { recursive: true, force: true });
  }
  try { rmSync(DIST_OLD, { recursive: true, force: true }); } catch (e) { /* dibersihkan di build berikutnya */ }
}

async function buildIfNeeded() {
  if (process.env.TJ_SKIP_BUILD === '1') return log('TJ_SKIP_BUILD=1, build otomatis dilewati.');
  if (!existsSync(join(ROOT, 'game', 'index.html'))) return log('Folder game/ tidak ada, menyajikan dist/ apa adanya.');

  const lock = lockHash();
  if (!existsSync(join(ROOT, 'node_modules', 'expo')) || readState().lock !== lock) {
    log('Dependensi berubah atau belum terpasang, menjalankan npm ci…');
    await run(WIN ? 'npm.cmd' : 'npm', ['ci', '--no-audit', '--no-fund']); // postinstall ikut membuat src/game-html.js
    writeState({ lock });
  }

  await run(process.execPath, [join(ROOT, 'scripts', 'build-game.mjs')]);
  const src = sourceHash();
  if (readState().src === src && existsSync(join(DIST, 'index.html'))) return log('Tidak ada perubahan kode sejak build terakhir, build dilewati.');

  log('Kode berubah, build web ke dist-new/ (versi lama tetap online)…');
  const t0 = Date.now();
  rmSync(DIST_NEW, { recursive: true, force: true });
  await run(process.execPath, [join(ROOT, 'node_modules', 'expo', 'bin', 'cli'), 'export', '--platform', 'web', '--output-dir', 'dist-new']);
  await swapDist();
  writeState({ src, builtAt: new Date().toISOString() });
  log(`Build selesai dalam ${Math.round((Date.now() - t0) / 1000)} dtk, versi baru sudah online.`);
}

// ---------- Mulai & berhenti ----------
function stop(signal) {
  log(`Menerima ${signal}, berhenti…`);
  if (child && child.pid) { try { WIN ? child.kill() : process.kill(-child.pid, 'SIGTERM'); } catch (e) { /* sudah selesai */ } }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => stop('SIGINT'));
process.on('SIGTERM', () => stop('SIGTERM'));

server.listen(PORT, HOST, () => {
  log(`Menyajikan ${relative(ROOT, DIST) || '.'}/ di http://${HOST}:${PORT}`);
  if (process.send) process.send('ready');
  buildIfNeeded().catch((e) => log('BUILD GAGAL, versi sebelumnya tetap disajikan:', e.message));
});
