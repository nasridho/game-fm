// AI: mencoba banyak arah & kekuatan tendangan lewat simulasi, lalu memilih yang paling menguntungkan.
(function () {
  const TJ = (window.TJ = window.TJ || {});
  const { clamp, gauss } = TJ;

  function outcomeValue(m, s, t, ment) {
    const { W, H } = m;
    const d = s.done;
    const prog = (x) => (t === 0 ? x / W : 1 - x / W);
    const goalX = t === 0 ? W : 0;
    const att = ment === 'menyerang' ? 1.2 : ment === 'bertahan' ? 0.85 : 1;
    const def = ment === 'menyerang' ? 0.85 : ment === 'bertahan' ? 1.2 : 1;
    switch (d.type) {
      case 'goal':
        return d.team === t ? 130 : -220;
      case 'out_side':
        return -14 - (1 - prog(d.x)) * 10 * def;
      case 'out_end':
        if (d.side === t) return s.lastTouch.team === t ? -35 * def : -6;
        return s.lastTouch.team === t ? -10 : 14 * att;
      case 'catch':
        return -12;
      default: {
        const c = m.claimantFromSim(s, d.x, d.y);
        if (c.team === t) {
          let v = 12 + (prog(d.x) - prog(s.x0)) * 90 * att + prog(d.x) * 25 * att;
          let md = Infinity;
          s.obs.forEach((o) => { if (o.team !== t) md = Math.min(md, Math.hypot(o.x - d.x, o.y - d.y)); });
          v += (Math.min(md, 120) / 120) * 10;
          const dg = Math.hypot(d.x - goalX, d.y - H / 2);
          if (dg < 330) v += ((330 - dg) / 330) * 20 * att;
          if (c === s.kicker) v -= 18;
          return v;
        }
        return -22 - (1 - prog(d.x)) * 50 * def;
      }
    }
  }

  function evalCand(m, holder, cand, strike, ment) {
    const maxS = m.maxSpeed(holder);
    const sp = strike ? maxS * 1.45 : maxS * cand.power;
    const s = m.makeSim(holder, cand.angle, sp, cand.power, cand.lob, strike, false);
    s.x0 = m.ball.x;
    m.runSim(s, 1200);
    let v = outcomeValue(m, s, holder.team, ment);
    if (s.gkP != null && !(s.done.type === 'goal' && s.done.team !== holder.team)) v = s.gkP * -12 + (1 - s.gkP) * v;
    return v;
  }

  TJ.AI = {
    choose(m, holder) {
      const { W, H } = m;
      const t = holder.team;
      const team = m.teams[t];
      const skill = team.skill != null ? team.skill : 0.7;
      const ment = team.mentality || 'seimbang';
      const strike = holder.meter >= 5;
      const bx = m.ball.x, by = m.ball.y;
      const goalX = t === 0 ? W : 0;
      const aimAt = (x, y) => Math.atan2(y - by, x - bx);
      const maxS = m.maxSpeed(holder);
      const cands = [];
      [-0.4, -0.22, 0, 0.22, 0.4].forEach((k) => {
        const a = aimAt(goalX, H / 2 + k * m.GH);
        cands.push({ angle: a, power: 1, lob: false }, { angle: a, power: 0.85, lob: false });
        if (!strike) cands.push({ angle: a, power: 0.8, lob: true }, { angle: a, power: 0.95, lob: true });
      });
      if (!strike) {
        const N = 32;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2;
          [0.25, 0.42, 0.6, 0.8, 1].forEach((p) => cands.push({ angle: a, power: p, lob: false }));
          if (i % 2 === 0) [0.5, 0.75, 1].forEach((p) => cands.push({ angle: a, power: p, lob: true }));
        }
        m.teamCards(t).forEach((c) => {
          if (c === holder) return;
          const d = Math.hypot(c.x - bx, c.y - by);
          const p = clamp(((d + 12) * 0.028) / maxS, 0.08, 1);
          cands.push({ angle: aimAt(c.x, c.y), power: p, lob: false });
          if (d > 160) cands.push({ angle: aimAt(c.x, c.y), power: clamp(p * 1.05, 0.3, 1), lob: true });
        });
      }
      cands.forEach((c) => (c.v = evalCand(m, holder, c, strike, ment)));
      cands.sort((a, b) => b.v - a.v);
      // Perhitungkan akurasi penendang: uji variasi arah
      const top = cands.slice(0, 10);
      top.forEach((c) => {
        const sig = m.sigma(holder, c.power, c.lob);
        const a = evalCand(m, holder, { ...c, angle: c.angle + sig }, strike, ment);
        const b = evalCand(m, holder, { ...c, angle: c.angle - sig }, strike, ment);
        c.v2 = c.v * 0.5 + a * 0.25 + b * 0.25 + gauss(m.rng) * (1 - skill) * 18;
      });
      top.sort((a, b) => b.v2 - a.v2);
      return top[0];
    },
  };
})();
