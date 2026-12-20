// Renderer canvas: lapangan bergaya datar per jenjang, pemain berupa jersey, bola, bidikan, efek.
(function () {
  const TJ = (window.TJ = window.TJ || {});

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lum(h) { const [r, g, b] = hexToRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function colorDist(a, b) { const x = hexToRgb(a), y = hexToRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
  TJ.lum = lum;

  // Warna posisi untuk cincin di lapangan
  TJ.ROLE_COLORS = { KIP: '#E0B34A', BEK: '#5B9BEF', GEL: '#3FBF84', PEN: '#EF6B60' };

  // Tentukan warna kedua tim agar tidak bentrok
  TJ.resolveKits = function (c0, c1) {
    let away = c1.slice();
    if (colorDist(c0[0], away[0]) < 110) {
      away = [c1[1], c1[0]];
      if (colorDist(c0[0], away[0]) < 110) away = lum(c0[0]) > 0.5 ? ['#1b1b1b', '#ffffff'] : ['#f2f2f2', '#111111'];
    }
    return [c0.slice(), away];
  };

  // Warna kiper: kuning (tim 0) dan hijau (tim 1), kecuali bentrok dengan jersey tim;
  // kalau bentrok, ambil warna cadangan yang paling beda dari kedua tim
  const GK_COLORS = ['#E8C547', '#4FB58A', '#E86FA8', '#9C7BE0', '#F28C38', '#6FCFE6', '#ECECEC', '#2A2A2A'];
  TJ.keeperKits = function (kits) {
    const avoid = kits.map((k) => k[0]);
    const pick = (pref, av) => {
      const score = (c) => Math.min(...av.map((a) => colorDist(c, a)));
      if (score(pref) >= 130) return pref;
      return GK_COLORS.reduce((best, c) => (score(c) > score(best) ? c : best), pref);
    };
    const g0 = pick('#E8C547', avoid);
    const g1 = pick('#4FB58A', avoid.concat(g0));
    return [g0, g1].map((c) => [c, lum(c) > 0.3 ? '#1E1E1E' : '#ECECEC']);
  };

  // Palet datar per tema lapangan
  const THEMES = {
    gang: { surround: '#2C2F34', field: '#45494F', line: 'rgba(255,255,255,.55)', dashed: true, posts: '#E8E6E1', net: false },
    tanah: { surround: '#2E3528', field: '#6B7444', line: 'rgba(255,255,255,.6)', patches: 'rgba(110,84,48,.28)', posts: '#E5DCC3', net: true },
    futsal: { surround: '#23272D', field: '#2E5A86', line: 'rgba(255,255,255,.85)', zone: 'rgba(255,255,255,.05)', posts: '#FFFFFF', net: true },
    sekolah: { surround: '#28322A', field: '#3F8A4B', stripe: '#448F50', line: 'rgba(255,255,255,.8)', posts: '#FFFFFF', net: true },
    stadion: { surround: '#1E2521', field: '#2F8A48', stripe: '#34924E', line: 'rgba(255,255,255,.85)', posts: '#FFFFFF', net: true },
    inggris: { surround: '#1B211D', field: '#2C8646', stripe: '#318F4D', line: 'rgba(255,255,255,.9)', posts: '#FFFFFF', net: true },
    dunia: { surround: '#1B1E23', field: '#2D8848', stripe: '#33924F', line: 'rgba(255,255,255,.9)', posts: '#FFFFFF', net: true },
  };

  class Renderer {
    constructor(canvas, match, theme) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.m = match;
      this.theme = theme;
      this.pal = THEMES[theme] || THEMES.stadion;
      const compact = Math.min(window.innerWidth || 1000, window.innerHeight || 800) < 520;
      const margin = theme === 'gang' ? (compact ? { x: 30, y: 28 } : { x: 54, y: 62 }) : (compact ? { x: 20, y: 14 } : { x: 38, y: 26 });
      this.MX = margin.x;
      this.MY = margin.y;
      this.VW = match.W + this.MX * 2;
      this.VH = match.H + this.MY * 2;
      this.rot = 0; this.cosR = 1; this.sinR = 0;
      this.SW = this.VW; this.SH = this.VH;
      this.scale = 1; this.dpr = 1;
      this.particles = [];
      this.rings = [];
      this.ripples = [];
      this.drops = [];
      this.rainVis = 0;
      this.wetVis = 0;
      this.previewCache = null;
      this.bg = null;
      this.t = 0;
      this.shake = 0;
      this.buildBackground();
    }

    // Area tegak (HP portrait): lapangan diputar 90° agar gawang di atas dan bawah.
    // Koordinat engine tetap horizontal; hanya tampilan dan input yang diputar.
    // Tim yang dimainkan manusia selalu menyerang ke atas.
    resize(maxW, maxH) {
      const { VW, VH } = this;
      const fitL = Math.min(maxW / VW, maxH / VH);
      const fitP = Math.min(maxW / VH, maxH / VW);
      const vertical = maxH > maxW && fitP >= fitL;
      const teams = this.m.teams || [];
      const upTeam = teams[1] && teams[1].human && !(teams[0] && teams[0].human) ? 1 : 0;
      this.rot = vertical ? (upTeam === 0 ? -Math.PI / 2 : Math.PI / 2) : 0;
      this.cosR = Math.cos(this.rot); this.sinR = Math.sin(this.rot);
      this.SW = vertical ? VH : VW; // ukuran layar dalam satuan dunia
      this.SH = vertical ? VW : VH;
      const s = Math.max(0.1, vertical ? fitP : fitL);
      this.scale = s;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cv.style.width = Math.floor(this.SW * s) + 'px';
      this.cv.style.height = Math.floor(this.SH * s) + 'px';
      this.cv.width = Math.floor(this.SW * s * dpr);
      this.cv.height = Math.floor(this.SH * s * dpr);
      this.dpr = dpr;
    }

    // Transformasi dasar: koordinat tampilan horizontal (0..VW, 0..VH) ke piksel kanvas
    baseTransform(g) {
      const k = this.scale * this.dpr;
      if (this.rot < 0) g.setTransform(0, -k, k, 0, 0, k * this.VW);
      else if (this.rot > 0) g.setTransform(0, k, -k, 0, k * this.VH, 0);
      else g.setTransform(k, 0, 0, k, 0, 0);
    }

    // Ubah offset arah layar (kanan, bawah) menjadi offset di koordinat dunia
    so(dx, dy) {
      const c = this.cosR, s = this.sinR;
      return [dx * c + dy * s, -dx * s + dy * c];
    }

    // Gambar sesuatu di titik dunia (x, y) dengan orientasi tegak terhadap layar
    upright(g, x, y, fn) {
      g.save();
      g.translate(x, y);
      if (this.rot) g.rotate(-this.rot);
      fn();
      g.restore();
    }

    toWorld(clientX, clientY) {
      const r = this.cv.getBoundingClientRect();
      const X = (clientX - r.left) / this.scale, Y = (clientY - r.top) / this.scale;
      let vx = X, vy = Y;
      if (this.rot < 0) { vx = this.VW - Y; vy = X; }
      else if (this.rot > 0) { vx = Y; vy = this.VH - X; }
      return { x: vx - this.MX, y: vy - this.MY };
    }

    // ---------- Latar statis ----------
    buildBackground() {
      const { W, H } = this.m;
      const { MX, MY, VW, VH } = this;
      const p = this.pal;
      const c = document.createElement('canvas');
      c.width = VW * 2; c.height = VH * 2;
      const g = c.getContext('2d');
      g.scale(2, 2);
      const r = TJ.rng(TJ.hash(this.theme));
      g.fillStyle = p.surround;
      g.fillRect(0, 0, VW, VH);

      if (this.theme === 'gang') {
        // deretan atap rumah, datar dan kalem
        const tones = ['#3B3633', '#363B40', '#3E3935', '#333A35', '#393C41'];
        const rowH = MY - 14;
        [[0, rowH], [VH - rowH, rowH]].forEach(([y0, h]) => {
          let x = 0;
          while (x < VW) {
            const w = 60 + r() * 90;
            g.fillStyle = tones[Math.floor(r() * tones.length)];
            g.fillRect(x, y0, w - 2, h);
            x += w;
          }
        });
        g.fillStyle = '#24272B';
        g.fillRect(0, MY - 12, VW, 5);
        g.fillRect(0, MY + H + 7, VW, 5);
      }

      g.save();
      g.translate(MX, MY);
      g.fillStyle = p.field;
      g.fillRect(0, 0, W, H);
      if (p.stripe) {
        const n = 14;
        for (let i = 1; i < n; i += 2) { g.fillStyle = p.stripe; g.fillRect((i * W) / n, 0, W / n, H); }
      }
      if (p.patches) {
        for (let i = 0; i < 40; i++) { g.fillStyle = p.patches; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 50, 10 + r() * 26, r() * 3, 0, Math.PI * 2); g.fill(); }
      }
      if (p.zone) { g.fillStyle = p.zone; g.fillRect(0, 0, 80, H); g.fillRect(W - 80, 0, 80, H); }

      // Garis
      g.strokeStyle = p.line;
      g.fillStyle = p.line;
      g.lineWidth = 2.5;
      if (p.dashed) g.setLineDash([12, 6]);
      g.strokeRect(0, 0, W, H);
      g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
      g.beginPath(); g.arc(W / 2, H / 2, H * 0.11, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.beginPath(); g.arc(W / 2, H / 2, 3.5, 0, Math.PI * 2); g.fill();
      const GH = this.m.GH;
      if (this.theme !== 'gang') {
        const bw = Math.min(150, W * 0.15), bh = Math.min(H - 80, GH + 220), sw = 55, sh = GH + 70;
        [0, 1].forEach((s) => {
          const x0 = s === 0 ? 0 : W;
          const d = s === 0 ? 1 : -1;
          g.strokeRect(Math.min(x0, x0 + d * bw), H / 2 - bh / 2, bw, bh);
          g.strokeRect(Math.min(x0, x0 + d * sw), H / 2 - sh / 2, sw, sh);
          g.beginPath(); g.arc(x0 + d * 105, H / 2, 3, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(x0 + d * 105, H / 2, 60, s === 0 ? -0.72 : Math.PI - 0.72, s === 0 ? 0.72 : Math.PI + 0.72); g.stroke();
          g.beginPath(); g.arc(x0, 0, 12, s === 0 ? 0 : Math.PI / 2, s === 0 ? Math.PI / 2 : Math.PI); g.stroke();
          g.beginPath(); g.arc(x0, H, 12, s === 0 ? -Math.PI / 2 : Math.PI, s === 0 ? 0 : Math.PI * 1.5); g.stroke();
        });
      }
      // Gawang
      [0, 1].forEach((s) => {
        const x0 = s === 0 ? 0 : W;
        const d = s === 0 ? -1 : 1;
        const y1 = H / 2 - GH / 2, y2 = H / 2 + GH / 2;
        if (p.net) {
          const depth = 22;
          g.fillStyle = 'rgba(255,255,255,.08)';
          g.fillRect(Math.min(x0, x0 + d * depth), y1, depth, GH);
          g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1;
          for (let y = y1; y <= y2; y += 8) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + d * depth, y); g.stroke(); }
          g.strokeStyle = p.posts; g.lineWidth = 4;
          g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0 + d * depth, y1); g.lineTo(x0 + d * depth, y2); g.lineTo(x0, y2); g.stroke();
        }
        g.fillStyle = p.posts;
        g.beginPath(); g.arc(x0, y1, 4.5, 0, Math.PI * 2); g.arc(x0, y2, 4.5, 0, Math.PI * 2); g.fill();
      });
      // Pohon depan rumah, tajuknya menjorok ke gang
      (this.m.trees || []).forEach((t) => {
        g.fillStyle = 'rgba(0,0,0,.28)';
        g.beginPath(); g.arc(t.x + 5, t.y + 7, t.r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3E5A39';
        g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4A6B43';
        for (let i = 0; i < 5; i++) {
          const a = r() * Math.PI * 2, d = t.r * (0.25 + r() * 0.4);
          g.beginPath(); g.arc(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, t.r * (0.3 + r() * 0.2), 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#58794F';
        g.beginPath(); g.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.28, 0, Math.PI * 2); g.fill();
      });
      g.restore();
      this.bg = c;
    }

    // ---------- Efek ----------
    ring(x, y, color) { this.rings.push({ x, y, r: 6, life: 1, color }); }
    dust(x, y) {
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({ x, y, vx: Math.cos(a) * 1.3, vy: Math.sin(a) * 1.3, life: 0.5, sz: 2.2 });
      }
    }
    shakeIt(v) { this.shake = Math.max(this.shake, v); }
    splash(x, y, big) {
      const n = big ? 12 : 6;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (big ? 1.6 : 1) * (0.6 + Math.random());
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, g: 0.08, life: 0.6, sz: 1.8 + Math.random() * 1.6, color: Math.random() < 0.5 ? 'rgba(122,96,64,.9)' : 'rgba(170,190,205,.8)' });
      }
      this.ripples.push({ x, y, r: 4, life: 1 });
    }
    burst(x, y) {
      const cols = ['#F2C230', '#E0533D', '#FFFFFF'];
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 2.5;
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.05, life: 0.9, sz: 2 + Math.random() * 2, color: cols[i % 3], sq: true });
      }
    }
    leaves(x, y) {
      for (let i = 0; i < 3; i++) {
        this.particles.push({ x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 0.8, vy: 0.4 + Math.random() * 0.6, g: 0.01, life: 1.4, sz: 2.6, color: Math.random() < 0.5 ? '#5E8A4F' : '#7FA35E', sq: true });
      }
    }

    // ---------- Jersey pemain ----------
    jersey(g, x, y, r, c1, c2, num, tilt, opts) {
      const s = r * 1.32;
      g.save();
      g.translate(x, y);
      if (this.rot) g.rotate(-this.rot);
      if (opts.role) {
        g.strokeStyle = TJ.ROLE_COLORS[opts.role];
        g.lineWidth = 2.5;
        g.beginPath(); g.ellipse(0, s * 0.66, s * 0.92, s * 0.32, 0, 0, Math.PI * 2); g.stroke();
      }
      g.rotate(tilt);
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.beginPath(); g.ellipse(2, 4, s * 0.92, s * 0.7, 0, 0, Math.PI * 2); g.fill();
      if (opts.glow) { g.shadowColor = opts.glow; g.shadowBlur = 16; }
      const P = [[-0.2, -0.66], [-0.58, -0.56], [-1.0, -0.18], [-0.74, 0.08], [-0.6, -0.08], [-0.6, 0.72], [0.6, 0.72], [0.6, -0.08], [0.74, 0.08], [1.0, -0.18], [0.58, -0.56], [0.2, -0.66], [0, -0.48]];
      const shape = () => { g.beginPath(); P.forEach(([px, py], i) => (i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s))); g.closePath(); };
      shape();
      g.fillStyle = '#FFFFFF';
      g.fill();
      g.shadowBlur = 0;
      g.save();
      g.scale(0.9, 0.9);
      shape();
      g.fillStyle = c1; g.fill();
      g.clip();
      g.fillStyle = c2;
      g.fillRect(-1.1 * s, -0.6 * s, 0.42 * s, 0.6 * s);
      g.fillRect(0.68 * s, -0.6 * s, 0.42 * s, 0.6 * s);
      g.fillRect(-0.6 * s, 0.6 * s, 1.2 * s, 0.14 * s);
      g.restore();
      g.font = `800 ${Math.round(s * 0.74)}px "Barlow Condensed", Arial, sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = lum(c1) > 0.58 ? '#141414' : '#FFFFFF';
      g.fillText(num, 0, s * 0.12);
      g.restore();
    }

    // ---------- Frame ----------
    draw(dt, ui) {
      const g = this.ctx, m = this.m;
      const BR = TJ.PITCH.BR;
      this.t += dt;
      this.baseTransform(g);
      let sx = 0, sy = 0;
      if (this.shake > 0) {
        sx = (Math.random() - 0.5) * 8 * this.shake;
        sy = (Math.random() - 0.5) * 8 * this.shake;
        this.shake = Math.max(0, this.shake - dt * 2.5);
      }
      g.clearRect(0, 0, this.VW, this.VH);
      g.drawImage(this.bg, sx, sy, this.VW, this.VH);
      g.save();
      g.translate(this.MX + sx, this.MY + sy);

      this.drawWeather(g, dt);

      this.rings = this.rings.filter((rg) => {
        rg.life -= dt * 1.5; rg.r += dt * 150;
        g.strokeStyle = rg.color; g.globalAlpha = Math.max(0, rg.life) * 0.8; g.lineWidth = 3;
        g.beginPath(); g.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
        return rg.life > 0;
      });

      const kits = ui.kits;
      const h = m.holder;
      const aiming = m.phase === 'aim';

      if (h && (aiming || m.phase === 'move')) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 5);
        g.strokeStyle = h.meter >= 5 ? '#F0923B' : '#FFFFFF';
        g.globalAlpha = 0.35 + 0.35 * pulse;
        g.lineWidth = 2;
        g.beginPath(); g.arc(h.x, h.y, h.r + 10 + pulse * 2, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
      }

      if (aiming && ui.aim && ui.aim.power > 0.02) this.drawAim(g, ui);

      if (this._gkFor !== kits) { this._gk = TJ.keeperKits(kits); this._gkFor = kits; }
      const cards = m.cards.slice().sort((a, b) => a.y - b.y);
      for (const c of cards) {
        const [c1, c2] = c.isGK ? this._gk[c.team] : kits[c.team];
        const bump = c.bump > 0 ? Math.sin(c.bump * 20) * 0.2 * c.bump : 0;
        const fire = c.meter >= 5;
        this.jersey(g, c.x, c.y, c.r, c1, c2, String(c.num), c.tilt * 0.35 + bump, { glow: fire ? '#F0923B' : null, role: ui.roleRings ? c.slot.role : null });
        if (c.meter > 0 && !fire) {
          this.upright(g, c.x, c.y, () => {
            for (let i = 0; i < 5; i++) {
              g.fillStyle = i < c.meter ? '#F0A23B' : 'rgba(0,0,0,.35)';
              g.fillRect(-12 + i * 5, c.r + 10, 4, 2.5);
            }
          });
        } else if (fire) {
          // penanda POWER STRIKE: lingkaran oranye dengan petir
          this.upright(g, c.x, c.y, () => {
            const fx = c.r * 0.95, fy = -c.r * 0.95;
            g.fillStyle = '#F0923B';
            g.beginPath(); g.arc(fx, fy, 7, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#FFFFFF';
            g.beginPath(); g.moveTo(fx + 1, fy - 5); g.lineTo(fx - 3, fy + 1); g.lineTo(fx, fy + 1); g.lineTo(fx - 1, fy + 5); g.lineTo(fx + 3, fy - 1); g.lineTo(fx, fy - 1); g.closePath(); g.fill();
          });
        }
      }

      const it = m.intr;
      if (it && it.type === 'stuck') this.drawPole(g, it);
      if (it && it.type === 'flat' && m.ball.flat) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 6);
        g.strokeStyle = `rgba(255,255,255,${0.35 + 0.4 * pulse})`; g.lineWidth = 2;
        g.beginPath(); g.arc(m.ball.x, m.ball.y, BR + 9 + pulse * 4, 0, Math.PI * 2); g.stroke();
      }
      this.drawBall(g, m.ball, BR);
      if (it && it.type === 'traffic' && it.vx != null) this.drawVehicle(g, it);

      // gravitasi partikel mengikuti arah "bawah" layar
      const gdir = this.so(0, 1);
      this.particles = this.particles.filter((p) => {
        p.life -= dt * 2;
        if (p.g) { p.vx += p.g * gdir[0]; p.vy += p.g * gdir[1]; }
        p.x += p.vx; p.y += p.vy;
        g.globalAlpha = Math.max(0, Math.min(1, p.life));
        g.fillStyle = p.color || 'rgba(255,255,255,.6)';
        if (p.sq) g.fillRect(p.x - p.sz / 2, p.y - p.sz / 2, p.sz, p.sz * 0.7);
        else { g.beginPath(); g.arc(p.x, p.y, p.sz, 0, Math.PI * 2); g.fill(); }
        g.globalAlpha = 1;
        return p.life > 0;
      });
      g.restore();
      this.drawRain(g, dt);
    }

    // ---------- Bola ----------
    // Bola kulit biasa, atau bola plastik di jenjang antar RT (bisa kempes)
    drawBall(g, b, BR) {
      const z = b.z || 0, flat = b.flat || 0;
      // bayangan dan ketinggian bola dihitung dalam arah layar agar tetap benar saat lapangan diputar
      g.save();
      g.translate(b.x, b.y);
      if (this.rot) g.rotate(-this.rot);
      g.fillStyle = 'rgba(0,0,0,.32)';
      g.beginPath(); g.ellipse(2 + z * 0.15, 3 + z * 0.25, BR * (1 - z / 250) * (1 + flat * 0.4), BR * 0.7 * (1 - z / 250), 0, 0, Math.PI * 2); g.fill();
      const bs = BR * (1 + z / 110);
      const rot = (b.x + b.y) * 0.05;
      g.translate(0, -z * 0.6 + flat * 2);
      if (flat) g.scale(1 + flat * 0.4, 1 - flat * 0.5);
      if (this.m.gimmick === 'kempes') {
        g.fillStyle = flat ? '#CFA42A' : '#F2C230';
        g.beginPath(); g.arc(0, 0, bs, 0, Math.PI * 2); g.fill();
        g.save(); g.clip();
        g.rotate(rot);
        g.fillStyle = flat ? '#B9493A' : '#E0533D';
        g.fillRect(-bs, -bs * 0.28, bs * 2, bs * 0.56);
        g.restore();
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1;
        g.beginPath(); g.arc(0, 0, bs, 0, Math.PI * 2); g.stroke();
        if (flat) {
          g.strokeStyle = 'rgba(0,0,0,.35)';
          g.beginPath(); g.moveTo(-bs * 0.5, -bs * 0.1); g.lineTo(-bs * 0.1, bs * 0.15); g.lineTo(bs * 0.4, -bs * 0.05); g.stroke();
        } else {
          g.fillStyle = 'rgba(255,255,255,.55)';
          g.beginPath(); g.arc(-bs * 0.35, -bs * 0.4, bs * 0.25, 0, Math.PI * 2); g.fill();
        }
      } else {
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.arc(0, 0, bs, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#1E1E1E'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#1E1E1E';
        g.beginPath(); g.arc(0, 0, bs * 0.34, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 5; i++) {
          const a = rot + (i * Math.PI * 2) / 5;
          g.beginPath(); g.arc(Math.cos(a) * bs * 0.78, Math.sin(a) * bs * 0.78, bs * 0.17, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();
    }

    // ---------- Gangguan lapangan ----------
    // Hujan: lapangan menggelap, genangan melebar, riak air
    drawWeather(g, dt) {
      const m = this.m;
      const target = m.weather && m.weather.on ? 1 : 0;
      this.rainVis += (target - this.rainVis) * Math.min(1, dt * 1.2);
      this.wetVis += (m.wet - this.wetVis) * Math.min(1, dt * 1.5);
      if (this.rainVis > 0.01) {
        g.fillStyle = `rgba(20,28,42,${0.22 * this.rainVis})`;
        g.fillRect(-this.MX, -this.MY, this.VW, this.VH);
      }
      if (!m.puddles.length || this.wetVis < 0.005) return;
      const k = 0.35 + 0.65 * this.wetVis;
      g.globalAlpha = Math.min(1, this.wetVis * 5);
      for (const p of m.puddles) {
        g.save();
        g.translate(p.x, p.y); g.rotate(p.rot);
        g.fillStyle = 'rgba(86,64,40,.8)';
        g.beginPath(); g.ellipse(0, 0, p.rx * k + 7, p.ry * k + 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(92,106,112,.92)';
        g.beginPath(); g.ellipse(0, 0, p.rx * k, p.ry * k, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.12)';
        g.beginPath(); g.ellipse(-p.rx * k * 0.25, -p.ry * k * 0.3, p.rx * k * 0.45, p.ry * k * 0.22, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      if (this.rainVis > 0.3 && Math.random() < dt * 14) {
        const p = m.puddles[Math.floor(Math.random() * m.puddles.length)];
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 0.8;
        const lx = Math.cos(a) * p.rx * k * d, ly = Math.sin(a) * p.ry * k * d;
        this.ripples.push({ x: p.x + lx * p.c - ly * p.s, y: p.y + lx * p.s + ly * p.c, r: 1, life: 1, small: true });
      }
      this.ripples = this.ripples.filter((rp) => {
        rp.life -= dt * (rp.small ? 1.8 : 1.2);
        rp.r += dt * (rp.small ? 14 : 40);
        g.strokeStyle = `rgba(220,230,240,${Math.max(0, rp.life) * 0.45})`;
        g.lineWidth = 1;
        g.beginPath(); g.ellipse(rp.x, rp.y, rp.r, rp.r * 0.6, 0, 0, Math.PI * 2); g.stroke();
        return rp.life > 0;
      });
    }

    drawRain(g, dt) {
      if (this.rainVis < 0.01) { this.drops.length = 0; return; }
      // hujan digambar di koordinat layar (tanpa rotasi) agar selalu jatuh ke bawah
      const k = this.scale * this.dpr, SW = this.SW, SH = this.SH;
      g.setTransform(k, 0, 0, k, 0, 0);
      const want = Math.round(140 * this.rainVis);
      while (this.drops.length < want) this.drops.push({ x: Math.random() * (SW + 80), y: Math.random() * SH, v: 0.8 + Math.random() * 0.5, l: 10 + Math.random() * 10 });
      if (this.drops.length > want) this.drops.length = want;
      g.strokeStyle = `rgba(205,218,235,${0.4 * this.rainVis})`;
      g.lineWidth = 1.2;
      g.beginPath();
      for (const d of this.drops) {
        d.y += dt * 620 * d.v; d.x -= dt * 140 * d.v;
        if (d.y > SH + 20) { d.y = -20; d.x = Math.random() * (SW + 80); }
        g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.22, d.y - d.l);
      }
      g.stroke();
    }

    // Galah untuk mengambil bola yang nyangkut di pohon atau genteng
    drawPole(g, it) {
      const t = it.t;
      if (t < 1.15 || t > 2.75) return;
      const top = it.top, S = it.spot;
      const reach = Math.min(1, (t - 1.15) / 0.35) * (t > 2.5 ? (2.75 - t) / 0.25 : 1);
      const bx = S.x + 54, by = top ? 46 : this.m.H - 46;
      const tx = S.x + 4 + Math.sin(t * 38) * 2, ty = S.y + (top ? 8 : -8);
      const ex = bx + (tx - bx) * reach, ey = by + (ty - by) * reach;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(bx + 2, by + 3); g.lineTo(ex + 2, ey + 3); g.stroke();
      g.strokeStyle = '#B58A4E'; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
      g.lineCap = 'butt';
      // kepala anak yang memegang galah
      g.fillStyle = '#8A5A3B';
      g.beginPath(); g.arc(bx + 6, by + (top ? 6 : -6), 8, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1F1A17';
      g.beginPath(); g.arc(bx + 6, by + (top ? 4 : -4), 6.5, Math.PI, Math.PI * 2); g.fill();
      if (it.where === 'pohon' && t > 1.5 && Math.random() < 0.35) this.leaves(S.x, S.y);
    }

    // Motor atau mobil yang lewat gang (tampak atas)
    drawVehicle(g, it) {
      const x = it.vx, y = it.lane;
      g.save();
      g.translate(x, y);
      if (it.dir < 0) g.scale(-1, 1);
      if (it.vehicle === 'motor') g.scale(1.3, 1.3);
      const rr = (x0, y0, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, r); else g.rect(x0, y0, w, h); };
      if (it.vehicle === 'mobil') {
        g.fillStyle = 'rgba(0,0,0,.3)'; rr(-56, -27, 118, 62, 14); g.fill();
        g.fillStyle = '#1A1A1A';
        [[-40, -33], [26, -33], [-40, 27], [26, 27]].forEach(([wx, wy]) => { rr(wx, wy, 20, 6, 2); g.fill(); });
        g.fillStyle = it.color; rr(-59, -30, 118, 60, 14); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#2B3540';
        g.beginPath(); g.moveTo(16, -24); g.lineTo(34, -20); g.lineTo(34, 20); g.lineTo(16, 24); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-34, -22); g.lineTo(-46, -19); g.lineTo(-46, 19); g.lineTo(-34, 22); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.14)'; rr(-32, -22, 46, 44, 6); g.fill();
        g.fillStyle = '#F6E08A';
        g.beginPath(); g.arc(56, -21, 4, 0, Math.PI * 2); g.arc(56, 21, 4, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#D04A3A'; g.fillRect(-60, -25, 3, 9); g.fillRect(-60, 16, 3, 9);
        g.fillStyle = it.color; g.fillRect(10, -35, 7, 5); g.fillRect(10, 30, 7, 5);
      } else {
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(3, 5, 32, 13, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1A1A1A'; rr(17, -3.5, 15, 7, 3); g.fill(); rr(-31, -3.5, 15, 7, 3); g.fill();
        g.fillStyle = it.color; rr(-24, -9, 46, 18, 8); g.fill();
        g.fillStyle = '#2A2A2A'; rr(-17, -6, 22, 12, 5); g.fill();
        g.strokeStyle = '#3A3A3A'; g.lineWidth = 2.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(16, -13); g.lineTo(16, 13); g.stroke(); g.lineCap = 'butt';
        g.fillStyle = '#F6E08A'; g.beginPath(); g.arc(25, 0, 3, 0, Math.PI * 2); g.fill();
        g.fillStyle = it.shirt; g.beginPath(); g.ellipse(-4, 0, 8, 13, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#8A5A3B'; g.beginPath(); g.arc(9, -11, 2.6, 0, Math.PI * 2); g.arc(9, 11, 2.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = it.color === '#222428' ? '#E6E3DC' : '#222428'; g.beginPath(); g.arc(-1, 0, 7.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(1, -2.5, 2.5, 0, Math.PI * 2); g.fill();
      }
      g.restore();
      // asap knalpot
      if (it.moving && Math.random() < 0.5) {
        const ex = x - it.dir * (it.len / 2 + 4);
        this.particles.push({ x: ex, y: y + (Math.random() - 0.5) * 6, vx: -it.dir * (0.3 + Math.random() * 0.4), vy: (Math.random() - 0.5) * 0.4, life: 0.7, sz: 2 + Math.random() * 2, color: 'rgba(200,200,200,.45)' });
      }
    }

    drawAim(g, ui) {
      const m = this.m, a = ui.aim, h = m.holder, b = m.ball;
      const strike = h.meter >= 5;
      const col = strike ? '#F0923B' : '#FFFFFF';
      if (a.pull) {
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.setLineDash([4, 5]);
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - Math.cos(a.angle) * a.pull, b.y - Math.sin(a.angle) * a.pull); g.stroke();
        g.setLineDash([]);
      }
      const sig = m.sigma(h, a.power, ui.lob && !strike) * (strike ? 0.6 : 1);
      const L = 50 + a.power * 150;
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.beginPath(); g.moveTo(b.x, b.y);
      g.arc(b.x, b.y, L, a.angle - sig * 1.5, a.angle + sig * 1.5);
      g.closePath(); g.fill();
      const ex = b.x + Math.cos(a.angle) * L, ey = b.y + Math.sin(a.angle) * L;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = col; g.lineWidth = 3.5;
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(ex, ey); g.stroke();
      g.lineCap = 'butt';
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(ex + Math.cos(a.angle) * 11, ey + Math.sin(a.angle) * 11);
      g.lineTo(ex + Math.cos(a.angle + 2.4) * 10, ey + Math.sin(a.angle + 2.4) * 10);
      g.lineTo(ex + Math.cos(a.angle - 2.4) * 10, ey + Math.sin(a.angle - 2.4) * 10);
      g.closePath(); g.fill();
      // label kekuatan
      const label = strike ? 'POWER' : Math.round(a.power * 100) + '%';
      const lx = ex + Math.cos(a.angle) * 32, ly = ey + Math.sin(a.angle) * 32;
      this.upright(g, lx, ly, () => {
        g.font = '700 13px "Barlow Condensed", Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        const tw = g.measureText(label).width + 14;
        g.fillStyle = strike ? '#F0923B' : '#FFFFFF';
        g.beginPath();
        if (g.roundRect) g.roundRect(-tw / 2, -11, tw, 22, 11); else g.rect(-tw / 2, -11, tw, 22);
        g.fill();
        g.fillStyle = '#141414';
        g.fillText(label, 0, 0.5);
      });
      if (ui.assist !== 'mati') {
        const key = a.angle.toFixed(3) + '|' + a.power.toFixed(3) + '|' + ui.lob;
        if (!this.previewCache || this.previewCache.key !== key) {
          this.previewCache = { key, pv: m.preview(a.angle, a.power, ui.lob) };
        }
        const pv = this.previewCache.pv;
        const lim = ui.assist === 'penuh' ? pv.path.length : Math.min(pv.path.length, 38);
        const up = this.so(0, -0.6);
        for (let i = 2; i < lim; i += 3) {
          const p = pv.path[i];
          g.fillStyle = p.air ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.55)';
          g.beginPath(); g.arc(p.x + p.z * up[0], p.y + p.z * up[1], p.air ? 2.4 : 1.9, 0, Math.PI * 2); g.fill();
        }
        const ringAt = pv.landing || (ui.assist === 'penuh' ? pv.end : null);
        if (ringAt) {
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5;
          g.beginPath(); g.arc(ringAt.x, ringAt.y, 10, 0, Math.PI * 2); g.stroke();
        }
      }
    }
  }

  TJ.Renderer = Renderer;
  TJ.PITCH_THEMES = THEMES;
})();
