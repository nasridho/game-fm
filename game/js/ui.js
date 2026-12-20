// UI bergaya editorial (mode terang/gelap): menu utama, karier baru, hub manajer, layar VS, pertandingan, penalti, akhir musim.
(function () {
  const TJ = window.TJ;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const I = TJ.icon;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const coach = (n) => (/^(coach|pelatih)\b/i.test(n) ? n : 'Coach ' + n);
  const POS_FULL = TJ.POS_LABEL;
  const POS_LIST = ['KIP', 'BEK', 'GEL', 'PEN'];

  // ---------- Keterangan (tooltip) ----------
  const TIP = {
    name: '<b>Pemain</b>Klik baris untuk melihat detail pemain.',
    pos: '<b>Posisi asli</b>KIP kiper, BEK bek, GEL gelandang, PEN penyerang. Klik untuk mengurutkan berdasarkan posisi.',
    ovr: '<b>OVR · Overall</b>Nilai keseluruhan pemain di posisinya, gabungan atribut sesuai peran.',
    pot: '<b>POT · Potensi</b>Batas tertinggi OVR yang bisa dicapai lewat latihan dan bermain.',
    tnd: '<b>TND · Tendangan</b>Kekuatan dan jarak tendangan. Makin tinggi, bola melaju makin jauh dan keras.',
    akr: '<b>AKR · Akurasi</b>Ketepatan arah umpan dan tembakan. Makin tinggi, kerucut bidik makin sempit.',
    ktr: '<b>KTR · Kontrol</b>Jangkauan merebut dan menerima bola yang berhenti di dekat pemain.',
    kpr: '<b>KPR · Kiper</b>Refleks, jangkauan lompat, dan peluang menangkap bola. Berpengaruh di posisi kiper.',
    apps: '<b>Laga</b>Jumlah pertandingan sebagai pemain inti.',
    goals: '<b>Gol</b>Jumlah gol yang dicetak.',
    value: '<b>Nilai jual</b>Uang yang diterima jika pemain dijual (70% dari harga pasar).',
  };
  const TIP_POS = {
    KIP: '<b>Kiper</b>Menjaga gawang. Atribut utama KPR.',
    BEK: '<b>Bek</b>Bertahan dan merebut bola. Atribut utama KTR.',
    GEL: '<b>Gelandang</b>Mengalirkan bola ke depan. Atribut utama AKR.',
    PEN: '<b>Penyerang</b>Mencetak gol. Atribut utama TND dan AKR.',
  };
  const KEY_ATTR = { KIP: ['kpr'], BEK: ['ktr'], GEL: ['akr'], PEN: ['tnd', 'akr'] };
  const MATCH_TIPS = [
    'Tarik lebih jauh untuk tendangan yang lebih keras.',
    'Umpan lambung melewati pemain lawan, tetapi kurang akurat.',
    'Pemain dengan meter penuh melepaskan power strike yang menembus barisan lawan.',
    'Kerucut putih saat membidik menunjukkan perkiraan melesetnya arah.',
    'Bola yang berhenti dikuasai pemain terdekat. KTR tinggi memperluas jangkauan.',
    'Setiap giliran dibatasi 15 detik.',
    'Cincin warna di bawah jersey menunjukkan posisi pemain.',
    'Tekan L untuk berganti antara umpan datar dan lambung.',
    'Di depan gawang, swipe ke arah gawang untuk menembak. Swipe melengkung membuat bola melengkung.',
  ];

  let C = null;
  let tab = 'beranda';
  let lastRenderedTab = null;
  const sq = { sel: null, filter: 'ALL', sort: { key: 'pos', dir: 1 } };
  const mk = { filter: 'ALL', sort: 'ovr' };
  let newColors = ['#1e88e5', '#fdd835'];
  let newLogo = 1; // indeks TJ.LOGOS, -1 = lambang inisial
  let newSlot = 0;
  const settings = loadSettings();
  TJ.Sound.setEnabled(settings.sound);

  function loadSettings() {
    const def = { assist: 'sebagian', sound: true, roleRings: true, theme: 'dark', gimmicks: true, shot3d: true };
    try { return Object.assign(def, JSON.parse(localStorage.getItem('tanggaJuara.settings') || '{}')); } catch (e) { return def; }
  }
  function saveSettings() {
    try { localStorage.setItem('tanggaJuara.settings', JSON.stringify(settings)); } catch (e) { /* abaikan */ }
  }

  // ---------- Tema terang / gelap ----------
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function resolvedTheme() {
    if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
    return mq && mq.matches ? 'dark' : 'light';
  }
  function applyTheme() {
    const t = resolvedTheme();
    document.documentElement.dataset.theme = t;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = t === 'dark' ? '#0B101B' : '#E8ECF2';
    $$('[data-act="theme"]').forEach((b) => { b.innerHTML = I(t === 'dark' ? 'sun' : 'moon'); });
    notifyChrome();
  }

  // ---------- Jembatan ke aplikasi Expo (Android/iOS) ----------
  // Memberi tahu aplikasi pembungkus warna area status bar (atas) dan navigasi (bawah)
  // sesuai layar yang sedang tampil. Di browser biasa fungsi ini tidak melakukan apa-apa.
  function notifyChrome() {
    const rn = window.ReactNativeWebView;
    if (!rn) return;
    const scr = $$('.screen').find((s) => !s.classList.contains('hidden'));
    const id = scr ? scr.id : 'scr-title';
    const light = resolvedTheme() === 'light';
    const map = {
      'scr-title': ['#070B14', '#0A1612'],
      'scr-vs': ['#070B14', '#0B1322'],
      'scr-match': ['#0D1424', light ? '#FFFFFF' : '#131A29'],
      'scr-hub': [light ? '#FFFFFF' : '#131A29', '#0A0F1A'],
      'scr-new': [light ? '#E8ECF2' : '#0B101B', light ? '#E8ECF2' : '#0B101B'],
    };
    const [top, bottom] = map[id] || map['scr-title'];
    const msg = JSON.stringify({ type: 'chrome', top, bottom, bar: top === '#FFFFFF' || top === '#E8ECF2' ? 'dark' : 'light' });
    if (msg === notifyChrome.last) return;
    notifyChrome.last = msg;
    rn.postMessage(msg);
  }

  // Tombol Back (Android): tutup dialog, mundur satu layar, atau kembalikan false agar aplikasi keluar
  function handleBack() {
    const modal = $('#modal');
    if (!modal.classList.contains('hidden')) { if (!modal.dataset.lock) closeModal(); return true; }
    if (sq.sel != null) { sq.sel = null; applySelectionUI(); return true; }
    const vis = (id) => !$('#' + id).classList.contains('hidden');
    if (vis('scr-match')) { if (M && M.phase !== 'over' && !pens) actions['m-quit'](); return true; }
    if (vis('scr-vs')) { actions['vs-back'](); return true; }
    if (vis('scr-new')) { actions.title(); return true; }
    if (vis('scr-hub')) { if (tab !== 'beranda') actions.tab({ t: 'beranda' }); else actions.title(); return true; }
    return false;
  }
  window.TJ_back = () => handleBack();
  if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (settings.theme === 'auto') applyTheme(); });
  function themeBtn() {
    return `<button class="btn icon ghost" data-act="theme" aria-label="Ganti mode terang atau gelap" data-tip="Mode terang / gelap">${I(resolvedTheme() === 'dark' ? 'sun' : 'moon')}</button>`;
  }

  // ================= DASAR =================
  function show(id) {
    $$('.screen').forEach((s) => { if (s.id !== id) s.classList.add('hidden'); });
    const el = $('#' + id);
    if (el.classList.contains('hidden')) {
      el.classList.remove('hidden', 'enter');
      void el.offsetWidth;
      el.classList.add('enter');
    }
    hideTip();
    notifyChrome();
  }

  function toast(html, kind) {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.innerHTML = `<i class="tdot"></i><span>${html}</span>`;
    wrap.appendChild(el);
    while (wrap.children.length > 3) wrap.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2800);
    setTimeout(() => el.remove(), 3200);
  }

  function dialog(o) {
    const card = $('#modal-card');
    card.className = 'modal-card' + (o.wide ? ' wide' : '');
    card.innerHTML = (o.eyebrow ? `<div class="eyebrow">${o.eyebrow}</div>` : '') +
      (o.title ? `<h2 class="dlg-title ${o.tone || ''}">${o.title}</h2>` : '') +
      `<div class="dlg-body">${o.body || ''}</div>` + (o.actions ? `<div class="dlg-actions">${o.actions}</div>` : '');
    $('#modal').dataset.lock = o.lock ? '1' : '';
    $('#modal').classList.remove('hidden');
    hideTip();
  }
  function closeModal() { $('#modal').classList.add('hidden'); }

  // Tooltip
  let tipFor = null;
  function showTip(el) {
    const html = el.getAttribute('data-tip');
    if (!html) return;
    const t = $('#tip');
    t.innerHTML = html;
    t.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    const tw = t.offsetWidth, th = t.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    let y = r.top - th - 10, below = false;
    if (y < 8) { y = r.bottom + 10; below = true; }
    t.style.left = x + 'px';
    t.style.top = y + 'px';
    t.classList.toggle('below', below);
    t.style.setProperty('--ax', Math.max(12, Math.min(tw - 12, r.left + r.width / 2 - x)) + 'px');
    tipFor = el;
  }
  function hideTip() { const t = $('#tip'); if (t) t.classList.add('hidden'); tipFor = null; }
  document.addEventListener('mouseover', (e) => {
    if (document.body.classList.contains('is-dragging')) return;
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (el && el !== tipFor) showTip(el);
    else if (!el && tipFor) hideTip();
  });
  document.addEventListener('scroll', hideTip, true);
  let lpT = null;
  document.addEventListener('touchstart', (e) => {
    clearTimeout(lpT);
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { hideTip(); return; }
    lpT = setTimeout(() => { showTip(el); setTimeout(hideTip, 2600); }, 420);
  }, { passive: true });
  document.addEventListener('touchend', () => clearTimeout(lpT), { passive: true });
  document.addEventListener('touchmove', () => clearTimeout(lpT), { passive: true });

  // ---------- Komponen ----------
  const player = (id) => C.squad.find((p) => p.id === id);
  const firstName = (n) => n.split(' ')[0];
  const shortLabel = (p) => {
    const f = firstName(p.name);
    const parts = p.name.split(' ');
    const twin = C && C.squad.some((q) => q.id !== p.id && firstName(q.name) === f);
    return twin && parts.length > 1 ? f + ' ' + parts[parts.length - 1][0] + '.' : f;
  };
  const fmtDelta = (d) => { const v = Math.round(d * 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1); };
  const userColors = () => (C && C.comp ? TJ.teamById(C.comp, 0).colors : newColors);
  const badge = (colors, short, size, logo) => TJ.crest(colors, short, size, logo);
  const kitFor = (role, colors) => { colors = colors || userColors(); return role === 'KIP' ? TJ.keeperKits([colors, colors])[0] : colors; };
  const keyAttr = (p, k) => (KEY_ATTR[p.pos].includes(k) ? 'key' : '');
  // Warna angka atribut relatif terhadap rentang jenjang saat ini (a1 lemah … a4 istimewa)
  function attrCls(v) {
    const t = TJ.TIERS[C ? C.tierIdx : 0];
    const lo = t.ovr[0], hi = t.ovr[1], span = Math.max(1, hi - lo);
    const r = (v - lo) / span;
    return r < 0.25 ? 'a1' : r < 0.6 ? 'a2' : r < 0.95 ? 'a3' : 'a4';
  }
  // Form 5 laga terakhir tim pengguna: M menang, S seri, K kalah
  function teamForm(comp, id, n) {
    return comp.fixtures.filter((f) => f.played && (f.h === id || f.a === id)).slice(-(n || 5)).map((f) => {
      const us = f.h === id ? f.hg : f.ag, them = f.h === id ? f.ag : f.hg;
      if (us === them && f.ph != null) return TJ.koWinner(f) === id ? 'M' : 'K';
      return us > them ? 'M' : us < them ? 'K' : 'S';
    });
  }
  function formChips(list) {
    const tip = { M: 'Menang', S: 'Seri', K: 'Kalah' };
    return `<span class="form">${list.length ? list.map((r) => `<i class="fm ${r}" title="${tip[r]}">${r}</i>`).join('') : '<span class="muted small">Belum ada laga</span>'}</span>`;
  }

  function posPill(role, full) {
    return `<span class="pos ${role}" data-tip="${esc(TIP_POS[role])}">${full ? POS_FULL[role] : role}</span>`;
  }
  function deltaPill(d) {
    const v = Math.round(d * 10) / 10;
    return `<span class="delta ${v > 0 ? 'up' : v < 0 ? 'down' : 'zero'}">${fmtDelta(d)}</span>`;
  }
  function playerBlock(p, colors) {
    const ovr = TJ.ovr(p);
    return `<div class="pblock">${TJ.avatar(p, ...kitFor(p.pos, colors), p.num != null ? p.num : '', 64)}
      <div><div class="pb-name">${esc(p.name)}</div><div class="row wrap gap6">${posPill(p.pos, true)}<span class="muted">OVR <b class="ink">${ovr}</b> · POT ${p.pot}</span></div></div></div>`;
  }

  // ================= MENU UTAMA =================
  function renderTitle() {
    closeModal();
    cancelAnimationFrame(raf);
    M = null;
    const saves = TJ.listSaves();
    const anySave = saves.some(Boolean);
    const ladder = TJ.TIERS.map((t, i) => {
      const fmt = t.format === 'league' ? 'Liga' : t.format === 'cup' ? 'Gugur' : 'Grup + gugur';
      return `<li><span class="lad-n">${String(i + 1).padStart(2, '0')}</span><span class="lad-t">${esc(t.name)}</span><span class="lad-m">${fmt} · ${t.side}v${t.side}</span></li>`;
    }).join('');
    // Simpanan terakhir dimainkan (paling baru disimpan)
    let recent = -1;
    saves.forEach((sv, i) => { if (sv && (recent < 0 || (sv.savedAt || 0) > (saves[recent].savedAt || 0))) recent = i; });
    const slotCard = (sv, i) => {
      if (!sv) {
        return `<button class="slot empty" data-act="new" data-slot="${i}"><span class="slot-n">${I('plus')}</span>
          <span class="cont-t"><span class="slot-k">Slot ${i + 1}</span><span class="cont-name">Slot kosong</span><span class="slot-w">Mulai karier baru di sini</span></span></button>`;
      }
      const ut = saveTeam(sv);
      const tier = TJ.TIERS[sv.tierIdx];
      return `<div class="slot" style="--c1:${ut.colors[0]};--c2:${ut.colors[1] || '#fff'}">${badge(ut.colors, ut.short, 50, ut.logo)}
        <div class="cont-t"><span class="slot-k">Slot ${i + 1} · ${esc(coach(sv.manager || 'Coach'))}</span><span class="cont-name">${esc(ut.name)}</span><span class="slot-w">${esc(tier ? tier.name : '')} · Musim ${sv.season}</span></div>
        <div class="slot-acts"><button class="btn icon ghost sm" data-act="slot-delete" data-slot="${i}" aria-label="Hapus karier di slot ${i + 1}" data-tip="Hapus karier">${I('trash')}</button>
        <button class="btn primary sm" data-act="continue" data-slot="${i}">Muat ${I('arrow')}</button></div></div>`;
    };
    const rs = recent >= 0 ? saves[recent] : null;
    const rt = rs ? saveTeam(rs) : null;
    const menu = [
      rs ? `<button class="mm-item main" data-act="continue" data-slot="${recent}">${badge(rt.colors, rt.short, 40, rt.logo)}<span><b>Lanjutkan karier</b><small>${esc(rt.name)} · ${esc(saveWhere(rs))}</small></span>${I('arrow')}</button>` : '',
      `<button class="mm-item ${rs ? '' : 'main'}" data-act="new">${I('plus')}<span><b>Karier baru</b><small>Mulai dari ${esc(TJ.TIERS[0].name)}</small></span>${I('arrow')}</button>`,
      `<button class="mm-item" data-act="friendly">${I('whistle')}<span><b>Laga persahabatan</b><small>Main cepat lawan CPU atau berdua</small></span>${I('arrow')}</button>`,
      `<button class="mm-item" data-act="help">${I('info')}<span><b>Cara main</b><small>Panduan lapangan dan manajemen</small></span>${I('arrow')}</button>`,
      `<button class="mm-item" data-act="settings">${I('gear')}<span><b>Pengaturan</b><small>Tampilan, suara, bantuan bidik</small></span>${I('arrow')}</button>`,
    ].join('');
    $('#scr-title').innerHTML = `
      <div class="title-bg" aria-hidden="true"><i class="tb-light l"></i><i class="tb-light r"></i><div class="tb-pitch"><i></i></div></div>
      <div class="scroll"><div class="landing">
        <header class="landing-top"><span class="brand">${logoMark()}<span class="brand-t"><b>Tangga Juara</b><small>Game manajer sepak bola</small></span></span><div class="row gap6"><button class="btn icon ghost" data-act="settings" aria-label="Pengaturan" data-tip="Pengaturan">${I('gear')}</button></div></header>
        <main class="landing-main">
          <section class="landing-hero">
            <div class="eyebrow">Musim baru menanti</div>
            <h1 class="display xl">Dari gang<br>sampai <em>Piala Dunia</em>.</h1>
            <p class="lead">Bangun tim dari lapangan kampung, naik kasta lewat sebelas jenjang kompetisi, dan mainkan setiap laga dengan sistem tanding bergiliran: tarik, bidik, lepas.</p>
            <nav class="main-menu" aria-label="Menu utama">${menu}</nav>
          </section>
          <aside class="landing-side">
            <section class="card"><div class="card-head"><h2>Karier tersimpan</h2><span class="muted small">${saves.filter(Boolean).length} / ${TJ.SAVE_SLOTS}</span></div><div class="slots">${saves.map(slotCard).join('')}</div></section>
            <section class="card landing-ladder"><h2>Sebelas jenjang</h2><ol class="ladder">${ladder}</ol></section>
          </aside>
        </main>
      </div></div>`;
    show('scr-title');
  }

  // Logo: perisai dengan tangga tiga anak tangga
  function logoMark(size) {
    size = size || 40;
    return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 2l15 5v12c0 9.5-6.4 16.2-15 19C11.4 35.2 5 28.5 5 19V7z" fill="var(--accent)"/>
      <path d="M20 5.2l12 4v9.8c0 7.8-5.1 13.4-12 15.9-6.9-2.5-12-8.1-12-15.9V9.2z" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.2"/>
      <path d="M11 28h6v-5h6v-5h6v-5" fill="none" stroke="var(--on-accent)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="29" cy="9.6" r="2.4" fill="var(--on-accent)"/>
    </svg>`;
  }

  // Ringkasan isi slot simpanan
  function saveTeam(sv) {
    return sv.comp && sv.comp.teams ? sv.comp.teams[0] : { name: sv.team.name, colors: sv.team.colors, logo: sv.team.logo, short: TJ.shortName(sv.team.name) };
  }
  function saveWhere(sv) {
    const t = TJ.TIERS[sv.tierIdx];
    return (t ? t.name : '') + ' · Musim ' + sv.season;
  }

  // Pilihan logo klub (dipakai di layar tim baru dan pengaturan)
  function logoPicker(sel, act, colors, short) {
    const none = `<button class="logo-opt none ${sel < 0 ? 'sel' : ''}" data-act="${act}" data-l="-1" aria-label="Lambang inisial" data-tip="Lambang inisial">${badge(colors, short, 38)}</button>`;
    return `<div class="logo-picks">${none}${TJ.LOGOS.map((L, i) => `<button class="logo-opt ${sel === i ? 'sel' : ''}" data-act="${act}" data-l="${i}" aria-label="Logo ${esc(L[0])}" data-tip="${esc(L[0])}">${badge(colors, short, 40, i)}</button>`).join('')}</div>`;
  }

  // ================= KARIER BARU =================
  function renderNew() {
    const prev = { m: $('#f-manager') ? $('#f-manager').value : '', t: $('#f-team') ? $('#f-team').value : '' };
    const name = prev.t.trim() || 'Gang Kelinci FC';
    const sw = (k) => TJ.TEAM_COLORS.map((c) => `<button class="swatch ${newColors[k] === c ? 'sel' : ''}" style="background:${c}" data-act="color" data-k="${k}" data-c="${c}" aria-label="Warna ${c}"></button>`).join('');
    $('#scr-new').innerHTML = `
      <div class="scroll"><div class="page narrow">
        <div><button class="btn link" data-act="title">${I('back')} Kembali</button></div>
        <div><h1 class="display md">Buat tim baru</h1><p class="muted">Karier dimulai di ${esc(TJ.TIERS[0].name)}. Kamu bisa naik sampai Piala Dunia.</p></div>
        <div class="new-grid">
          <section class="card">
            <div class="field"><label for="f-manager">Nama pelatih</label><input id="f-manager" maxlength="24" placeholder="Contoh: Coach Ucup" value="${esc(prev.m)}"></div>
            <div class="field"><label for="f-team">Nama tim</label><input id="f-team" maxlength="26" placeholder="Contoh: Gang Kelinci FC" value="${esc(prev.t)}"></div>
            <div class="field"><span class="label">Lambang</span>${logoPicker(newLogo, 'logo', newColors, TJ.shortName(name))}<small class="muted">Memilih logo ikut mengganti warna tim. Warna tetap bisa diubah di bawah.</small></div>
            <div class="field"><span class="label">Warna utama</span><div class="swatches">${sw(0)}</div></div>
            <div class="field"><span class="label">Warna kedua</span><div class="swatches">${sw(1)}</div></div>
          </section>
          <section class="card preview">
            <div class="pv-row"><span id="np-crest">${badge(newColors, TJ.shortName(name), 96, newLogo)}</span>${TJ.jerseySvg(newColors[0], newColors[1], '10', 104)}</div>
            <div class="pv-name" id="np-name">${esc(name)}</div>
            <div class="muted small">Pratinjau lambang dan jersey</div>
          </section>
        </div>
        <div class="row end"><button class="btn primary lg" data-act="start-career">Mulai karier ${I('arrow')}</button></div>
      </div></div>`;
    show('scr-new');
  }
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'f-team') return;
    const name = e.target.value.trim() || 'Gang Kelinci FC';
    $('#np-name').textContent = name;
    $('#np-crest').innerHTML = badge(newColors, TJ.shortName(name), 96, newLogo);
  });

  function startCareer() {
    const manager = ($('#f-manager').value || '').trim() || 'Coach';
    const teamName = ($('#f-team').value || '').trim() || 'Gang Kelinci FC';
    C = TJ.newCareer({ manager, teamName, colors: newColors.slice(), logo: newLogo });
    C.slot = newSlot;
    TJ.save(C);
    tab = 'beranda';
    sq.sel = null;
    lastRenderedTab = null;
    closeModal();
    renderHub();
    dialog({
      eyebrow: 'Karier baru', title: 'Selamat datang, ' + esc(coach(C.manager)),
      body: `<p>${esc(C.team.name)} memulai perjalanan dari ${esc(TJ.TIERS[0].name)}. Target musim pertama: juara liga untuk naik ke ${esc(TJ.TIERS[1].name)}.</p>
        <p class="muted">Atur susunan di Skuad, pilih fokus Latihan, rekrut pemain di Bursa, lalu mainkan laga dari Beranda.</p>`,
      actions: `<button class="btn primary" data-act="close-modal">Mulai</button>`,
    });
  }

  // ================= HUB =================
  const NAV = [['beranda', 'Beranda', 'home'], ['skuad', 'Skuad', 'shirt'], ['latihan', 'Latihan', 'dumbbell'], ['bursa', 'Bursa', 'cart'], ['kompetisi', 'Kompetisi', 'trophy'], ['riwayat', 'Riwayat', 'clock']];

  function sidebar() {
    const dots = { bursa: !C.marketSeen, skuad: C.squad.some((p) => p.fresh) };
    const ut = TJ.teamById(C.comp, 0);
    const tier = TJ.TIERS[C.tierIdx];
    return `<aside class="side">
      <button class="side-club" data-act="tab" data-t="beranda">${badge(ut.colors, ut.short, 44, ut.logo)}<span><b>${esc(ut.name)}</b><small>${esc(tier.name)}</small></span></button>
      <nav class="nav" aria-label="Menu klub">${NAV.map(([k, l, ic]) => `<button class="${tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${I(ic)}<span>${l}</span>${dots[k] ? '<i class="ndot"></i>' : ''}</button>`).join('')}</nav>
      <div class="side-foot">
        <span class="side-coach">${I('users')}<span>${esc(coach(C.manager))}</span></span>
        <div class="row gap6">${themeBtn()}<button class="btn icon ghost" data-act="settings" aria-label="Pengaturan" data-tip="Pengaturan">${I('gear')}</button><button class="btn icon ghost" data-act="title" aria-label="Menu utama" data-tip="Menu utama">${I('menu')}</button></div>
      </div>
    </aside>`;
  }

  // Tombol "Lanjut" di header: laga berikutnya, hasil musim, atau tidak aktif
  function continueBtn() {
    if (C.finished) return `<button class="btn primary go" data-act="wc-again">${I('trophy')}<span>Pertahankan gelar</span></button>`;
    const f = TJ.nextUserFixture(C.comp);
    if (!f) return `<button class="btn primary go" data-act="season-end"><span>Hasil musim</span>${I('arrow')}</button>`;
    return `<button class="btn primary go" data-act="play" data-tip="<b>Laga berikutnya</b>Buka layar pra-laga"><span>Lanjut</span>${I('arrow')}</button>`;
  }

  function topbar() {
    const tier = TJ.TIERS[C.tierIdx];
    const label = (NAV.find((n) => n[0] === tab) || NAV[0])[1];
    const ut = TJ.teamById(C.comp, 0);
    const f = TJ.nextUserFixture(C.comp);
    let nextChip = '';
    if (f) {
      const opp = TJ.teamById(C.comp, f.h === 0 ? f.a : f.h);
      nextChip = `<span class="hd-next" data-tip="${esc('<b>Laga berikutnya</b>' + f.stage + ' · ' + (f.h === 0 ? 'Kandang' : 'Tandang'))}">${badge(opp.colors, opp.short, 22, opp.logo)}<span><small>Berikutnya</small><b>${esc(opp.name)} <em>${f.h === 0 ? 'K' : 'T'}</em></b></span></span>`;
    }
    return `<header class="topbar" style="--c1:${ut.colors[0]};--c2:${ut.colors[1] || '#fff'}"><div class="topbar-in">
      <div class="hd-title"><small>${esc(tier.name)} · Musim ${C.season}</small><b>${label}</b></div>
      <div class="top-right">
        ${nextChip}
        <span class="stat" data-tip="<b>Kas klub</b>Dari hadiah laga dan bonus musim. Dipakai untuk merekrut pemain."><small>Kas</small><b>${TJ.money(C.money)}</b></span>
        <span class="stat" data-tip="<b>Kekuatan tim</b>Rata-rata OVR pemain inti sesuai perannya."><small>Kekuatan</small><b>${TJ.userRating(C).toFixed(1)}</b></span>
        ${continueBtn()}
        <div class="hd-tools">${themeBtn()}<button class="btn icon ghost" data-act="settings" aria-label="Pengaturan">${I('gear')}</button><button class="btn icon ghost" data-act="title" aria-label="Menu utama">${I('menu')}</button></div>
      </div>
    </div></header>`;
  }

  function renderHub() {
    if (!C) return;
    TJ.validateLineup(C);
    const screen = $('#scr-hub');
    const sameTab = lastRenderedTab === tab && !screen.classList.contains('hidden');
    const prevMain = $('#hub-main');
    const scroll = sameTab && prevMain ? prevMain.scrollTop : 0;
    if (tab === 'bursa' && !C.marketSeen) { C.marketSeen = true; TJ.save(C); }
    const tier = TJ.TIERS[C.tierIdx];
    let body;
    if (tab === 'beranda') body = viewHome(tier);
    else if (tab === 'skuad') body = viewSquad(tier);
    else if (tab === 'latihan') body = viewTraining();
    else if (tab === 'bursa') body = viewMarket(tier);
    else if (tab === 'kompetisi') body = viewComp(tier);
    else body = viewHistory();
    screen.innerHTML = `<div class="hub">${sidebar()}${topbar()}<main class="hub-main" id="hub-main"><div class="view ${sameTab ? 'still' : ''}">${body}</div></main></div><div class="sel-bar hidden" id="sel-bar"></div>`;
    show('scr-hub');
    $('#hub-main').scrollTop = scroll;
    lastRenderedTab = tab;
    if (tab === 'skuad') applySelectionUI();
  }

  // ---------- Beranda ----------
  function viewHome(tier) {
    return `<div class="page">
      <div class="dash">
        <div class="dash-main">${C.finished ? finishedHero() : nextMatchHero(tier)}${standingsCard(tier)}</div>
        <div class="dash-side">${targetCard(tier)}${scheduleCard()}${newsCard()}</div>
      </div>
      ${ladderCard()}
    </div>`;
  }

  function nextMatchHero(tier) {
    const comp = C.comp;
    const f = TJ.nextUserFixture(comp);
    if (!f) {
      return `<section class="card hero done"><div class="card-head"><h2>Musim selesai</h2><span class="tag">${esc(tier.name)}</span></div>
        <p class="big-line">Semua laga musim ini sudah dimainkan.</p><div class="row wrap"><button class="btn primary lg" data-act="season-end">Lihat hasil musim ${I('arrow')}</button></div></section>`;
    }
    const H = TJ.teamById(comp, f.h), A = TJ.teamById(comp, f.a);
    const rt = (t) => (t.id === 0 ? TJ.userRating(C) : t.rating);
    const rh = rt(H), ra = rt(A);
    const home = f.h === 0;
    const ko = TJ.isKnockout(comp, f);
    const ch = TJ.lineupChanges(C);
    const pct = Math.round((rh / (rh + ra)) * 100);
    const side = (t, r) => `<div class="mp-team ${t.id === 0 ? 'me' : ''}">${badge(t.colors, t.short, 92, t.logo)}<b class="mp-name">${esc(t.name)}</b>
      <span class="mp-meta">Kekuatan <b>${r.toFixed(0)}</b></span>${formChips(teamForm(comp, t.id))}</div>`;
    return `<section class="card hero" style="--h1:${H.colors[0]};--a1:${A.colors[0]}">
      <div class="card-head"><h2>Laga berikutnya</h2><span class="tag">${esc(f.stage)}</span></div>
      <div class="mp">
        ${side(H, rh)}
        <div class="mp-mid"><span class="mp-vs">VS</span>
          <span class="mp-info">${I('pitch')} ${esc(tier.venue)}${tier.pitch ? ' (mini)' : ''}</span>
          <span class="mp-info">${I('users')} ${tier.side} lawan ${tier.side} · ${tier.halfTurns} giliran/babak</span>
          <span class="mp-info">${home ? 'Kandang' : 'Tandang'}${ko ? ' · Gugur, imbang = penalti' : ''}</span>
        </div>
        ${side(A, ra)}
      </div>
      <div class="vsbar" data-tip="<b>Peluang berdasarkan kekuatan</b>Perbandingan rata-rata OVR pemain inti.">
        <b>${pct}%</b><div class="bar"><i class="${home ? 'me' : 'them'}" style="width:${pct}%"></i><i class="${home ? 'them' : 'me'}"></i></div><b>${100 - pct}%</b>
      </div>
      <div class="hero-acts">
        <button class="btn primary lg" data-act="play">${I('play')} Main laga</button>
        <button class="btn outline lg" data-act="sim" data-tip="Hasil dihitung otomatis dari kekuatan tim">${I('ff')} Simulasi</button>
        <button class="btn ghost lg" data-act="tab" data-t="skuad">${I('shirt')} Atur skuad${ch.count ? ` <span class="count">${ch.count}</span>` : ''}</button>
      </div>
    </section>`;
  }

  function finishedHero() {
    return `<section class="card hero champ"><div class="card-head"><h2>Karier selesai</h2><span class="tag gold">${I('trophy')} Juara dunia</span></div>
      <div class="champ-in">${badge(['#d50000', '#ffffff'], 'IDN', 110)}<div>
      <h1 class="display">Indonesia juara dunia.</h1>
      <p class="lead muted">Dari lapangan gang sampai puncak dunia. Kerja yang luar biasa, ${esc(coach(C.manager))}.</p></div></div>
      <div class="hero-acts"><button class="btn primary lg" data-act="wc-again">Pertahankan gelar</button><button class="btn outline lg" data-act="new">Karier baru</button></div>
    </section>`;
  }

  function scheduleCard() {
    const comp = C.comp;
    const mine = comp.fixtures.filter((f) => f.h === 0 || f.a === 0);
    const past = mine.filter((f) => f.played).slice(-3);
    const next = mine.filter((f) => !f.played).sort((a, b) => a.round - b.round).slice(0, 3);
    const row = (f) => {
      const home = f.h === 0;
      const opp = TJ.teamById(comp, home ? f.a : f.h);
      let res = '<span class="sc-r up">vs</span>';
      if (f.played) {
        const us = home ? f.hg : f.ag, them = home ? f.ag : f.hg;
        const r = us === them && f.ph != null ? (TJ.koWinner(f) === 0 ? 'M' : 'K') : us > them ? 'M' : us < them ? 'K' : 'S';
        res = `<span class="sc-r ${r}">${us}–${them}${f.ph != null ? ' p' : ''}</span>`;
      }
      return `<li class="${f.played ? 'played' : ''}"><span class="sc-ha">${home ? 'K' : 'T'}</span>${badge(opp.colors, opp.short, 22, opp.logo)}<span class="sc-n"><b>${esc(opp.name)}</b><small>${esc(f.stage)}</small></span>${res}</li>`;
    };
    const list = past.concat(next);
    return `<section class="card"><div class="card-head"><h2>Jadwal</h2>${formChips(teamForm(comp, 0))}</div>
      ${list.length ? `<ul class="sched">${list.map(row).join('')}</ul>` : '<p class="muted small">Belum ada jadwal.</p>'}</section>`;
  }

  function miniTable(rows, promote) {
    return `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Tim</th><th class="num">Main</th><th class="num">SG</th><th class="num">Poin</th></tr></thead><tbody>
      ${rows.map(([s, rank]) => { const t = TJ.teamById(C.comp, s.id); return `<tr class="${s.id === 0 ? 'me' : ''}"><td><span class="rk ${rank <= promote ? 'zone' : ''}">${rank}</span>${badge(t.colors, t.short, 20, t.logo)}<span class="t-team">${esc(t.name)}</span></td><td class="num">${s.p}</td><td class="num">${s.gf - s.ga > 0 ? '+' : ''}${s.gf - s.ga}</td><td class="num"><b>${s.pts}</b></td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  function koStages(tier) {
    const comp = C.comp;
    const stages = tier.format === 'groups' ? ['Grup', ...(tier.teams >= 16 ? ['Perempat Final'] : []), 'Semifinal', 'Final'] : ['Perempat Final', 'Semifinal', 'Final'];
    const userF = comp.fixtures.filter((f) => f.h === 0 || f.a === 0);
    const stageOf = (f) => (f.group != null ? 'Grup' : f.stage);
    const reached = new Set(userF.map(stageOf));
    const nextF = TJ.nextUserFixture(comp);
    const curStage = nextF ? stageOf(nextF) : null;
    const lostAt = !nextF && comp.champion !== 0 && userF.length && comp.phase === 'done' ? stageOf(userF[userF.length - 1]) : null;
    return stages.map((s) => {
      const st = s === curStage ? 'cur' : s === lostAt ? 'lost' : reached.has(s) ? 'done' : 'lock';
      const label = { cur: 'Berikutnya', lost: 'Tersingkir', done: 'Lolos', lock: 'Belum' }[st];
      return { s, st, label };
    });
  }

  function standingsCard(tier) {
    const comp = C.comp;
    if (comp.format === 'league') {
      const st = TJ.standings(comp, comp.teams.map((t) => t.id));
      const pos = st.findIndex((s) => s.id === 0);
      let rows = st.slice(0, 5).map((s, i) => [s, i + 1]);
      if (pos >= 5) rows = rows.slice(0, 4).concat([[st[pos], pos + 1]]);
      return `<section class="card"><div class="card-head"><h2>Klasemen</h2><button class="btn link" data-act="tab" data-t="kompetisi">Lengkap</button></div>
        ${miniTable(rows, tier.promote)}<p class="muted small">Zona naik kasta: peringkat ${tier.promote === 1 ? '1' : '1–' + tier.promote}.</p></section>`;
    }
    if (comp.groups && comp.phase === 'group') {
      const gi = comp.groups.findIndex((g) => g.includes(0));
      const st = TJ.standings(comp, comp.groups[gi]);
      return `<section class="card"><div class="card-head"><h2>Grup ${'ABCD'[gi]}</h2><button class="btn link" data-act="tab" data-t="kompetisi">Semua grup</button></div>
        ${miniTable(st.map((s, i) => [s, i + 1]), 2)}<p class="muted small">Dua teratas lolos ke babak gugur.</p></section>`;
    }
    const steps = koStages(tier);
    return `<section class="card"><div class="card-head"><h2>Babak gugur</h2><button class="btn link" data-act="tab" data-t="kompetisi">Bagan</button></div>
      <ul class="path">${steps.map((x) => `<li class="${x.st}"><span class="pdot"></span><span class="p-name">${esc(x.s)}</span><span class="muted small">${x.label}</span></li>`).join('')}</ul></section>`;
  }

  function targetCard(tier) {
    const comp = C.comp;
    const next = TJ.TIERS[C.tierIdx + 1];
    if (C.finished) return `<section class="card"><h2>Target musim</h2><p class="big-line">Semua jenjang sudah ditaklukkan.</p></section>`;
    if (tier.format === 'league') {
      const st = TJ.standings(comp, comp.teams.map((t) => t.id));
      const pos = st.findIndex((s) => s.id === 0) + 1;
      const me = st[pos - 1];
      const total = comp.fixtures.filter((f) => f.h === 0 || f.a === 0).length;
      const target = (tier.promote === 1 ? 'Juara liga' : 'Finis ' + tier.promote + ' besar') + (next ? ', lalu naik ke ' + next.name : '');
      const status = !me.p ? 'Musim belum dimulai.' : pos <= tier.promote ? 'Saat ini peringkat ' + pos + ', di zona naik kasta.' : 'Saat ini peringkat ' + pos + ', butuh naik ' + (pos - tier.promote) + ' peringkat.';
      return `<section class="card"><h2>Target musim</h2><p class="big-line">${esc(target)}</p>
        <div class="kv"><span>Laga dimainkan</span><b>${me.p} dari ${total}</b></div>
        <div class="progress"><i style="width:${Math.round((me.p / total) * 100)}%"></i></div>
        <p class="muted small">${esc(status)}</p></section>`;
    }
    const steps = koStages(tier);
    const done = steps.filter((x) => x.st === 'done').length;
    const cur = steps.find((x) => x.st === 'cur');
    const target = tier.national ? 'Juarai Piala Dunia' : 'Capai final' + (next ? ', lalu naik ke ' + next.name : '');
    return `<section class="card"><h2>Target musim</h2><p class="big-line">${esc(target)}</p>
      <div class="kv"><span>Tahap dilewati</span><b>${done} dari ${steps.length}</b></div>
      <div class="progress"><i style="width:${Math.round((done / steps.length) * 100)}%"></i></div>
      <p class="muted small">${cur ? 'Berikutnya: ' + esc(cur.s) + '.' : 'Tahap musim ini sudah selesai.'}</p></section>`;
  }

  function newsCard() {
    return `<section class="card"><div class="card-head"><h2>Kotak masuk</h2><span class="muted small">${Math.min(5, C.news.length)} pesan</span></div><ul class="news">${C.news.slice(0, 5).map((n, i) => `<li class="${i === 0 ? 'unread' : ''}"><span class="nw-ic">${I('inbox')}</span><span class="nw-t"><span>${esc(n.t)}</span><small>Musim ${n.s}</small></span></li>`).join('')}</ul></section>`;
  }

  function ladderCard() {
    const n = TJ.TIERS.length;
    const prog = C.finished ? 91 : (C.tierIdx / (n - 1)) * 91;
    return `<section class="card"><div class="card-head"><h2>Jalur karier</h2><span class="muted small">Jenjang ${C.tierIdx + 1} dari ${n} · dari gang sampai Piala Dunia</span></div>
      <div class="hscroll"><div class="stepper"><i class="st-line"></i><i class="st-prog" style="width:${prog}%"></i>
      ${TJ.TIERS.map((t, i) => { const st = C.finished || i < C.tierIdx ? 'done' : i === C.tierIdx ? 'cur' : ''; return `<div class="step ${st}" data-tip="${esc('<b>' + t.name + '</b>' + t.desc)}"><span class="n">${st === 'done' ? I('check') : i + 1}</span><span class="l">${esc(t.short)}</span></div>`; }).join('')}
      </div></div></section>`;
  }

  // ---------- Skuad ----------
  const SORTERS = {
    name: (a, b) => a.name.localeCompare(b.name),
    pos: (a, b) => TJ.POS_ORDER[a.pos] - TJ.POS_ORDER[b.pos] || TJ.ovr(b) - TJ.ovr(a),
    ovr: (a, b) => TJ.ovr(b) - TJ.ovr(a) || TJ.POS_ORDER[a.pos] - TJ.POS_ORDER[b.pos],
    pot: (a, b) => b.pot - a.pot || TJ.ovr(b) - TJ.ovr(a),
    tnd: (a, b) => b.tnd - a.tnd,
    akr: (a, b) => b.akr - a.akr,
    ktr: (a, b) => b.ktr - a.ktr,
    kpr: (a, b) => b.kpr - a.kpr,
    apps: (a, b) => b.apps - a.apps,
    goals: (a, b) => b.goals - a.goals,
    value: (a, b) => TJ.sellPrice(b) - TJ.sellPrice(a),
  };
  function sortPlayers(list, sort) {
    const arr = list.slice().sort(SORTERS[sort.key] || SORTERS.pos);
    return sort.dir < 0 ? arr.reverse() : arr;
  }
  const COLS = [['name', 'Pemain'], ['pos', 'Posisi'], ['ovr', 'OVR'], ['pot', 'POT'], ['tnd', 'TND'], ['akr', 'AKR'], ['ktr', 'KTR'], ['kpr', 'KPR'], ['apps', 'Laga'], ['goals', 'Gol'], ['value', 'Nilai']];

  function slotPos(s) {
    return { x: 9 + s.sy * 82, y: s.role === 'KIP' ? 89 : 67 - ((s.sx - 0.14) / 0.48) * 53 };
  }

  function viewSquad(tier) {
    const side = tier.side;
    const slots = TJ.formationSlots(side, C.formation);
    const ch = TJ.lineupChanges(C);
    const cur = TJ.userRating(C);
    const base = TJ.canRevertLineup(C) ? TJ.ratingWith(C, C.lastLineup, C.lastFormation) : cur;
    const delta = cur - base;
    const forms = Object.keys(TJ.FORMATIONS[side]);
    const map = new Map(C.squad.map((p) => [p.id, p]));
    const idx = new Map(C.lineup.map((id, i) => [id, i]));
    const colors = userColors();

    const tokens = slots.map((s, i) => {
      const p = map.get(C.lineup[i]);
      if (!p) return '';
      const pos = slotPos(s);
      const role = s.role;
      const ovr = TJ.ovr(p, role);
      const oop = p.pos !== role;
      const chg = ch.ins.has(p.id) ? 'in' : ch.moved.has(p.id) ? 'moved' : null;
      const mark = chg === 'in' ? `<span class="mark in" data-tip="<b>Masuk</b>Masuk susunan inti sejak laga terakhir">${I('up')}</span>` : chg === 'moved' ? `<span class="mark moved" data-tip="<b>Pindah posisi</b>Perannya di formasi berubah sejak laga terakhir">${I('swap')}</span>` : p.fresh ? `<span class="mark new" data-tip="Pemain baru">Baru</span>` : '';
      const warn = oop ? `<span class="warn" data-tip="${esc('<b>Di luar posisi</b>Posisi asli ' + POS_FULL[p.pos] + ' (OVR ' + TJ.ovr(p) + '). Di posisi ini OVR-nya ' + ovr + '.')}">!</span>` : '';
      return `<div class="tok swap ${chg ? 'chg-' + chg : ''}" data-pid="${p.id}" style="left:${pos.x}%;top:${pos.y}%">
        <div class="tok-j">${TJ.jerseySvg(...kitFor(role, colors), p.num, 46)}${mark}${warn}</div>
        <div class="tok-n">${esc(shortLabel(p))}</div>
        <div class="tok-m">${posPill(role)}<b class="${attrCls(ovr)}">${ovr}</b></div>
        <span class="dl"></span>
      </div>`;
    }).join('');

    const bench = sortPlayers(C.squad.filter((p) => !idx.has(p.id)), sq.sort);
    const benchRows = bench.map((p) => {
      const out = ch.outs.has(p.id);
      return `<div class="brow swap ${out ? 'chg-out' : ''}" data-pid="${p.id}">
        ${posPill(p.pos)}${TJ.avatar(p, ...kitFor(p.pos), null, 30)}<span class="br-n">${esc(p.name)}${p.fresh ? '<em class="lbl new">Baru</em>' : ''}${out ? '<em class="lbl out">Keluar</em>' : ''}</span>
        <b class="br-o ${attrCls(TJ.ovr(p))}" data-tip="${esc(TIP.ovr)}">${TJ.ovr(p)}</b><span class="dl"></span></div>`;
    }).join('') || '<p class="muted small">Tidak ada pemain cadangan.</p>';

    const nm = (id) => esc(map.get(id).name);
    const chips = [];
    if (ch.formation) chips.push(`<span class="chg form">Formasi ${esc(C.lastFormation)} → ${esc(C.formation)}</span>`);
    ch.ins.forEach((id) => chips.push(`<span class="chg in">↑ ${nm(id)} masuk</span>`));
    ch.outs.forEach((id) => chips.push(`<span class="chg out">↓ ${nm(id)} keluar</span>`));
    ch.moved.forEach((id) => chips.push(`<span class="chg moved">⇄ ${nm(id)} pindah posisi</span>`));

    const sortPills = [['pos', 'Posisi'], ['ovr', 'OVR'], ['pot', 'POT']].map(([k, l]) => `<button class="pill sm ${sq.sort.key === k ? 'on' : ''}" data-act="sq-sort" data-k="${k}">${l}</button>`).join('');
    const legend = POS_LIST.map((r) => `<span class="lg" data-tip="${esc(TIP_POS[r])}"><i class="pdot ${r}"></i>${POS_FULL[r]}</span>`).join('');

    return `<div class="page">
      <div class="page-head">
        <div><div class="muted">${C.squad.length} pemain · formasi ${esc(C.formation)} · ${ch.count ? ch.count + ' perubahan sejak laga terakhir' : 'sama dengan laga terakhir'}</div></div>
        <div class="row wrap">
          <span class="kv-inline" data-tip="<b>Kekuatan tim</b>Rata-rata OVR pemain inti sesuai perannya. Angka di sampingnya membandingkan dengan susunan laga terakhir.">Kekuatan <b>${cur.toFixed(1)}</b></span>
          ${Math.abs(delta) >= 0.05 ? deltaPill(delta) : ''}
          <button class="btn ghost" data-act="revert" ${ch.count && TJ.canRevertLineup(C) ? '' : 'disabled'}>${I('undo')} Batalkan perubahan</button>
          <button class="btn outline" data-act="auto-lineup">Pilih otomatis</button>
        </div>
      </div>
      ${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}
      <div class="sq-grid">
        <section class="card sq-left">
          <div class="pills" role="group" aria-label="Formasi">${forms.map((f) => `<button class="pill ${f === C.formation ? 'on' : ''}" data-act="formation" data-f="${f}">${f}</button>`).join('')}</div>
          <div class="pills" role="group" aria-label="Mentalitas">${[['bertahan', 'Pemain bermain lebih mundur'], ['seimbang', 'Seimbang antara menyerang dan bertahan'], ['menyerang', 'Pemain bermain lebih maju']].map(([k, tp]) => `<button class="pill ${C.mentality === k ? 'on' : ''}" data-act="mentality" data-k="${k}" data-tip="${esc('<b>' + TJ.MENTALITIES[k] + '</b>' + tp + '. Juga memengaruhi gaya AI saat mode Auto.')}">${TJ.MENTALITIES[k]}</button>`).join('')}</div>
          <div class="vpitch side-${side}"><div class="vp"><i class="cl"></i><i class="cc"></i><i class="bx t"></i><i class="bx b"></i></div><span class="vp-att">Arah serang ↑</span>${tokens}</div>
          <div class="legend">${legend}</div>
          <div class="bench-head"><b>Cadangan</b><div class="pills">${sortPills}</div></div>
          <div class="bench">${benchRows}</div>
          <p class="muted small">Seret pemain ke pemain lain untuk menukar, atau ketuk dua pemain. Angka hijau/merah menunjukkan perubahan kekuatan tim.</p>
        </section>
        <section class="card sq-right">${squadTable(ch, slots, idx)}</section>
      </div>
    </div>`;
  }

  function squadTable(ch, slots, idx) {
    const list = sortPlayers(C.squad.filter((p) => sq.filter === 'ALL' || p.pos === sq.filter), sq.sort);
    const numeric = ['ovr', 'pot', 'tnd', 'akr', 'ktr', 'kpr', 'apps', 'goals', 'value'];
    const head = COLS.map(([k, label]) => {
      const on = sq.sort.key === k;
      return `<th class="sortable ${on ? 'on' : ''} ${numeric.includes(k) ? 'num' : ''}" data-act="sort" data-k="${k}" data-tip="${esc(TIP[k])}"><span class="th-l">${label}</span><span class="sort-ic">${on ? (sq.sort.dir > 0 ? '↓' : '↑') : ''}</span></th>`;
    }).join('');
    const rows = list.map((p) => {
      const i = idx.get(p.id);
      const st = i != null;
      const role = st ? slots[i].role : null;
      const chg = ch.ins.has(p.id) ? ['in', 'masuk'] : ch.moved.has(p.id) ? ['moved', 'pindah posisi'] : ch.outs.has(p.id) ? ['out', 'keluar'] : null;
      const sub = (st ? 'Inti · ' + role : 'Cadangan') + ' · #' + p.num;
      return `<tr class="click" data-act="player" data-id="${p.id}">
        <td><div class="t-pl">${TJ.avatar(p, ...kitFor(p.pos), null, 36)}<div><div class="t-name">${esc(p.name)}${p.fresh ? '<em class="lbl new">Baru</em>' : ''}</div><div class="t-sub ${chg ? chg[0] : ''}">${sub}${chg ? ' · ' + chg[1] : ''}</div></div></div></td>
        <td>${posPill(p.pos)}</td>
        <td class="num"><span class="ovr-b ${attrCls(TJ.ovr(p))}">${TJ.ovr(p)}</span></td>
        <td class="num muted">${p.pot}</td>
        ${['tnd', 'akr', 'ktr', 'kpr'].map((k) => `<td class="num av ${keyAttr(p, k)} ${attrCls(p[k])}">${p[k]}</td>`).join('')}
        <td class="num">${p.apps}</td><td class="num">${p.goals}</td>
        <td class="num">${TJ.money(TJ.sellPrice(p))}</td>
              </tr>`;
    }).join('');
    const filters = [['ALL', 'Semua'], ...POS_LIST.map((r) => [r, POS_FULL[r]])].map(([f, l]) => `<button class="pill sm ${sq.filter === f ? 'on' : ''}" data-act="sq-filter" data-f="${f}">${f !== 'ALL' ? `<i class="pdot ${f}"></i>` : ''}${l}</button>`).join('');
    return `<div class="card-head"><h2>Daftar pemain</h2><div class="pills">${filters}</div></div>
      <div class="tbl-wrap"><table class="tbl squad-tbl"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted small">Angka tebal adalah atribut utama posisinya. Arahkan kursor ke judul kolom untuk keterangan, klik untuk mengurutkan.</p>`;
  }

  // Pilih & tukar pemain
  function applySelectionUI() {
    const items = $$('#scr-hub .swap[data-pid]');
    const bar = $('#sel-bar');
    const pitch = $('#scr-hub .vpitch');
    const clear = (c) => { c.classList.remove('sel', 'target', 'drop'); const d = c.querySelector('.dl'); if (d) { d.textContent = ''; d.className = 'dl'; } };
    if (sq.sel == null || !player(sq.sel) || tab !== 'skuad') {
      sq.sel = null;
      items.forEach(clear);
      if (bar) bar.classList.add('hidden');
      if (pitch) pitch.classList.remove('selecting');
      return;
    }
    const sel = sq.sel;
    const cur = TJ.userRating(C);
    const selIn = C.lineup.includes(sel);
    items.forEach((c) => {
      const pid = +c.dataset.pid;
      clear(c);
      if (pid === sel) { c.classList.add('sel'); return; }
      const otherIn = C.lineup.includes(pid);
      if (!selIn && !otherIn) return;
      const tmp = C.lineup.slice();
      const ia = tmp.indexOf(sel), ib = tmp.indexOf(pid);
      if (ia >= 0 && ib >= 0) { tmp[ia] = pid; tmp[ib] = sel; } else if (ia >= 0) tmp[ia] = pid; else tmp[ib] = sel;
      const dv = TJ.ratingWith(C, tmp) - cur;
      c.classList.add('target');
      const d = c.querySelector('.dl');
      if (d) { d.textContent = fmtDelta(dv); d.className = 'dl ' + (dv > 0.05 ? 'up' : dv < -0.05 ? 'down' : 'zero'); }
    });
    if (pitch) pitch.classList.add('selecting');
    const p = player(sel);
    if (bar) {
      bar.innerHTML = `<div class="sb-in">${posPill(p.pos)}<b>${esc(p.name)}</b><span class="sb-ovr">OVR ${TJ.ovr(p)}</span>
        <span class="sb-hint">${selIn ? 'Pilih pemain lain untuk ditukar' : 'Pilih pemain inti yang akan digantikan'}</span>
        <button class="btn ghost sm" data-act="player" data-id="${p.id}">Detail</button>
        <button class="btn icon ghost sm" data-act="desel" aria-label="Batal pilih">${I('close')}</button></div>`;
      bar.classList.remove('hidden');
    }
  }

  function cardTap(pid) {
    if (sq.sel == null) { sq.sel = pid; applySelectionUI(); return; }
    if (sq.sel === pid) { sq.sel = null; applySelectionUI(); return; }
    const a = sq.sel;
    if (!C.lineup.includes(a) && !C.lineup.includes(pid)) { sq.sel = pid; applySelectionUI(); return; }
    doSwap(a, pid);
  }

  function doSwap(a, b) {
    const before = TJ.userRating(C);
    const r = TJ.swapLineup(C, a, b);
    if (!r) { sq.sel = b; applySelectionUI(); return; }
    sq.sel = null;
    TJ.save(C);
    const d = TJ.userRating(C) - before;
    const dTxt = ` <span class="delta ${d > 0.05 ? 'up' : d < -0.05 ? 'down' : 'zero'}">${fmtDelta(d)}</span>`;
    if (r.type === 'swap') toast(`${esc(firstName(player(a).name))} dan ${esc(firstName(player(b).name))} bertukar posisi${dTxt}`, d >= 0 ? 'good' : 'bad');
    else toast(`${esc(firstName(player(r.inId).name))} masuk, ${esc(firstName(player(r.outId).name))} keluar${dTxt}`, d >= 0 ? 'good' : 'bad');
    TJ.Sound.swap();
    renderHub();
    [a, b].forEach((id) => $$(`#scr-hub .swap[data-pid="${id}"]`).forEach((el) => el.classList.add('pop')));
  }

  // Ganti formasi sambil mempertahankan pemain inti
  function refitLineup(formation) {
    const side = TJ.TIERS[C.tierIdx].side;
    const slots = TJ.formationSlots(side, formation);
    const starters = TJ.lineupPlayers(C).filter(Boolean);
    const used = new Set();
    const out = new Array(slots.length).fill(null);
    ['KIP', 'PEN', 'GEL', 'BEK'].forEach((role) => {
      slots.forEach((s, i) => {
        if (s.role !== role) return;
        let best = null, bv = -1;
        starters.forEach((p) => {
          if (used.has(p.id)) return;
          const v = TJ.ovr(p, role) + (p.pos === role ? 3 : 0);
          if (v > bv) { bv = v; best = p; }
        });
        if (best) { used.add(best.id); out[i] = best.id; }
      });
    });
    C.formation = formation;
    C.lineup = out;
    TJ.validateLineup(C);
  }

  // Seret & lepas (mouse), ketuk (sentuh)
  let pdown = null;
  document.addEventListener('pointerdown', (e) => {
    const item = e.target.closest && e.target.closest('#scr-hub .swap[data-pid]');
    if (!item || e.button > 0) return;
    pdown = { pid: +item.dataset.pid, x: e.clientX, y: e.clientY, item, drag: false, mouse: e.pointerType === 'mouse' };
  });
  document.addEventListener('pointermove', (e) => {
    if (!pdown) return;
    if (!pdown.drag) {
      if (!pdown.mouse || Math.hypot(e.clientX - pdown.x, e.clientY - pdown.y) < 7) return;
      pdown.drag = true;
      sq.sel = pdown.pid;
      applySelectionUI();
      const p = player(pdown.pid);
      const g = $('#drag-ghost');
      g.innerHTML = `<div class="drag-chip">${TJ.avatar(p, ...kitFor(p.pos), null, 30)}<b>${esc(p.name)}</b><span>${TJ.ovr(p)}</span></div>`;
      g.classList.remove('hidden');
      pdown.item.classList.add('dragging');
      document.body.classList.add('is-dragging');
      hideTip();
    }
    $('#drag-ghost').style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 10}px)`;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const t = el && el.closest('#scr-hub .swap[data-pid]');
    $$('#scr-hub .swap.drop').forEach((c) => { if (c !== t) c.classList.remove('drop'); });
    if (t && t.classList.contains('target')) t.classList.add('drop');
  });
  document.addEventListener('pointerup', (e) => {
    if (!pdown) return;
    const st = pdown;
    pdown = null;
    if (st.drag) {
      $('#drag-ghost').classList.add('hidden');
      document.body.classList.remove('is-dragging');
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const t = el && el.closest('#scr-hub .swap[data-pid]');
      if (t && +t.dataset.pid !== st.pid && t.classList.contains('target')) doSwap(st.pid, +t.dataset.pid);
      else { st.item.classList.remove('dragging'); sq.sel = null; applySelectionUI(); }
    } else if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < 12) cardTap(st.pid);
  });
  document.addEventListener('pointercancel', () => {
    if (pdown && pdown.drag) { $('#drag-ghost').classList.add('hidden'); document.body.classList.remove('is-dragging'); }
    pdown = null;
  });

  function playerModal(id) {
    const p = player(id);
    if (!p) return;
    const i = C.lineup.indexOf(p.id);
    const slots = TJ.formationSlots(TJ.TIERS[C.tierIdx].side, C.formation);
    const ovr = TJ.ovr(p);
    const bar = (k) => `<div class="attr ${keyAttr(p, k)} ${attrCls(p[k])}" data-tip="${esc(TIP[k])}"><span>${k.toUpperCase()}</span><div class="abar"><i style="width:${p[k]}%"></i></div><b>${p[k]}</b></div>`;
    dialog({
      eyebrow: (i >= 0 ? 'Pemain inti · ' + POS_FULL[slots[i].role] : 'Cadangan') + ' · #' + p.num,
      title: esc(p.name), wide: true,
      body: `<div class="pd">
        <div class="pd-left">${TJ.avatar(p, ...kitFor(p.pos), p.num, 120)}<span class="ovr-big ${attrCls(ovr)}"><b>${ovr}</b><small>OVR</small></span><div class="row wrap gap6 center">${posPill(p.pos, true)}${p.fresh ? '<em class="lbl new">Baru</em>' : ''}</div></div>
        <div class="pd-right">
          ${['tnd', 'akr', 'ktr', 'kpr'].map(bar).join('')}
          <div class="pd-pot" data-tip="${esc(TIP.pot)}"><div class="kv"><span>OVR <b>${ovr}</b></span><span>Potensi <b>${p.pot}</b></span></div><div class="progress"><i style="width:${Math.min(100, Math.round((ovr / Math.max(1, p.pot)) * 100))}%"></i></div>
            <span class="muted small">${ovr >= p.pot ? 'Sudah mencapai potensi maksimal.' : 'Masih bisa berkembang ' + (p.pot - ovr) + ' poin.'}</span></div>
          <div class="stats3"><div><b>${p.apps}</b><span>Laga</span></div><div><b>${p.goals}</b><span>Gol</span></div><div><b>${TJ.money(TJ.sellPrice(p))}</b><span>Nilai jual</span></div></div>
        </div></div>`,
      actions: `<button class="btn danger" data-act="sell" data-id="${p.id}">Jual pemain</button><button class="btn primary" data-act="close-modal">Tutup</button>`,
    });
  }

  // ---------- Latihan ----------
  const TRAIN = [
    ['seimbang', 'Semua atribut berkembang merata.', POS_LIST],
    ['tendangan', 'Tendangan lebih keras dan lebih jauh.', ['PEN', 'BEK']],
    ['akurasi', 'Umpan dan tembakan lebih tepat sasaran.', ['GEL', 'PEN']],
    ['kontrol', 'Lebih mudah merebut dan menguasai bola.', ['BEK', 'GEL']],
    ['kiper', 'Refleks dan tangkapan kiper lebih baik.', ['KIP']],
  ];
  function viewTraining() {
    const list = sortPlayers(C.squad, { key: 'pos', dir: 1 }).map((p) => {
      const o = TJ.ovr(p);
      const pct = Math.min(100, Math.round((o / Math.max(1, p.pot)) * 100));
      return `<div class="grow ${p.pos}">${posPill(p.pos)}<span class="g-pl">${TJ.avatar(p, ...kitFor(p.pos), null, 28)}<span class="g-n">${esc(p.name)}</span></span><b class="g-o ${attrCls(o)}">${o}</b>
        <div class="gbar" data-tip="${esc('OVR ' + o + ' dari potensi ' + p.pot)}"><i style="width:${pct}%"></i></div><span class="g-p muted small">${o >= p.pot ? 'Maksimal' : 'POT ' + p.pot}</span></div>`;
    }).join('');
    return `<div class="page">
      <div class="page-head"><div><div class="muted">Fokus latihan berlaku setiap selesai laga. Pemain inti berkembang lebih cepat.</div></div></div>
      <section class="card"><h2>Fokus latihan</h2><div class="opt-grid">${TRAIN.map(([k, d, roles]) => `<button class="opt ${C.training === k ? 'on' : ''}" data-act="train" data-k="${k}" aria-pressed="${C.training === k}">
        <span class="radio"></span><span class="opt-t">${TJ.TRAINING[k].replace(/ \(.*\)/, '')}</span><span class="opt-d muted">${d}</span><span class="opt-r">${roles.map((r) => `<span class="pos ${r}">${r}</span>`).join('')}</span></button>`).join('')}</div></section>
      <section class="card"><h2>Perkembangan menuju potensi</h2><div class="grow-list">${list}</div></section>
    </div>`;
  }

  // ---------- Bursa ----------
  function viewMarket() {
    const full = C.squad.length >= TJ.MAX_SQUAD;
    let list = C.market.filter((p) => mk.filter === 'ALL' || p.pos === mk.filter);
    list = list.slice().sort(mk.sort === 'price' ? (a, b) => TJ.priceOf(a) - TJ.priceOf(b) : mk.sort === 'pot' ? (a, b) => b.pot - a.pot : (a, b) => TJ.ovr(b) - TJ.ovr(a));
    const cards = list.map((p) => {
      const price = TJ.priceOf(p);
      const can = !full && C.money >= price;
      const why = full ? 'Skuad penuh' : C.money < price ? 'Kas kurang ' + TJ.money(price - C.money) : '';
      return `<article class="mcard">
        <div class="mc-top">${posPill(p.pos, true)}<span class="muted small" data-tip="${esc(TIP.pot)}">POT ${p.pot}</span></div>
        <div class="mc-main">${TJ.avatar(p, ...kitFor(p.pos, ['#9AA5BD', '#FFFFFF']), null, 58)}<span class="mc-ovr ${attrCls(TJ.ovr(p))}" data-tip="${esc(TIP.ovr)}">${TJ.ovr(p)}</span><div class="mc-name">${esc(p.name)}</div></div>
        <div class="mc-attrs">${['tnd', 'akr', 'ktr', 'kpr'].map((k) => `<div class="${keyAttr(p, k)} ${attrCls(p[k])}" data-tip="${esc(TIP[k])}"><span>${k.toUpperCase()}</span><b>${p[k]}</b></div>`).join('')}</div>
        <div class="mc-foot"><span class="mc-price">${TJ.money(price)}</span><button class="btn primary sm" data-act="buy" data-id="${p.id}" ${can ? '' : 'disabled'}>Rekrut</button></div>
        ${why ? `<div class="muted small">${esc(why)}</div>` : ''}
      </article>`;
    }).join('');
    const filters = [['ALL', 'Semua'], ...POS_LIST.map((r) => [r, POS_FULL[r]])].map(([f, l]) => `<button class="pill sm ${mk.filter === f ? 'on' : ''}" data-act="mk-filter" data-f="${f}">${f !== 'ALL' ? `<i class="pdot ${f}"></i>` : ''}${l}</button>`).join('');
    const sorts = [['ovr', 'OVR'], ['pot', 'Potensi'], ['price', 'Harga']].map(([k, l]) => `<button class="pill sm ${mk.sort === k ? 'on' : ''}" data-act="mk-sort" data-k="${k}">${l}</button>`).join('');
    return `<div class="page">
      <div class="page-head"><div><div class="muted">Kas ${TJ.money(C.money)} · skuad ${C.squad.length} dari ${TJ.MAX_SQUAD} · daftar diperbarui setiap selesai laga</div></div></div>
      <div class="row wrap between"><div class="pills">${filters}</div><div class="pills">${sorts}</div></div>
      <div class="mk-grid">${cards || '<p class="muted">Tidak ada pemain untuk filter ini.</p>'}</div>
    </div>`;
  }

  // ---------- Kompetisi ----------
  function tableHtml(comp, ids, promote) {
    const st = TJ.standings(comp, ids);
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Tim</th><th class="num" data-tip="Jumlah laga dimainkan">Main</th><th class="num" data-tip="Menang">M</th><th class="num" data-tip="Seri">S</th><th class="num" data-tip="Kalah">K</th><th class="num" data-tip="Selisih gol">SG</th><th class="num" data-tip="Poin (menang 3, seri 1)">Poin</th></tr></thead><tbody>
      ${st.map((s, i) => { const t = TJ.teamById(comp, s.id); return `<tr class="${s.id === 0 ? 'me' : ''}"><td><span class="rk ${i < promote ? 'zone' : ''}">${i + 1}</span>${badge(t.colors, t.short, 22, t.logo)}<span class="t-team">${esc(t.name)}</span></td><td class="num">${s.p}</td><td class="num">${s.w}</td><td class="num">${s.d}</td><td class="num">${s.l}</td><td class="num">${s.gf - s.ga > 0 ? '+' : ''}${s.gf - s.ga}</td><td class="num"><b>${s.pts}</b></td></tr>`; }).join('')}
      </tbody></table></div>`;
  }
  function scoreStr(f) {
    if (!f.played) return '<span class="muted">vs</span>';
    return f.hg + '–' + f.ag + (f.ph != null ? ` <small class="muted">(p ${f.ph}–${f.pa})</small>` : '');
  }
  function viewComp(tier) {
    const comp = C.comp;
    let html = `<div class="page-head"><div><h1 class="display md">${esc(tier.name)}</h1><div class="muted">Musim ${C.season} · ${tier.format === 'league' ? 'Liga' : tier.format === 'cup' ? 'Sistem gugur' : 'Fase grup dan gugur'} · ${tier.side} lawan ${tier.side}</div></div></div>`;
    if (comp.format === 'league') html += `<section class="card"><div class="card-head"><h2>Klasemen</h2><span class="muted small">Zona naik: peringkat ${tier.promote === 1 ? '1' : '1–' + tier.promote}</span></div>${tableHtml(comp, comp.teams.map((t) => t.id), tier.promote)}</section>`;
    if (comp.groups) html += `<div class="grid2">${comp.groups.map((g, i) => `<section class="card"><h2>Grup ${'ABCD'[i]}</h2>${tableHtml(comp, g, 2)}</section>`).join('')}</div>`;
    const ko = comp.fixtures.filter((f) => f.group == null && comp.format !== 'league');
    if (ko.length) {
      const rounds = [...new Set(ko.map((f) => f.round))].sort((a, b) => a - b);
      html += `<section class="card"><h2>Babak gugur</h2><div class="hscroll"><div class="bracket">${rounds.map((r) => {
        const fs = ko.filter((f) => f.round === r);
        return `<div class="col"><h3>${esc(fs[0].stage)}</h3>${fs.map((f) => {
          const w = f.played ? TJ.koWinner(f) : null;
          const line = (id, gl, pg) => { const t = TJ.teamById(comp, id); return `<div class="${w === id ? 'w' : ''} ${id === 0 ? 'me' : ''}">${badge(t.colors, t.short, 18, t.logo)}<span>${esc(t.name)}</span><b>${f.played ? gl + (pg != null ? ' (' + pg + ')' : '') : ''}</b></div>`; };
          return `<div class="tie">${line(f.h, f.hg, f.ph)}${line(f.a, f.ag, f.pa)}</div>`;
        }).join('')}</div>`;
      }).join('')}${comp.champion != null ? `<div class="col"><h3>Juara</h3><div class="tie champ"><div class="w">${badge(TJ.teamById(comp, comp.champion).colors, TJ.teamById(comp, comp.champion).short, 18, TJ.teamById(comp, comp.champion).logo)}<span>${esc(TJ.teamById(comp, comp.champion).name)}</span></div></div></div>` : ''}</div></div></section>`;
    }
    const rounds = [...new Set(comp.fixtures.filter((f) => comp.format === 'league' || f.group != null).map((f) => f.round))].sort((a, b) => a - b);
    if (rounds.length) {
      html += `<section class="card"><h2>Jadwal dan hasil</h2>${rounds.map((r) => {
        const fs = comp.fixtures.filter((f) => f.round === r && (comp.format === 'league' || f.group != null));
        return `<h3 class="round-h">${comp.format === 'league' ? 'Pekan ' + r : 'Matchday ' + r}</h3><div class="fixtures">${fs.map((f) => { const H = TJ.teamById(comp, f.h), A = TJ.teamById(comp, f.a); return `<div class="fx ${f.h === 0 || f.a === 0 ? 'me' : ''}"><span class="h">${esc(H.name)} ${badge(H.colors, H.short, 18, H.logo)}</span><span class="s">${scoreStr(f)}</span><span class="a">${badge(A.colors, A.short, 18, A.logo)} ${esc(A.name)}</span></div>`; }).join('')}</div>`;
      }).join('')}</section>`;
    }
    return `<div class="page">${html}</div>`;
  }

  // ---------- Riwayat ----------
  function viewHistory() {
    const wins = C.history.filter((h) => h.champion);
    const top = C.squad.filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 5);
    return `<div class="page">
      <div class="page-head"><div><div class="muted">${esc(coach(C.manager))} · ${C.history.length} musim selesai · ${wins.length} gelar juara</div></div></div>
      <div class="grid2">
        <section class="card"><h2>Gelar juara</h2>${wins.length ? `<ul class="list">${wins.map((h) => `<li>${I('trophy')}<span>${esc(h.tier)}</span><span class="muted small r">Musim ${h.season}</span></li>`).join('')}</ul>` : '<p class="muted">Belum ada gelar. Juarai kompetisi untuk mengisinya.</p>'}</section>
        <section class="card"><h2>Perjalanan karier</h2>${C.history.length ? `<ul class="list">${C.history.slice().reverse().map((h) => `<li><span class="muted small">M${h.season}</span><span>${esc(h.tier)}</span><span class="${h.champion ? 'ink' : 'muted'} small r">${esc(h.text)}</span></li>`).join('')}</ul>` : '<p class="muted">Belum ada musim yang selesai.</p>'}</section>
      </div>
      <section class="card"><h2>Top skor skuad</h2>${top.length ? `<ul class="list">${top.map((p, i) => `<li><span class="rk">${i + 1}</span>${posPill(p.pos)}<span>${esc(p.name)}</span><b class="r">${p.goals} gol</b></li>`).join('')}</ul>` : '<p class="muted">Belum ada gol.</p>'}</section>
    </div>`;
  }

  // ================= PERTANDINGAN =================
  let S3 = null;
  let M = null, R = null, MC = null, raf = 0, lastT = 0, ending = false, drag = null, pens = null, pendingCfg = null;
  const ui = { aim: null, lob: false, assist: 'sebagian', kits: null, roleRings: true };
  const hudCache = {};

  function oppMentality(t) {
    const ur = TJ.userRating(C);
    return t.rating > ur + 4 ? 'menyerang' : t.rating < ur - 4 ? 'bertahan' : 'seimbang';
  }

  function careerMatchCfg(f) {
    const tier = TJ.TIERS[C.tierIdx];
    const comp = C.comp;
    const mkTeam = (id) => {
      const t = TJ.teamById(comp, id);
      if (id === 0) return { name: t.name, short: t.short, colors: t.colors, logo: t.logo, formation: C.formation, mentality: C.mentality, players: TJ.lineupPlayers(C), human: true, skill: 0.8 };
      return { name: t.name, short: t.short, colors: t.colors, logo: t.logo, formation: t.formation, mentality: oppMentality(t), players: TJ.opponentLineup(C, t), human: false, skill: Math.min(0.95, 0.5 + C.tierIdx * 0.045) };
    };
    return {
      mode: 'career', fixture: f, side: tier.side, halfTurns: tier.halfTurns, knockout: TJ.isKnockout(comp, f), theme: tier.theme, pitch: tier.pitch,
      gimmick: settings.gimmicks ? tier.gimmick : null, tierId: tier.id,
      attrBase: (tier.ovr[0] + tier.ovr[1]) / 2, teams: [mkTeam(f.h), mkTeam(f.a)], title: f.stage + ' · ' + tier.name,
    };
  }

  function showVs(cfg) {
    pendingCfg = cfg;
    const [a, b] = cfg.teams;
    const kits = TJ.resolveKits(a.colors, b.colors);
    const rating = (t) => TJ.teamRatingFromPlayers(t.players, cfg.side, t.formation).toFixed(0);
    const tip = MATCH_TIPS[Math.floor(Math.random() * MATCH_TIPS.length)];
    const team = (t, k) => `<div class="vs-team">${badge(k, t.short, 120, t.logo)}<div class="vs-name">${esc(t.name)}</div>
      <div class="vs-stats"><span><small>Formasi</small><b>${esc(t.formation)}</b></span><span><small>Kekuatan</small><b>${rating(t)}</b></span></div><span class="tag ${t.human ? 'you' : ''}">${t.human ? 'Kamu' : 'CPU'}</span></div>`;
    $('#scr-vs').innerHTML = `<div class="vs-bg" style="--c1:${kits[0][0]};--c2:${kits[1][0]}" aria-hidden="true"><i class="l"></i><i class="r"></i></div><div class="scroll"><div class="vs">
      <div class="eyebrow">${I('whistle')} ${esc(cfg.title || 'Laga persahabatan')}</div>
      <div class="vs-teams">${team(a, kits[0])}<span class="vs-x">VS</span>${team(b, kits[1])}</div>
      <div class="vs-notes">
        <p class="vs-tip">${I('info')} <span><b>Tips</b>${esc(tip)}</span></p>
        ${cfg.gimmick ? `<p class="vs-tip">${I('bolt')} <span><b>Kondisi lapangan</b>${esc(TJ.GIMMICKS[cfg.gimmick])}</span></p>` : ''}
      </div>
      <div class="row wrap center"><button class="btn outline lg" data-act="vs-back">${I('back')} Kembali</button><button class="btn primary lg kick" data-act="kickoff">${I('whistle')} Kick-off</button></div>
    </div></div>`;
    show('scr-vs');
  }

  function startMatch(cfg) {
    MC = cfg;
    ending = false; pens = null; drag = null;
    ui.aim = null; ui.lob = false; ui.assist = settings.assist; ui.roleRings = settings.roleRings;
    ui.kits = TJ.resolveKits(cfg.teams[0].colors, cfg.teams[1].colors);
    const teams = cfg.teams.map((t, i) => Object.assign({}, t, { colors: ui.kits[i] }));
    R = null;
    M = new TJ.Match({ side: cfg.side, halfTurns: cfg.halfTurns, knockout: cfg.knockout, attrBase: cfg.attrBase, pitch: cfg.pitch, gimmick: cfg.gimmick, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, teams, onEvent: onMatchEvent });
    renderMatchShell();
    R = new TJ.Renderer($('#pitch'), M, cfg.theme);
    S3 = new TJ.Shot3D($('#pitch-wrap'), M, { theme: cfg.theme, tierId: cfg.tierId, kits: ui.kits, getAssist: () => ui.assist });
    ui.shotSkip = -1;
    show('scr-match');
    Object.keys(hudCache).forEach((k) => delete hudCache[k]);
    resizeMatch();
    TJ.Sound.whistle(false);
    if (M.weather && M.weather.on) setTimeout(() => bigMsg('Hujan deras', 'Lapangan becek, bola bisa tertahan di genangan', 2200), 400);
    cancelAnimationFrame(raf);
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function renderMatchShell() {
    const t = MC.teams, k = ui.kits;
    $('#scr-match').innerHTML = `
      <div class="m-top"><div class="m-top-in">
        <div class="m-team" style="--tc:${k[0][0]}">${badge(k[0], t[0].short, 38, t[0].logo)}<span class="m-name">${esc(t[0].name)}</span></div>
        <div class="m-board" id="m-board"><div class="m-score" id="sb-score">0–0</div><div class="m-min" id="sb-min">0'</div></div>
        <div class="m-team r" style="--tc:${k[1][0]}"><span class="m-name">${esc(t[1].name)}</span>${badge(k[1], t[1].short, 38, t[1].logo)}</div>
      </div></div>
      <div class="m-turn"><div class="m-info" id="turn-info"></div><div class="m-timer"><i id="turn-bar"></i></div></div>
      <div class="pitch-wrap" id="pitch-wrap"><canvas id="pitch"></canvas><button class="btn primary sm shoot-fab hidden" id="b-shoot" data-act="m-shoot">Tembak ke gawang</button><div class="big-msg hidden" id="big-msg"><div class="bm-card"></div></div><div id="pens-box"></div></div>
      <div class="m-bottom"><div class="m-bottom-in">
        <div class="seg" role="group" aria-label="Jenis tendangan" data-tip="<b>Jenis tendangan</b>Datar menyusur tanah dan bisa terhalang pemain. Lambung melayang di atas pemain, tetapi kurang akurat. Tombol L untuk berganti.">
          <button class="on" data-act="m-lob" data-v="0" id="b-flat">Datar</button><button data-act="m-lob" data-v="1" id="b-lob">Lambung</button>
        </div>
        <div class="m-ticker" id="ticker"></div>
        <div class="m-ctrls">
          ${t.some((x) => x.human) ? '<button class="btn outline sm" data-act="m-auto" id="b-auto" data-tip="Biarkan AI bermain untukmu">Auto</button>' : ''}
          <button class="btn outline sm" data-act="m-speed" id="b-speed" data-tip="Kecepatan permainan">1×</button>
          <button class="btn icon outline sm" data-act="m-sound" id="b-sound" aria-label="Suara" data-tip="Suara">${I(settings.sound ? 'sound' : 'mute')}</button>
          ${themeBtn().replace('btn icon ghost', 'btn icon outline sm')}
          <button class="btn outline sm" data-act="m-quit" data-tip="Hitung sisa laga secara otomatis">Simulasikan sisa</button>
        </div>
      </div></div>`;
    const cv = $('#pitch');
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', () => { drag = null; ui.aim = null; });
  }

  function resizeMatch() {
    if (!R || $('#scr-match').classList.contains('hidden')) return;
    const w = $('#pitch-wrap');
    const cs = getComputedStyle(w);
    const px = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), py = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    R.resize(w.clientWidth - px, w.clientHeight - py);
    if (S3) S3.resize();
  }
  window.addEventListener('resize', resizeMatch);

  function onDown(e) {
    if (!M || !M.isHumanTurn() || (S3 && S3.isOpen)) return;
    TJ.Sound.unlock();
    e.preventDefault();
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
    drag = { start: R.toWorld(e.clientX, e.clientY) };
    ui.aim = null;
  }
  function onMove(e) {
    if (!drag) return;
    if (!M.isHumanTurn()) { drag = null; ui.aim = null; return; }
    const cur = R.toWorld(e.clientX, e.clientY);
    const dx = drag.start.x - cur.x, dy = drag.start.y - cur.y;
    const len = Math.hypot(dx, dy);
    ui.aim = { angle: Math.atan2(dy, dx), power: Math.min(1, len / 210), pull: Math.min(len, 210) };
  }
  function onUp() {
    if (!drag) return;
    const a = ui.aim;
    drag = null;
    ui.aim = null;
    if (a && a.power >= 0.06 && M.isHumanTurn()) M.kick(a.angle, a.power, ui.lob);
  }

  function bigMsg(title, sub, ms) {
    const el = $('#big-msg');
    if (!el) return;
    const card = el.querySelector('.bm-card');
    card.innerHTML = `<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
    el.classList.remove('hidden');
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    clearTimeout(bigMsg.t);
    bigMsg.t = setTimeout(() => el.classList.add('hidden'), ms || 1800);
  }

  let lastBounce = 0, lastSplash = 0;
  function onMatchEvent(type, d) {
    if (!R) return;
    const S = TJ.Sound;
    switch (type) {
      case 'kick':
        if (d.strike) { S.strike(); R.ring(M.ball.x, M.ball.y, '#F0923B'); R.shakeIt(0.4); } else S.kick(d.power || 0.5);
        R.dust(M.ball.x, M.ball.y);
        break;
      case 'bounce': {
        const now = performance.now();
        if (now - lastBounce > 90) { S.bounce(); lastBounce = now; }
        break;
      }
      case 'blast': S.bounce(); R.ring(M.ball.x, M.ball.y, '#F0A23B'); break;
      case 'post': S.post(); R.shakeIt(0.2); break;
      case 'goal': {
        S.goal();
        R.ring(M.ball.x, M.ball.y, '#FFFFFF');
        R.shakeIt(0.5);
        const gi = M.goalInfo;
        bigMsg('Gol', gi ? (d.own ? 'Bunuh diri · ' : '') + gi.name + ' · ' + M.teams[d.team].name : '', 2200);
        const b = $('#m-board');
        if (b) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }
        break;
      }
      case 'turnover': if (d.kind === 'save') S.save(); break;
      case 'halftime': S.whistle(false); setTimeout(() => S.whistle(false), 350); bigMsg('Turun minum', M.score.join('–'), 2300); break;
      case 'secondhalf': S.whistle(false); break;
      case 'fulltime': S.whistle(true); bigMsg('Laga selesai', M.score.join('–'), 2000); break;
      case 'pens': S.whistle(true); bigMsg('Adu penalti', 'Skor imbang ' + M.score.join('–'), 1600); break;
      case 'interrupt': {
        S.whistle(false);
        if (d.kind === 'traffic') S.vehicle(d.vehicle, d.dur / M.speed);
        else if (d.kind === 'flat') {
          if (d.pop) { S.pop(); R.burst(M.ball.x, M.ball.y); R.shakeIt(0.3); } else S.hiss();
        } else if (d.kind === 'stuck') S.bounce();
        bigMsg(d.title, d.sub, 1900);
        break;
      }
      case 'stuckfall': S.bounce(); break;
      case 'shotev': {
        if (d.sound === 'save') S.save();
        else if (d.sound === 'post') { S.post(); R.shakeIt(0.25); }
        else if (d.sound === 'block') S.bounce();
        else if (d.sound === 'miss') S.groan();
        if (d.title) bigMsg(d.title, d.sub, 1400);
        break;
      }
      case 'newball': S.whoosh(); break;
      case 'rain': S.whoosh(); bigMsg(d.title, d.sub, 2200); break;
      case 'splash': {
        const now = performance.now();
        if (now - lastSplash > 140) { S.splash(); lastSplash = now; }
        R.splash(d.x, d.y, d.big);
        break;
      }
      default: break;
    }
  }

  function setText(id, html) {
    if (hudCache[id] === html) return;
    hudCache[id] = html;
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  function updateHud() {
    setText('sb-score', M.score[0] + '–' + M.score[1]);
    const half = M.phase === 'pens' || M.pens ? 'Penalti' : M.half === 1 ? 'Babak 1' : 'Babak 2';
    setText('sb-min', `${M.minute()}' · ${half}${M.weather && M.weather.on ? ' · Hujan' : ''}`);
    let info;
    const human = M.isHumanTurn();
    if (M.phase === 'aim') {
      const h = M.holder, t = M.teams[h.team];
      if (human) {
        const who = M.teams[0].human && M.teams[1].human ? esc(t.name) : 'Giliranmu';
        info = `<span class="who">${who}</span>${TJ.faceHtml(h.p, 28)}<b>#${h.num} ${esc(h.p.name)}</b>${posPill(h.slot.role)}<span class="muted">TND ${h.p.tnd} · AKR ${h.p.akr}</span>` +
          (h.meter >= 5 ? '<b class="fire">Power strike siap</b>' : `<span class="muted">${S3 && S3.isOpen ? 'Swipe ke arah gawang' : 'Tarik mundur lalu lepas'}</span>`);
      } else info = `<span class="who cpu">${esc(t.name)}</span><span class="muted">sedang menyusun tendangan…</span>`;
    } else if (M.phase === 'roll') info = '<span class="muted">Bola bergulir…</span>';
    else if (M.phase === 'shot') info = '<b>Tembakan!</b>';
    else if (M.phase === 'interrupt' && M.intr) info = `<b>${esc(M.intr.title)}</b><span class="muted">laga dihentikan sebentar</span>`;
    else if (M.phase === 'goal') info = '<b>Gol</b>';
    else if (M.phase === 'halftime') info = '<span class="muted">Turun minum</span>';
    else if (M.phase === 'over') info = '<span class="muted">Pertandingan selesai</span>';
    else if (M.phase === 'pens') info = '<span class="muted">Adu penalti</span>';
    else info = '<span class="muted">…</span>';
    setText('turn-info', info);
    const bar = $('#turn-bar');
    if (bar) {
      const pct = human ? Math.max(0, (M.timer / TJ.PITCH.TURN_TIME) * 100) : 100;
      bar.style.width = pct + '%';
      bar.parentElement.classList.toggle('idle', !human);
      bar.parentElement.classList.toggle('urgent', human && M.timer < 5);
    }
    const f = M.feed[0];
    setText('ticker', f ? `<b>${f.min}'</b> ${esc(f.msg)}` : '');
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - lastT) / 1000));
    lastT = ts;
    if (!pens) M.update(dt);
    // Tampilan tembakan 3D saat giliranmu di depan gawang
    if (S3) {
      const zone = settings.shot3d && M.phase === 'aim' && M.isHumanTurn() && M.inShotZone(M.holder);
      const want = (zone && ui.shotSkip !== M.turnSeq) || (M.shot && M.shot.t < M.shot.tEnd);
      if (want) S3.show(); else S3.hide();
      S3.draw(dt);
      const fab = $('#b-shoot');
      if (fab) fab.classList.toggle('hidden', !(zone && ui.shotSkip === M.turnSeq));
    }
    if (!M.isHumanTurn() && drag) { drag = null; ui.aim = null; }
    updateHud();
    R.draw(dt, ui);
    TJ.Sound.rain(!!(M.weather && M.weather.on) && M.phase !== 'over' && !pens);
    if (M.phase === 'pens' && !pens) { pens = { pending: true }; setTimeout(startPens, 1500); }
    if (M.phase === 'over' && !ending) { ending = true; setTimeout(finishMatch, 1900); }
    raf = requestAnimationFrame(loop);
  }

  // ---------- Adu penalti ----------
  function startPens() {
    const shooters = [0, 1].map((t) => M.teamCards(t).filter((c) => !c.isGK).sort((a, b) => {
      const pr = { PEN: 0, GEL: 1, BEK: 2 };
      return pr[a.slot.role] - pr[b.slot.role] || b.a.akr - a.a.akr;
    }));
    pens = { score: [0, 0], taken: [[], []], turn: 0, shooters, aim: null, busy: false, msg: '' };
    renderPens();
  }
  function pensDecided() {
    const [a, b] = pens.score, ta = pens.taken[0].length, tb = pens.taken[1].length;
    if (ta <= 5 && tb <= 5 && !(ta === 5 && tb === 5)) return a + (5 - ta) < b || b + (5 - tb) < a;
    return ta === tb && a !== b;
  }
  function renderPens() {
    const st = pens.turn, kt = 1 - st;
    const shooter = pens.shooters[st][pens.taken[st].length % pens.shooters[st].length];
    const keeper = M.gkOf(kt);
    const hs = M.teams[st].human, hk = M.teams[kt].human;
    let prompt = '', zones = false;
    if (!pens.busy && M.phase === 'pens') {
      if (hs && pens.aim == null) { prompt = `${esc(M.teams[st].name)}: pilih arah tendangan ${esc(shooter.p.name)}`; zones = true; }
      else if (hk) { prompt = `${esc(M.teams[kt].name)}: tebak arah, kiper ${esc(keeper.p.name)} melompat ke…${hs ? ' <span class="muted">(penendang jangan melihat)</span>' : ''}`; zones = true; }
      else prompt = `${esc(shooter.p.name)} bersiap menendang…`;
    }
    const dots = (t) => {
      let s = '';
      const n = Math.max(5, pens.taken[0].length, pens.taken[1].length);
      for (let i = 0; i < n; i++) { const r = pens.taken[t][i]; s += `<i class="${r === true ? 'g' : r === false ? 'm' : ''}"></i>`; }
      return s;
    };
    $('#pens-box').innerHTML = `<div class="pens"><h2>Adu penalti</h2>
      <div class="pen-row">${badge(ui.kits[0], M.teams[0].short, 26, M.teams[0].logo)}<span class="pn">${esc(M.teams[0].name)}</span><span class="pen-dots">${dots(0)}</span><b>${pens.score[0]}</b></div>
      <div class="pen-row">${badge(ui.kits[1], M.teams[1].short, 26, M.teams[1].logo)}<span class="pn">${esc(M.teams[1].name)}</span><span class="pen-dots">${dots(1)}</span><b>${pens.score[1]}</b></div>
      <p class="pen-msg">${pens.msg}</p>
      <p class="pen-prompt">${prompt}</p>
      ${zones ? `<div class="pen-goal">${['Kiri', 'Tengah', 'Kanan'].map((z, i) => `<button data-act="pen-pick" data-z="${i}">${z}</button>`).join('')}</div>` : ''}</div>`;
    if (!pens.busy && M.phase === 'pens' && !hs && !hk) setTimeout(() => penResolve(aiAim(), aiAim()), 900);
  }
  function aiAim() { const r = Math.random(); return r < 0.4 ? 0 : r < 0.6 ? 1 : 2; }
  function penPick(z) {
    if (!pens || pens.busy || !pens.shooters) return;
    const st = pens.turn, kt = 1 - st;
    const hs = M.teams[st].human, hk = M.teams[kt].human;
    if (hs && pens.aim == null) {
      if (hk) { pens.aim = z; renderPens(); return; }
      penResolve(z, aiAim());
    } else penResolve(pens.aim != null ? pens.aim : aiAim(), z);
  }
  function penResolve(aim, dive) {
    const st = pens.turn, kt = 1 - st;
    const sc = pens.shooters[st][pens.taken[st].length % pens.shooters[st].length];
    const gk = M.gkOf(kt);
    const r = TJ.penaltyKick({ name: sc.p.name, akr: sc.a.akr }, { name: gk.p.name, kpr: gk.a.kpr }, aim, dive, M.rng);
    pens.taken[st].push(r.goal);
    if (r.goal) { pens.score[st]++; TJ.Sound.goal(); } else if (r.kind === 'save') TJ.Sound.save(); else TJ.Sound.groan();
    const z = ['kiri', 'tengah', 'kanan'];
    const text = r.goal ? 'Gol, ' + sc.p.name + ' mencetak penalti.' : r.kind === 'save' ? 'Diselamatkan ' + gk.p.name + '.' : sc.p.name + ' gagal, bola melambung.';
    pens.msg = `${esc(text)} <span class="muted">(tendangan ${z[aim]}, kiper ${z[dive]})</span>`;
    pens.aim = null;
    pens.busy = true;
    renderPens();
    setTimeout(() => {
      pens.busy = false;
      if (pensDecided()) {
        M.pens = pens.score.slice();
        M.phase = 'over';
        TJ.Sound.whistle(true);
        const w = pens.score[0] > pens.score[1] ? 0 : 1;
        pens.msg = `<b>${esc(M.teams[w].name)} menang adu penalti ${pens.score[0]}–${pens.score[1]}.</b>`;
        renderPens();
        return;
      }
      pens.turn = 1 - pens.turn;
      renderPens();
    }, 1400);
  }

  function finishMatch() {
    cancelAnimationFrame(raf);
    if (S3) S3.hide();
    TJ.Sound.rain(false);
    const res = { hg: M.score[0], ag: M.score[1], ph: M.pens ? M.pens[0] : null, pa: M.pens ? M.pens[1] : null };
    const scorersHtml = [0, 1].map((t) => M.scorers[t].map((s) => `${esc(s.name)} <span class="muted">${s.minute}'</span>`).join('<br>') || '<span class="muted">Tidak ada gol</span>');
    if (MC.mode === 'career') {
      const f = MC.fixture;
      const ui0 = f.h === 0 ? 0 : 1;
      res.scorers = M.scorers[ui0].filter((s) => !s.og && s.pid).map((s) => s.pid);
      const out = TJ.recordUserResult(C, f, res);
      TJ.save(C);
      resultModal(out, res, scorersHtml, MC.teams);
    } else {
      const w = res.hg === res.ag ? null : res.hg > res.ag ? 0 : 1;
      dialog({
        eyebrow: 'Laga persahabatan', title: w == null ? 'Imbang' : esc(MC.teams[w].name) + ' menang', lock: true, wide: true,
        body: resultBody(res, scorersHtml, MC.teams),
        actions: `<button class="btn outline" data-act="title">Menu utama</button><button class="btn primary" data-act="friendly-again">Main lagi</button>`,
      });
    }
  }

  function resultBody(res, scorersHtml, teams) {
    return `<div class="res">
        <div class="res-team">${badge(teams[0].colors, teams[0].short, 56, teams[0].logo)}<b>${esc(teams[0].name)}</b></div>
        <div class="res-score">${res.hg}–${res.ag}</div>
        <div class="res-team">${badge(teams[1].colors, teams[1].short, 56, teams[1].logo)}<b>${esc(teams[1].name)}</b></div>
      </div>
      ${res.ph != null ? `<p class="center muted">Adu penalti ${res.ph}–${res.pa}</p>` : ''}
      <div class="scorers"><div>${scorersHtml[0]}</div><div>${scorersHtml[1]}</div></div>`;
  }

  function resultModal(out, res, scorersHtml, teams) {
    const title = out.won ? 'Menang' : out.draw ? 'Imbang' : 'Kalah';
    const tone = out.won ? 'good' : out.draw ? 'neutral' : 'bad';
    dialog({
      eyebrow: esc(MC && MC.title ? MC.title : 'Hasil laga'), title, tone, lock: true, wide: true,
      body: `${resultBody(res, scorersHtml, teams)}
        <div class="kv line"><span>Hadiah laga</span><b>${TJ.money(out.prize)}</b></div>
        ${out.growth.length ? `<ul class="list compact">${out.growth.map((g) => `<li>${I('trend')}<span>${esc(g)}</span></li>`).join('')}</ul>` : ''}`,
      actions: `<button class="btn primary" data-act="after-result">Lanjut ${I('arrow')}</button>`,
    });
  }

  function afterResult() {
    closeModal();
    if (C.comp.phase === 'done') seasonEnd();
    else { tab = 'beranda'; renderHub(); }
  }

  function seasonEnd() {
    const prevTier = TJ.TIERS[C.tierIdx];
    const out = TJ.endSeason(C);
    TJ.save(C);
    tab = 'beranda';
    sq.sel = null;
    renderHub();
    if (out.finalWin) {
      dialog({
        eyebrow: 'Piala Dunia', title: 'Juara dunia', tone: 'good',
        body: `<p class="lead">Indonesia menjuarai Piala Dunia. Dari lapangan gang sampai puncak dunia, kerja yang luar biasa, ${esc(coach(C.manager))}.</p><div class="kv line"><span>Bonus</span><b>${TJ.money(out.bonus)}</b></div>`,
        actions: `<button class="btn primary" data-act="close-modal">Tutup</button>`,
      });
      TJ.Sound.fanfare();
      return;
    }
    if (out.promoted) {
      const nt = TJ.TIERS[C.tierIdx];
      dialog({
        eyebrow: esc(prevTier.name) + ' · ' + esc(out.text), title: 'Naik kasta', tone: 'good', wide: true,
        body: `<p class="promo"><span>${esc(prevTier.name)}</span>${I('arrow')}<b>${esc(nt.name)}</b></p>
          <p class="muted">${esc(nt.desc)}</p>
          <div class="kv line"><span>Bonus musim</span><b>${TJ.money(out.bonus)}</b></div>
          ${out.recruits.length ? `<h3 class="sub-h">Pemain baru bergabung</h3><ul class="list compact">${out.recruits.map((p) => `<li>${posPill(p.pos)}${TJ.faceHtml(p, 30)}<span>${esc(p.name)}</span><b class="r">OVR ${TJ.ovr(p)}</b></li>`).join('')}</ul>` : ''}
          ${nt.side !== prevTier.side ? `<p class="note">${I('info')} Format berubah menjadi ${nt.side} lawan ${nt.side}. Periksa susunan di Skuad.</p>` : ''}
          ${nt.national ? `<p class="note">${I('info')} Kamu ditunjuk melatih Timnas Indonesia. Skuadmu kini membela Indonesia.</p>` : ''}`,
        actions: `<button class="btn primary" data-act="close-modal">Lanjut ${I('arrow')}</button>`,
      });
      TJ.Sound.fanfare();
    } else {
      dialog({
        eyebrow: esc(prevTier.name), title: 'Musim berakhir',
        body: `<p class="lead">${esc(out.text)}. Belum berhasil naik kasta.</p><p class="muted">Perkuat skuad lewat latihan dan bursa transfer, lalu coba lagi musim depan.</p>
          <div class="kv line"><span>Uang musim</span><b>${TJ.money(out.bonus)}</b></div>`,
        actions: `<button class="btn primary" data-act="close-modal">Lanjut ${I('arrow')}</button>`,
      });
    }
  }

  function simUserMatch() {
    const f = TJ.nextUserFixture(C.comp);
    if (!f) return;
    const tier = TJ.TIERS[C.tierIdx];
    const r = TJ.rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const opp = TJ.teamById(C.comp, f.h === 0 ? f.a : f.h);
    const [us, them] = TJ.quickScore(r, TJ.userRating(C), opp.rating, tier.side);
    const res = f.h === 0 ? { hg: us, ag: them } : { hg: them, ag: us };
    if (TJ.isKnockout(C.comp, f) && us === them) {
      const [a, b] = TJ.quickPens(r);
      res.ph = f.h === 0 ? a : b; res.pa = f.h === 0 ? b : a;
    }
    const slots = TJ.formationSlots(tier.side, C.formation);
    const lp = TJ.lineupPlayers(C);
    const pool = [];
    lp.forEach((p, i) => { const w = { PEN: 4, GEL: 2, BEK: 1, KIP: 0 }[slots[i].role]; for (let k = 0; k < w; k++) pool.push(p); });
    const scorers = [];
    for (let i = 0; i < us; i++) scorers.push(pool[Math.floor(r() * pool.length)]);
    res.scorers = scorers.map((p) => p.id);
    const H = TJ.teamById(C.comp, f.h), A = TJ.teamById(C.comp, f.a);
    MC = { title: f.stage + ' · ' + tier.name + ' · simulasi' };
    const out = TJ.recordUserResult(C, f, res);
    TJ.save(C);
    const userList = scorers.map((p) => esc(p.name)).join('<br>') || '<span class="muted">Tidak ada gol</span>';
    const none = '<span class="muted">—</span>';
    resultModal(out, res, f.h === 0 ? [userList, none] : [none, userList], [H, A]);
  }

  // ---------- Laga persahabatan ----------
  let friendlyCfg = { tier: 0, mode: 'cpu' };
  function friendlyModal() {
    dialog({
      eyebrow: 'Main cepat', title: 'Laga persahabatan',
      body: `<p class="muted">Langsung bertanding tanpa karier, melawan CPU atau berdua di satu perangkat secara bergantian.</p>
        <div class="field"><label for="fr-tier">Level dan lapangan</label><select id="fr-tier">${TJ.TIERS.map((t, i) => `<option value="${i}" ${i === friendlyCfg.tier ? 'selected' : ''}>${esc(t.name)} (${t.side} v ${t.side})</option>`).join('')}</select></div>
        <div class="field"><span class="label">Mode</span><div class="pills" id="fr-mode">
          <button class="pill ${friendlyCfg.mode === 'cpu' ? 'on' : ''}" data-act="fr-mode" data-v="cpu">Lawan CPU</button>
          <button class="pill ${friendlyCfg.mode === '2p' ? 'on' : ''}" data-act="fr-mode" data-v="2p">Dua pemain</button></div></div>`,
      actions: `<button class="btn outline" data-act="close-modal">Batal</button><button class="btn primary" data-act="friendly-go">Lanjut ${I('arrow')}</button>`,
    });
  }
  function friendlyMatchCfg() {
    const tier = TJ.TIERS[friendlyCfg.tier];
    const r = TJ.rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    const mid = Math.round((tier.ovr[0] + tier.ovr[1]) / 2);
    const forms = Object.keys(TJ.FORMATIONS[tier.side]);
    const mkTeam = (name, short, colors, human) => {
      const f = forms[0];
      const players = TJ.formationSlots(tier.side, f).map((s, i) => Object.assign(TJ.genPlayer(r, s.role, mid + TJ.randInt(r, -3, 3), { noId: true, style: tier.foreign ? 'foreign' : 'normal' }), { num: i + 1 }));
      return { name, short, colors, formation: f, mentality: 'seimbang', players, human, skill: 0.5 + friendlyCfg.tier * 0.045 };
    };
    const two = friendlyCfg.mode === '2p';
    return {
      mode: 'friendly', side: tier.side, halfTurns: tier.halfTurns, knockout: false, theme: tier.theme, pitch: tier.pitch, attrBase: mid,
      gimmick: settings.gimmicks ? tier.gimmick : null, tierId: tier.id,
      title: 'Laga persahabatan · ' + tier.name,
      teams: [mkTeam(two ? 'Pemain 1' : 'Timmu', two ? 'P1' : 'TIM', ['#e53935', '#ffffff'], true), mkTeam(two ? 'Pemain 2' : 'CPU FC', two ? 'P2' : 'CPU', ['#1e88e5', '#ffffff'], two)],
    };
  }

  // ---------- Bantuan & pengaturan ----------
  function helpModal() {
    dialog({
      eyebrow: 'Panduan', title: 'Cara main', wide: true,
      body: `<div class="help">
        <h3>Di lapangan</h3>
        <ul>
          <li>Pertandingan berjalan bergiliran. Pemegang bola punya 15 detik untuk menendang. Jika waktu habis, bola diberikan ke lawan.</li>
          <li>Tarik mundur lalu lepas di mana saja di lapangan, seperti ketapel. Makin jauh tarikan, makin keras tendangan.</li>
          <li>Begitu pemainmu memegang bola di depan gawang lawan, kamera pindah ke tampilan 3D. Swipe dari bola ke titik sasaran di gawang: swipe cepat untuk tembakan keras, swipe melengkung untuk bola melengkung, swipe pelan ke atas untuk cungkilan. Tombol "Umpan saja" kembali ke lapangan.</li>
          <li>Datar menyusur tanah dan bisa terhalang pemain. Lambung melayang di atas pemain, tetapi kurang akurat. Tekan L untuk berganti.</li>
          <li>Saat bola berhenti, pemain terdekat yang menguasainya. Atribut KTR memperluas jangkauan.</li>
          <li>Umpan sukses, merebut bola, dan gol mengisi meter pemain. Setelah lima bar, tendangan berikutnya menjadi power strike yang menembus barisan lawan.</li>
          <li>Cincin warna di bawah jersey menunjukkan posisi: ${POS_LIST.map((r) => posPill(r)).join(' ')}</li>
          <li>Laga sistem gugur yang imbang dilanjutkan adu penalti.</li>
          <li>Lapangan kampung punya gangguannya sendiri. Di gang, motor atau mobil bisa lewat dan bola lambung bisa nyangkut di pohon atau genteng. Di antar RT, bola plastik bisa kempes. Di antar RW, hujan membuat lapangan becek dan bola tertahan di genangan.</li>
        </ul>
        <h3>Sebagai manajer</h3>
        <ul>
          <li>Di Skuad, seret pemain ke pemain lain atau ketuk dua pemain untuk menukar. Angka hijau atau merah menunjukkan perubahan kekuatan tim.</li>
          <li>Tanda masuk, keluar, dan pindah posisi membandingkan susunan dengan laga terakhir.</li>
          <li>Pilih fokus Latihan. Pemain berkembang setiap selesai laga hingga mencapai potensinya.</li>
          <li>Rekrut dan jual pemain di Bursa. Hadiah laga dan bonus musim menambah kas.</li>
          <li>Penuhi target musim untuk naik kasta, dari Antar Tetangga sampai Piala Dunia.</li>
        </ul></div>`,
      actions: `<button class="btn primary" data-act="close-modal">Mengerti</button>`,
    });
  }
  function settingsModal() {
    const group = (key, opts) => `<div class="pills">${opts.map(([v, l]) => `<button class="pill ${String(settings[key]) === String(v) ? 'on' : ''}" data-act="set" data-k="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
    dialog({
      eyebrow: 'Preferensi', title: 'Pengaturan',
      body: `<div class="field"><span class="label">Tampilan</span>${group('theme', [['auto', 'Ikuti sistem'], ['light', 'Terang'], ['dark', 'Gelap']])}</div>
        <div class="field"><span class="label">Bantuan bidik</span>${group('assist', [['penuh', 'Penuh'], ['sebagian', 'Sebagian'], ['mati', 'Mati']])}<small class="muted">Penuh menampilkan seluruh lintasan bola, sebagian hanya awal lintasan dan titik jatuh.</small></div>
        <div class="field"><span class="label">Suara</span>${group('sound', [[true, 'Nyala'], [false, 'Mati']])}</div>
        <div class="field"><span class="label">Cincin posisi di lapangan</span>${group('roleRings', [[true, 'Tampilkan'], [false, 'Sembunyikan']])}</div>
        <div class="field"><span class="label">Tembakan 3D di depan gawang</span>${group('shot3d', [[true, 'Nyala'], [false, 'Mati']])}<small class="muted">Saat mati, tembakan memakai tarik-lepas seperti biasa.</small></div>
        <div class="field"><span class="label">Gangguan lapangan kampung</span>${group('gimmicks', [[true, 'Nyala'], [false, 'Mati']])}<small class="muted">Motor dan mobil lewat, bola nyangkut, bola plastik kempes, dan hujan di jenjang Tetangga, RT, dan RW. Berlaku mulai laga berikutnya.</small></div>
        ${C ? `<div class="field"><span class="label">Lambang klub</span>${logoPicker(C.team.logo != null ? C.team.logo : -1, 'team-logo', C.team.colors, TJ.shortName(C.team.name))}${TJ.TIERS[C.tierIdx].national ? '<small class="muted">Selama melatih timnas, lambang ini tidak dipakai.</small>' : ''}</div>` : ''}
        ${C ? `<div class="field"><span class="label">Data</span><button class="btn danger sm" data-act="slot-delete" data-slot="${C.slot || 0}">Hapus karier ini (slot ${(C.slot || 0) + 1})</button></div>` : ''}`,
      actions: `<button class="btn primary" data-act="close-modal">Selesai</button>`,
    });
  }

  // ================= AKSI =================
  const actions = {
    theme: () => { settings.theme = resolvedTheme() === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); },
    title: () => { closeModal(); cancelAnimationFrame(raf); TJ.Sound.rain(false); M = null; renderTitle(); },
    new: (d) => {
      closeModal();
      const slot = d && d.slot != null ? +d.slot : TJ.freeSlot();
      if (slot != null && !TJ.hasSave(slot)) { newSlot = slot; renderNew(); return; }
      // Semua slot terisi: pilih karier yang akan ditimpa
      const pick = TJ.listSaves().map((sv, i) => {
        const ut = saveTeam(sv);
        return `<button class="slot-pick" data-act="new-confirm" data-slot="${i}">${badge(ut.colors, ut.short, 36, ut.logo)}
          <span><b>Slot ${i + 1} · ${esc(ut.name)}</b><small class="muted">${esc(saveWhere(sv))}</small></span></button>`;
      }).join('');
      dialog({
        title: 'Semua slot terisi',
        body: `<p>Pilih karier yang akan ditimpa. Karier itu akan hilang dan tidak bisa dikembalikan.</p><div class="slot-list">${pick}</div>`,
        actions: `<button class="btn outline" data-act="close-modal">Batal</button>`,
      });
    },
    'new-confirm': (d) => { closeModal(); newSlot = +d.slot; renderNew(); },
    'slot-delete': (d) => {
      const slot = +d.slot;
      const sv = TJ.peekSave(slot);
      if (!sv) return;
      dialog({
        title: 'Hapus karier?',
        body: `<p>Karier <b>${esc(saveTeam(sv).name)}</b> di slot ${slot + 1} (${esc(saveWhere(sv))}) akan dihapus dan tidak bisa dikembalikan.</p>`,
        actions: `<button class="btn outline" data-act="close-modal">Batal</button><button class="btn danger" data-act="slot-delete-go" data-slot="${slot}">Hapus</button>`,
      });
    },
    'slot-delete-go': (d) => {
      const slot = +d.slot;
      TJ.deleteSave(slot);
      if (C && C.slot === slot) C = null;
      closeModal();
      renderTitle();
      toast('Karier di slot ' + (slot + 1) + ' dihapus.');
    },
    continue: (d) => {
      C = TJ.load(+(d && d.slot) || 0);
      if (!C) { toast('Data simpanan tidak ditemukan.', 'bad'); return; }
      tab = 'beranda';
      sq.sel = null;
      lastRenderedTab = null;
      renderHub();
    },
    color: (d) => { newColors[+d.k] = d.c; renderNew(); },
    logo: (d) => {
      newLogo = +d.l;
      if (newLogo >= 0) newColors = [TJ.LOGOS[newLogo][1], TJ.LOGOS[newLogo][2]];
      renderNew();
    },
    'team-logo': (d) => {
      if (!C) return;
      C.team.logo = +d.l;
      const t = TJ.teamById(C.comp, 0);
      if (t && !TJ.TIERS[C.tierIdx].national) t.logo = C.team.logo;
      TJ.save(C);
      renderHub();
      settingsModal();
    },
    'start-career': startCareer,
    friendly: friendlyModal,
    'fr-mode': (d) => { friendlyCfg.mode = d.v; $$('#fr-mode .pill').forEach((b) => b.classList.toggle('on', b.dataset.v === d.v)); },
    'friendly-go': () => { friendlyCfg.tier = +$('#fr-tier').value; closeModal(); showVs(friendlyMatchCfg()); },
    'friendly-again': () => { closeModal(); showVs(friendlyMatchCfg()); },
    help: helpModal,
    settings: settingsModal,
    set: (d) => {
      const v = d.v === 'true' ? true : d.v === 'false' ? false : d.v;
      settings[d.k] = v;
      if (d.k === 'sound') TJ.Sound.setEnabled(v);
      if (d.k === 'assist') ui.assist = v;
      if (d.k === 'roleRings') ui.roleRings = v;
      saveSettings();
      if (d.k === 'theme') applyTheme();
      settingsModal();
    },
    'close-modal': closeModal,
    tab: (d) => { tab = d.t; sq.sel = null; renderHub(); },
    desel: () => { sq.sel = null; applySelectionUI(); },
    player: (d) => playerModal(+d.id),
    sort: (d) => { if (sq.sort.key === d.k) sq.sort.dir *= -1; else sq.sort = { key: d.k, dir: 1 }; renderHub(); },
    'sq-filter': (d) => { sq.filter = d.f; renderHub(); },
    'sq-sort': (d) => { sq.sort = { key: d.k, dir: 1 }; renderHub(); },
    formation: (d) => {
      if (d.f === C.formation) return;
      refitLineup(d.f);
      sq.sel = null;
      TJ.save(C);
      toast(`Formasi diubah ke ${esc(d.f)}`);
      TJ.Sound.swap();
      renderHub();
      $$('#scr-hub .tok').forEach((el) => el.classList.add('pop'));
    },
    mentality: (d) => { C.mentality = d.k; TJ.save(C); renderHub(); },
    'auto-lineup': () => {
      const before = C.lineup.slice();
      const r0 = TJ.userRating(C);
      C.lineup = TJ.autoLineup(C.squad, TJ.TIERS[C.tierIdx].side, C.formation);
      sq.sel = null;
      TJ.save(C);
      const changed = C.lineup.filter((id, i) => before[i] !== id);
      const d = TJ.userRating(C) - r0;
      toast(changed.length ? `Pilih otomatis: ${changed.length} posisi berubah <span class="delta ${d > 0.05 ? 'up' : 'zero'}">${fmtDelta(d)}</span>` : 'Susunan sudah yang terbaik', 'good');
      TJ.Sound.swap();
      renderHub();
      changed.forEach((id) => $$(`#scr-hub .swap[data-pid="${id}"]`).forEach((el) => el.classList.add('pop')));
    },
    revert: () => {
      if (!TJ.revertLineup(C)) return;
      sq.sel = null;
      TJ.save(C);
      toast('Susunan dikembalikan seperti laga terakhir');
      TJ.Sound.swap();
      renderHub();
    },
    train: (d) => { C.training = d.k; TJ.save(C); renderHub(); },
    'mk-filter': (d) => { mk.filter = d.f; renderHub(); },
    'mk-sort': (d) => { mk.sort = d.k; renderHub(); },
    buy: (d) => {
      const p = C.market.find((x) => x.id === +d.id);
      if (!p) return;
      const price = TJ.priceOf(p);
      dialog({
        eyebrow: 'Bursa transfer', title: 'Rekrut pemain',
        body: `${playerBlock(p, ['#9AA5BD', '#FFFFFF'])}
          <div class="kv line"><span>Harga transfer</span><b>${TJ.money(price)}</b></div>
          <div class="kv"><span>Sisa kas setelah transfer</span><b>${TJ.money(C.money - price)}</b></div>`,
        actions: `<button class="btn outline" data-act="close-modal">Batal</button><button class="btn primary" data-act="buy-confirm" data-id="${p.id}">Rekrut</button>`,
      });
    },
    'buy-confirm': (d) => {
      const p = C.market.find((x) => x.id === +d.id);
      const err = TJ.buyPlayer(C, +d.id);
      closeModal();
      if (err) { toast(esc(err), 'bad'); TJ.Sound.deny(); }
      else { TJ.validateLineup(C); TJ.save(C); TJ.Sound.coin(); toast(`${esc(p.name)} bergabung. Atur posisinya di Skuad.`, 'good'); }
      renderHub();
    },
    sell: (d) => {
      const p = player(+d.id);
      if (!p) return;
      dialog({
        eyebrow: 'Bursa transfer', title: 'Jual pemain?',
        body: `${playerBlock(p)}<div class="kv line"><span>Nilai jual</span><b>${TJ.money(TJ.sellPrice(p))}</b></div>`,
        actions: `<button class="btn outline" data-act="close-modal">Batal</button><button class="btn danger" data-act="sell-confirm" data-id="${p.id}">Jual</button>`,
      });
    },
    'sell-confirm': (d) => {
      const p = player(+d.id);
      const err = TJ.sellPlayer(C, +d.id);
      closeModal();
      if (err) { toast(esc(err), 'bad'); TJ.Sound.deny(); }
      else { TJ.save(C); TJ.Sound.coin(); toast(`${esc(p.name)} terjual.`); }
      sq.sel = null;
      renderHub();
    },
    play: () => { const f = TJ.nextUserFixture(C.comp); if (f) showVs(careerMatchCfg(f)); },
    kickoff: () => { if (pendingCfg) startMatch(pendingCfg); },
    'vs-back': () => { if (pendingCfg && pendingCfg.mode === 'career') renderHub(); else renderTitle(); },
    sim: simUserMatch,
    'after-result': afterResult,
    'season-end': seasonEnd,
    'wc-again': () => { TJ.restartWorldCup(C); TJ.save(C); renderHub(); },
    'm-lob': (d) => {
      ui.lob = d.v === '1';
      $('#b-flat').classList.toggle('on', !ui.lob);
      $('#b-lob').classList.toggle('on', ui.lob);
    },
    'm-auto': () => {
      const ti = M.teams.findIndex((t) => t.human);
      const v = !M.autopilot[ti];
      M.teams.forEach((t, i) => { if (t.human) M.autopilot[i] = v; });
      $('#b-auto').classList.toggle('on', v);
      toast(v ? 'Auto aktif: AI bermain untukmu' : 'Auto mati: kamu yang menendang');
    },
    'm-speed': () => { M.speed = M.speed === 1 ? 2 : M.speed === 2 ? 3 : 1; $('#b-speed').textContent = M.speed + '×'; },
    'm-sound': () => { settings.sound = !settings.sound; TJ.Sound.setEnabled(settings.sound); saveSettings(); $('#b-sound').innerHTML = I(settings.sound ? 'sound' : 'mute'); },
    'm-pass': () => { if (M) ui.shotSkip = M.turnSeq; },
    'm-shoot': () => { ui.shotSkip = -1; },
    'm-quit': () => {
      if (M.phase === 'over' || pens) return;
      dialog({
        title: 'Simulasikan sisa laga?', body: '<p>Sisa pertandingan dihitung otomatis berdasarkan kekuatan tim.</p>',
        actions: `<button class="btn outline" data-act="close-modal">Lanjut bermain</button><button class="btn primary" data-act="m-quit-go">Simulasikan</button>`,
      });
    },
    'm-quit-go': () => {
      closeModal();
      const rt = (t) => TJ.teamRatingFromPlayers(t.players, MC.side, t.formation);
      M.simulateRest(() => [rt(M.teams[0]), rt(M.teams[1])]);
    },
    'pen-pick': (d) => penPick(+d.z),
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    hideTip();
    fn(el.dataset, el);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#modal').classList.contains('hidden') && !$('#modal').dataset.lock) closeModal();
      else if (sq.sel != null) { sq.sel = null; applySelectionUI(); }
    }
    if (!M || $('#scr-match').classList.contains('hidden')) return;
    if (e.key === 'l' || e.key === 'L') actions['m-lob']({ v: ui.lob ? '0' : '1' });
  });
  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal' && !$('#modal').dataset.lock) closeModal();
  });

  applyTheme();
  renderTitle();
  TJ.UI = { get career() { return C; }, get match() { return M; }, get shot3d() { return S3; }, actions, renderHub, applyTheme };
})();
