// Ikon SVG garis, lambang tim (monogram bulat), dan jersey untuk antarmuka.
(function () {
  const TJ = (window.TJ = window.TJ || {});

  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    shirt: '<path d="M8 3L3 6l2 5 3-1v11h8V10l3 1 2-5-5-3c-.6 1.8-2.2 3-4 3S8.6 4.8 8 3z"/>',
    dumbbell: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
    cart: '<circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2 3h3l2.6 12.2h11.6L21 7H6.3"/>',
    trophy: '<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3.5 4M17 6h3a3 3 0 0 1-3.5 4"/><path d="M12 13v4"/><path d="M8 21h8l-1-4H9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    bolt: '<path d="M13 2L4.5 13.5h6.5L10 22l8.5-11.5H12z"/>',
    gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    play: '<path d="M7 4.5l12.5 7.5L7 19.5z" fill="currentColor"/>',
    ff: '<path d="M3 5.5l8.5 6.5L3 18.5zM12 5.5l8.5 6.5-8.5 6.5z" fill="currentColor"/>',
    sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 20l4-4-4-4"/><path d="M21 16H7"/>',
    check: '<path d="M4.5 12.5l5 5L20 7"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    whistle: '<path d="M3 11a6 6 0 1 0 12 0V8H21v-3H9a6 6 0 0 0-6 6z"/><circle cx="9" cy="11" r="1.5" fill="currentColor"/>',
    up: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    down: '<path d="M12 5v14M5.5 12.5L12 19l6.5-6.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    inbox: '<path d="M3 13l2.5-8h13L21 13v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    pitch: '<rect x="3" y="4.5" width="18" height="15" rx="1.5"/><path d="M12 4.5v15"/><circle cx="12" cy="12" r="2.6"/><path d="M3 9h3v6H3M21 9h-3v6h3"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  };

  TJ.icon = function (name, cls) {
    return `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  // Lambang tim: lingkaran warna utama, cincin warna kedua, inisial di tengah
  // (di ukuran kecil inisial tidak muat, jadi cukup warnanya saja)
  // logo (opsional): indeks TJ.LOGOS, gambar diambil dari sprite 4x5 game/img/logos.webp
  TJ.crest = function (colors, short, size, logo) {
    size = size || 40;
    if (logo != null && logo >= 0 && TJ.LOGOS && logo < TJ.LOGOS.length) {
      return `<span class="badge logo" style="width:${size}px;height:${size}px;background-position:${((logo % 4) * 100) / 3}% ${Math.floor(logo / 4) * 25}%" aria-hidden="true"></span>`;
    }
    const c1 = colors[0], c2 = colors[1] || '#ffffff';
    const light = TJ.lum ? TJ.lum(c1) > 0.6 : false;
    const txt = size >= 34 ? esc(String(short || '').slice(0, 4)) : '';
    const fs = Math.max(9, Math.round(size * (txt.length > 3 ? 0.24 : 0.29)));
    const ring = Math.max(2, Math.round(size * 0.055));
    return `<span class="badge" style="width:${size}px;height:${size}px;background:${c1};box-shadow:inset 0 0 0 ${ring}px ${c2};color:${light ? '#141414' : '#ffffff'};font-size:${fs}px" aria-hidden="true">${txt}</span>`;
  };

  // Foto wajah pemain dari sprite 5x5 (game/img/faces.webp). Kosong bila pemain tidak punya foto.
  TJ.faceHtml = function (p, size, num) {
    const f = TJ.faceOf ? TJ.faceOf(p) : -1;
    if (f < 0) return '';
    size = size || 40;
    const tag = num != null && num !== '' ? `<b class="face-num">${esc(num)}</b>` : '';
    return `<span class="face" style="width:${size}px;height:${size}px;background-position:${(f % 5) * 25}% ${Math.floor(f / 5) * 25}%" aria-hidden="true">${tag}</span>`;
  };
  // Wajah bila ada, selain itu jersey
  TJ.avatar = function (p, c1, c2, num, size) {
    return TJ.faceHtml(p, size, num) || TJ.jerseySvg(c1, c2, num, size);
  };

  // Jersey (bentuk sama dengan pemain di lapangan)
  TJ.jerseySvg = function (c1, c2, num, size) {
    size = size || 34;
    const light = TJ.lum ? TJ.lum(c1) > 0.58 : false;
    const n = num == null ? '' : esc(num);
    return `<svg class="jsy" width="${size}" height="${size}" viewBox="-12 -10 24 20" aria-hidden="true">
      <path d="M-2.4 -7.8L-6.8 -6.6 -11.8 -2.1 -8.7 1 -7.1 -.9 -7.1 8.5 7.1 8.5 7.1 -.9 8.7 1 11.8 -2.1 6.8 -6.6 2.4 -7.8 0 -5.6z" fill="#ffffff" stroke="rgba(0,0,0,.28)" stroke-width=".5"/>
      <path d="M-2.1 -6.9L-6 -5.8 -10.4 -1.9 -7.7 .8 -6.3 -.8 -6.3 7.5 6.3 7.5 6.3 -.8 7.7 .8 10.4 -1.9 6 -5.8 2.1 -6.9 0 -5z" fill="${c1}"/>
      <path d="M-10.4 -1.9L-6 -5.8 -6.3 -.8 -7.7 .8zM10.4 -1.9L6 -5.8 6.3 -.8 7.7 .8z" fill="${c2}"/>
      <rect x="-6.3" y="6.2" width="12.6" height="1.3" fill="${c2}"/>
      <text x="0" y="3.4" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, Arial, sans-serif" font-weight="800" font-size="6.6" fill="${light ? '#141414' : '#ffffff'}">${n}</text>
    </svg>`;
  };
})();
