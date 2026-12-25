// 실제 선수를 게임의 선수로: 2026시즌 기록에서 능력을 셈하고, 새로 생기는 선수에게 은퇴 선수와 외국인 선수의 이름을 붙임
{
  const { clamp, sum, lo } = G, YR = 2026;
  // --- 이름 풀 ---
  const RET = {}; for (const pos in G.RET) { RET[pos] = []; for (const t in G.RET[pos]) for (const w of G.RET[pos][t].split(' ').filter(Boolean)) { const [nm, tr] = w.split(':'); RET[pos].push({ nm, tr: tr || '', t: +t }); G.REALN.add(nm); } }
  const pool = (s, aq) => s.split('\n').map(l => { const [nm, pos, h, y, t, tr] = l.split(' '); return { nm: nm.replace(/_/g, ' '), pos, h, by: 1900 + +y + (+y < 30 ? 100 : 0), t: +t, tr: (h === 'L' ? 'L' : h === 'S' ? 'S' : '') + (tr || ''), aq }; });
  const FOR = pool(G.FOR, 0), ASI = pool(G.ASI, 1), CH = [0, 0, 1.1, 1, .3, .05, .025], FQ = [0, 0, 7.5, 9.5, 11.5, 14, 17];
  for (const x of G.ROS.concat([G.ROSFA]).flat()) for (const l of x.split('\n')) G.REALN.add(l.split(' ')[1]); for (const s of G.ROSNEW) for (const x of s.split(',')) G.REALN.add(x.split(' ')[0]);
  const NEAR = { SP: ['RP'], RP: ['SP'], DH: ['1B', 'LF'], '1B': ['LF', '3B'], LF: ['RF', 'CF'], RF: ['LF', 'CF'], CF: ['RF', 'LF'], SS: ['2B', '3B'], '2B': ['SS', '3B'], '3B': ['2B', '1B'], C: ['1B'] };
  G.pickWho = (L, r, o) => {
    const used = L.names || (L.names = new Set());
    if (o.fo) {
      const c = (o.aq ? ASI : FOR).filter(x => !used.has(x.nm)), a = x => { const n = L.yr - x.by; return n > (o.aq ? 40 : 39) ? 27 + (x.by * 7 + x.nm.length) % 8 : n; };
      if (c.length) { const x = c[r.w(c.map(x => CH[x.t]))]; used.add(x.nm); return { nm: x.nm, pos: x.pos, age: a(x), q: FQ[x.t] - (o.aq ? 4 : 1.5) + r.n(0, 2), tr: x.tr }; }
    }
    // 재능이 큰 신인일수록 큰 이름. 자리가 맞는 이름이 다 쓰였으면 가까운 자리, 그래도 없으면 은퇴한 이름을 다시 씀
    const q = o.q ?? 0, w = q > 6.5 ? 5 : q > 3.5 ? 4 : q > -1 ? 3 : 2; const find = ks => { let best = null, b = 9; for (const k of ks) for (const x of r.shuffle((RET[k] || []).slice())) { if (used.has(x.nm)) continue; const d = x.t > w ? (x.t - w) * 1.6 : w - x.t; if (d < b) { b = d; best = x; } } return b < 9 ? best : null; };
    const x = find([o.pos]) || find(NEAR[o.pos] || []) || find(Object.keys(RET)); if (x) { used.add(x.nm); return { nm: x.nm, tr: x.tr }; } return { nm: G.krName(r, used) };
  };
  const TR = { p: ['pow'], c: ['con', 'avk'], e: ['eye'], s: ['spd', 'stl'], d: ['rng', 'hnd'], f: ['stf'], k: ['ctl'], m: ['mov'], t: ['sta'] };
  // 이름에 붙은 색깔대로 능력을 기울임. 모두 더한 값은 거의 그대로
  G.color = (p, tr) => {
    const P = G.isP(p); for (const ch of tr) { if (ch === 'L') { if (P) p.t = p.b = 'L'; else { p.b = 'L'; if (['C', '2B', '3B', 'SS'].includes(p.pos)) p.t = 'R'; } } else if (ch === 'S') p.b = 'S'; else if (ch === 'u' || ch === 'h') p.sm = { ...(p.sm || {}), aa: Math.round((ch === 'u' ? -14 : 9) - G.sty(p).aa) }; }
    if (!/[LS]/.test(tr) && !P && p.t === 'L') p.t = 'R'; if (!/L/.test(tr)) { if (P) p.t = p.b = 'R'; else if (!/S/.test(tr)) p.b = 'R'; }
    const v = {}; let n = 0; for (const ch of tr) if (TR[ch]) for (const k of TR[ch]) if (k in p.r) { v[k] = (v[k] || 0) + (k === 'spd' || k === 'stl' || k === 'sta' ? 7 : 5.5); if (!['spd', 'stl', 'sta', 'rng', 'hnd'].includes(k)) n += 5.5; }
    const core = P ? ['stf', 'mov', 'ctl'] : ['con', 'pow', 'eye', 'avk']; for (const k of core) v[k] = (v[k] || 0) - n / core.length * .7; for (const k in v) { p.p[k] = clamp(p.p[k] + v[k], 20, 80); p.r[k] = clamp(p.r[k] + v[k], 20, 80); }
    if (P) { p.vel = Math.round(clamp(144 + (p.r.stf - 50) * .24 - (G.sty(p).aa < 0 ? 9 : G.sty(p).aa < 18 ? 3 : 0) + (p.pos === 'RP' ? 1.5 : 0), 126, 161)); p.pt.ff = Math.round(clamp(p.pt.ff + (v.stf || 0), 25, 80)); }
  };

  // --- 기록을 능력으로 ---
  // 2026시즌 KBO의 평균(위 명단의 기록을 모두 더해 셈함)
  const num = s => +s, ip = s => { const [a, b] = s.split('.'); return +a + (+b || 0) / 3; };
  const parse = (l, P) => { const w = l.split(' '), o = { no: +w[0], nm: w[1].replace(/_/g, ' '), pos: w[2] === 'CL' ? 'RP' : w[2], cl: w[2] === 'CL', h: w[3], by: 1900 + +w[4] + (+w[4] < 30 ? 100 : 0), add: 0, d: 0 }; let i = 5; if (w[5] === '-') i = 6; else { const n = w.slice(5, P ? 10 : 12); o.x = P ? { era: +n[0], wh: +n[1], ip: ip(n[2]), k: +n[3], bb: +n[4] } : { avg: +n[0], obp: +n[1], slg: +n[2], pa: +n[3], hr: +n[4], bb: +n[5], k: +n[6] }; i = P ? 10 : 12; }
    for (const f of w.slice(i)) { if (/^[+-]\d+$/.test(f)) o.add = +f; else if (/^b\d+$/.test(f)) o.sb = +f.slice(1); else if (/^d+$/.test(f)) o.d = f.length; else if (/^v\d+$/.test(f)) o.v = +f.slice(1); else if (f[0] === '$') { const [s, y] = f.slice(1).split('/'); o.sal = +s; o.y = +y; } else o[{ '*': 'star', f: 'fo', a: 'aq', e: 'est', m: 'mil', s: 'side', u: 'und' }[f]] = 1; } if (o.aq) o.fo = 1; return o; };
  const BR = x => { const ab = Math.max(1, x.pa * (.988 - x.obp) / Math.max(.05, 1 - x.avg)), h = x.avg * ab, c = Math.max(1, ab - x.k); return { n: x.pa, ab, bb: x.bb / x.pa, k: x.k / Math.max(1, x.pa - x.bb), hr: x.hr / c, ba: clamp((h - x.hr) / Math.max(1, c - x.hr), .1, .6), gap: clamp((x.slg * ab - h - 3 * x.hr) / Math.max(1, h - x.hr), 0, .7), c, bip: c - x.hr }; };
  const PR = x => { const bf = x.ip * 3 + x.wh * x.ip; return { n: bf, bb: x.bb / bf, k: x.k / Math.max(1, bf - x.bb) }; };
  const ALL = G.ROS.map(t => [t[0].split('\n').map(l => parse(l, 1)), t[1].split('\n').map(l => parse(l, 0))]);
  const LG = (() => { const b = ALL.flatMap(t => t[1]).filter(o => o.x && !o.est && o.x.pa > 0).map(o => BR(o.x)), m = (a, k, w) => sum(a, x => x[k] * x[w]) / sum(a, x => x[w]), p = ALL.flatMap(t => t[0]).filter(o => o.x && !o.est).map(o => PR(o.x)); const q = ALL.flatMap(t => t[0]).filter(o => o.x && !o.est); return { bb: m(b, 'bb', 'n'), k: m(b, 'k', 'n'), hr: m(b, 'hr', 'c'), ba: m(b, 'ba', 'bip'), gap: m(b, 'gap', 'ab'), pbb: m(p, 'bb', 'n'), pk: m(p, 'k', 'n'), era: sum(q, o => o.x.era * o.x.ip) / sum(q, o => o.x.ip) }; })(); G.LG26 = LG;
  const cap = v => v > 68 ? 68 + (v - 68) * .6 : v < 30 ? 30 - (30 - v) * .5 : v;
  // raw 능력을 기록이 적은 만큼 보통 후보 선수(m) 쪽으로 당김
  const reg = (raw, n, k, m) => cap(m + (raw - m) * n / (n + k));
  const POSP = { C: 9, SS: 2, '2B': 1, CF: 1, '3B': 0, LF: 0, RF: 0, '1B': 0, DH: 0 };
  G.realOne = (L, r, o, P) => {
    const age = L.yr - o.by, p = G.mkPlayer(L, r, { nm: o.nm, pos: o.pos, age: 27, fo: o.fo, aq: o.aq, q: 0, sd: 3 }); L.names.add(o.nm); p.age = age; p.re = 1; p.org = ''; const y = clamp(27 - age, 0, 9), old = age >= 35 && !o.fo ? Math.min(3, (age - 34) * .5) : 0;
    if (P) {
      p.t = o.h; p.b = o.h === 'L' ? 'L' : 'R'; const q = o.x && o.x.ip ? PR(o.x) : { n: 0, bb: 0, k: 0 }, rp = o.pos === 'RP', m = 41 + Math.min(6, q.n / 45), C = G.CO; const rk = q.n ? 50 + (lo(clamp(q.k, .04, .5)) - lo(LG.pk)) * 10 / C.stf - (rp ? 5 : 0) : m, rb = q.n ? 50 - (lo(clamp(q.bb, .02, .3)) - lo(LG.pbb)) * 10 / C.ctl - (rp ? 1 : 0) : m;
      p.r.stf = reg(rk, q.n, 90, m) + o.add - old; p.r.ctl = reg(rb, q.n, 160, m) + o.add - old * .4;
      // 공 움직임은 삼진과 볼넷으로 설명되지 않는 평균자책점에서 거꾸로 찾음
      const ex = mv => G.pitRA({ ...p.r, mov: mv }, G.BASE0, rp), ra = q.n ? LG.era * 1.08 + (clamp(o.x.era, 1, 11) - LG.era) * 1.08 * q.n / (q.n + 420) : 5.6, tg = ra * .7 + ex(m) * .3; let a = 28, b = 72; for (let i = 0; i < 14; i++) { const c = (a + b) / 2; if (ex(c) > tg) a = c; else b = c; } p.r.mov = clamp((a + b) / 2, m - 13, m + 19) + o.add * .6;
      p.r.sta = rp ? clamp(r.n(31, 5) + (q.n > 230 ? 5 : 0), 20, 52) : clamp(o.x ? 50 + Math.min(18, o.x.ip * .1) + r.n(0, 2.5) : r.n(50, 4), 40, 78);
      const aa = o.und ? -14 : o.side ? 9 : 0; if (o.side || o.und) p.sm = { aa: Math.round(aa - G.sty(p).aa) }; else if (G.sty(p).aa < 24) p.sm = { aa: Math.round(40 + r.n(0, 6) - G.sty(p).aa) };
      p.vel = Math.round(o.v || clamp(144 + (p.r.stf - 48) * .24 + (rp ? 1 : 0) - (o.und ? 10 : o.side ? 3 : 0) - (o.h === 'L' ? 1.5 : 0) - (age > 35 ? 2 : 0) + r.n(0, 1.2), 128, 158)); for (const k in p.pt) p.pt[k] = Math.round(clamp(p.pt[k] + p.r.stf - 50, 22, 80));
    } else {
      p.b = o.h; p.t = o.h === 'L' && ['1B', 'LF', 'CF', 'RF', 'DH'].includes(o.pos) && r.f() < .45 ? 'L' : 'R'; const q = o.x && o.x.pa ? BR(o.x) : { n: 0, ab: 0, c: 0, bip: 0 }, C = G.CO, m = 41 + Math.min(6, q.n / 40), R = (x, l, c) => 50 + (lo(clamp(x, .002, .7)) - lo(l)) * 10 / c;
      p.r.eye = reg(q.n ? R(q.bb, LG.bb, C.eye) : m, q.n, 120, m + 1); p.r.avk = reg(q.n ? 50 - (lo(clamp(q.k, .03, .6)) - lo(LG.k)) * 10 / C.avk : m, q.n, 90, m); p.r.pow = reg(q.n ? R(Math.max(q.hr, .004), LG.hr, C.pow) : m, q.c || 0, 110, m - 1 + (['1B', 'DH', 'LF', 'RF', '3B'].includes(o.pos) ? 2 : -2)); p.r.con = reg(q.n ? R(q.ba, LG.ba, C.con) : m, q.bip || 0, 330, m + 1); p.r.gap = reg(q.n ? 50 + (q.gap - LG.gap) * 130 : m, q.bip || 0, 260, m);
      for (const k of ['eye', 'avk', 'pow', 'con', 'gap']) p.r[k] += o.add - old;
      const sb = o.x && o.x.pa ? Math.sqrt((o.sb || 0) * 550 / Math.max(120, o.x.pa)) : 1; p.r.spd = clamp(p.r.spd * .3 + 27 + sb * 4.6 + POSP[o.pos] * -.5 - Math.max(0, age - 32) * .9 + r.n(0, 2), 22, 79); p.r.stl = clamp(p.r.spd * .5 + 16 + sb * 3.6, 20, 80);
      for (const k of ['rng', 'hnd', 'arm']) p.r[k] = clamp(p.r[k] * .5 + (k === 'arm' ? 25 : 24) + o.d * (k === 'arm' ? 2.5 : 6) + (q.n > 250 ? 1.5 : 0) - Math.max(0, age - 34) * (k === 'rng' ? .8 : .2), 22, 80);
    }
    for (const k in p.r) { p.r[k] = clamp(p.r[k], 20, 80); const phys = k === 'spd' || k === 'stl', up = phys ? .5 : G.gapAt(age) * (o.star ? .78 : .5) + (o.star ? 2 : 0) + r.n(0, 2); p.p[k] = age >= 29 || o.fo ? p.r[k] : clamp(p.r[k] + Math.max(0, up), 20, 80); }
    p.ml = o.fo || o.mil || age >= 28 || age >= 25 && r.f() < .75 || age >= 23 && r.f() < .35 ? 1 : 0; p.sv = o.fo ? r.i(0, 2) : clamp(age - 21 - (y > 5 ? -1 : 0) - (o.x && (o.x.pa > 90 || o.x.ip > 25) ? 0 : 2), 0, 16); if (o.sal && !o.fo && o.y >= 1 && p.sv < 8) p.sv = 8;
    p.rk = o.x && !o.est && (o.x.pa > 60 || o.x.ip > 30) ? 1 : 0; p.cw = Math.max(0, age - 24) * Math.max(0, G.war(p, G.BASE0) * .75); p.fix = o.sal; p.ct = { y: o.fo ? 1 : o.y || (p.sv >= G.YSV ? r.i(1, 4) : 1), s: 1 };
    const f = v => v.toFixed(3).replace(/^0/, ''); if (o.x && !o.est) p.y26 = P ? `${YR}년 실제 기록: 평균자책점 ${o.x.era.toFixed(2)}, ${Math.floor(o.x.ip)}이닝, 삼진 ${o.x.k}개` : `${YR}년 실제 기록: 타율 ${f(o.x.avg)}, 홈런 ${o.x.hr}개, OPS ${f(o.x.obp + o.x.slg)}`; else p.y26 = o.est ? `${YR}년 KBO 기록이 없어 능력은 어림잡았어요` : `${YR}년 1군 기록 없음`;
    return p;
  };
  const put = (L, p, t, no) => { G.addTo(L, p, t.id); if (no && !L.teams[t.id].ros.some(i => i !== p.id && L.P[i].no === no)) p.no = no; };
  G.realTeam = (L, r, t) => {
    const [P, H] = ALL[t.id]; for (const o of P) put(L, G.realOne(L, r, o, 1), t, o.no); for (const o of H) put(L, G.realOne(L, r, o, 0), t, o.no); { const h = G.ros(L, t).filter(p => p.pos === 'RP'), c = P.find(o => o.cl); if (c) { const x = h.find(p => p.nm === c.nm); if (x) x.cl0 = 1; } }
    G.ROSNEW[t.id].split(',').forEach((s, i) => { const [nm, pos] = s.split(' '), p = G.mkPlayer(L, r, { nm, pos, age: 19, q: [5.5, 1.5, -1][i] + (nm === '하현승' ? 2 : 0), sd: 5 }); L.names.add(nm); p.re = 1; p.org = ''; p.y26 = `2027 신인 드래프트 ${i + 1}번째 지명. 프로 기록이 없어 능력은 어림잡았어요`; if (nm === '하현승') { p.t = p.b = 'L'; } p.ct = { y: 1, s: .3 }; p.ml = 0; put(L, p, t); });
  };
  G.realFA = (L, r) => { [1, 0].forEach((P, i) => { for (const l of G.ROSFA[i].split('\n')) { const p = G.realOne(L, r, parse(l, P), P); p.sv = Math.max(p.sv, 9); p.ct = { y: 0, s: 0 }; L.fa.push(p.id); } }); for (let i = 0; i < 14; i++) { const p = G.mkPlayer(L, r, { pos: r.pick(['SP', 'RP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF']), age: r.i(24, 31), q: -5.5 }); p.sv = clamp(p.age - 22, 0, 12); L.fa.push(p.id); p.ct = { y: 0, s: 0 }; } };
  // 실제 선수의 능력 눈금을 새로 만들어지는 선수의 눈금에 맞춤
  const TG = { con: 54.4, gap: 52.5, pow: 54.3, eye: 53.3, avk: 53.2, stf: 56, mov: 54.3, ctl: 54 };
  G.level = (L) => { for (let n = 0; n < 3; n++) { for (const t of L.teams) G.autoRoster(L, t); L.base = { ...G.BASE0 }; G.rebase(L); delete L.base0; for (const k in TG) { const d = TG[k] - L.base[k]; for (const id in L.P) { const p = L.P[id]; if (p.re && k in p.r) { p.r[k] = clamp(p.r[k] + d, 20, 80); p.p[k] = clamp(p.p[k] + d, 20, 80); } } } } };
  // 연봉: 알려진 큰 계약은 게임 살림에 맞게 줄여서 쓰고, 나머지는 실력과 연차로 셈함
  const dn = s => s > 12 ? 12 + (s - 12) * .5 : s;
  G.realPay = (L, r) => { for (const t of L.teams) { const ps = G.ros(L, t); for (const p of ps) { p.ct.s = p.fix ? dn(p.fix) : Math.max(.3, G.fairPay(L, p) * (p.sv >= G.YSV ? r.n(.9, .12) : 1)); delete p.fix; p.ct.s = +p.ct.s.toFixed(2); } t.bud = Math.round(Math.max(118 + 45 * t.mkt, G.payroll(L, t) + G.invCost(t) + 5 + r.i(5, 12))); } };
}
