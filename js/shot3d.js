// Tampilan tembakan 3D: kamera di belakang penendang menghadap gawang. Tembak dengan swipe ke arah gawang.
// Semua digambar di canvas 2D dengan proyeksi perspektif sederhana (tanpa pustaka luar).
(function () {
  const TJ = (window.TJ = window.TJ || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const FONT = '"Barlow Condensed", Arial, sans-serif';
  const NEAR = 2;
  const SKIN = ['#8A5A3B', '#A26C4B', '#6E4630', '#B98461', '#5C3B28', '#94603F'];
  const HAIR = ['#17120E', '#17120E', '#2A1D14', '#3B2A1C'];
  const SHIRTS = ['#E8E6E1', '#3D6FB6', '#C4473B', '#4B8F5A', '#E3B23C', '#7A5BA8', '#2E3440', '#D9822B', '#5FA8B8'];
  const ADS = [['TANGGA JUARA', '#0D3B66', '#FFFFFF'], ['BOLA TEPUK', '#111418', '#F2C230'], ['KOPI GANG', '#5B2A1C', '#F6E3C4'],
    ['SUSU MURNI', '#0B5D3B', '#FFFFFF'], ['SEPATU KILAT', '#7A0E1E', '#FFFFFF'], ['MIE GORENG', '#B8461B', '#FFF4D6']];
  const STAND_ROWS = { sma: 5, liga3: 7, liga2: 10, liga1: 13, inggris: 15, dunia: 15 };
  const NIGHT = { liga2: 1, liga1: 1, inggris: 1, dunia: 1 };

  function sceneryKind(tierId, theme) {
    if (tierId === 'tetangga' || (!tierId && theme === 'gang')) return 'gang';
    if (tierId === 'rt' || tierId === 'rw' || (!tierId && theme === 'tanah')) return 'kampung';
    if (tierId === 'sd' || tierId === 'smp' || (!tierId && theme === 'futsal')) return 'sekolah';
    return 'stadion';
  }

  // Potong poligon (koordinat kamera) terhadap bidang dekat
  function clipNear(ps) {
    const out = [];
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i], b = ps[(i + 1) % ps.length];
      const ain = a.z >= NEAR, bin = b.z >= NEAR;
      if (ain) out.push(a);
      if (ain !== bin) {
        const t = (NEAR - a.z) / (b.z - a.z);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR });
      }
    }
    return out;
  }

  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
  }

  // Figur manusia dalam satuan meter: (x,y) titik kaki di layar, s piksel per meter
  function figure(g, x, y, s, o) {
    const sc = o.scale || 1;
    if (s * sc < 1.5) return;
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(0,0,0,.26)';
    g.beginPath(); g.ellipse(0, 0, 0.42 * s * sc, 0.13 * s * sc, 0, 0, Math.PI * 2); g.fill();
    g.scale(s * sc, s * sc);
    if (o.lift) g.translate(0, -o.lift);
    if (o.lean) { g.translate(0, -0.9); g.rotate(o.lean); g.translate(0, 0.9); }
    if (o.sit) g.translate(0, 0.42);
    const leg = (side, ang) => {
      g.save(); g.translate(side * 0.1, -0.86); g.rotate(ang || 0);
      g.fillStyle = o.skin; g.fillRect(-0.05, 0.2, 0.1, 0.32);
      g.fillStyle = o.socks; g.fillRect(-0.056, 0.5, 0.112, 0.3);
      g.fillStyle = '#15171B'; g.fillRect(-0.066, 0.78, 0.132, 0.09);
      g.restore();
    };
    if (!o.sit) { leg(-1, o.legL); leg(1, o.legR); }
    g.fillStyle = o.shorts; rrect(g, -0.2, -0.98, 0.4, 0.34, 0.04); g.fill();
    const th = o.armUp ? 2.6 : o.gk ? 0.6 : 0.14;
    const arm = (side) => {
      g.save(); g.translate(side * 0.23, -1.35); g.rotate(-side * th);
      g.fillStyle = o.c1; g.fillRect(-0.056, -0.02, 0.112, 0.2);
      g.fillStyle = o.skin; g.fillRect(-0.045, 0.17, 0.09, 0.3);
      if (o.gk) { g.fillStyle = o.glove; g.beginPath(); g.arc(0, 0.5, 0.07, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };
    arm(-1); arm(1);
    g.fillStyle = o.c1;
    g.beginPath(); g.moveTo(-0.21, -0.9); g.lineTo(0.21, -0.9); g.lineTo(0.26, -1.36); g.quadraticCurveTo(0, -1.47, -0.26, -1.36); g.closePath(); g.fill();
    g.fillStyle = o.c2;
    g.fillRect(-0.21, -0.95, 0.42, 0.045);
    if (o.front) { g.beginPath(); g.arc(0, -1.42, 0.075, 0, Math.PI); g.fill(); } else g.fillRect(-0.08, -1.44, 0.16, 0.035);
    if (o.num != null) {
      g.save(); g.scale(0.01, 0.01);
      g.fillStyle = TJ.lum(o.c1) > 0.58 ? '#141414' : '#FFFFFF';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (o.front) { g.font = `800 13px ${FONT}`; g.fillText(o.num, 9, -125); } else { g.font = `800 30px ${FONT}`; g.fillText(o.num, 0, -114); }
      g.restore();
    }
    g.fillStyle = o.skin; g.fillRect(-0.045, -1.52, 0.09, 0.09);
    g.beginPath(); g.arc(0, -1.6, 0.115, 0, Math.PI * 2); g.fill();
    g.fillStyle = o.hair;
    g.beginPath();
    if (o.front) g.arc(0, -1.615, 0.122, Math.PI * 1.02, Math.PI * 1.98);
    else g.arc(0, -1.6, 0.12, Math.PI * 0.88, Math.PI * 2.12);
    g.fill();
    g.restore();
  }

  class Shot3D {
    // opts: {theme, tierId, kits, getAssist}
    constructor(wrap, match, opts) {
      this.wrap = wrap;
      this.m = match;
      this.o = opts;
      this.U = match.U;
      this.kind = sceneryKind(opts.tierId, opts.theme);
      this.pal = (TJ.PITCH_THEMES && TJ.PITCH_THEMES[opts.theme]) || { surround: '#1E2521', field: '#2F8A48', stripe: '#34924E', line: 'rgba(255,255,255,.85)', posts: '#FFFFFF', net: true };
      this.gkKits = TJ.keeperKits(opts.kits);
      this.isOpen = false;
      this.t = 0;
      this.drops = [];
      this.el = document.createElement('div');
      this.el.className = 'shot3d hidden';
      this.el.innerHTML = `<canvas></canvas>
        <div class="s3-hint"><b>Swipe ke arah gawang</b><span>Swipe cepat untuk tembakan keras, lengkungkan untuk bola melengkung</span></div>
        <div class="s3-bar"><button class="btn outline sm" data-act="m-pass">Umpan saja</button><span class="s3-fire hidden">Power strike siap</span></div>`;
      wrap.appendChild(this.el);
      this.cv = this.el.querySelector('canvas');
      this.g = this.cv.getContext('2d');
      this.cv.addEventListener('pointerdown', (e) => this.onDown(e));
      this.cv.addEventListener('pointermove', (e) => this.onMove(e));
      this.cv.addEventListener('pointerup', (e) => this.onUp(e));
      this.cv.addEventListener('pointercancel', () => { this.path = null; });
    }

    // ---------- Buka / tutup ----------
    show() {
      if (this.isOpen) return;
      this.isOpen = true;
      this.el.classList.remove('hidden');
      this.resize();
      this.setupCam();
      this.idle = 0;
      this.path = null;
      this.trail = null;
      Shot3D.opens = (Shot3D.opens || 0) + 1;
      this.el.classList.toggle('hint-short', Shot3D.opens > 2);
      requestAnimationFrame(() => this.el.classList.add('on'));
    }
    hide() {
      if (!this.isOpen) return;
      this.isOpen = false;
      this.path = null;
      this.el.classList.remove('on');
      this.el.classList.add('hidden');
    }

    resize() {
      const w = this.wrap, cs = getComputedStyle(w);
      const pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight), pt = parseFloat(cs.paddingTop), pb = parseFloat(cs.paddingBottom);
      const cw = Math.max(50, w.clientWidth - pl - pr), ch = Math.max(50, w.clientHeight - pt - pb);
      Object.assign(this.el.style, { left: pl + 'px', top: pt + 'px', width: cw + 'px', height: ch + 'px' });
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cv.width = Math.floor(cw * this.dpr);
      this.cv.height = Math.floor(ch * this.dpr);
      this.cw = cw; this.ch = ch;
      if (this.isOpen) this.setupCam();
    }

    // ---------- Kamera ----------
    setupCam() {
      const m = this.m, U = this.U, h0 = m.holder;
      if (!h0) return;
      const team = h0.team, gx = team === 0 ? m.W : 0, gy = m.H / 2, dir = m.dir(team);
      const B = { x: m.ball.x, y: m.ball.y };
      let fx = gx - B.x, fy = gy - B.y;
      const D = Math.hypot(fx, fy) || 1;
      fx /= D; fy /= D;
      const b = 5.6 * U, h = 2.1 * U;
      // sudut tunduk kamera: bola di 80% tinggi layar, tengah gawang di 40%
      const thB = Math.atan(h / b), thG = Math.atan((h - m.GZ * 0.5) / (b + D));
      let lo = thG, hi = thB;
      for (let i = 0; i < 40; i++) {
        const p = (lo + hi) / 2;
        if (Math.tan(thB - p) + 3 * Math.tan(thG - p) > 0) lo = p; else hi = p;
      }
      const p = (lo + hi) / 2;
      let F = (0.3 * this.ch) / Math.tan(thB - p);
      F = Math.min(F, (0.78 * this.cw * (b + D)) / m.GH);
      const cp = Math.cos(p), sp = Math.sin(p);
      this.cam = {
        team, gx, gy, dir, B, D, F, p,
        f2: { x: fx, y: fy },
        C0: { x: B.x - fx * b - fy * 0.3 * U, y: B.y - fy * b + fx * 0.3 * U, z: h },
        f: { x: fx * cp, y: fy * cp, z: -sp },
        u: { x: fx * sp, y: fy * sp, z: cp },
        r: { x: -fy, y: fx, z: 0 },
      };
      this.C = this.cam.C0;
      this.cx0 = this.cw / 2; this.cy0 = this.ch / 2;
      this.seq = m.turnSeq;
      const key = this.kind + dir;
      if (this.sceneKey !== key) { this.sceneKey = key; this.buildScene(); }
    }

    cs(P) {
      const C = this.C, c = this.cam;
      const dx = P.x - C.x, dy = P.y - C.y, dz = P.z - C.z;
      return { x: dx * c.r.x + dy * c.r.y, y: dx * c.u.x + dy * c.u.y + dz * c.u.z, z: dx * c.f.x + dy * c.f.y + dz * c.f.z };
    }
    proj(P) {
      const c = this.cs(P);
      if (c.z < NEAR) return null;
      const F = this.cam.F;
      return { x: this.cx0 + (F * c.x) / c.z, y: this.cy0 - (F * c.y) / c.z, z: c.z, s: F / c.z };
    }
    // Titik dunia relatif gawang: a = jarak ke belakang garis gawang, c = ke kanan kamera, z = tinggi
    G(a, c, z) {
      const k = this.cam;
      return { x: k.gx + k.dir * a, y: k.gy + k.dir * c, z: z || 0 };
    }

    poly(pts, fill, stroke, lw) {
      const cl = clipNear(pts.map((P) => this.cs(P)));
      if (cl.length < 3) return;
      const g = this.g, F = this.cam.F;
      g.beginPath();
      cl.forEach((c, i) => {
        const x = this.cx0 + (F * c.x) / c.z, y = this.cy0 - (F * c.y) / c.z;
        if (i) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); }
    }
    line(A, B, color, wWorld, minPx) {
      let a = this.cs(A), b = this.cs(B);
      if (a.z < NEAR && b.z < NEAR) return;
      if (a.z < NEAR || b.z < NEAR) {
        const t = (NEAR - a.z) / (b.z - a.z);
        const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR };
        if (a.z < NEAR) a = q; else b = q;
      }
      const F = this.cam.F, g = this.g;
      g.strokeStyle = color;
      g.lineWidth = Math.max(minPx || 1, wWorld ? (wWorld * F * 2) / (a.z + b.z) : 1);
      g.beginPath();
      g.moveTo(this.cx0 + (F * a.x) / a.z, this.cy0 - (F * a.y) / a.z);
      g.lineTo(this.cx0 + (F * b.x) / b.z, this.cy0 - (F * b.y) / b.z);
      g.stroke();
    }
    polyline(pts, color, wWorld, minPx) {
      for (let i = 1; i < pts.length; i++) this.line(pts[i - 1], pts[i], color, wWorld, minPx);
    }
    textQuad(P0, P1, P3, text, fg, ratio) {
      const a = this.proj(P0), b = this.proj(P1), c = this.proj(P3);
      if (!a || !b || !c) return;
      const g = this.g, d = this.dpr, Wv = 100 * ratio, Hv = 100;
      g.save();
      g.setTransform((d * (b.x - a.x)) / Wv, (d * (b.y - a.y)) / Wv, (d * (c.x - a.x)) / Hv, (d * (c.y - a.y)) / Hv, d * a.x, d * a.y);
      g.fillStyle = fg;
      g.font = `800 56px ${FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, Wv / 2, Hv / 2 + 4, Wv * 0.9);
      g.restore();
    }

    // ---------- Pembangunan latar ----------
    Q(L, pts, fill) { this.items.push({ L, pts, fill }); }
    Fn(L, at, fn) { this.items.push({ L, at, fn }); }
    wallA(L, a0, a1, c, z0, z1, fill) { this.Q(L, [this.G(a0, c, z0), this.G(a1, c, z0), this.G(a1, c, z1), this.G(a0, c, z1)], fill); }
    wallC(L, a, c0, c1, z0, z1, fill) { this.Q(L, [this.G(a, c0, z0), this.G(a, c1, z0), this.G(a, c1, z1), this.G(a, c0, z1)], fill); }
    board(L, P0, P1, h, bg, text, fg) {
      const ratio = Math.hypot(P1.x - P0.x, P1.y - P0.y) / h;
      const up = (P) => ({ x: P.x, y: P.y, z: P.z + h });
      this.Q(L, [P0, P1, up(P1), up(P0)], bg);
      if (text) this.Fn(L + 0.1, { x: (P0.x + P1.x) / 2, y: (P0.y + P1.y) / 2, z: P0.z + h / 2 }, () => this.textQuad(up(P0), up(P1), P0, text, fg, ratio));
    }
    person(a, c, o) {
      const r = this.rng;
      this.people.push(Object.assign({
        P: this.G(a, c, 0), front: true, c1: TJ.pick(r, SHIRTS), c2: 'rgba(0,0,0,0)', shorts: TJ.pick(r, ['#2B2F38', '#3B4A63', '#5A4632', '#1E2430']),
        socks: '#2B2F38', skin: TJ.pick(r, SKIN), hair: TJ.pick(r, HAIR), ph: r() * 6, scale: 0.92 + r() * 0.12,
      }, o || {}));
    }
    tree(L, a, c, h, R, cols) {
      const P = this.G(a, c, 0);
      const seeds = [[0, 0, 1], [-0.45, -0.15, 0.7], [0.45, -0.1, 0.72], [0.1, 0.35, 0.65], [-0.2, 0.3, 0.55]];
      this.Fn(L, this.G(a, c, h * 0.6), () => {
        const b = this.proj(P), top = this.proj({ x: P.x, y: P.y, z: h });
        if (!b || !top) return;
        const g = this.g;
        g.strokeStyle = '#4A3A2C'; g.lineWidth = Math.max(1, 0.28 * this.U * top.s); g.lineCap = 'round';
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(top.x, top.y); g.stroke(); g.lineCap = 'butt';
        const rp = R * top.s;
        seeds.forEach(([dx, dy, k], i) => {
          g.fillStyle = cols[i % cols.length];
          g.beginPath(); g.arc(top.x + dx * rp, top.y - rp * 0.4 + dy * rp, rp * k, 0, Math.PI * 2); g.fill();
        });
      });
    }
    palm(L, a, c, h) {
      const P = this.G(a, c, 0);
      const lean = (this.rng() - 0.5) * 0.25 * h;
      this.Fn(L, this.G(a, c, h * 0.7), () => {
        const g = this.g, U = this.U;
        const rv = this.cam.r;
        const b = this.proj(P), mid = this.proj({ x: P.x + rv.x * lean * 0.2, y: P.y + rv.y * lean * 0.2, z: h * 0.55 }), top = this.proj({ x: P.x + rv.x * lean, y: P.y + rv.y * lean, z: h });
        if (!b || !top || !mid) return;
        g.strokeStyle = '#7A6248'; g.lineWidth = Math.max(1, 0.24 * U * top.s); g.lineCap = 'round';
        g.beginPath(); g.moveTo(b.x, b.y); g.quadraticCurveTo(mid.x, mid.y, top.x, top.y); g.stroke();
        const len = 2.2 * U * top.s;
        g.strokeStyle = '#4E7A3A'; g.lineWidth = Math.max(1, 0.2 * U * top.s);
        for (let i = 0; i < 8; i++) {
          const an = (i / 8) * Math.PI * 2;
          const ex = top.x + Math.cos(an) * len, ey = top.y + Math.sin(an) * len * 0.45 + len * 0.35;
          g.beginPath(); g.moveTo(top.x, top.y); g.quadraticCurveTo(top.x + Math.cos(an) * len * 0.6, top.y - len * 0.25, ex, ey); g.stroke();
        }
        g.lineCap = 'butt';
      });
    }

    buildScene() {
      const m = this.m, U = this.U, W = m.W, H = m.H;
      this.items = [];
      this.people = [];
      this.crowd = null;
      this.rng = TJ.rng(TJ.hash(this.kind + this.cam.dir + (this.o.tierId || '')));
      // Tanah dan garis lapangan (koordinat dunia)
      const pal = this.pal;
      const big = 4000;
      this.ground = [];
      const gq = (pts, fill) => this.ground.push({ pts, fill });
      gq([{ x: -big, y: -big, z: 0 }, { x: W + big, y: -big, z: 0 }, { x: W + big, y: H + big, z: 0 }, { x: -big, y: H + big, z: 0 }], this.kind === 'kampung' ? '#5E6B3E' : pal.surround);
      gq([{ x: 0, y: 0, z: 0 }, { x: W, y: 0, z: 0 }, { x: W, y: H, z: 0 }, { x: 0, y: H, z: 0 }], pal.field);
      if (pal.stripe) {
        const n = 14;
        for (let i = 1; i < n; i += 2) gq([{ x: (i * W) / n, y: 0, z: 0 }, { x: ((i + 1) * W) / n, y: 0, z: 0 }, { x: ((i + 1) * W) / n, y: H, z: 0 }, { x: (i * W) / n, y: H, z: 0 }], pal.stripe);
      }
      if (pal.patches) {
        const r = TJ.rng(77);
        for (let i = 0; i < 40; i++) {
          const cx = r() * W, cy = r() * H, rx = 20 + r() * 50, ry = 10 + r() * 26, rot = r() * 3;
          const pts = [];
          for (let k = 0; k < 12; k++) {
            const an = (k / 12) * Math.PI * 2;
            const lx = Math.cos(an) * rx, ly = Math.sin(an) * ry;
            pts.push({ x: cx + lx * Math.cos(rot) - ly * Math.sin(rot), y: cy + lx * Math.sin(rot) + ly * Math.cos(rot), z: 0 });
          }
          gq(pts, pal.patches);
        }
      }
      if (pal.zone) { gq([{ x: 0, y: 0, z: 0 }, { x: 80, y: 0, z: 0 }, { x: 80, y: H, z: 0 }, { x: 0, y: H, z: 0 }], pal.zone); gq([{ x: W - 80, y: 0, z: 0 }, { x: W, y: 0, z: 0 }, { x: W, y: H, z: 0 }, { x: W - 80, y: H, z: 0 }], pal.zone); }
      // garis: polyline -> potongan pita tipis di tanah
      const lines = [];
      const rect = (x0, y0, x1, y1) => lines.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
      const arc = (cx, cy, rad, a0, a1, n) => { const p = []; for (let i = 0; i <= n; i++) { const an = a0 + ((a1 - a0) * i) / n; p.push([cx + Math.cos(an) * rad, cy + Math.sin(an) * rad]); } lines.push(p); };
      rect(0, 0, W, H);
      lines.push([[W / 2, 0], [W / 2, H]]);
      arc(W / 2, H / 2, H * 0.11, 0, Math.PI * 2, 40);
      const GH = m.GH;
      if (this.kind !== 'gang') {
        const bw = Math.min(150, W * 0.15), bh = Math.min(H - 80, GH + 220), sw = 55, sh = GH + 70;
        [0, 1].forEach((s) => {
          const x0 = s === 0 ? 0 : W, d = s === 0 ? 1 : -1;
          lines.push([[x0, H / 2 - bh / 2], [x0 + d * bw, H / 2 - bh / 2], [x0 + d * bw, H / 2 + bh / 2], [x0, H / 2 + bh / 2]]);
          lines.push([[x0, H / 2 - sh / 2], [x0 + d * sw, H / 2 - sh / 2], [x0 + d * sw, H / 2 + sh / 2], [x0, H / 2 + sh / 2]]);
          arc(x0 + d * 105, H / 2, 60, s === 0 ? -0.72 : Math.PI - 0.72, s === 0 ? 0.72 : Math.PI + 0.72, 14);
          arc(x0, 0, 12, s === 0 ? 0 : Math.PI / 2, s === 0 ? Math.PI / 2 : Math.PI, 6);
          arc(x0, H, 12, s === 0 ? -Math.PI / 2 : Math.PI, s === 0 ? 0 : Math.PI * 1.5, 6);
          this.spot(x0 + d * 105, H / 2, 3);
        });
      }
      this.spot(W / 2, H / 2, 3.5);
      const hw = 1.3;
      lines.forEach((pl) => {
        for (let i = 1; i < pl.length; i++) {
          const [x0, y0] = pl[i - 1], [x1, y1] = pl[i];
          const len = Math.hypot(x1 - x0, y1 - y0);
          if (len < 0.01) continue;
          const nx = (-(y1 - y0) / len) * hw, ny = ((x1 - x0) / len) * hw;
          const dash = pal.dashed ? [12, 6] : null;
          const seg = (t0, t1) => {
            const ax = x0 + (x1 - x0) * t0, ay = y0 + (y1 - y0) * t0, bx = x0 + (x1 - x0) * t1, by = y0 + (y1 - y0) * t1;
            gq([{ x: ax + nx, y: ay + ny, z: 0 }, { x: bx + nx, y: by + ny, z: 0 }, { x: bx - nx, y: by - ny, z: 0 }, { x: ax - nx, y: ay - ny, z: 0 }], pal.line);
          };
          if (!dash) seg(0, 1);
          else for (let d = 0; d < len; d += dash[0] + dash[1]) seg(d / len, Math.min(len, d + dash[0]) / len);
        }
      });
      if (this.kind === 'gang') this.buildGang();
      else if (this.kind === 'kampung') this.buildKampung();
      else if (this.kind === 'sekolah') this.buildSekolah();
      else this.buildStadion();
    }
    spot(x, y, rad) {
      const pts = [];
      for (let k = 0; k < 10; k++) { const an = (k / 10) * Math.PI * 2; pts.push({ x: x + Math.cos(an) * rad, y: y + Math.sin(an) * rad, z: 0 }); }
      this.ground.push({ pts, fill: this.pal.line });
    }

    buildGang() {
      const m = this.m, U = this.U, W = m.W, H = m.H, r = this.rng;
      this.sky = ['#2E3758', '#7A6E8C', '#E9A46C'];
      const tones = ['#D9C9A8', '#C8D2C4', '#E3B9A0', '#BFC9D6', '#E6DDC8', '#D1B79A', '#A9BFA8'];
      const roof = ['#8E4632', '#7C3D2E', '#6B4A3A'];
      const cF = H / 2 + 1.4 * U;
      [-1, 1].forEach((sg) => {
        let a = -W - 4 * U;
        while (a < 5 * U) {
          const w = (4 + r() * 2.5) * U, h = (2.7 + r() * 1) * U, c = sg * cF;
          const a1 = Math.min(5 * U, a + w);
          this.wallA(1, a, a1, c, 0, h, TJ.pick(r, tones));
          this.wallA(2, a + 0.6 * U, a + 1.5 * U, c - sg * 0.02 * U, 0, 2.0 * U, '#4A3426');
          if (a1 - a > 3.6 * U) {
            this.wallA(2, a + 2.1 * U, a + 3.3 * U, c - sg * 0.02 * U, 1.0 * U, 1.9 * U, '#F2D38A');
            this.wallA(2.1, a + 2.65 * U, a + 2.75 * U, c - sg * 0.03 * U, 1.0 * U, 1.9 * U, '#5A4636');
          }
          this.Q(2, [this.G(a, c, h), this.G(a1, c, h), this.G(a1, c - sg * 0.7 * U, h - 0.25 * U), this.G(a, c - sg * 0.7 * U, h - 0.25 * U)], TJ.pick(r, roof));
          if (r() < 0.3) this.person(a + 1.0 * U, c - sg * 0.6 * U, { scale: 0.75, sit: r() < 0.5 });
          a = a1;
        }
      });
      // deretan rumah di ujung gang, menghadap kamera
      let c = -cF;
      let warung = false;
      while (c < cF) {
        const w = (4.5 + r() * 2) * U, c1 = Math.min(cF, c + w), h = (3 + r() * 0.8) * U;
        this.wallC(1, 5 * U, c, c1, 0, h, TJ.pick(r, tones));
        this.Q(1, [this.G(5 * U, c, h), this.G(5 * U, c1, h), this.G(7 * U, c1, h + 1.5 * U), this.G(7 * U, c, h + 1.5 * U)], TJ.pick(r, roof));
        this.wallC(2, 4.98 * U, c + 0.8 * U, c + 1.7 * U, 0, 2.0 * U, '#4A3426');
        if (c1 - c > 3.5 * U) this.wallC(2, 4.98 * U, c + 2.3 * U, c + 3.4 * U, 1.0 * U, 1.9 * U, '#F2D38A');
        if (!warung && c > -cF * 0.4) {
          warung = true;
          this.board(3, this.G(4.9 * U, c + 0.4 * U, 2.2 * U), this.G(4.9 * U, c1 - 0.4 * U, 2.2 * U), 0.6 * U, '#1F5E8C', 'WARUNG BU IJAH', '#FFFFFF');
        }
        c = c1;
      }
      // pohon dari lapangan 2D
      (m.trees || []).forEach((t) => {
        const a = this.cam.dir * (t.x - this.cam.gx), cc = this.cam.dir * ((t.y < 0 ? -0.7 * U : H + 0.7 * U) - this.cam.gy);
        this.tree(3, a, cc, 3.6 * U, 1.7 * U, ['#3E5A39', '#4A6B43', '#58794F']);
      });
      // tiang listrik dan kabel
      const poles = [[3 * U, -(cF - 0.5 * U)], [3 * U, cF - 0.5 * U], [-12 * U, -(cF - 0.5 * U)], [-27 * U, cF - 0.5 * U]];
      poles.forEach(([a, cc]) => {
        this.Fn(3, this.G(a, cc, 3 * U), () => {
          this.line(this.G(a, cc, 0), this.G(a, cc, 7 * U), '#8C8F94', 0.22 * U, 1.5);
          this.line(this.G(a, cc - 0.8 * U, 6.5 * U), this.G(a, cc + 0.8 * U, 6.5 * U), '#6B6E73', 0.12 * U, 1);
        });
      });
      const cable = (A, B, sag) => {
        const pts = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t - sag * 4 * t * (1 - t) }); }
        return pts;
      };
      const cab = [cable(this.G(3 * U, -(cF - 0.5 * U), 6.5 * U), this.G(3 * U, cF - 0.5 * U, 6.5 * U), 0.9 * U),
        cable(this.G(3 * U, -(cF - 0.5 * U), 6.2 * U), this.G(3 * U, cF - 0.5 * U, 6.2 * U), 1.1 * U),
        cable(this.G(3 * U, -(cF - 0.5 * U), 6.5 * U), this.G(-12 * U, -(cF - 0.5 * U), 6.5 * U), 0.8 * U),
        cable(this.G(3 * U, cF - 0.5 * U, 6.5 * U), this.G(-27 * U, cF - 0.5 * U, 6.5 * U), 1.0 * U)];
      this.Fn(4, this.G(0, 0, 6 * U), () => cab.forEach((pl) => this.polyline(pl, 'rgba(20,20,24,.75)', 0, 1)));
    }

    buildKampung() {
      const m = this.m, U = this.U, H = m.H, r = this.rng;
      const rain = m.weather && m.weather.on;
      this.sky = rain ? ['#5B636D', '#7E8790', '#A5ADB4'] : ['#5E9BD3', '#8FC0E6', '#D9EAF3'];
      // perbukitan jauh
      const hills = [];
      for (let i = 0; i <= 24; i++) hills.push(this.G(90 * U, -160 * U + (i * 320 * U) / 24, (5 + Math.sin(i * 1.3) * 2 + r() * 3) * U));
      hills.push(this.G(90 * U, 160 * U, 0), this.G(90 * U, -160 * U, 0));
      this.Q(0, hills, rain ? '#6C7A72' : '#7D9C7A');
      // deretan pohon
      for (let i = 0; i < 26; i++) {
        const a = (20 + r() * 12) * U, c = (-50 + r() * 100) * U;
        if (r() < 0.35) this.palm(0.5, a, c, (7 + r() * 3) * U);
        else this.tree(0.5, a, c, (3.5 + r() * 2.5) * U, (2 + r() * 1.5) * U, ['#3C5F35', '#4A6E3F', '#557A48']);
      }
      // rumah warga
      const tones = ['#E2D5B8', '#D7E0D0', '#E8C6AE', '#C9D6E2'];
      [-24, -13, 9, 19].forEach((cc) => {
        const c0 = (cc + r() * 2) * U, w = (5 + r() * 2) * U, h = 2.6 * U;
        this.wallC(1, 14 * U, c0, c0 + w, 0, h, TJ.pick(r, tones));
        this.Q(1, [this.G(14 * U, c0 - 0.3 * U, h), this.G(14 * U, c0 + w + 0.3 * U, h), this.G(14 * U, c0 + w / 2, h + 1.6 * U)], '#9A4A35');
        this.wallC(2, 13.98 * U, c0 + w * 0.4, c0 + w * 0.6, 0, 1.9 * U, '#5A4030');
      });
      // pagar bambu di belakang gawang
      const fc = H / 2 + 5 * U;
      this.Fn(3, this.G(3 * U, 0, 0.6 * U), () => {
        for (let c = -fc; c <= fc; c += 1.5 * U) this.line(this.G(3 * U, c, 0), this.G(3 * U, c, 1.2 * U), '#B0905A', 0.1 * U, 1);
        this.line(this.G(3 * U, -fc, 0.45 * U), this.G(3 * U, fc, 0.45 * U), '#C2A36B', 0.08 * U, 1);
        this.line(this.G(3 * U, -fc, 0.95 * U), this.G(3 * U, fc, 0.95 * U), '#C2A36B', 0.08 * U, 1);
      });
      const rw = this.o.tierId === 'rw';
      this.board(3.2, this.G(2.9 * U, -4 * U, 0.5 * U), this.G(2.9 * U, 4 * U, 0.5 * U), 1 * U, '#F4EFE4', rw ? 'DIRGAHAYU RI' : 'PIALA KETUA RT', '#B3261E');
      if (rw) {
        // umbul-umbul dan bendera segitiga khas Agustusan
        const cc = H / 2 + 6 * U;
        this.Fn(4, this.G(1.8 * U, 0, 3.6 * U), () => {
          const pts = [];
          for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push(this.G(1.8 * U, -cc + 2 * cc * t, 3.8 * U - 0.8 * U * 4 * t * (1 - t))); }
          this.polyline(pts, 'rgba(40,30,20,.7)', 0, 1);
          for (let i = 0; i < 30; i++) {
            const A = pts[i], B = pts[i + 1];
            const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2 - 0.5 * U };
            this.poly([A, B, mid], i % 2 ? '#FFFFFF' : '#D7261E');
          }
        });
        for (let a = -36 * U; a < 3 * U; a += 6 * U) {
          [-1, 1].forEach((sg) => {
            const c = sg * (H / 2 + 2.6 * U), col = TJ.pick(r, ['#D7261E', '#F2C230', '#2F6FB5', '#3E9A55', '#E4572E']);
            this.Fn(3, this.G(a, c, 3 * U), () => {
              this.line(this.G(a, c, 0), this.G(a, c, 6 * U), '#C9A66B', 0.1 * U, 1);
              this.poly([this.G(a, c, 5.8 * U), this.G(a + 0.6 * U, c, 5.8 * U), this.G(a + 0.6 * U, c, 2.6 * U), this.G(a + 0.3 * U, c, 2.2 * U), this.G(a, c, 2.6 * U)], col);
            });
          });
        }
      }
      // penonton warga di pinggir lapangan
      for (let i = 0; i < 14; i++) {
        const sg = r() < 0.5 ? -1 : 1;
        this.person(-(1 + r() * 16) * U, sg * (H / 2 + (1.2 + r() * 1.4) * U), { scale: r() < 0.3 ? 0.72 : 0.95, sit: r() < 0.25 });
      }
    }

    buildSekolah() {
      const m = this.m, U = this.U, H = m.H, r = this.rng;
      this.sky = ['#5E9BD3', '#8FC0E6', '#D9EAF3'];
      for (let i = 0; i < 12; i++) this.tree(0.5, (16 + r() * 8) * U, (-45 + r() * 90) * U, (4 + r() * 2) * U, (2 + r()) * U, ['#3C5F35', '#4A6E3F', '#557A48']);
      const a = 9 * U, cw = 30 * U, h = 7.2 * U;
      this.wallC(1, a, -cw, cw, 0, h, '#EADFC4');
      this.wallC(1.5, a - 0.02 * U, -cw, cw, 0, 0.6 * U, '#B8A887');
      this.wallC(1.5, a - 0.02 * U, -cw, cw, 3.5 * U, 3.7 * U, '#C9B996');
      this.Q(1, [this.G(a, -cw - 0.5 * U, h), this.G(a, cw + 0.5 * U, h), this.G(a + 3 * U, cw + 0.5 * U, h + 2 * U), this.G(a + 3 * U, -cw - 0.5 * U, h + 2 * U)], '#A2513A');
      for (let fl = 0; fl < 2; fl++) {
        for (let c = -cw + 1.5 * U; c < cw - 1.5 * U; c += 3 * U) {
          if (fl === 1 && Math.abs(c) < 6.5 * U) continue;
          if (fl === 0 && Math.round(c / U) % 9 === 0) this.wallC(2, a - 0.03 * U, c - 0.6 * U, c + 0.6 * U, 0, 2.3 * U, '#3D6B4F');
          else this.wallC(2, a - 0.03 * U, c - 0.8 * U, c + 0.8 * U, (1.3 + fl * 3.5) * U, (2.7 + fl * 3.5) * U, '#5E7486');
        }
      }
      const sd = this.o.tierId === 'sd';
      this.board(2.5, this.G(a - 0.1 * U, -6 * U, 3.75 * U), this.G(a - 0.1 * U, 6 * U, 3.75 * U), 0.95 * U, '#1F3A6B', sd ? 'SD NEGERI TANGGA JUARA' : 'SMP NEGERI 1 TANGGA JUARA', '#FFFFFF');
      // tiang bendera merah putih
      const fa = 4.5 * U, fc = -(H / 2 * 0.5 + 6 * U);
      this.Fn(3, this.G(fa, fc, 5 * U), () => {
        this.line(this.G(fa, fc, 0), this.G(fa, fc, 9.5 * U), '#D9D9D9', 0.12 * U, 1);
        this.poly([this.G(fa, fc, 9.4 * U), this.G(fa, fc + 2.2 * U, 9.3 * U), this.G(fa, fc + 2.2 * U, 8.6 * U), this.G(fa, fc, 8.7 * U)], '#D7261E');
        this.poly([this.G(fa, fc, 8.7 * U), this.G(fa, fc + 2.2 * U, 8.6 * U), this.G(fa, fc + 2.2 * U, 7.9 * U), this.G(fa, fc, 8.0 * U)], '#FFFFFF');
      });
      // pagar tembok sekolah
      const wc = H / 2 + 6 * U;
      this.wallC(3, 3 * U, -wc, wc, 0, 1 * U, '#7FA38A');
      this.wallC(3.1, 2.98 * U, -wc, wc, 0.85 * U, 1 * U, '#E8E3D6');
      // siswa menonton
      const shorts = sd ? '#B3261E' : '#24345C';
      for (let i = 0; i < 18; i++) {
        const sg = r() < 0.5 ? -1 : 1;
        this.person(-(0.5 + r() * 18) * U, sg * (H / 2 + (1.1 + r() * 1.6) * U), { c1: '#F4F4F2', shorts, socks: '#F4F4F2', scale: sd ? 0.72 : 0.86, sit: r() < 0.35 });
      }
    }

    buildStadion() {
      const m = this.m, U = this.U, W = m.W, H = m.H, r = this.rng;
      const tid = this.o.tierId;
      const night = !!NIGHT[tid];
      this.night = night;
      this.sky = night ? ['#070B14', '#121B2C', '#24324A'] : ['#5E9BD3', '#8FC0E6', '#D9EAF3'];
      const rows = STAND_ROWS[tid] || 10;
      const kits = this.o.kits;
      const crowdCol = () => {
        const x = r();
        if (x < 0.45) return kits[0][0];
        if (x < 0.6) return kits[0][1];
        if (x < 0.8) return kits[1][0];
        return TJ.pick(r, SHIRTS);
      };
      const crowd = [];
      const rise = 0.75 * U, run = 1.0 * U;
      const zTop = 1.3 * U + rows * rise;
      // tribun di belakang gawang
      const a0 = 3 * U, a1 = a0 + rows * run, cw = H / 2 + 12 * U;
      this.wallC(0, a0, -cw, cw, 0, 1.3 * U, '#1B212B');
      this.Q(0, [this.G(a0, -cw, 1.3 * U), this.G(a0, cw, 1.3 * U), this.G(a1, cw, zTop), this.G(a1, -cw, zTop)], '#252C38');
      this.wallC(0, a1, -cw, cw, zTop, zTop + 3 * U, '#1A1F28');
      for (let i = 0; i < rows; i++) for (let c = -cw + 0.5 * U; c < cw; c += 0.9 * U) crowd.push({ P: this.G(a0 + (i + 0.5) * run, c + (r() - 0.5) * 0.3 * U, 1.3 * U + (i + 0.5) * rise), col: crowdCol(), ph: r() * 6 });
      // tribun samping
      [-1, 1].forEach((sg) => {
        const c0 = sg * (H / 2 + 3 * U), c1 = sg * (H / 2 + 3 * U + rows * run);
        const b0 = -W - 6 * U, b1 = a0;
        this.wallA(0, b0, b1, c0, 0, 1.3 * U, '#1B212B');
        this.Q(0, [this.G(b0, c0, 1.3 * U), this.G(b1, c0, 1.3 * U), this.G(b1, c1, zTop), this.G(b0, c1, zTop)], '#252C38');
        for (let i = 0; i < rows; i++) for (let a = b0 + 0.5 * U; a < b1; a += 0.9 * U) crowd.push({ P: this.G(a + (r() - 0.5) * 0.3 * U, c0 + sg * (i + 0.5) * run, 1.3 * U + (i + 0.5) * rise), col: crowdCol(), ph: r() * 6 });
      });
      this.crowd = crowd;
      this.Fn(0.6, this.G(a0 + 4 * U, 0, zTop * 0.5), () => this.drawCrowd());
      // atap tribun
      if (rows >= 10) this.Q(0.7, [this.G(a1 - 6 * U, -cw, zTop + 4 * U), this.G(a1 - 6 * U, cw, zTop + 4 * U), this.G(a1 + 1 * U, cw, zTop + 3.2 * U), this.G(a1 + 1 * U, -cw, zTop + 3.2 * U)], '#12161D');
      // papan iklan
      let k = 0;
      const bc = H / 2 + 3 * U;
      for (let c = -bc; c < bc; c += 6 * U) {
        const ad = ADS[k++ % ADS.length];
        this.board(2, this.G(1.6 * U, c, 0), this.G(1.6 * U, Math.min(bc, c + 6 * U), 0), 0.9 * U, ad[1], ad[0], ad[2]);
      }
      [-1, 1].forEach((sg) => {
        for (let a = -W * 0.7; a < 1.6 * U; a += 6 * U) {
          const ad = ADS[k++ % ADS.length];
          this.board(2, this.G(a, sg * (H / 2 + 1.3 * U), 0), this.G(Math.min(1.6 * U, a + 6 * U), sg * (H / 2 + 1.3 * U), 0), 0.9 * U, ad[1], ad[0], ad[2]);
        }
      });
      // menara lampu
      if (night) {
        [[a1 + 4 * U, -(cw + 6 * U)], [a1 + 4 * U, cw + 6 * U], [-W * 0.5, -(H / 2 + rows * run + 8 * U)], [-W * 0.5, H / 2 + rows * run + 8 * U]].forEach(([a, c]) => {
          this.Fn(0.2, this.G(a, c, 20 * U), () => {
            this.line(this.G(a, c, 0), this.G(a, c, 28 * U), '#3A4250', 0.5 * U, 1);
            const p = this.proj(this.G(a, c, 29 * U));
            if (!p) return;
            const g = this.g, rad = 7 * U * p.s;
            const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
            gr.addColorStop(0, 'rgba(255,248,220,.55)'); gr.addColorStop(1, 'rgba(255,248,220,0)');
            g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2); g.fill();
            this.poly([this.G(a, c - 1.4 * U, 30 * U), this.G(a, c + 1.4 * U, 30 * U), this.G(a, c + 1.4 * U, 28.4 * U), this.G(a, c - 1.4 * U, 28.4 * U)], '#FFF6D8');
          });
        });
      }
    }

    drawCrowd() {
      const g = this.g, F = this.cam.F, U = this.U;
      const sh = this.m.shot;
      const party = sh && sh.res.kind === 'goal' && sh.t > sh.te;
      const t = this.t;
      for (const c of this.crowd) {
        const jump = party ? Math.abs(Math.sin(t * 9 + c.ph)) * 0.35 * U : Math.sin(t * 2 + c.ph) * 0.03 * U;
        const q = this.cs({ x: c.P.x, y: c.P.y, z: c.P.z + jump });
        if (q.z < NEAR) continue;
        const s = F / q.z, x = this.cx0 + (F * q.x) / q.z, y = this.cy0 - (F * q.y) / q.z;
        const w = Math.max(1, 0.36 * U * s);
        g.fillStyle = c.col;
        g.fillRect(x - w / 2, y - w * 1.2, w, w * 1.2);
        if (w > 3) { g.fillStyle = '#9A6B4A'; g.fillRect(x - w * 0.25, y - w * 1.75, w * 0.5, w * 0.5); }
      }
    }

    // ---------- Gawang ----------
    drawNetAndFrame(order) {
      const m = this.m, U = this.U, GH = m.GH, GZ = m.GZ, sh = m.shot;
      const gang = this.kind === 'gang';
      const half = GH / 2;
      if (order === 'net' && !gang && this.pal.net !== false) {
        const nd = 1.5 * U, top = GZ * 0.9;
        let bul = null;
        if (sh && sh.netHit && sh.res.kind === 'goal') {
          const th = sh.netHit.t0 + sh.netHit.d;
          if (sh.t > th) bul = { c: this.cam.dir * (sh.netHit.y - this.cam.gy), z: sh.netHit.z, A: 0.7 * U * Math.max(0, 1 - (sh.t - th) * 1.6) * Math.cos((sh.t - th) * 9) };
        }
        const back = (c, z) => {
          let a = nd;
          if (bul) a += bul.A * Math.exp(-((c - bul.c) ** 2 + (z - bul.z) ** 2) / (2 * (0.9 * U) ** 2));
          return this.G(a, c, z);
        };
        const fill = 'rgba(255,255,255,.07)', ln = 'rgba(255,255,255,.42)';
        this.poly([this.G(0, -half, GZ), this.G(0, half, GZ), this.G(nd, half, top), this.G(nd, -half, top)], fill);
        this.poly([back(-half, 0), back(half, 0), back(half, top), back(-half, top)], fill);
        [-1, 1].forEach((sg) => this.poly([this.G(0, sg * half, 0), this.G(nd, sg * half, 0), this.G(nd, sg * half, top), this.G(0, sg * half, GZ)], fill));
        const step = 0.3 * U;
        for (let c = -half; c <= half + 1; c += step) {
          const pts = [];
          for (let z = 0; z <= top + 1; z += step) pts.push(back(c, Math.min(z, top)));
          this.polyline(pts, ln, 0, 1);
          this.line(this.G(0, c, GZ), back(c, top), ln, 0, 1);
        }
        for (let z = 0; z <= top + 1; z += step) {
          const pts = [];
          for (let c = -half; c <= half + 1; c += step) pts.push(back(Math.min(c, half), z));
          this.polyline(pts, ln, 0, 1);
          [-1, 1].forEach((sg) => this.line(this.G(0, sg * half, Math.min(GZ, z * (GZ / top))), back(sg * half, z), ln, 0, 1));
        }
      }
      if (order === 'frame') {
        const col = gang ? '#C9A66B' : this.pal.posts || '#FFFFFF';
        const w = (gang ? 0.15 : 0.12) * U;
        const L = this.G(0, -half, 0), R = this.G(0, half, 0), LT = this.G(0, -half, GZ), RT = this.G(0, half, GZ);
        [[L, LT], [R, RT], [LT, RT]].forEach(([a, b]) => this.line(a, b, 'rgba(0,0,0,.28)', w * 1.35, 2));
        this.g.lineCap = 'round';
        [[L, LT], [R, RT], [LT, RT]].forEach(([a, b]) => this.line(a, b, col, w, 1.5));
        this.g.lineCap = 'butt';
        if (gang) [[L, LT], [R, RT]].forEach(([a]) => { for (let z = 0.6 * U; z < GZ; z += 0.6 * U) this.line({ x: a.x, y: a.y - 0.08 * U, z }, { x: a.x, y: a.y + 0.08 * U, z }, '#8E6E3C', 0.04 * U, 1); });
      }
    }

    // ---------- Bola ----------
    drawBall(P) {
      const U = this.U, R = 0.17 * U, g = this.g;
      const sh = this.proj({ x: P.x, y: P.y, z: 0 });
      const c = this.proj({ x: P.x, y: P.y, z: P.z + R });
      if (!c) return;
      if (sh) {
        const k = Math.max(0.25, 1 - P.z / (4 * U));
        g.fillStyle = `rgba(0,0,0,${0.3 * k})`;
        g.beginPath(); g.ellipse(sh.x, sh.y, R * sh.s * 1.1, R * sh.s * 0.38, 0, 0, Math.PI * 2); g.fill();
      }
      const rad = Math.max(1.5, R * c.s);
      const plastic = this.m.gimmick === 'kempes';
      const gr = g.createRadialGradient(c.x - rad * 0.35, c.y - rad * 0.4, rad * 0.1, c.x, c.y, rad);
      gr.addColorStop(0, plastic ? '#FFE27A' : '#FFFFFF');
      gr.addColorStop(1, plastic ? '#D9A21B' : '#BFC3C9');
      g.fillStyle = gr;
      g.beginPath(); g.arc(c.x, c.y, rad, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(c.x, c.y, rad, 0, Math.PI * 2); g.clip();
      const spin = this.spin || 0;
      if (plastic) {
        g.fillStyle = '#E0533D';
        g.translate(c.x, c.y); g.rotate(spin); g.fillRect(-rad, -rad * 0.25, rad * 2, rad * 0.5);
      } else {
        g.fillStyle = '#23262B';
        for (let i = 0; i < 6; i++) {
          const an = spin + (i * Math.PI * 2) / 5, d = i === 5 ? 0 : rad * 0.72;
          const x = c.x + Math.cos(an) * d, y = c.y + Math.sin(an) * d * 0.9;
          g.beginPath(); g.arc(x, y, rad * (i === 5 ? 0.3 : 0.2), 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();
    }

    // ---------- Swipe ----------
    canShoot() { return this.isOpen && this.m.phase === 'aim' && this.m.isHumanTurn() && !this.m.shot; }
    pt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; }
    onDown(e) {
      if (!this.canShoot()) return;
      e.preventDefault();
      TJ.Sound.unlock();
      try { this.cv.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      this.path = [this.pt(e)];
    }
    onMove(e) {
      if (!this.path) return;
      if (!this.canShoot()) { this.path = null; return; }
      this.path.push(this.pt(e));
      if (this.path.length > 120) this.path.splice(1, 1);
    }
    onUp() {
      const path = this.path;
      this.path = null;
      if (!path || path.length < 2 || !this.canShoot()) return;
      const sw = this.analyze(path);
      this.trail = { pts: path, life: 1 };
      if (sw) this.m.shoot3d(sw);
    }
    analyze(path) {
      const a = path[0], b = path[path.length - 1];
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
      const Hc = this.ch;
      if (L < Hc * 0.07 || dy > -L * 0.2) return null;
      const dur = Math.max(40, b.t - a.t);
      let v = L / Hc / (dur / 1000);
      let k = path.length - 1;
      while (k > 0 && b.t - path[k].t < 120) k--;
      const q = path[k];
      const vEnd = Math.hypot(b.x - q.x, b.y - q.y) / Hc / (Math.max(30, b.t - q.t) / 1000);
      v = Math.max(v, vEnd * 0.85);
      const power = clamp((v - 0.7) / 2.8, 0.1, 1);
      let dev = 0;
      const ux = dx / L, uy = dy / L;
      for (const p of path) { const s = ux * (p.y - a.y) - uy * (p.x - a.x); if (Math.abs(s) > Math.abs(dev)) dev = s; }
      let curl = clamp((dev / L) * 3.2, -1, 1);
      if (Math.abs(curl) < 0.12) curl = 0;
      const tg = this.targetFromSwipe(dx, dy);
      if (!tg) return null;
      return { ty: tg.y, tz: tg.z, power, curl };
    }
    // Titik akhir swipe (digeser ke posisi bola) diproyeksikan ke bidang garis gawang
    targetFromSwipe(dx, dy) {
      const m = this.m, U = this.U, k = this.cam;
      const Bs = this.proj({ x: m.ball.x, y: m.ball.y, z: 0 });
      if (!Bs) return null;
      const sx = Bs.x + dx, sy = Bs.y + dy;
      const nx = (sx - this.cx0) / k.F, ny = -(sy - this.cy0) / k.F;
      const d = { x: k.f.x + k.r.x * nx + k.u.x * ny, y: k.f.y + k.r.y * nx + k.u.y * ny, z: k.f.z + k.r.z * nx + k.u.z * ny };
      if (Math.abs(d.x) < 1e-6) return null;
      const t = (k.gx - this.C.x) / d.x;
      if (!(t > 0)) return null;
      return {
        y: clamp(this.C.y + t * d.y, k.gy - m.GH / 2 - 5 * U, k.gy + m.GH / 2 + 5 * U),
        z: clamp(this.C.z + t * d.z, 0, m.GZ * 2.2),
      };
    }

    // ---------- Frame ----------
    draw(dt) {
      if (!this.isOpen) return;
      const m = this.m, U = this.U, g = this.g, k = this.cam;
      if (!k) return;
      if (m.phase === 'aim' && this.seq !== m.turnSeq && m.isHumanTurn()) this.setupCam();
      this.t += dt;
      const sh = m.shot;
      // kamera maju perlahan mengikuti tembakan
      const dolly = sh ? ease(sh.t / (sh.te + 0.3)) * Math.max(0, Math.min(0.2 * k.D, k.D - 5 * U)) : 0;
      this.C = { x: k.C0.x + k.f2.x * dolly, y: k.C0.y + k.f2.y * dolly, z: k.C0.z };
      if (sh) this.spin = (this.spin || 0) + dt * (6 + sh.power * 14) * (sh.t < sh.te ? 1 : 0.3);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      // langit
      const hy = this.cy0 - k.F * Math.tan(k.p);
      const sky = this.sky || ['#5E9BD3', '#8FC0E6', '#D9EAF3'];
      const gr = g.createLinearGradient(0, 0, 0, Math.max(10, hy));
      gr.addColorStop(0, sky[0]); gr.addColorStop(0.6, sky[1]); gr.addColorStop(1, sky[2]);
      g.fillStyle = gr; g.fillRect(0, 0, this.cw, this.ch);
      // tanah, garis, genangan
      this.ground.forEach((q) => this.poly(q.pts, q.fill));
      if (m.puddles && m.puddles.length && m.wet > 0) {
        const s = m.puddleScale();
        m.puddles.forEach((p) => {
          const pts = [];
          for (let i = 0; i < 16; i++) {
            const an = (i / 16) * Math.PI * 2, lx = Math.cos(an) * p.rx * s, ly = Math.sin(an) * p.ry * s;
            pts.push({ x: p.x + lx * p.c - ly * p.s, y: p.y + lx * p.s + ly * p.c, z: 0 });
          }
          this.poly(pts, 'rgba(92,106,112,.9)', 'rgba(86,64,40,.85)', 3);
        });
      }
      // latar, urut lapis lalu jarak
      const items = this.items.map((it) => {
        const at = it.at || it.pts.reduce((acc, P) => ({ x: acc.x + P.x / it.pts.length, y: acc.y + P.y / it.pts.length, z: acc.z + P.z / it.pts.length }), { x: 0, y: 0, z: 0 });
        return { it, d: this.cs(at).z };
      });
      items.sort((a, b) => a.it.L - b.it.L || b.d - a.d);
      items.forEach(({ it }) => { if (it.fn) it.fn(); else this.poly(it.pts, it.fill); });
      // pemain, bola, gawang: urut dari yang terjauh
      const acts = this.actors(sh);
      acts.forEach((a) => { a.d = this.cs(a.at).z; });
      acts.sort((a, b) => b.d - a.d);
      acts.forEach((a) => a.draw());
      if (m.weather && m.weather.on) this.drawRain(dt);
      if (this.night) {
        const vg = g.createRadialGradient(this.cw / 2, this.ch * 0.45, this.ch * 0.3, this.cw / 2, this.ch * 0.45, this.ch);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
        g.fillStyle = vg; g.fillRect(0, 0, this.cw, this.ch);
      }
      this.drawGuides(dt);
      const fire = this.el.querySelector('.s3-fire');
      const ready = m.holder && m.holder.meter >= 5 && !sh;
      if (fire && fire.classList.contains('hidden') === ready) fire.classList.toggle('hidden', !ready);
      this.el.classList.toggle('shooting', !!sh);
    }

    actors(sh) {
      const m = this.m, U = this.U, k = this.cam, out = [];
      const kits = this.o.kits, gkk = this.gkKits;
      const shooterTeam = k.team;
      const holder = sh ? sh.kicker : m.holder;
      const t = this.t;
      const look = (card, kit) => {
        const skin = SKIN[TJ.hash(card.p.name) % SKIN.length];
        return { c1: kit[0], c2: kit[1], shorts: kit[1], socks: kit[0], skin, hair: HAIR[TJ.hash(card.p.name + 'h') % HAIR.length], num: String(card.num) };
      };
      for (const c of m.cards) {
        if (c === holder) continue;
        const kit = c.isGK ? gkk[c.team] : kits[c.team];
        const o = look(c, kit);
        o.front = c.team !== shooterTeam;
        let P = { x: c.x, y: c.y, z: 0 };
        if (c.isGK && c.team !== shooterTeam) {
          const kp = sh ? sh.keeperAt(sh.t) : null;
          const ky = kp ? kp.y : clamp(c.y, k.gy - m.GH / 2 + 0.4 * U, k.gy + m.GH / 2 - 0.4 * U) + Math.sin(t * 1.7) * 0.25 * U;
          P = { x: k.gx - k.dir * 0.8 * U, y: ky, z: 0 };
          o.gk = true; o.glove = '#F4F4F2';
          if (kp && kp.prog > 0) {
            o.lean = kp.lean * k.dir;
            o.lift = Math.max(0, kp.zc / U - 1) * 0.9;
            o.armUp = kp.prog > 0.25;
          } else o.lift = Math.abs(Math.sin(t * 3.4)) * 0.03;
        } else if (c.isGK) {
          o.gk = true; o.glove = '#F4F4F2';
        } else {
          o.lift = Math.abs(Math.sin(t * 2.2 + c.num)) * 0.02;
          const kn = sh && sh.knocked.find((x) => x.card === c && x.t <= sh.t);
          if (kn) { o.lean = (c.num % 2 ? 1 : -1) * Math.min(1.45, (sh.t - kn.t) * 6); }
        }
        out.push({ at: P, draw: () => { const p = this.proj(P); if (p) figure(this.g, p.x, p.y, p.s * U, o); } });
      }
      // penendang di kiri belakang bola
      if (holder) {
        const B = k.B;
        const S = { x: B.x - k.f2.x * 0.55 * U + k.f2.y * 0.45 * U, y: B.y - k.f2.y * 0.55 * U - k.f2.x * 0.45 * U, z: 0 };
        const o = look(holder, kits[holder.team]);
        o.front = false;
        let legR = 0, lean = 0.06;
        if (sh) {
          const q = sh.t;
          legR = q < 0.07 ? 0.8 * (q / 0.07) : q < 0.2 ? 0.8 - 2.1 * ((q - 0.07) / 0.13) : -1.3 * Math.max(0, 1 - (q - 0.2) / 0.5);
          lean = 0.12;
        }
        o.legR = legR; o.lean = lean;
        out.push({ at: S, draw: () => { const p = this.proj(S); if (p) figure(this.g, p.x, p.y, p.s * U, o); } });
      }
      this.people.forEach((pp) => out.push({ at: pp.P, draw: () => { const p = this.proj(pp.P); if (p) figure(this.g, p.x, p.y, p.s * U, Object.assign({}, pp, { lift: Math.abs(Math.sin(t * 2 + pp.ph)) * 0.02 })); } }));
      // bola dan jejaknya
      const ballP = sh ? m.shotBall(sh, sh.t) : { x: m.ball.x, y: m.ball.y, z: 0 };
      out.push({ at: ballP, draw: () => {
        if (sh && sh.t < sh.te + 0.6) {
          const g = this.g;
          for (let i = 1; i <= 10; i++) {
            const a = this.proj(m.shotBall(sh, Math.max(0, sh.t - (i - 1) * 0.018))), b = this.proj(m.shotBall(sh, Math.max(0, sh.t - i * 0.018)));
            if (!a || !b) continue;
            g.strokeStyle = `rgba(255,255,255,${0.32 * (1 - i / 10)})`;
            g.lineWidth = Math.max(1, 0.2 * U * a.s * (1 - i / 12));
            g.lineCap = 'round';
            g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
          }
          g.lineCap = 'butt';
        }
        this.drawBall(ballP);
      } });
      out.push({ at: this.G(1.2 * U, 0, m.GZ * 0.5), draw: () => this.drawNetAndFrame('net') });
      out.push({ at: this.G(0, 0, m.GZ * 0.5), draw: () => this.drawNetAndFrame('frame') });
      return out;
    }

    drawRain(dt) {
      const g = this.g;
      g.fillStyle = 'rgba(20,28,42,.18)';
      g.fillRect(0, 0, this.cw, this.ch);
      while (this.drops.length < 160) this.drops.push({ x: Math.random() * (this.cw + 100), y: Math.random() * this.ch, v: 0.8 + Math.random() * 0.6, l: 14 + Math.random() * 16 });
      g.strokeStyle = 'rgba(210,222,238,.38)'; g.lineWidth = 1.2;
      g.beginPath();
      for (const d of this.drops) {
        d.y += dt * 900 * d.v; d.x -= dt * 160 * d.v;
        if (d.y > this.ch + 30) { d.y = -30; d.x = Math.random() * (this.cw + 100); }
        g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.18, d.y - d.l);
      }
      g.stroke();
    }

    // Jejak swipe, sasaran, dan contoh gerakan saat belum menembak
    drawGuides(dt) {
      const g = this.g, m = this.m, U = this.U;
      const strike = m.holder && m.holder.meter >= 5;
      const col = strike ? '240,146,59' : '255,255,255';
      const drawPath = (pts, alpha) => {
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 1; i < pts.length; i++) {
          const f = i / pts.length;
          g.strokeStyle = `rgba(${col},${alpha * (0.25 + 0.75 * f)})`;
          g.lineWidth = 2 + 7 * f;
          g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke();
        }
        g.lineCap = 'butt'; g.lineJoin = 'miter';
      };
      if (this.path && this.path.length > 1) {
        drawPath(this.path, 0.9);
        const a = this.path[0], b = this.path[this.path.length - 1];
        const assist = this.o.getAssist ? this.o.getAssist() : 'sebagian';
        if (assist !== 'mati' && b.y < a.y) {
          const tg = this.targetFromSwipe(b.x - a.x, b.y - a.y);
          const p = tg && this.proj({ x: this.cam.gx, y: tg.y, z: tg.z });
          if (p) {
            const d0 = Math.hypot(this.cam.gx - m.ball.x, tg.y - m.ball.y);
            const sig = m.sigma(m.holder, 0.75, false) * (strike ? 0.6 : 1);
            const rad = Math.max(6, sig * d0 * 0.8 * p.s);
            g.strokeStyle = `rgba(${col},.9)`; g.lineWidth = 2;
            g.beginPath(); g.arc(p.x, p.y, rad, 0, Math.PI * 2); g.stroke();
            g.beginPath(); g.moveTo(p.x - 6, p.y); g.lineTo(p.x + 6, p.y); g.moveTo(p.x, p.y - 6); g.lineTo(p.x, p.y + 6); g.stroke();
          }
        }
        this.idle = 0;
      } else if (this.trail) {
        this.trail.life -= dt * 2.5;
        if (this.trail.life <= 0) this.trail = null; else drawPath(this.trail.pts, this.trail.life * 0.7);
      }
      // contoh swipe bila pemain belum menyentuh layar
      if (!this.path && this.canShoot()) {
        this.idle += dt;
        if (this.idle > 0.8) {
          const B = this.proj({ x: m.ball.x, y: m.ball.y, z: 0 });
          const T = this.proj(this.G(0, m.GH * 0.3, m.GZ * 0.6));
          if (B && T) {
            const ph = ((this.idle - 0.8) % 1.8) / 1.2;
            if (ph <= 1) {
              const pts = [];
              for (let i = 0; i <= 14; i++) {
                const u = (i / 14) * ph;
                pts.push({ x: B.x + (T.x - B.x) * u + Math.sin(Math.PI * u) * -18, y: B.y - 10 + (T.y - B.y) * u });
              }
              drawPath(pts, 0.45 * (1 - ph * 0.5));
              const e = pts[pts.length - 1];
              g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5;
              g.beginPath(); g.arc(e.x, e.y, 13, 0, Math.PI * 2); g.stroke();
              g.fillStyle = 'rgba(255,255,255,.35)';
              g.beginPath(); g.arc(e.x, e.y, 13, 0, Math.PI * 2); g.fill();
            }
          }
        }
      } else this.idle = 0;
      this.el.classList.toggle('hint-off', !this.canShoot() || !!this.path);
    }
  }

  TJ.Shot3D = Shot3D;
})();
