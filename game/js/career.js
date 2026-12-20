// Logika karier: pemain, skuad, kompetisi, musim, bursa transfer, latihan.
(function () {
  const TJ = (window.TJ = window.TJ || {});
  const { clamp, randInt, pick, gauss, shuffle } = TJ;

  // ---------- Pemain ----------
  TJ.ovr = function (p, role) {
    role = role || p.pos;
    let v;
    if (role === 'KIP') v = p.kpr * 0.7 + p.ktr * 0.2 + p.akr * 0.1;
    else if (role === 'BEK') v = p.ktr * 0.5 + p.tnd * 0.25 + p.akr * 0.25;
    else if (role === 'GEL') v = p.akr * 0.45 + p.ktr * 0.3 + p.tnd * 0.25;
    else v = p.tnd * 0.45 + p.akr * 0.4 + p.ktr * 0.15;
    return Math.round(v);
  };

  const BIAS = {
    KIP: { tnd: -4, akr: -2, ktr: 2, kpr: 6 },
    BEK: { tnd: 0, akr: -2, ktr: 4, kpr: 0 },
    GEL: { tnd: -1, akr: 4, ktr: 1, kpr: 0 },
    PEN: { tnd: 4, akr: 2, ktr: -3, kpr: 0 },
  };

  let nextPid = 1;
  TJ.setNextPid = (n) => (nextPid = Math.max(nextPid, n));

  TJ.genName = function (r, style) {
    const N = TJ.NAMES;
    if (style === 'foreign') return pick(r, N.foreignFirst) + ' ' + pick(r, N.foreignLast);
    return pick(r, N.first) + ' ' + pick(r, N.last);
  };

  TJ.genPlayer = function (r, pos, target, opts) {
    opts = opts || {};
    const b = BIAS[pos];
    const a = (k) => clamp(Math.round(target + b[k] + gauss(r) * 4), 3, 99);
    const p = {
      id: opts.noId ? 0 : nextPid++,
      name: TJ.genName(r, opts.style),
      pos,
      tnd: a('tnd'),
      akr: a('akr'),
      ktr: a('ktr'),
      kpr: pos === 'KIP' ? a('kpr') : clamp(Math.round(target * 0.35 + gauss(r) * 4), 3, 60),
      goals: 0,
      apps: 0,
    };
    // Koreksi agar ovr mendekati target
    const diff = target - TJ.ovr(p);
    ['tnd', 'akr', 'ktr'].forEach((k) => (p[k] = clamp(p[k] + diff, 3, 99)));
    if (pos === 'KIP') p.kpr = clamp(p.kpr + diff, 3, 99);
    const potAdd = opts.potAdd != null ? opts.potAdd : randInt(r, 3, 25);
    p.pot = clamp(TJ.ovr(p) + potAdd, TJ.ovr(p), 99);
    // Foto wajah: hanya pemain Indonesia. Diambil dari hash (bukan r) agar urutan acak lain tidak bergeser.
    p.face = opts.style === 'foreign' ? -1 : TJ.hash(p.name + '|' + p.tnd + '|' + p.akr + '|' + p.ktr) % TJ.FACES;
    return p;
  };

  // ---------- Foto wajah ----------
  // game/img/faces.webp berisi 25 wajah pemain Indonesia dalam grid 5x5. p.face = indeks 0..24, -1 = tanpa foto (pemain asing).
  TJ.FACES = 25;
  TJ.faceOf = function (p) {
    if (!p) return -1;
    if (p.face != null) return p.face;
    // Simpanan lama tanpa p.face: tebak asal pemain dari nama depan
    if (TJ.NAMES.foreignFirst.includes(p.name.split(' ')[0])) return -1;
    return TJ.hash(p.name + '|' + (p.id || 0)) % TJ.FACES;
  };
  // Usahakan setiap pemain skuad punya wajah berbeda; pemain di bursa sebisa mungkin tidak kembar dengan skuad.
  TJ.ensureFaces = function (c) {
    const used = new Set();
    const fix = (p, taken) => {
      let f = TJ.faceOf(p);
      if (f >= 0 && taken.has(f) && taken.size < TJ.FACES) {
        while (taken.has(f)) f = (f + 7) % TJ.FACES;
      }
      p.face = f;
      if (f >= 0) taken.add(f);
    };
    c.squad.slice().sort((a, b) => a.id - b.id).forEach((p) => fix(p, used));
    const mkt = new Set(used);
    (c.market || []).forEach((p) => fix(p, mkt));
  };

  TJ.genSquad = function (r, side, target, style) {
    const nGK = 2;
    const n = side * 2 + 1;
    const out = [];
    const outfield = ['BEK', 'GEL', 'PEN'];
    for (let i = 0; i < nGK; i++) out.push(TJ.genPlayer(r, 'KIP', target + (i ? -3 : 0), { style }));
    for (let i = 0; i < n - nGK; i++) out.push(TJ.genPlayer(r, outfield[i % 3], target + randInt(r, -3, 3), { style }));
    return out;
  };

  // ---------- Susunan pemain ----------
  TJ.autoLineup = function (squad, side, formation) {
    const slots = TJ.formationSlots(side, formation);
    const used = new Set();
    const lineup = new Array(slots.length).fill(null);
    // Isi kiper dulu, lalu penyerang, gelandang, bek
    const order = ['KIP', 'PEN', 'GEL', 'BEK'];
    order.forEach((role) => {
      slots.forEach((s, i) => {
        if (s.role !== role) return;
        let best = null, bv = -1;
        squad.forEach((p) => {
          if (used.has(p.id)) return;
          const v = TJ.ovr(p, role) + (p.pos === role ? 3 : 0);
          if (v > bv) { bv = v; best = p; }
        });
        if (best) { used.add(best.id); lineup[i] = best.id; }
      });
    });
    return lineup;
  };

  TJ.lineupPlayers = function (career) {
    const map = new Map(career.squad.map((p) => [p.id, p]));
    return career.lineup.map((id) => map.get(id));
  };

  TJ.validateLineup = function (career) {
    const side = TJ.TIERS[career.tierIdx].side;
    if (!TJ.FORMATIONS[side][career.formation]) career.formation = Object.keys(TJ.FORMATIONS[side])[0];
    const ids = new Set(career.squad.map((p) => p.id));
    const ok = career.lineup && career.lineup.length === side &&
      career.lineup.every((id) => ids.has(id)) && new Set(career.lineup).size === side;
    if (!ok) career.lineup = TJ.autoLineup(career.squad, side, career.formation);
  };

  TJ.teamRatingFromPlayers = function (players, side, formation) {
    const slots = TJ.formationSlots(side, formation);
    let s = 0;
    slots.forEach((sl, i) => (s += players[i] ? TJ.ovr(players[i], sl.role) : 5));
    return s / slots.length;
  };

  TJ.userRating = function (career) {
    return TJ.teamRatingFromPlayers(TJ.lineupPlayers(career), TJ.TIERS[career.tierIdx].side, career.formation);
  };

  // Skuad lawan, deterministik per tim + musim
  TJ.opponentLineup = function (career, team) {
    const tier = TJ.TIERS[career.tierIdx];
    const r = TJ.rng(TJ.hash(team.name + '|' + career.season + '|' + career.seed));
    const style = tier.foreign ? 'foreign' : tier.id === 'tetangga' || tier.id === 'rt' || tier.id === 'sd' ? 'kid' : 'normal';
    const slots = TJ.formationSlots(tier.side, team.formation);
    return slots.map((s, i) => {
      const p = TJ.genPlayer(r, s.role, team.rating + randInt(r, -4, 4), { noId: true, style });
      p.num = i === 0 ? 1 : i + 1 + (i > 8 ? 1 : 0);
      return p;
    });
  };

  // ---------- Karier baru ----------
  TJ.newCareer = function (opts) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const r = TJ.rng(seed);
    nextPid = 1;
    const squad = TJ.genSquad(r, 5, 18, 'kid');
    squad.forEach((p, i) => {
      p.pot = clamp(TJ.ovr(p) + randInt(r, 25, 60), 0, 95);
      p.num = i + 1;
    });
    const c = {
      v: 1,
      seed,
      manager: opts.manager || 'Pelatih',
      team: { name: opts.teamName || 'Gang Kelinci FC', colors: opts.colors || ['#e53935', '#ffffff'], logo: opts.logo != null ? opts.logo : -1 },
      money: 1000000,
      season: 1,
      tierIdx: 0,
      squad,
      formation: '1-2-1',
      mentality: 'seimbang',
      training: 'seimbang',
      lineup: [],
      news: [],
      history: [],
      market: [],
      finished: false,
      nextPid,
    };
    TJ.validateLineup(c);
    TJ.markLineupBaseline(c);
    c.comp = TJ.createComp(c);
    TJ.refreshMarket(c);
    TJ.addNews(c, 'Selamat datang, ' + (/^(coach|pelatih)\b/i.test(c.manager) ? c.manager : 'Coach ' + c.manager) + '. Karier dimulai dari lapangan gang. Target musim ini: juara ' + TJ.TIERS[0].name + '.');
    return c;
  };

  TJ.addNews = function (c, text) {
    c.news.unshift({ s: c.season, t: text });
    if (c.news.length > 40) c.news.length = 40;
  };

  // ---------- Kompetisi ----------
  function roundRobin(ids, legs) {
    const a = ids.slice();
    if (a.length % 2) a.push(null);
    const n = a.length;
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const h = a[i], w = a[n - 1 - i];
        if (h !== null && w !== null) pairs.push(r % 2 ? [w, h] : [h, w]);
      }
      rounds.push(pairs);
      a.splice(1, 0, a.pop());
    }
    if (legs === 2) rounds.slice().forEach((rd) => rounds.push(rd.map(([h, w]) => [w, h])));
    return rounds;
  }

  function koName(n) {
    return n >= 16 ? '16 Besar' : n === 8 ? 'Perempat Final' : n === 4 ? 'Semifinal' : 'Final';
  }

  TJ.createComp = function (c) {
    const tier = TJ.TIERS[c.tierIdx];
    const r = TJ.rng(TJ.hash(tier.id + '|' + c.season + '|' + c.seed));
    const forms = Object.keys(TJ.FORMATIONS[tier.side]);
    const teams = [];
    if (tier.national) {
      teams.push({ id: 0, name: 'Indonesia', short: 'IDN', colors: ['#d50000', '#ffffff'], isUser: true });
      const ctry = shuffle(r, TJ.COUNTRIES).slice(0, tier.teams - 1);
      ctry.forEach((k, i) => {
        const rating = Math.round(tier.ovr[0] + (tier.ovr[1] - tier.ovr[0]) * k[2] + randInt(r, -2, 2));
        teams.push({ id: i + 1, name: k[0], short: k[1], colors: [k[3], k[4]], rating, formation: pick(r, forms) });
      });
    } else {
      teams.push({ id: 0, name: c.team.name, short: shortName(c.team.name), colors: c.team.colors, logo: userLogo(c), isUser: true });
      const names = shuffle(r, TJ.TEAM_POOLS[tier.pool].filter((n) => n !== c.team.name)).slice(0, tier.teams - 1);
      shuffle(r, TJ.TEAM_COLORS); // dulu untuk warna tim; tetap dipanggil agar urutan acak sesudahnya tidak berubah
      names.forEach((nm, i) => {
        const f = names.length > 1 ? i / (names.length - 1) : 0.5;
        const rating = Math.round(tier.ovr[0] + (tier.ovr[1] - tier.ovr[0]) * f + randInt(r, -1, 1));
        teams.push({ id: i + 1, name: nm, short: shortName(nm), colors: ['#ffffff', '#111111'], rating, formation: pick(r, forms) });
      });
      TJ.assignLogos(teams);
    }
    const comp = { tierIdx: c.tierIdx, format: tier.format, teams, fixtures: [], phase: 'league', champion: null, nextFid: 1 };
    const add = (round, stage, h, a, group) =>
      comp.fixtures.push({ id: comp.nextFid++, round, stage, group, h, a, hg: null, ag: null, ph: null, pa: null, played: false });

    if (tier.format === 'league') {
      roundRobin(teams.map((t) => t.id), tier.legs).forEach((rd, i) => rd.forEach(([h, a]) => add(i + 1, 'Pekan ' + (i + 1), h, a)));
    } else if (tier.format === 'cup') {
      comp.phase = 'ko';
      const ids = shuffle(r, teams.map((t) => t.id));
      for (let i = 0; i < ids.length; i += 2) add(1, koName(ids.length), ids[i], ids[i + 1]);
    } else {
      comp.phase = 'group';
      const others = shuffle(r, teams.slice(1).map((t) => t.id));
      const nG = tier.teams / tier.groupSize;
      comp.groups = [];
      for (let g = 0; g < nG; g++) comp.groups.push([]);
      comp.groups[0].push(0);
      let gi = 1 % nG;
      others.forEach((id) => {
        while (comp.groups[gi].length >= tier.groupSize) gi = (gi + 1) % nG;
        comp.groups[gi].push(id);
        gi = (gi + 1) % nG;
      });
      comp.groups.forEach((g, gIdx) =>
        roundRobin(g, 1).forEach((rd, i) => rd.forEach(([h, a]) => add(i + 1, 'Grup ' + 'ABCD'[gIdx], h, a, gIdx)))
      );
    }
    return comp;
  };

  // Logo klub: indeks TJ.LOGOS, -1 = lambang inisial. Tim pengguna memakai pilihannya sendiri.
  const userLogo = (c) => (c.team.logo != null ? c.team.logo : -1);
  // Klub lawan mendapat logo (unik dalam satu kompetisi) dan warna kostum dari logo itu.
  TJ.assignLogos = function (teams) {
    const n = TJ.LOGOS.length;
    const taken = new Set(teams.filter((t) => t.isUser && t.logo >= 0).map((t) => t.logo));
    // Klub yang punya logo khusus (TJ.TEAM_LOGO) memilih lebih dulu
    const others = teams.filter((t) => !t.isUser);
    const fixed = (t) => TJ.TEAM_LOGO[t.name] != null;
    others.filter(fixed).concat(others.filter((t) => !fixed(t))).forEach((t) => {
      let l = fixed(t) ? TJ.TEAM_LOGO[t.name] : TJ.hash(t.name) % n;
      if (taken.size < n) while (taken.has(l)) l = (l + 7) % n;
      taken.add(l);
      t.logo = l;
      t.colors = [TJ.LOGOS[l][1], TJ.LOGOS[l][2]];
    });
  };

  function shortName(n) {
    const w = n.replace(/[^A-Za-z0-9 ]/g, '').split(' ').filter(Boolean);
    if (/^(RT|RW|Kelas|SMPN|SMAN|SMK|SMP|SMA|MAN|MTsN)$/.test(w[0]) && w[1]) return (w[0].slice(0, 3) + w[1]).toUpperCase().slice(0, 5);
    if (w.length === 1) return w[0].slice(0, 3).toUpperCase();
    return w.slice(0, 3).map((x) => x[0]).join('').toUpperCase();
  }
  TJ.shortName = shortName;

  TJ.teamById = (comp, id) => comp.teams.find((t) => t.id === id);

  TJ.nextUserFixture = function (comp) {
    return comp.fixtures.filter((f) => !f.played && (f.h === 0 || f.a === 0)).sort((a, b) => a.round - b.round)[0] || null;
  };

  TJ.standings = function (comp, ids) {
    const rows = new Map();
    ids.forEach((id) => rows.set(id, { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
    comp.fixtures.forEach((f) => {
      if (!f.played || !rows.has(f.h) || !rows.has(f.a)) return;
      if (comp.format === 'groups' && f.group == null) return;
      const H = rows.get(f.h), A = rows.get(f.a);
      H.p++; A.p++;
      H.gf += f.hg; H.ga += f.ag; A.gf += f.ag; A.ga += f.hg;
      if (f.hg > f.ag) { H.w++; A.l++; H.pts += 3; }
      else if (f.hg < f.ag) { A.w++; H.l++; A.pts += 3; }
      else { H.d++; A.d++; H.pts++; A.pts++; }
    });
    return [...rows.values()].sort(
      (a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.id - b.id
    );
  };

  function koWinner(f) {
    if (f.hg !== f.ag) return f.hg > f.ag ? f.h : f.a;
    return f.ph > f.pa ? f.h : f.a;
  }
  TJ.koWinner = koWinner;

  // Simulasi cepat berbasis rating
  function poisson(r, lam) {
    const L = Math.exp(-lam);
    let k = 0, p = 1;
    do { k++; p *= r(); } while (p > L);
    return k - 1;
  }
  TJ.quickScore = function (r, ra, rb, side) {
    const base = side === 5 ? 1.9 : side === 7 ? 1.6 : 1.35;
    const la = clamp(base * Math.exp((ra - rb) / 13), 0.15, 5);
    const lb = clamp(base * Math.exp((rb - ra) / 13), 0.15, 5);
    return [poisson(r, la), poisson(r, lb)];
  };
  TJ.quickPens = function (r) {
    let a = 0, b = 0;
    for (let i = 0; i < 5; i++) { if (r() < 0.75) a++; if (r() < 0.75) b++; }
    while (a === b) { if (r() < 0.75) a++; if (r() < 0.75) b++; }
    return [a, b];
  };

  function teamRatingInComp(c, id) {
    return id === 0 ? TJ.userRating(c) : TJ.teamById(c.comp, id).rating;
  }

  TJ.simFixture = function (c, f, r) {
    const side = TJ.TIERS[c.tierIdx].side;
    const [hg, ag] = TJ.quickScore(r, teamRatingInComp(c, f.h), teamRatingInComp(c, f.a), side);
    f.hg = hg; f.ag = ag; f.played = true;
    if (f.group == null && f.stage !== undefined && c.comp.format !== 'league' && hg === ag) {
      [f.ph, f.pa] = TJ.quickPens(r);
    }
  };

  TJ.isKnockout = function (comp, f) {
    return comp.format !== 'league' && f.group == null;
  };

  // Setelah hasil laga user dicatat: simulasikan laga lain di ronde sama, majukan fase.
  TJ.advanceComp = function (c) {
    const comp = c.comp;
    const r = TJ.rng(TJ.hash('adv|' + c.season + '|' + comp.fixtures.filter((f) => f.played).length + '|' + c.seed));
    const minRound = Math.min(...comp.fixtures.filter((f) => !f.played).map((f) => f.round));
    comp.fixtures.filter((f) => !f.played && f.round === minRound && f.h !== 0 && f.a !== 0).forEach((f) => TJ.simFixture(c, f, r));
    progressPhase(c, r);
    // Jika user sudah tersingkir di fase gugur, simulasikan sisanya sampai selesai
    let guard = 0;
    while (comp.phase !== 'done' && !TJ.nextUserFixture(comp) && guard++ < 20) {
      comp.fixtures.filter((f) => !f.played).forEach((f) => TJ.simFixture(c, f, r));
      progressPhase(c, r);
    }
  };

  function progressPhase(c, r) {
    const comp = c.comp;
    if (comp.fixtures.some((f) => !f.played)) return;
    if (comp.phase === 'league') { comp.phase = 'done'; return; }
    const lastRound = Math.max(...comp.fixtures.map((f) => f.round));
    let qualifiers;
    if (comp.phase === 'group') {
      const tops = comp.groups.map((g) => TJ.standings(comp, g).slice(0, 2).map((s) => s.id));
      if (tops.length === 2) qualifiers = [tops[0][0], tops[1][1], tops[1][0], tops[0][1]];
      else qualifiers = [tops[0][0], tops[1][1], tops[2][0], tops[3][1], tops[1][0], tops[0][1], tops[3][0], tops[2][1]];
      comp.phase = 'ko';
    } else {
      qualifiers = comp.fixtures.filter((f) => f.round === lastRound).map(koWinner);
    }
    if (qualifiers.length === 1) { comp.phase = 'done'; comp.champion = qualifiers[0]; return; }
    for (let i = 0; i < qualifiers.length; i += 2) {
      comp.fixtures.push({ id: comp.nextFid++, round: lastRound + 1, stage: koName(qualifiers.length), h: qualifiers[i], a: qualifiers[i + 1], hg: null, ag: null, ph: null, pa: null, played: false });
    }
  }

  // ---------- Hasil laga user ----------
  // res: {hg, ag, ph, pa, scorers:[pid...]}
  TJ.recordUserResult = function (c, f, res) {
    const tier = TJ.TIERS[c.tierIdx];
    f.hg = res.hg; f.ag = res.ag; f.ph = res.ph; f.pa = res.pa; f.played = true;
    TJ.markLineupBaseline(c);
    c.squad.forEach((p) => { delete p.fresh; });
    const userHome = f.h === 0;
    const us = userHome ? res.hg : res.ag, them = userHome ? res.ag : res.hg;
    let won = us > them, draw = us === them;
    if (draw && res.ph != null) { won = userHome ? res.ph > res.pa : res.pa > res.ph; draw = false; }
    const mid = TJ.value((tier.ovr[0] + tier.ovr[1]) / 2);
    const prize = Math.round((won ? 0.35 : draw ? 0.12 : 0.05) * mid / 1000) * 1000;
    c.money += prize;
    const map = new Map(c.squad.map((p) => [p.id, p]));
    c.lineup.forEach((id) => { const p = map.get(id); if (p) p.apps++; });
    (res.scorers || []).forEach((id) => { const p = map.get(id); if (p) p.goals++; });
    const growth = TJ.applyTraining(c);
    TJ.advanceComp(c);
    TJ.refreshMarket(c);
    const opp = TJ.teamById(c.comp, userHome ? f.a : f.h);
    TJ.addNews(c, (won ? 'Menang' : draw ? 'Imbang' : 'Kalah') + ' ' + us + '–' + them + ' lawan ' + opp.name +
      (res.ph != null ? ' (pen ' + (userHome ? res.ph + '-' + res.pa : res.pa + '-' + res.ph) + ')' : '') + '. Hadiah ' + TJ.money(prize) + '.');
    growth.forEach((g) => TJ.addNews(c, g));
    return { won, draw, prize, growth, us, them, opp };
  };

  // ---------- Latihan ----------
  TJ.applyTraining = function (c) {
    const r = TJ.rng(TJ.hash('train|' + c.season + '|' + c.news.length + '|' + c.seed + '|' + c.money));
    const focus = { tendangan: 'tnd', akurasi: 'akr', kontrol: 'ktr', kiper: 'kpr' }[c.training];
    const starters = new Set(c.lineup);
    const notes = [];
    c.squad.forEach((p) => {
      const before = TJ.ovr(p);
      if (before >= p.pot) return;
      const room = clamp((p.pot - before) / 15, 0.15, 1);
      const play = starters.has(p.id) ? 1.25 : 0.8;
      const keys = p.pos === 'KIP' ? ['kpr', 'ktr', 'akr'] : ['tnd', 'akr', 'ktr'];
      const gains = [];
      keys.forEach((k) => {
        let prob = (focus ? (k === focus ? 0.9 : 0.2) : 0.45) * room * play;
        let n = 0;
        while (prob > 0 && r() < prob && n < 2) { n++; prob -= 0.5; }
        if (n) { p[k] = clamp(p[k] + n, 1, 99); gains.push(k.toUpperCase() + ' +' + n); }
      });
      const after = TJ.ovr(p);
      if (after > before && after % 5 === 0) notes.push(p.name + ' berkembang, OVR kini ' + after + '.');
    });
    return notes.slice(0, 3);
  };

  // ---------- Bursa transfer ----------
  TJ.priceOf = (p) => Math.round(TJ.value(TJ.ovr(p)) * (1 + Math.max(0, p.pot - TJ.ovr(p)) / 60) / 1000) * 1000;
  TJ.sellPrice = (p) => Math.round(TJ.priceOf(p) * 0.7 / 1000) * 1000;
  TJ.MAX_SQUAD = 22;

  TJ.refreshMarket = function (c) {
    const tier = TJ.TIERS[c.tierIdx];
    const r = TJ.rng(TJ.hash('mkt|' + c.season + '|' + c.news.length + '|' + c.seed + '|' + c.money));
    const style = tier.foreign ? (r() < 0.5 ? 'foreign' : 'normal') : tier.id === 'tetangga' || tier.id === 'rt' || tier.id === 'sd' ? 'kid' : 'normal';
    const out = [];
    const poss = ['KIP', 'BEK', 'BEK', 'GEL', 'GEL', 'GEL', 'PEN', 'PEN'];
    for (let i = 0; i < 8; i++) {
      const target = randInt(r, tier.ovr[0] - 4, tier.ovr[1] + 3);
      const potAdd = c.tierIdx < 4 ? randInt(r, 5, 35) : randInt(r, 0, 18);
      const p = TJ.genPlayer(r, poss[i], target, { style: tier.foreign && r() < 0.5 ? 'foreign' : style, potAdd });
      out.push(p);
    }
    c.market = out;
    TJ.ensureFaces(c);
    c.marketSeen = false;
    c.nextPid = Math.max(c.nextPid || 0, ...out.map((p) => p.id + 1));
  };

  TJ.buyPlayer = function (c, pid) {
    const i = c.market.findIndex((p) => p.id === pid);
    if (i < 0) return 'Pemain tidak ditemukan.';
    const p = c.market[i];
    const price = TJ.priceOf(p);
    if (c.squad.length >= TJ.MAX_SQUAD) return 'Skuad penuh (maks ' + TJ.MAX_SQUAD + ').';
    if (c.money < price) return 'Uang tidak cukup.';
    c.money -= price;
    c.market.splice(i, 1);
    p.num = freeNumber(c);
    p.fresh = true;
    c.squad.push(p);
    TJ.addNews(c, p.name + ' (' + TJ.POS_LABEL[p.pos] + ', OVR ' + TJ.ovr(p) + ') resmi bergabung. Biaya ' + TJ.money(price) + '.');
    return null;
  };

  TJ.sellPlayer = function (c, pid) {
    const side = TJ.TIERS[c.tierIdx].side;
    if (c.squad.length <= side + 1) return 'Skuad terlalu sedikit untuk menjual.';
    const i = c.squad.findIndex((p) => p.id === pid);
    if (i < 0) return 'Pemain tidak ditemukan.';
    const p = c.squad[i];
    if (p.pos === 'KIP' && c.squad.filter((x) => x.pos === 'KIP').length <= 1) return 'Kamu butuh minimal 1 kiper.';
    const price = TJ.sellPrice(p);
    c.money += price;
    c.squad.splice(i, 1);
    c.lineup = c.lineup.filter((id) => id !== pid);
    TJ.validateLineup(c);
    TJ.addNews(c, p.name + ' dijual seharga ' + TJ.money(price) + '.');
    return null;
  };

  function freeNumber(c) {
    const used = new Set(c.squad.map((p) => p.num));
    for (let n = 2; n < 99; n++) if (!used.has(n)) return n;
    return 99;
  }

  // ---------- Akhir musim ----------
  TJ.seasonOutcome = function (c) {
    const comp = c.comp;
    const tier = TJ.TIERS[c.tierIdx];
    if (tier.format === 'league') {
      const table = TJ.standings(comp, comp.teams.map((t) => t.id));
      const pos = table.findIndex((s) => s.id === 0) + 1;
      return { promoted: pos <= tier.promote, champion: pos === 1, pos, text: 'Peringkat ' + pos + ' dari ' + table.length };
    }
    const champ = comp.champion === 0;
    // cari babak terjauh
    const userKO = comp.fixtures.filter((f) => f.group == null && (f.h === 0 || f.a === 0));
    const last = userKO[userKO.length - 1];
    const finalist = !!last && last.stage === 'Final';
    let text;
    if (champ) text = 'JUARA!';
    else if (!userKO.length) text = 'Tersingkir di fase grup';
    else if (finalist) text = 'Runner-up (kalah di Final)';
    else text = 'Tersingkir di ' + last.stage;
    // Finalis turnamen ikut naik kasta, kecuali Piala Dunia (harus juara)
    const promoted = champ || (finalist && !tier.national);
    return { promoted, champion: champ, pos: champ ? 1 : finalist ? 2 : null, text };
  };

  TJ.endSeason = function (c) {
    const tier = TJ.TIERS[c.tierIdx];
    const out = TJ.seasonOutcome(c);
    const r = TJ.rng(TJ.hash('end|' + c.season + '|' + c.seed));
    c.history.push({ season: c.season, tier: tier.name, text: out.text, champion: out.champion });
    const mid = TJ.value((tier.ovr[0] + tier.ovr[1]) / 2);
    let bonus = out.champion ? mid * 2 : out.promoted ? mid : Math.round(mid * 0.4);
    const result = { ...out, tierName: tier.name, recruits: [], finalWin: false };
    if (out.promoted && c.tierIdx === TJ.TIERS.length - 1) {
      result.finalWin = true;
      c.finished = true;
    } else if (out.promoted) {
      c.tierIdx++;
      const nt = TJ.TIERS[c.tierIdx];
      bonus += TJ.value((nt.ovr[0] + nt.ovr[1]) / 2);
      // Pemain baru dari lingkungan baru
      const style = nt.id === 'sd' ? 'kid' : 'normal';
      const nRec = nt.side > tier.side ? nt.side - tier.side + 2 : 2;
      for (let i = 0; i < nRec; i++) {
        if (c.squad.length >= TJ.MAX_SQUAD) break;
        const pos = ['BEK', 'GEL', 'PEN', 'GEL', 'BEK', 'PEN', 'KIP', 'GEL'][i % 8];
        const p = TJ.genPlayer(r, pos, nt.ovr[0] - 1 + randInt(r, 0, 3), { style, potAdd: randInt(r, 8, 25) });
        p.num = freeNumber(c);
        p.fresh = true;
        c.squad.push(p);
        result.recruits.push(p);
      }
      TJ.ensureFaces(c);
    }
    c.money += bonus;
    result.bonus = bonus;
    c.season++;
    TJ.validateLineup(c);
    c.lineup = TJ.autoLineup(c.squad, TJ.TIERS[c.tierIdx].side, c.formation);
    TJ.markLineupBaseline(c);
    if (!c.finished) {
      c.comp = TJ.createComp(c);
      TJ.refreshMarket(c);
      const nt = TJ.TIERS[c.tierIdx];
      TJ.addNews(c, out.promoted ? 'Naik kasta. Musim ' + c.season + ' bermain di ' + nt.name + '.' : 'Musim ' + c.season + ': kembali bertanding di ' + nt.name + '.');
    }
    return result;
  };

  TJ.restartWorldCup = function (c) {
    c.finished = false;
    c.season++;
    c.comp = TJ.createComp(c);
    TJ.refreshMarket(c);
  };

  // ---------- Perubahan susunan ----------
  TJ.POS_ORDER = { KIP: 0, BEK: 1, GEL: 2, PEN: 3 };

  TJ.markLineupBaseline = function (c) {
    c.lastLineup = (c.lineup || []).slice();
    c.lastFormation = c.formation;
  };

  // Bandingkan susunan sekarang dengan susunan di laga terakhir
  TJ.lineupChanges = function (c) {
    const none = { ins: new Set(), outs: new Set(), moved: new Set(), formation: false, count: 0 };
    const last = c.lastLineup;
    if (!last || last.length !== c.lineup.length) return none;
    const side = c.lineup.length;
    const lastSet = new Set(last), curSet = new Set(c.lineup);
    const ins = new Set(c.lineup.filter((id) => !lastSet.has(id)));
    const outs = new Set(last.filter((id) => !curSet.has(id) && c.squad.some((p) => p.id === id)));
    const formation = (c.lastFormation || c.formation) !== c.formation;
    const moved = new Set();
    const now = TJ.formationSlots(side, c.formation);
    const before = TJ.formationSlots(side, c.lastFormation || c.formation);
    c.lineup.forEach((id, i) => {
      const j = last.indexOf(id);
      if (j < 0) return;
      if (formation ? before[j].role !== now[i].role : j !== i) moved.add(id);
    });
    return { ins, outs, moved, formation, count: ins.size + moved.size + (formation ? 1 : 0) };
  };

  TJ.canRevertLineup = function (c) {
    const last = c.lastLineup;
    if (!last || last.length !== c.lineup.length) return false;
    const ids = new Set(c.squad.map((p) => p.id));
    return last.every((id) => ids.has(id));
  };

  TJ.revertLineup = function (c) {
    if (!TJ.canRevertLineup(c)) return false;
    c.lineup = c.lastLineup.slice();
    if (c.lastFormation && TJ.FORMATIONS[c.lineup.length][c.lastFormation]) c.formation = c.lastFormation;
    return true;
  };

  // Tukar dua pemain (inti <-> inti, atau cadangan <-> inti). Hasil: deskripsi perubahan.
  TJ.swapLineup = function (c, a, b) {
    const ia = c.lineup.indexOf(a), ib = c.lineup.indexOf(b);
    if (ia >= 0 && ib >= 0) { c.lineup[ia] = b; c.lineup[ib] = a; return { type: 'swap', a, b }; }
    if (ia >= 0) { c.lineup[ia] = b; return { type: 'sub', inId: b, outId: a }; }
    if (ib >= 0) { c.lineup[ib] = a; return { type: 'sub', inId: a, outId: b }; }
    return null;
  };

  // Kekuatan tim jika susunan diganti (untuk pratinjau)
  TJ.ratingWith = function (c, lineup, formation) {
    const map = new Map(c.squad.map((p) => [p.id, p]));
    return TJ.teamRatingFromPlayers(lineup.map((id) => map.get(id)), lineup.length, formation || c.formation);
  };

  // Warna kartu pemain relatif terhadap level kompetisi
  TJ.cardTier = function (ovr, tierIdx) {
    const t = TJ.TIERS[tierIdx];
    const rel = (ovr - t.ovr[0]) / (t.ovr[1] - t.ovr[0]);
    return rel >= 1.05 ? 'elite' : rel >= 0.6 ? 'gold' : rel >= 0.2 ? 'silver' : 'bronze';
  };

  // ---------- Simpan / muat ----------
  // Tiga slot karier. Slot pertama memakai kunci lama agar simpanan sebelumnya tetap terbaca.
  const KEY = 'tanggaJuara.save.v1';
  TJ.SAVE_SLOTS = 3;
  const slotKey = (slot) => (slot ? KEY + '.' + (slot + 1) : KEY);
  TJ.save = function (c) {
    c.nextPid = Math.max(c.nextPid || 1, nextPid);
    if (c.slot == null) c.slot = 0;
    c.savedAt = Date.now();
    try { localStorage.setItem(slotKey(c.slot), JSON.stringify(c)); return true; } catch (e) { return false; }
  };
  // Baca isi slot tanpa mengubah penghitung id pemain (untuk ringkasan di menu utama)
  TJ.peekSave = function (slot) {
    try {
      const s = localStorage.getItem(slotKey(slot));
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  };
  TJ.load = function (slot) {
    slot = slot || 0;
    const c = TJ.peekSave(slot);
    if (!c) return null;
    try {
      c.slot = slot;
      if (!c.lastLineup) TJ.markLineupBaseline(c);
      TJ.ensureFaces(c);
      // Simpanan sebelum ada logo klub
      const ct = c.comp && c.comp.teams;
      if (ct && !TJ.TIERS[c.tierIdx].national && ct.some((t) => !t.isUser && t.logo == null)) TJ.assignLogos(ct);
      if (ct && ct[0] && ct[0].isUser && !TJ.TIERS[c.tierIdx].national) ct[0].logo = userLogo(c);
      nextPid = 1;
      TJ.setNextPid(Math.max(c.nextPid || 1, ...c.squad.map((p) => p.id + 1), ...(c.market || []).map((p) => p.id + 1)));
      return c;
    } catch (e) { return null; }
  };
  TJ.hasSave = function (slot) {
    if (slot == null) return TJ.listSaves().some(Boolean);
    try { return !!localStorage.getItem(slotKey(slot)); } catch (e) { return false; }
  };
  TJ.listSaves = function () {
    return Array.from({ length: TJ.SAVE_SLOTS }, (_, i) => TJ.peekSave(i));
  };
  TJ.freeSlot = function () {
    const i = TJ.listSaves().findIndex((s) => !s);
    return i < 0 ? null : i;
  };
  TJ.deleteSave = function (slot) {
    try { localStorage.removeItem(slotKey(slot || 0)); } catch (e) { /* abaikan */ }
  };
})();
