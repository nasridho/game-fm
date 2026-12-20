// Mesin pertandingan ala "bola tepuk": giliran, tarik-lepas bola, pemain terdekat menguasai bola.
(function () {
  const TJ = (window.TJ = window.TJ || {});
  const { clamp, gauss } = TJ;

  const DEF_W = 1000, DEF_H = 640, BR = 7;
  const FRICTION = 0.972;
  const STOP_SPEED = 0.12;
  const STEPS_PER_SEC = 90;
  const TURN_TIME = 15;
  const CROSSBAR = 34;
  TJ.PITCH = { W: DEF_W, H: DEF_H, BR, TURN_TIME };

  const goalHeight = (side) => (side === 5 ? 190 : side === 7 ? 170 : 150);
  const cardRadius = (side) => (side === 5 ? 16 : side === 7 ? 15 : 13);
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  class Match {
    // cfg: {side, halfTurns, knockout, seed, pitch:{w,h,goal,card}, teams:[{name, short, colors, formation, mentality, players, human, skill}], onEvent}
    constructor(cfg) {
      this.cfg = cfg;
      this.side = cfg.side;
      const pc = cfg.pitch || {};
      this.W = pc.w || DEF_W;
      this.H = pc.h || DEF_H;
      const { W, H } = this;
      this.GH = pc.goal || goalHeight(cfg.side);
      this.CR = pc.card || cardRadius(cfg.side);
      // Skala tembakan 3D: satuan lapangan per meter (lebar gawang 7,32 m), tinggi mistar 2,44 m
      this.U = this.GH / 7.32;
      this.GZ = this.U * 2.44;
      this.shot = null;
      this.turnSeq = 0;
      this.rng = TJ.rng(cfg.seed || (Date.now() >>> 0));
      this.teams = cfg.teams;
      this.halfTurns = cfg.halfTurns;
      this.knockout = !!cfg.knockout;
      this.cards = [];
      // Atribut efektif relatif terhadap level kompetisi
      const base = cfg.attrBase != null ? cfg.attrBase : 50;
      this.eff = (v) => clamp(Math.round(50 + (v - base) * 1.5 + (base - 50) * 0.25), 3, 99);
      this.teams.forEach((t, ti) => {
        const slots = TJ.formationSlots(cfg.side, t.formation);
        slots.forEach((s, i) => {
          const p = t.players[i];
          this.cards.push({
            team: ti, i, slot: s, p, a: { tnd: this.eff(p.tnd), akr: this.eff(p.akr), ktr: this.eff(p.ktr), kpr: this.eff(p.kpr) }, num: p.num || i + 1, r: this.CR, isGK: s.role === 'KIP',
            x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, meter: 0, tilt: (this.rng() - 0.5) * 0.35, bump: 0,
          });
        });
      });
      this.posts = [
        { x: 0, y: H / 2 - this.GH / 2 }, { x: 0, y: H / 2 + this.GH / 2 },
        { x: W, y: H / 2 - this.GH / 2 }, { x: W, y: H / 2 + this.GH / 2 },
      ];
      this.ball = { x: W / 2, y: H / 2, z: 0 };
      this.score = [0, 0];
      this.half = 1;
      this.turn = 0;
      this.scorers = [[], []];
      this.autopilot = [false, false];
      this.stats = { poss: [0, 0], passes: [0, 0], steals: [0, 0] };
      this.feed = [];
      this.speed = 1;
      this.firstKickoff = 0;
      this.onEvent = cfg.onEvent || (() => {});
      this.sim = null;
      this.acc = 0;
      // Gangguan khas jenjang: 'gang' (kendaraan lewat, bola nyangkut), 'kempes' (bola plastik bocor), 'hujan' (becek)
      this.gimmick = cfg.gimmick || null;
      this.intr = null;
      this.gCount = { traffic: 0, stuck: 0, flat: 0 };
      this.trees = [];
      this.puddles = [];
      this.weather = null;
      this.wet = 0;
      if (this.gimmick === 'gang') {
        // pohon di depan rumah warga, tajuknya menjorok ke gang
        this.trees = [
          { x: W * 0.2, y: -24, r: 32 }, { x: W * 0.67, y: -24, r: 36 },
          { x: W * 0.42, y: H + 24, r: 34 }, { x: W * 0.88, y: H + 24, r: 30 },
        ];
      }
      if (this.gimmick === 'hujan') this.setupRain();
      this.setupKickoff(0, true);
    }

    dir(t) { return t === 0 ? 1 : -1; }
    toWorld(t, sx, sy) { return { x: t === 0 ? sx * this.W : (1 - sx) * this.W, y: sy * this.H }; }
    minute() { return Math.min(45, Math.round((this.turn / this.halfTurns) * 45)) + (this.half - 1) * 45; }
    emit(type, data) {
      if (data && data.msg) {
        this.feed.unshift({ min: this.minute(), msg: data.msg, type });
        if (this.feed.length > 30) this.feed.length = 30;
      }
      this.onEvent(type, data || {});
    }
    teamCards(t) { return this.cards.filter((c) => c.team === t); }
    gkOf(t) { return this.cards.find((c) => c.team === t && c.isGK) || this.teamCards(t)[0]; }

    sigma(c, power, lob) {
      return Math.pow(1 - c.a.akr / 100, 1.5) * 0.32 * (0.35 + 0.65 * power) * (lob ? 1.35 : 1);
    }
    maxSpeed(c) { return 7 + c.a.tnd * 0.13; }
    isHumanTurn() {
      return this.phase === 'aim' && this.teams[this.poss].human && !this.autopilot[this.poss];
    }
    strikeReady() { return this.holder && this.holder.meter >= 5; }

    // ---------- Kick-off ----------
    setupKickoff(t, instant) {
      const { W, H } = this;
      const cr = H * 0.15;
      const ko = this.teamCards(t).filter((c) => !c.isGK).sort((a, b) => b.slot.sx - a.slot.sx || Math.abs(a.slot.sy - 0.5) - Math.abs(b.slot.sy - 0.5))[0];
      this.ball = { x: W / 2, y: H / 2, z: 0 };
      this.cards.forEach((c) => {
        let p;
        if (c.isGK) p = this.toWorld(c.team, 0.02, 0.5);
        else {
          p = this.toWorld(c.team, Math.min(c.slot.sx * 0.8 + 0.03, 0.42), c.slot.sy);
          if (c.team !== t && dist(p.x, p.y, W / 2, H / 2) < cr) {
            p.x = W / 2 - this.dir(c.team) * cr;
          }
        }
        if (c === ko) p = { x: W / 2 - this.dir(t) * (c.r + BR + 2), y: H / 2 };
        c.tx = p.x; c.ty = p.y;
      });
      this.holder = ko;
      this.poss = t;
      this.startMove(instant ? 0 : 0.7, 'turn');
      this.emit('kickoff', { msg: 'Kick-off: ' + this.teams[t].name });
    }

    startMove(dur, after) {
      this.cards.forEach((c) => {
        c.fx = c.x; c.fy = c.y;
        if (dur === 0) { c.x = c.tx; c.y = c.ty; }
      });
      this.phase = 'move';
      this.phaseT = 0;
      this.moveDur = dur;
      this.after = after;
      if (dur === 0) this.finishMove();
    }

    finishMove() {
      this.cards.forEach((c) => { c.x = c.tx; c.y = c.ty; });
      if (this.after === 'endHalf') this.endHalf();
      else this.beginTurn();
    }

    beginTurn(resumed) {
      this.shot = null;
      this.updateWeather();
      if (!resumed && this.maybeTraffic()) return;
      this.phase = 'aim';
      this.turnSeq++;
      this.timer = TURN_TIME;
      this.aiDelay = 0.65 + this.rng() * 0.5;
      this.emit('turn', { team: this.poss, strike: this.strikeReady() });
    }

    // ---------- Tendangan ----------
    kick(angle, power, lob) {
      if (this.phase !== 'aim') return;
      const c = this.holder;
      const strike = c.meter >= 5;
      if (strike) lob = false;
      power = clamp(power, 0.06, 1);
      const sig = this.sigma(c, power, lob) * (strike ? 0.6 : 1);
      const a = angle + gauss(this.rng) * sig;
      let sp = this.maxSpeed(c) * power * (1 + gauss(this.rng) * sig * 0.25);
      if (strike) sp = this.maxSpeed(c) * 1.45;
      this.sim = this.makeSim(c, a, sp, power, lob, strike, true);
      // Bola plastik antar RT bisa bocor, apalagi kena power strike
      if (this.gimmick === 'kempes' && this.gCount.flat < 2 && this.turn > 2) {
        const p = strike ? 0.22 : power > 0.85 ? 0.05 : 0.025;
        if (this.rng() < p) {
          this.sim.pop = strike;
          this.sim.leakAt = strike ? 4 + Math.floor(this.rng() * 6) : 8 + Math.floor(this.rng() * 22);
        }
      }
      this.turn++;
      this.stats.poss[c.team]++;
      this.phase = 'roll';
      this.acc = 0;
      if (strike) c.meter = 0;
      this.emit('kick', { strike, lob, power, msg: strike ? 'Power strike oleh ' + c.p.name : null });
    }

    makeSim(kicker, angle, speed, power, lob, strike, live) {
      const { H } = this;
      const s = {
        x: this.ball.x, y: this.ball.y, z: 0,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        kicker, strike, live, air: 0, airMax: 0, peak: 0, t: 0, done: null,
        lastTouch: kicker, gkP: null, path: null,
        obs: this.cards.map((c) => ({ c, x: c.x, y: c.y, r: c.r, gk: c.isGK, team: c.team, ty: null, kspd: 0, delay: 0, blasted: false })),
      };
      s.ignore = s.obs[this.cards.indexOf(kicker)];
      if (lob) {
        s.vx *= 0.65; s.vy *= 0.65;
        s.airMax = s.air = Math.round(16 + 30 * power);
        s.peak = 22 + 55 * power;
      }
      // Kiper membaca arah bola
      s.obs.forEach((o) => {
        if (!o.gk || o.team === kicker.team) return;
        if ((o.x - s.x) * s.vx <= 0 || Math.abs(s.vx) < 0.01) return;
        const kpr = o.c.a.kpr;
        let ty = s.y + (s.vy * (o.x - s.x)) / s.vx;
        if (live) ty += gauss(this.rng) * (1 - kpr / 100) * 28;
        const reach = 10 + kpr * 0.4;
        ty = clamp(ty, o.y - reach, o.y + reach);
        ty = clamp(ty, H / 2 - this.GH / 2 - 6, H / 2 + this.GH / 2 + 6);
        o.ty = ty;
        o.kspd = 1.1 + kpr / 45;
        o.delay = Math.max(2, Math.round(16 - kpr / 8));
      });
      return s;
    }

    gkCatchProb(o, sp, s) {
      if (o.c.meter >= 5) return 1;
      return clamp(0.3 + (o.c.a.kpr / 100) * 0.7 - (sp / 22) * 0.55, 0.05, 0.95) * (s.strike ? 0.35 : 1);
    }

    stepSim(s) {
      if (s.done) return s.done;
      const { W, H } = this;
      // Gerak kiper
      for (const o of s.obs) {
        if (o.ty == null || s.t < o.delay) continue;
        const d = o.ty - o.y;
        o.y += clamp(d, -o.kspd, o.kspd);
      }
      if (s.air > 0) {
        const f = 1 - s.air / s.airMax;
        s.z = 4 * s.peak * f * (1 - f);
      } else s.z = 0;
      const sp0 = Math.hypot(s.vx, s.vy);
      const n = Math.max(1, Math.ceil(sp0 / 4));
      for (let k = 0; k < n; k++) {
        s.x += s.vx / n;
        s.y += s.vy / n;
        // Tabrakan dengan pemain
        for (const o of s.obs) {
          if (o.blasted) continue;
          const zLimit = o.gk ? 46 : 15;
          if (s.z > zLimit) continue;
          const rr = o.r + BR + (o.gk ? 2 + o.c.a.kpr * 0.06 : 0);
          const ddx = s.x - o.x;
          if (o !== s.ignore && (ddx > rr || ddx < -rr)) continue;
          const d = dist(s.x, s.y, o.x, o.y);
          if (o === s.ignore) {
            if (d > rr + 1) s.ignore = null;
            continue;
          }
          if (d >= rr) continue;
          const nx = d > 0.001 ? (s.x - o.x) / d : 1, ny = d > 0.001 ? (s.y - o.y) / d : 0;
          if (s.strike && !o.gk) {
            // Power strike menghempaskan pemain
            const side = Math.sign(s.vx * (o.y - s.y) - s.vy * (o.x - s.x)) || 1;
            const sp = Math.hypot(s.vx, s.vy) || 1;
            o.x += (-s.vy / sp) * side * 34;
            o.y += (s.vx / sp) * side * 34;
            o.x = clamp(o.x, o.r, W - o.r); o.y = clamp(o.y, o.r, H - o.r);
            o.blasted = true;
            o.c.bump = 1;
            if (s.live) this.emit('blast', {});
            continue;
          }
          if (o.gk && o.team !== s.kicker.team) {
            const sp = Math.hypot(s.vx, s.vy);
            const p = this.gkCatchProb(o, sp, s);
            if (s.live) {
              if (this.rng() < p) {
                if (o.c.meter >= 5) o.c.meter = 0;
                s.x = o.x + this.dir(o.team) * (o.r + BR + 2); s.y = o.y; s.z = 0;
                s.done = { type: 'catch', card: o.c, x: s.x, y: s.y };
                return s.done;
              }
            } else if (s.gkP == null) s.gkP = p;
          }
          const dot = s.vx * nx + s.vy * ny;
          if (dot < 0) {
            const e = o.gk ? 0.35 : 0.45;
            s.vx -= (1 + e) * dot * nx;
            s.vy -= (1 + e) * dot * ny;
            s.vx *= 0.9; s.vy *= 0.9;
          }
          s.x = o.x + nx * rr; s.y = o.y + ny * rr;
          s.lastTouch = o.c;
          if (s.air > 0) { s.air = 0; s.z = 0; s.vx *= 0.6; s.vy *= 0.6; }
          if (s.live) { o.c.bump = 0.6; this.emit('bounce', {}); }
        }
        // Tiang gawang
        if (s.z < CROSSBAR) {
          for (const p of this.posts) {
            const d = dist(s.x, s.y, p.x, p.y);
            const rr = BR + 4;
            if (d >= rr || d < 0.001) continue;
            const nx = (s.x - p.x) / d, ny = (s.y - p.y) / d;
            const dot = s.vx * nx + s.vy * ny;
            if (dot < 0) { s.vx -= 1.6 * dot * nx; s.vy -= 1.6 * dot * ny; }
            s.x = p.x + nx * rr; s.y = p.y + ny * rr;
            if (s.live) this.emit('post', { msg: 'Membentur tiang' });
          }
        }
        // Batas lapangan
        if (s.x < 0 || s.x > W) {
          const sideIdx = s.x < 0 ? 0 : 1; // gawang yang dijaga tim sideIdx
          const inMouth = Math.abs(s.y - H / 2) < this.GH / 2;
          if (inMouth && s.z < CROSSBAR) {
            s.done = { type: 'goal', team: 1 - sideIdx, x: s.x, y: s.y };
          } else {
            s.done = { type: 'out_end', side: sideIdx, x: clamp(s.x, 0, W), y: clamp(s.y, 0, H) };
          }
          return s.done;
        }
        if (s.y < 0 || s.y > H) {
          s.done = { type: 'out_side', x: clamp(s.x, 0, W), y: clamp(s.y, 0, H) };
          return s.done;
        }
      }
      // Bola plastik bocor: pecah seketika (power strike) atau kempes perlahan
      if (s.leakAt != null && s.t >= s.leakAt) {
        if (s.pop) {
          s.z = 0;
          s.done = { type: 'deflate', pop: true, x: s.x, y: s.y };
          return s.done;
        }
        s.flat = Math.min(1, (s.flat || 0) + 0.05);
        if (s.air > 0) { s.air = 0; s.z = 0; }
        s.vx *= 0.9; s.vy *= 0.9;
        if (Math.hypot(s.vx, s.vy) < 0.5) {
          s.done = { type: 'deflate', pop: false, x: s.x, y: s.y };
          return s.done;
        }
      }
      if (s.air > 0) {
        s.air--;
        s.vx *= 0.997; s.vy *= 0.997;
        if (s.air === 0) {
          s.z = 0; s.vx *= 0.4; s.vy *= 0.4;
          // mendarat di genangan: bola langsung tertahan
          if (this.wet > 0 && this.puddleAt(s.x, s.y)) {
            s.vx *= 0.25; s.vy *= 0.25;
            s.inPd = true;
            if (s.live) this.emit('splash', { x: s.x, y: s.y, big: true });
          }
        }
      } else {
        let fr = FRICTION;
        if (this.wet > 0) {
          const pd = this.puddleAt(s.x, s.y);
          if (pd) {
            fr = 0.86;
            if (!s.inPd) {
              s.vx *= 0.8; s.vy *= 0.8;
              if (s.live) this.emit('splash', { x: s.x, y: s.y, big: Math.hypot(s.vx, s.vy) > 5 });
            }
          }
          s.inPd = !!pd;
        }
        s.vx *= fr; s.vy *= fr;
        if (Math.hypot(s.vx, s.vy) < (s.inPd ? 0.45 : STOP_SPEED)) s.done = { type: 'stop', x: s.x, y: s.y, puddle: !!s.inPd };
      }
      // Gang: bola lambung tinggi di dekat pinggir bisa tersangkut tajuk pohon atau tepi genteng
      if (s.live && this.gimmick === 'gang' && s.air > 0 && s.z > 16 && !s.edgeChk && (s.y < 32 || s.y > H - 32)) {
        s.edgeChk = true;
        if (this.gCount.stuck < 3 && this.rng() < 0.55) {
          s.done = { type: 'stuck', x: clamp(s.x, 0, W), y: s.y < H / 2 ? 0 : H };
          return s.done;
        }
      }
      s.t++;
      if (s.path) s.path.push({ x: s.x, y: s.y, z: s.z, air: s.air > 0 });
      return s.done;
    }

    runSim(s, maxSteps) {
      maxSteps = maxSteps || 1500;
      let i = 0;
      while (!s.done && i++ < maxSteps) this.stepSim(s);
      if (!s.done) s.done = { type: 'stop', x: s.x, y: s.y };
      return s;
    }

    // Prediksi lintasan untuk bantuan bidik (tanpa noise)
    preview(angle, power, lob, maxSteps) {
      const c = this.holder;
      const strike = c.meter >= 5;
      const sp = strike ? this.maxSpeed(c) * 1.45 : this.maxSpeed(c) * clamp(power, 0.06, 1);
      const s = this.makeSim(c, angle, sp, power, strike ? false : lob, strike, false);
      s.path = [];
      let landing = null;
      let i = 0;
      while (!s.done && i++ < (maxSteps || 1500)) {
        const wasAir = s.air > 0;
        this.stepSim(s);
        if (wasAir && s.air === 0 && !landing) landing = { x: s.x, y: s.y };
      }
      return { path: s.path, landing, end: { x: s.x, y: s.y }, done: s.done };
    }

    // Siapa yang menguasai bola jika berhenti di (x,y)
    claimantAt(x, y, team) {
      let best = null, bd = Infinity;
      for (const c of this.cards) {
        if (team != null && c.team !== team) continue;
        const d = dist(c.x, c.y, x, y) / (0.7 + c.a.ktr / 150);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    }
    claimantFromSim(s, x, y, team) {
      let best = null, bd = Infinity;
      for (const o of s.obs) {
        if (team != null && o.team !== team) continue;
        const d = dist(o.x, o.y, x, y) / (0.7 + o.c.a.ktr / 150);
        if (d < bd) { bd = d; best = o.c; }
      }
      return best;
    }

    timeout() {
      const other = 1 - this.poss;
      const c = this.claimantAt(this.ball.x, this.ball.y, other);
      this.turn++;
      this.stats.poss[this.poss]++;
      this.claim(c, { x: this.ball.x, y: this.ball.y }, 'Waktu habis, bola untuk ' + this.teams[other].name);
    }

    resolve(done) {
      const { W, H } = this;
      const s = this.sim;
      this.sim = null;
      // salin posisi kiper/terhempas
      s.obs.forEach((o) => { o.c.x = o.x; o.c.y = o.y; });
      const k = s.kicker;
      this.ball.x = clamp(s.x, -30, W + 30); this.ball.y = s.y; this.ball.z = 0;
      if (done.type === 'deflate') { this.startFlat(done, k); return; }
      if (done.type === 'stuck') { this.maybeStuck({ type: 'out_side', x: done.x, y: done.y }, s, true); return; }
      if (done.type === 'out_side' && this.maybeStuck(done, s)) return;
      this.applyOutcome(done, s);
    }

    applyOutcome(done, s) {
      const { W, H } = this;
      const k = s.kicker;
      if (done.type === 'goal') {
        const t = done.team;
        this.score[t]++;
        const own = k.team !== t;
        this.scorers[t].push({ name: own ? k.p.name + ' (bd)' : k.p.name, pid: own ? null : k.p.id, minute: this.minute(), og: own });
        if (!own) k.meter = Math.min(5, k.meter + 2);
        this.ball.x = t === 0 ? W + 18 : -18;
        this.ball.y = clamp(s.y, H / 2 - this.GH / 2 + 8, H / 2 + this.GH / 2 - 8);
        this.phase = 'goal';
        this.phaseT = 0;
        this.goalInfo = { team: t, name: k.p.name, own };
        this.kickoffTeam = 1 - t;
        this.emit('goal', { team: t, own, msg: 'Gol: ' + (own ? 'bunuh diri ' + k.p.name : k.p.name) + ' (' + this.teams[t].name + ')' });
        return;
      }
      if (done.type === 'catch') {
        const gk = done.card;
        gk.meter = Math.min(5, gk.meter + 1);
        this.stats.steals[gk.team]++;
        this.claim(gk, { x: done.x, y: done.y }, 'Ditangkap kiper ' + gk.p.name, 'save');
        return;
      }
      if (done.type === 'out_side') {
        const team = 1 - s.lastTouch.team;
        const pos = { x: clamp(done.x, 12, W - 12), y: done.y < H / 2 ? 3 : H - 3 };
        const c = this.claimantAt(pos.x, pos.y, team);
        this.claim(c.isGK ? this.nearestOutfield(team, pos) : c, pos, 'Lemparan ke dalam untuk ' + this.teams[team].name);
        return;
      }
      if (done.type === 'out_end') {
        const def = done.side;
        if (s.lastTouch.team !== def) {
          const gk = this.gkOf(def);
          this.claim(gk, { x: def === 0 ? 45 : W - 45, y: H / 2 }, 'Tendangan gawang');
        } else {
          const att = 1 - def;
          const pos = { x: def === 0 ? 4 : W - 4, y: done.y < H / 2 ? 4 : H - 4 };
          this.claim(this.nearestOutfield(att, pos), pos, 'Tendangan sudut untuk ' + this.teams[att].name);
        }
        return;
      }
      // stop
      const c = this.claimantAt(this.ball.x, this.ball.y);
      let msg = null;
      if (c.team === k.team && c !== k) {
        k.meter = Math.min(5, k.meter + 1);
        this.stats.passes[k.team]++;
        msg = 'Umpan ' + k.p.name + ' → ' + c.p.name;
      } else if (c.team !== k.team) {
        c.meter = Math.min(5, c.meter + 1);
        this.stats.steals[c.team]++;
        msg = 'Bola direbut ' + c.p.name;
      }
      if (done.puddle) msg = msg ? msg + ' (tertahan becekan)' : 'Bola tertahan di becekan';
      this.claim(c, { x: this.ball.x, y: this.ball.y }, msg);
    }

    // ---------- Tembakan 3D (swipe ke arah gawang) ----------
    // Zona tembak: cukup dekat dan tidak terlalu menyudut dari gawang lawan
    inShotZone(c) {
      if (!c || c.isGK) return false;
      const U = this.U, gx = c.team === 0 ? this.W : 0;
      const dx = Math.abs(gx - this.ball.x), dy = Math.abs(this.ball.y - this.H / 2);
      return dx < Math.min(0.3 * this.W, 15 * U) && dx > 1.5 * U && dy < this.GH / 2 + 0.22 * this.H && Math.atan2(dy, dx) < 1.05;
    }

    // o: {ty, tz} sasaran di bidang garis gawang (koordinat dunia), power 0..1, curl -1..1
    shoot3d(o) {
      if (this.phase !== 'aim' || !this.holder) return;
      const c = this.holder, U = this.U, t = c.team, def = 1 - t, r = this.rng;
      const dir = this.dir(t), gx = t === 0 ? this.W : 0, gy = this.H / 2, GH = this.GH, GZ = this.GZ;
      const strike = c.meter >= 5;
      const power = clamp(o.power, 0.1, 1);
      const curl = clamp(o.curl || 0, -1, 1);
      const B = { x: this.ball.x, y: this.ball.y };
      const d0 = Math.hypot(gx - B.x, o.ty - B.y);
      // akurasi: makin keras dan makin melengkung makin mudah melenceng, AKR mempersempit
      const sig = this.sigma(c, power, false) * (strike ? 0.6 : 1) * (1 + Math.abs(curl) * 0.3);
      const ty = o.ty + gauss(r) * sig * d0 * 0.8;
      const tz = Math.max(0, o.tz + gauss(r) * sig * d0 * 0.45);
      const ms = (13 + 17 * power + (c.a.tnd - 50) * 0.08) * (strike ? 1.3 : 1); // meter per detik
      const speed = ms * U;
      const L = Math.hypot(gx - B.x, ty - B.y);
      const T = L / speed;
      // tembakan pelan ke arah atas menjadi cungkilan
      const loft = ((1 - power) * 1.5 * (o.tz > 0.8 * U ? 1 : 0.4) + 0.1) * U * (strike ? 0.3 : 1);
      const fx = (gx - B.x) / L, fy = (ty - B.y) / L;
      const bulge = curl * 0.16 * L;
      const flight = (tt) => {
        const u = tt / T;
        const side = u <= 1 ? bulge * Math.sin(Math.PI * u) : -bulge * Math.PI * (u - 1);
        return { x: B.x + (gx - B.x) * u - fy * side, y: B.y + (ty - B.y) * u + fx * side, z: Math.max(0, tz * u + loft * 4 * u * (1 - u)) };
      };

      // Kiper: menebak arah setelah jeda reaksi, lalu bergeser/melompat
      const gk = this.gkOf(def), k = gk.a.kpr / 100;
      const kx = gx - dir * 0.8 * U;
      const ky0 = clamp(gk.y, gy - GH / 2 + 0.4 * U, gy + GH / 2 - 0.4 * U);
      let guess = ty + gauss(r) * ((1 - k) * 1.3 + power * 0.5 + Math.abs(curl) * 0.9) * U;
      if (r() < (1 - k) * 0.2 + Math.abs(curl) * 0.08) guess = ky0 - (guess - ky0);
      const gz = clamp(tz + gauss(r) * 0.4 * U, 0.2 * U, 2.1 * U);
      const delay = 0.3 - k * 0.16 + (strike ? 0.06 : 0);
      const vk = (4.6 + k * 3) * U;
      const maxDive = (2.1 + k * 0.8) * U;
      const want = clamp(guess - ky0, -maxDive, maxDive);
      const keeperAt = (tt) => {
        const moved = clamp((tt - delay) * vk, 0, Math.abs(want));
        const prog = tt <= delay ? 0 : Math.abs(want) > 1 ? moved / Math.abs(want) : Math.min(1, (tt - delay) * 4);
        const zc = clamp(U + (gz - U) * prog * 0.85, 0.42 * U, 1.75 * U);
        const lean = (want < 0 ? -1 : 1) * Math.min(1, Math.abs(want) / (1.1 * U)) * prog * 1.25;
        return { x: kx, y: ky0 + Math.sign(want) * moved, zc, lean, prog };
      };
      const Rh = (0.72 + 0.35 * k) * U, Rv = (1.1 + 0.25 * k) * U;

      // Cari kejadian pertama sepanjang lintasan: blok pemain, kiper, lalu garis gawang
      const knocked = [];
      const blockers = this.cards.filter((b) => !b.isGK && b !== c);
      const seen = new Set();
      let ev = null, prevAl = dir * (gx - B.x);
      const step = 1 / 240;
      for (let tt = step; tt <= T + 1e-6 && !ev; tt += step) {
        const p = flight(tt);
        for (const b of blockers) {
          if (seen.has(b) || p.z > 1.85 * U || Math.hypot(p.x - b.x, p.y - b.y) > 0.45 * U) continue;
          seen.add(b);
          if (strike) { knocked.push({ card: b, t: tt }); continue; }
          if (r() < (b.team === t ? 0.35 : 0.8)) { ev = { type: 'block', t: tt, p, card: b }; break; }
        }
        if (ev) break;
        const al = dir * (gx - p.x);
        if (prevAl > 0.8 * U && al <= 0.8 * U) {
          const kp = keeperAt(tt);
          const dy = p.y - kp.y, dz = p.z - kp.zc;
          if ((dy * dy) / (Rh * Rh) + (dz * dz) / (Rv * Rv) < 1) ev = { type: 'save', t: tt, p, kp, body: Math.abs(dy) < 0.45 * U };
        }
        prevAl = al;
      }
      if (!ev) {
        const ay = Math.abs(ty - gy), half = GH / 2, rp = 0.17 * U;
        const p = { x: gx, y: ty, z: tz };
        if (Math.abs(ay - half) < rp && tz < GZ + rp) ev = { type: 'post', t: T, p };
        else if (Math.abs(tz - GZ) < rp && ay < half) ev = { type: 'bar', t: T, p };
        else if (ay < half && tz < GZ) ev = { type: 'goal', t: T, p };
        else ev = { type: 'miss', t: T, p, over: ay < half };
      }

      // Lintasan setelah kejadian (keyframe) dan hasil akhirnya
      const P = ev.p;
      const keys = [];
      const netD = (this.gimmick === 'gang' ? 4.6 : 1.5) * U;
      const inPitch = (x, y) => ({ x: clamp(x, 0.6 * U, this.W - 0.6 * U), y: clamp(y, 0.6 * U, this.H - 0.6 * U) });
      const rebound = (dist, spread, arc, d) => {
        const q = inPitch(P.x - dir * dist, P.y + (r() - 0.5) * 2 * spread);
        keys.push({ d, x: q.x, y: q.y, z: 0, arc });
        return q;
      };
      const intoNet = (from) => {
        const ny = clamp(from.y + (fy / Math.abs(fx)) * netD, gy - GH / 2 + 0.2 * U, gy + GH / 2 - 0.2 * U);
        const nz = clamp(from.z, 0.15 * U, GZ * 0.8);
        keys.push({ d: Math.max(0.08, netD / speed), x: gx + dir * netD, y: ny, z: nz, arc: 0, net: true });
        keys.push({ d: 0.35, x: gx + dir * (netD - 0.3 * U), y: ny, z: 0, arc: 0 });
        keys.push({ d: 0.4, x: gx + dir * (netD - 0.6 * U), y: ny, z: 0, arc: 0 });
      };
      let res;
      const gkName = 'Kiper ' + gk.p.name;
      switch (ev.type) {
        case 'goal':
          res = { kind: 'goal' };
          intoNet(P);
          break;
        case 'save': {
          let cp = clamp(0.25 + k * 0.6 - (ms / 40) * 0.5 + (ev.body ? 0.25 : 0), 0.05, 0.95) * (strike ? 0.4 : 1);
          if (gk.meter >= 5) cp = 1;
          if (r() < cp) {
            res = { kind: 'catch', title: 'Ditangkap!', sub: gkName, sound: 'save' };
            keys.push({ d: 0.1, x: ev.kp.x, y: ev.kp.y, z: ev.kp.zc + 0.25 * U, arc: 0, hold: true });
          } else if (r() < 0.45) {
            const sy = Math.sign(P.y - gy) || 1;
            const qy = gy + sy * (GH / 2 + (1 + r() * 2.5) * U);
            keys.push({ d: 0.55, x: gx + dir * 1.5 * U, y: qy, z: 0, arc: 1.2 * U });
            res = { kind: 'corner', y: qy, title: 'Ditepis!', sub: gkName, sound: 'save' };
          } else {
            const q = rebound((2.5 + r() * 4) * U, 3.5 * U, 0.8 * U, 0.6);
            res = { kind: 'rebound', x: q.x, y: q.y, title: 'Ditepis!', sub: gkName, sound: 'save', note: 'Ditepis kiper ' + gk.p.name };
          }
          break;
        }
        case 'block': {
          const q = rebound((1.5 + r() * 3) * U, 3 * U, 0.6 * U, 0.5);
          res = { kind: 'rebound', x: q.x, y: q.y, title: 'Diblok!', sub: ev.card.p.name, sound: 'block', note: 'Tembakan diblok ' + ev.card.p.name };
          break;
        }
        case 'post':
        case 'bar': {
          const word = ev.type === 'post' ? 'tiang' : 'mistar';
          const x = r();
          if (x < (ev.type === 'post' ? 0.45 : 0.3)) {
            res = { kind: 'goal', sound: 'post' };
            const inY = ev.type === 'post' ? P.y + (gy - P.y) * 0.25 : P.y;
            keys.push({ d: 0.12, x: gx + dir * 0.5 * U, y: inY, z: ev.type === 'bar' ? GZ * 0.5 : P.z, arc: 0 });
            intoNet({ y: inY, z: 0.3 * U });
          } else if (x < 0.75) {
            const q = rebound((3 + r() * 5) * U, 4 * U, 1.1 * U, 0.7);
            res = { kind: 'rebound', x: q.x, y: q.y, title: 'Membentur ' + word + '!', sub: c.p.name, sound: 'post', note: 'Tembakan ' + c.p.name + ' membentur ' + word };
          } else {
            const sy = Math.sign(P.y - gy) || 1;
            const qy = ev.type === 'post' ? P.y + sy * 1.5 * U : P.y;
            keys.push({ d: 0.5, x: gx + dir * 2.5 * U, y: qy, z: 0, arc: 1.5 * U });
            res = { kind: 'goalkick', y: qy, title: 'Membentur ' + word + '!', sub: 'Bola keluar lapangan', sound: 'post' };
          }
          break;
        }
        default: {
          const q = flight(T * 1.35);
          keys.push({ d: T * 0.35 + 0.15, x: q.x, y: q.y, z: Math.max(q.z, ev.over ? GZ * 1.4 : 0), arc: 0 });
          res = { kind: 'goalkick', y: P.y, title: ev.over ? 'Melambung!' : 'Melebar!', sub: c.p.name, sound: 'miss' };
        }
      }
      let te = ev.t, tk = te;
      keys.forEach((kf) => { kf.t0 = tk; tk += kf.d; });
      const hold = res.kind === 'goal' ? 1.1 : 0.75;
      this.shot = {
        team: t, kicker: c, gk, B, gx, dir, T, te, tEnd: tk + hold, t: 0, ev, res, keys, knocked, strike, power, curl,
        flight, keeperAt, speed, netD, netHit: keys.find((kf) => kf.net) || null,
      };
      if (strike) c.meter = 0;
      this.turn++;
      this.stats.poss[t]++;
      this.phase = 'shot';
      this.emit('kick', { strike, power, msg: (strike ? 'Power strike' : 'Tembakan') + ' ' + c.p.name });
    }

    // Posisi bola tembakan pada waktu tt (dunia, z dalam satuan lapangan)
    shotBall(sh, tt) {
      if (tt <= sh.te) return sh.flight(tt);
      let prev = sh.ev.p;
      for (const kf of sh.keys) {
        if (tt <= kf.t0 + kf.d) {
          if (kf.hold && tt >= kf.t0 + kf.d) break;
          const u = clamp((tt - kf.t0) / kf.d, 0, 1);
          return { x: prev.x + (kf.x - prev.x) * u, y: prev.y + (kf.y - prev.y) * u, z: prev.z + (kf.z - prev.z) * u + kf.arc * 4 * u * (1 - u) };
        }
        prev = kf;
      }
      const last = sh.keys[sh.keys.length - 1];
      if (last && last.hold) {
        const kp = sh.keeperAt(tt);
        return { x: kp.x, y: kp.y, z: kp.zc + 0.25 * this.U };
      }
      return { x: prev.x, y: prev.y, z: prev.z };
    }

    updateShot(dt) {
      const sh = this.shot;
      sh.t += dt * 0.8; // sedikit gerak lambat agar dramatis
      if (sh.applied) return;
      if (sh.t <= sh.te || sh.res.kind !== 'goal') {
        const b = this.shotBall(sh, sh.t);
        this.ball.x = clamp(b.x, -30, this.W + 30); this.ball.y = b.y; this.ball.z = 0;
      }
      if (!sh.fired && sh.t >= sh.te) {
        sh.fired = true;
        const res = sh.res;
        sh.knocked.forEach((kn) => { kn.card.bump = 1; });
        if (res.kind === 'goal') {
          if (res.sound) this.emit('shotev', { sound: res.sound });
          const y = clamp(sh.ev.p.y, this.H / 2 - this.GH / 2 + 8, this.H / 2 + this.GH / 2 - 8);
          this.applyOutcome({ type: 'goal', team: sh.team }, { kicker: sh.kicker, y, lastTouch: sh.kicker });
        } else this.emit('shotev', { title: res.title, sub: res.sub, sound: res.sound });
      }
      if (!sh.applied && sh.t >= sh.tEnd) {
        sh.applied = true;
        if (sh.res.kind !== 'goal') this.finishShot(sh);
      }
    }

    finishShot(sh) {
      const res = sh.res, c = sh.kicker, gk = sh.gk, def = 1 - sh.team;
      const kp = sh.keeperAt(sh.t);
      gk.y = clamp(kp.y, gk.r, this.H - gk.r);
      if (res.kind === 'catch') {
        if (gk.meter >= 5) gk.meter = 0;
        gk.meter = Math.min(5, gk.meter + 1);
        this.stats.steals[def]++;
        this.claim(gk, { x: gk.x + this.dir(def) * (gk.r + BR + 2), y: gk.y }, 'Tembakan ' + c.p.name + ' ditangkap ' + gk.p.name, 'shot');
      } else if (res.kind === 'corner') {
        this.applyOutcome({ type: 'out_end', side: def, x: sh.gx, y: res.y }, { kicker: c, lastTouch: gk });
      } else if (res.kind === 'goalkick') {
        this.applyOutcome({ type: 'out_end', side: def, x: sh.gx, y: res.y }, { kicker: c, lastTouch: c });
      } else {
        const cl = this.claimantAt(res.x, res.y);
        if (cl.team !== sh.team) { cl.meter = Math.min(5, cl.meter + 1); this.stats.steals[cl.team]++; }
        this.claim(cl, { x: res.x, y: res.y }, res.note + ', bola ' + (cl.team === sh.team ? 'kembali ke ' : 'diamankan ') + cl.p.name, 'shot');
      }
    }

    // ---------- Gangguan lapangan ----------
    interrupt(o) {
      this.intr = Object.assign({ t: 0 }, o);
      this.phase = 'interrupt';
      this.emit('interrupt', { kind: o.type, vehicle: o.vehicle, pop: o.pop, where: o.where, title: o.title, sub: o.sub, msg: o.msg, dur: o.dur });
    }

    // Antar tetangga: motor atau mobil lewat gang, pemain minggir dulu
    maybeTraffic() {
      if (this.gimmick !== 'gang' || this.gCount.traffic >= 2 || this.turn < 2) return false;
      if (this.rng() > 0.07) return false;
      this.gCount.traffic++;
      const { W, H } = this, r = this.rng;
      const car = r() < 0.4;
      const hw = car ? 36 : 22;
      const lane = H * (0.3 + r() * 0.4);
      const items = this.cards.map((c) => {
        const d = c.y - lane, need = hw + c.r + 6;
        let dy = 0;
        if (Math.abs(d) < need) {
          let ty = lane + (d >= 0 ? need : -need);
          if (ty < c.r || ty > H - c.r) ty = lane + (d >= 0 ? -need : need);
          dy = ty - c.y;
        }
        return { c, x: c.x, y: c.y, dy };
      });
      const hi = items.find((it) => it.c === this.holder);
      const ball = { x: this.ball.x, y: this.ball.y, dy: hi ? hi.dy : 0 };
      const COLORS = car ? ['#C9CDD2', '#B8433A', '#2F5E9E', '#ECEAE4', '#3A9D5D', '#2B2D31'] : ['#C8372D', '#1F4E9C', '#222428', '#E6E3DC', '#D9A21B'];
      const vehicle = car ? 'mobil' : 'motor';
      const name = car ? 'Mobil' : 'Motor';
      this.interrupt({
        type: 'traffic', vehicle, dur: car ? 4.4 : 3.4, lane, hw, len: car ? 118 : 60, dir: r() < 0.5 ? 1 : -1,
        color: TJ.pick(r, COLORS), shirt: TJ.pick(r, ['#E8E6E1', '#3D6FB6', '#C4473B', '#4B8F5A', '#E3B23C']),
        items, ball,
        title: name + ' lewat', sub: car ? 'Minggir dulu, semua!' : 'Laga berhenti sebentar',
        msg: name + ' lewat, laga dihentikan sebentar',
        after: () => {
          items.forEach((it) => { it.c.x = it.c.tx = it.x; it.c.y = it.c.ty = it.y; });
          this.ball.x = ball.x; this.ball.y = ball.y;
          this.beginTurn(true);
        },
      });
      return true;
    }

    // Antar tetangga: bola yang melambung keluar sisi gang bisa nyangkut di pohon atau genteng
    maybeStuck(done, s, forced) {
      if (!forced) {
        if (this.gimmick !== 'gang' || this.gCount.stuck >= 3) return false;
        const sp = Math.hypot(s.vx, s.vy);
        const chance = s.z > 6 ? 0.7 : sp > 8 ? 0.22 : 0;
        if (!chance || this.rng() > chance) return false;
      }
      this.gCount.stuck++;
      const { W, H } = this;
      const top = done.y < H / 2;
      const tree = this.trees.find((t) => (t.y < 0) === top && Math.abs(t.x - done.x) < t.r + 16);
      const spot = tree
        ? { x: tree.x + clamp(done.x - tree.x, -tree.r * 0.45, tree.r * 0.45), y: tree.y + (top ? 2 : -2) }
        : { x: clamp(done.x, 14, W - 14), y: top ? -22 : H + 22 };
      const where = tree ? 'pohon' : 'genteng';
      this.interrupt({
        type: 'stuck', where, dur: 3.8, top, tree, spot,
        from: { x: done.x, y: done.y, z: Math.max(s.z, 10) },
        drop: { x: clamp(done.x, 12, W - 12), y: top ? 3 : H - 3 },
        title: tree ? 'Nyangkut di pohon' : 'Nyangkut di genteng',
        sub: tree ? 'Pohonnya digoyang dulu…' : 'Ambil galah dulu…',
        msg: tree ? 'Bola nyangkut di pohon, diambil pakai galah' : 'Bola nyangkut di genteng rumah warga, diambil pakai galah',
        after: () => this.applyOutcome(done, s),
      });
      return true;
    }

    // Antar RT: bola plastik bocor atau pecah, laga menunggu bola pengganti
    startFlat(done, k) {
      this.gCount.flat++;
      const { H } = this;
      const pos = { x: done.x, y: done.y };
      this.ball.flat = 1;
      this.interrupt({
        type: 'flat', pop: done.pop, dur: 3.9, pos, from: { x: done.x, y: done.y < H / 2 ? -26 : H + 26 },
        title: done.pop ? 'Bola pecah!' : 'Bola kempes',
        sub: done.pop ? 'Ditendang terlalu keras, ganti bola' : 'Bola plastiknya bocor, ganti bola',
        msg: done.pop ? 'Bola plastik pecah kena tendangan ' + k.p.name : 'Bola plastik bocor dan kempes',
        after: () => {
          this.ball.flat = 0;
          const c = this.claimantAt(pos.x, pos.y, k.team);
          this.claim(c, pos, 'Bola baru datang, dilanjutkan ' + this.teams[k.team].name);
        },
      });
    }

    // Antar RW: hujan bisa turun, genangan menahan laju bola
    setupRain() {
      const { W, H } = this, r = this.rng;
      if (r() > 0.65) return;
      const start = r() < 0.45 ? 0 : TJ.randInt(r, 3, this.halfTurns * 2 - 8);
      this.weather = { start, on: false, base: start === 0 ? 0.55 : 0.12 };
      const n = TJ.randInt(r, 6, 8);
      let tries = 0;
      while (this.puddles.length < n && tries++ < 300) {
        // genangan lebih sering di depan gawang yang tanahnya sudah gundul
        const x = r() < 0.4 ? (r() < 0.5 ? 60 + r() * 140 : W - 60 - r() * 140) : 50 + r() * (W - 100);
        const rot = (r() - 0.5) * 0.9;
        const p = { x, y: 45 + r() * (H - 90), rx: 34 + r() * 36, ry: 22 + r() * 18, rot, c: Math.cos(rot), s: Math.sin(rot) };
        if (dist(p.x, p.y, W / 2, H / 2) < 120) continue;
        if (this.puddles.some((q) => dist(p.x, p.y, q.x, q.y) < (p.rx + q.rx) * 0.95)) continue;
        this.puddles.push(p);
      }
    }

    updateWeather() {
      const w = this.weather;
      if (!w) return;
      const g = (this.half - 1) * this.halfTurns + this.turn;
      if (g < w.start) return;
      if (!w.on) {
        w.on = true;
        this.emit('rain', { title: 'Hujan turun', sub: 'Lapangan becek, bola bisa tertahan di genangan', msg: w.start === 0 ? 'Hujan deras, lapangan becek' : 'Hujan turun, lapangan mulai becek' });
      }
      this.wet = clamp(w.base + (g - w.start) / 8, 0, 1);
    }

    puddleScale() { return 0.35 + 0.65 * this.wet; }
    puddleAt(x, y) {
      const k = this.puddleScale();
      for (const p of this.puddles) {
        const dx = x - p.x, dy = y - p.y;
        const rx = p.rx * k, ry = p.ry * k;
        if (dx > rx || dx < -rx || dy > rx || dy < -rx) continue;
        const lx = dx * p.c + dy * p.s, ly = -dx * p.s + dy * p.c;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) < 1) return p;
      }
      return null;
    }

    animInterrupt() {
      const it = this.intr, t = it.t;
      const ease = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
      if (it.type === 'traffic') {
        const f = Math.min(ease(t / 0.5), ease((it.dur - t) / 0.55));
        it.items.forEach((o) => { o.c.x = o.x; o.c.y = o.y + o.dy * f; });
        this.ball.x = it.ball.x; this.ball.y = it.ball.y + it.ball.dy * f;
        const p = clamp((t - 0.5) / (it.dur - 1.1), 0, 1);
        const span = this.W + it.len + 160;
        it.vx = it.dir > 0 ? -it.len / 2 - 80 + p * span : this.W + it.len / 2 + 80 - p * span;
        it.moving = p > 0 && p < 1;
      } else if (it.type === 'stuck') {
        const b = this.ball, A = it.from, S = it.spot, D = it.drop;
        if (t < 0.45) {
          const e = t / 0.45;
          b.x = A.x + (S.x - A.x) * e; b.y = A.y + (S.y - A.y) * e; b.z = A.z * (1 - e) + 34 * Math.sin(Math.PI * e);
        } else if (t < 2.7) {
          const poke = t > 1.5 ? Math.sin(t * 38) * 1.6 : 0;
          b.x = S.x + poke; b.y = S.y; b.z = 0;
        } else if (t < 3.3) {
          const e = (t - 2.7) / 0.6;
          b.x = S.x + (D.x - S.x) * e; b.y = S.y + (D.y - S.y) * e; b.z = 40 * Math.sin(Math.PI * e) * (1 - e * 0.5);
          if (!it.fell) { it.fell = true; this.emit('stuckfall', {}); }
        } else { b.x = D.x; b.y = D.y; b.z = 0; }
      } else if (it.type === 'flat') {
        const b = this.ball, back = it.dur - 1.1;
        if (t < back) { b.x = it.pos.x; b.y = it.pos.y; b.z = 0; b.flat = 1; } else {
          // bola baru dilempar dari pinggir lapangan
          const e = clamp((t - back) / 0.9, 0, 1);
          b.flat = 0;
          b.x = it.from.x + (it.pos.x - it.from.x) * e;
          b.y = it.from.y + (it.pos.y - it.from.y) * e;
          b.z = 46 * Math.sin(Math.PI * e);
          if (!it.thrown) { it.thrown = true; this.emit('newball', {}); }
        }
      }
    }

    nearestOutfield(team, pos) {
      let best = null, bd = Infinity;
      for (const c of this.cards) {
        if (c.team !== team || c.isGK) continue;
        const d = dist(c.x, c.y, pos.x, pos.y);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    }

    // Pemain mengambil bola, pemain lain menyesuaikan bentuk formasi
    claim(card, pos, msg, kind) {
      const { W, H } = this;
      this.ball.x = clamp(pos.x, 0, W); this.ball.y = clamp(pos.y, 0, H); this.ball.z = 0;
      const changed = this.poss !== card.team;
      this.holder = card;
      this.poss = card.team;
      const d = this.dir(card.team);
      card.tx = clamp(this.ball.x - d * (card.r + BR + 2), -card.r, W + card.r);
      card.ty = this.ball.y;
      this.cards.forEach((c) => { if (c !== card) this.shapeTarget(c); });
      this.relax();
      if (msg) this.emit(changed ? 'turnover' : 'pass', { msg, kind });
      this.startMove(0.45, this.turn >= this.halfTurns ? 'endHalf' : 'turn');
    }

    shapeTarget(c) {
      const { W, H } = this;
      const t = c.team;
      const bx = this.ball.x, by = this.ball.y;
      if (c.isGK) {
        const p = this.toWorld(t, 0.02, 0.5);
        c.tx = p.x;
        c.ty = clamp(H / 2 + (by - H / 2) * 0.25, H / 2 - this.GH / 2 + 10, H / 2 + this.GH / 2 - 10);
        return;
      }
      const prog = t === 0 ? bx / W : 1 - bx / W;
      const ment = this.teams[t].mentality === 'menyerang' ? 0.06 : this.teams[t].mentality === 'bertahan' ? -0.06 : 0;
      const shift = (prog - 0.45) * 0.55 + (this.poss === t ? 0.05 : -0.04) + ment;
      const sx = clamp(c.slot.sx + shift, 0.05, 0.93);
      const sy = clamp(c.slot.sy + (by / H - 0.5) * 0.28 * (1 - Math.abs(c.slot.sy - 0.5)), 0.04, 0.96);
      const p = this.toWorld(t, sx, sy);
      // batasi pergerakan per giliran
      const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
      const lim = 95 * Math.min(1, W / DEF_W);
      if (d > lim) { p.x = c.x + (dx / d) * lim; p.y = c.y + (dy / d) * lim; }
      c.tx = p.x; c.ty = p.y;
    }

    relax() {
      const { W, H } = this;
      const h = this.holder;
      for (let it = 0; it < 5; it++) {
        for (const c of this.cards) {
          if (c === h) continue;
          // jaga jarak dari bola
          const minB = c.team !== h.team ? c.r + BR + 30 : c.r + BR + 12;
          let d = dist(c.tx, c.ty, this.ball.x, this.ball.y);
          if (d < minB) {
            const nx = d > 0.01 ? (c.tx - this.ball.x) / d : -this.dir(c.team), ny = d > 0.01 ? (c.ty - this.ball.y) / d : 0;
            c.tx = this.ball.x + nx * minB; c.ty = this.ball.y + ny * minB;
          }
          for (const o of this.cards) {
            if (o === c) continue;
            const md = c.r + o.r + 6;
            d = dist(c.tx, c.ty, o.tx, o.ty);
            if (d < md && d > 0.01) {
              const push = (md - d) / (o === h ? 1 : 2);
              c.tx += ((c.tx - o.tx) / d) * push;
              c.ty += ((c.ty - o.ty) / d) * push;
            } else if (d <= 0.01) { c.ty += 3; }
          }
          c.tx = clamp(c.tx, c.r, W - c.r);
          c.ty = clamp(c.ty, c.r, H - c.r);
        }
      }
    }

    endHalf() {
      if (this.half === 1) {
        this.phase = 'halftime';
        this.phaseT = 0;
        this.emit('halftime', { msg: 'Turun minum, ' + this.score[0] + '–' + this.score[1] });
      } else if (this.knockout && this.score[0] === this.score[1]) {
        this.phase = 'pens';
        this.emit('pens', { msg: 'Imbang, adu penalti' });
      } else {
        this.phase = 'over';
        this.emit('fulltime', { msg: 'Peluit panjang, ' + this.score[0] + '–' + this.score[1] });
      }
    }

    update(dt) {
      dt = Math.min(dt, 0.1) * this.speed;
      if (this.shot) this.updateShot(dt);
      this.cards.forEach((c) => { if (c.bump > 0) c.bump = Math.max(0, c.bump - dt * 2); });
      switch (this.phase) {
        case 'aim': {
          if (this.teams[this.poss].human && !this.autopilot[this.poss]) {
            this.timer -= dt / this.speed;
            if (this.timer <= 0) this.timeout();
          } else {
            this.aiDelay -= dt;
            if (this.aiDelay <= 0) {
              const a = TJ.AI.choose(this, this.holder);
              this.kick(a.angle, a.power, a.lob);
            }
          }
          break;
        }
        case 'roll': {
          this.acc += dt * STEPS_PER_SEC;
          let done = null;
          while (this.acc >= 1 && !done) {
            done = this.stepSim(this.sim);
            this.acc--;
          }
          const s = this.sim;
          this.ball.x = s.x; this.ball.y = s.y; this.ball.z = s.z; this.ball.flat = s.flat || 0;
          s.obs.forEach((o) => { if (o.gk || o.blasted) { o.c.x = o.x; o.c.y = o.y; } });
          if (done) this.resolve(done);
          break;
        }
        case 'move': {
          this.phaseT += dt;
          const t = this.moveDur > 0 ? Math.min(1, this.phaseT / this.moveDur) : 1;
          const e = t * t * (3 - 2 * t);
          this.cards.forEach((c) => { c.x = c.fx + (c.tx - c.fx) * e; c.y = c.fy + (c.ty - c.fy) * e; });
          if (t >= 1) this.finishMove();
          break;
        }
        case 'goal': {
          this.phaseT += dt;
          if (this.phaseT > 2.4) {
            if (this.turn >= this.halfTurns) this.endHalf();
            else this.setupKickoff(this.kickoffTeam);
          }
          break;
        }
        case 'interrupt': {
          const it = this.intr;
          it.t += dt;
          this.animInterrupt();
          if (it.t >= it.dur) {
            this.intr = null;
            it.after();
          }
          break;
        }
        case 'halftime': {
          this.phaseT += dt;
          if (this.phaseT > 2.4) {
            this.half = 2;
            this.turn = 0;
            this.cards.forEach((c) => (c.meter = Math.min(c.meter, 4)));
            this.emit('secondhalf', { msg: 'Babak kedua dimulai' });
            this.setupKickoff(1 - this.firstKickoff);
          }
          break;
        }
        default:
          break;
      }
    }

    // Selesaikan sisa laga secara instan (simulasi)
    simulateRest(ratingFn) {
      if (this.phase === 'over' || this.phase === 'pens') return;
      const totalLeft = (this.half === 1 ? this.halfTurns : 0) + (this.halfTurns - this.turn);
      const frac = clamp(totalLeft / (this.halfTurns * 2), 0, 1);
      const r = this.rng;
      const [ra, rb] = ratingFn ? ratingFn() : [50, 50];
      const [ga, gb] = TJ.quickScore(r, ra, rb, this.side);
      const keep = (g) => { let n = 0; for (let i = 0; i < g; i++) if (r() < frac) n++; return n; };
      const add = [keep(ga), keep(gb)];
      [0, 1].forEach((t) => {
        for (let i = 0; i < add[t]; i++) {
          const outs = this.teamCards(t).filter((c) => !c.isGK);
          const w = outs.map((c) => (c.slot.role === 'PEN' ? 4 : c.slot.role === 'GEL' ? 2 : 1));
          let x = r() * w.reduce((a, b) => a + b, 0), pick = outs[0];
          for (let j = 0; j < outs.length; j++) { x -= w[j]; if (x <= 0) { pick = outs[j]; break; } }
          this.score[t]++;
          const min = Math.round(90 - frac * 90 + r() * frac * 90);
          this.scorers[t].push({ name: pick.p.name, pid: pick.p.id, minute: Math.min(90, min), og: false });
        }
      });
      this.half = 2;
      this.turn = this.halfTurns;
      this.sim = null;
      this.intr = null;
      this.shot = null;
      this.ball.flat = 0;
      if (this.knockout && this.score[0] === this.score[1]) { this.phase = 'pens'; this.emit('pens', { msg: 'Imbang, adu penalti' }); }
      else { this.phase = 'over'; this.emit('fulltime', { msg: 'Laga selesai (simulasi), ' + this.score[0] + '–' + this.score[1] }); }
    }
  }

  TJ.Match = Match;

  // ---------- Adu penalti ----------
  // aim/dive: 0 kiri, 1 tengah, 2 kanan
  TJ.penaltyKick = function (shooter, keeper, aim, dive, r) {
    const corner = aim !== 1;
    const miss = corner ? 0.05 + (1 - shooter.akr / 100) * 0.2 : 0.02 + (1 - shooter.akr / 100) * 0.05;
    if (r() < miss) return { goal: false, kind: 'miss', text: shooter.name + ' gagal! Bola melambung.' };
    if (aim === dive) {
      const save = corner ? 0.35 + (keeper.kpr / 100) * 0.4 : 0.55 + (keeper.kpr / 100) * 0.35;
      if (r() < save) return { goal: false, kind: 'save', text: 'Diselamatkan ' + keeper.name + '!' };
    }
    return { goal: true, kind: 'goal', text: 'GOL! ' + shooter.name + ' mengeksekusi dengan tenang.' };
  };
})();
