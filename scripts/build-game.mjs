// Menggabungkan game web di folder game/ menjadi satu dokumen HTML mandiri
// (CSS, JavaScript, dan font disisipkan langsung), lalu menulisnya ke
// src/game-html.js agar bisa dimuat aplikasi Expo di web (iframe) maupun
// Android/iOS (WebView) tanpa server dan tanpa koneksi internet.
//
// Jalankan: node scripts/build-game.mjs        (sekali)
//           node scripts/build-game.mjs --watch (bangun ulang saat file game/ berubah)
import { readFileSync, writeFileSync, mkdirSync, watch } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(ROOT, 'game');
const OUT = join(ROOT, 'src', 'game-html.js');

const read = (rel) => readFileSync(join(GAME, rel), 'utf8');

// url(...) di CSS diubah menjadi data URI (font woff2 dan gambar)
const MIME = { woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml' };
function inlineCssUrls(css, cssRel) {
  const base = dirname(join(GAME, cssRel));
  return css.replace(/url\(\s*['"]?([^'")]+\.(woff2|webp|png|jpe?g|svg))['"]?\s*\)/g, (_, rel, ext) => {
    const data = readFileSync(join(base, rel)).toString('base64');
    return `url(data:${MIME[ext.toLowerCase()]};base64,${data})`;
  });
}

function build() {
  let html = read('index.html');
  const missing = [];

  html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/g, (tag, href) => {
    if (/^https?:/.test(href)) return tag;
    try { return `<style>\n${inlineCssUrls(read(href), href)}\n</style>`; } catch (e) { missing.push(href); return tag; }
  });

  html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (tag, src) => {
    if (/^https?:/.test(src)) return tag;
    try { return `<script>\n${read(src).replace(/<\/script/gi, '<\\/script')}\n</script>`; } catch (e) { missing.push(src); return tag; }
  });

  if (missing.length) throw new Error('File tidak ditemukan: ' + missing.join(', '));
  if (/<(link|script)[^>]+(href|src)="(?!https?:|data:)/.test(html)) throw new Error('Masih ada referensi file lokal yang belum disisipkan.');

  mkdirSync(dirname(OUT), { recursive: true });
  const banner = '// FILE INI DIBUAT OTOMATIS oleh scripts/build-game.mjs dari folder game/.\n// Jangan diedit langsung: ubah file di game/, lalu jalankan `npm run game`.\n';
  writeFileSync(OUT, `${banner}export default ${JSON.stringify(html)};\n`);
  console.log(`[game] src/game-html.js diperbarui (${Math.round(html.length / 1024)} KB)`);
}

build();

if (process.argv.includes('--watch')) {
  let t = null;
  console.log('[game] memantau perubahan di game/ …');
  watch(GAME, { recursive: true }, () => {
    clearTimeout(t);
    t = setTimeout(() => { try { build(); } catch (e) { console.error('[game]', e.message); } }, 150);
  });
}
