// 리그: 만들기, 선수단 짜기, 일정, 하루 진행, 기록, 돈, 소식
{
  const { clamp, by, sum, josa } = G;
  G.ACT = 28; G.CAP = 42; G.FOMAX = 3; G.YSV = 6;   // 1군 수, 전체 수, 외국인, 구단이 보유하는 햇수
  G.PER = { 30: 5, 60: 10, 120: 20 };                // 한 달로 치는 경기일 수
  G.act = (L, t) => t.act.map(i => L.P[i]);
  G.ros = (L, t) => t.ros.map(i => L.P[i]);
  G.addTo = (L, p, tid) => { G.drop(L, p); p.tid = tid; const t = L.teams[tid]; t.ros.push(p.id); p.lv = 2; let n; const used = new Set(t.ros.map(i => L.P[i].no)); for (let k = 0; k < 200; k++) { n = G.isP(p) ? L.rng.i(11, 69) : L.rng.i(0, 67); if (!used.has(n)) break; } p.no = n; if (p.tr0) p.tr0 = 0; };
  G.drop = (L, p) => { if (p.tid >= 0) { const t = L.teams[p.tid]; t.ros = t.ros.filter(i => i !== p.id); t.act = t.act.filter(i => i !== p.id); } L.fa = L.fa.filter(i => i !== p.id); p.tid = -1; };
  G.val = (L, p) => G.ovr(p, L.base);                 // 지금 실력(진짜 값)
  // 시장 연봉(억)
  G.mkt = (w) => w <= 0 ? .4 + Math.max(-.1, w * .05) : .4 + 1.1 * w + .36 * w * w;
  G.warOf = (L, p, r) => Math.max(-1, G.war(p, L.base, r)) * (p.fo ? 1 : 1);
  G.fairPay = (L, p) => { const w = G.warOf(L, p), m = G.mkt(w); if (p.fo) return Math.max(4, m * .95); if (p.sv < G.YSV) return Math.max(.3, m * (.16 + .13 * p.sv)); return Math.max(.4, m * (p.age > 34 ? .8 : 1)); };
  G.payroll = (L, t) => sum(t.ros, i => L.P[i].ct.y > 0 ? L.P[i].ct.s : 0) + (t.dd || 0);   // dd: 내보낸 선수에게 올해 남은 돈
  G.invCost = (t) => sum(Object.values(t.inv), v => [0, 2, 4, 7, 11, 16][v]);
  G.room = (L, t) => t.bud - G.payroll(L, t) - G.invCost(t) - (G.stCost ? G.stCost(L, t) : 0);

  G.newLeague = (o) => {
    const L = { v: 1, seed: o.seed >>> 0, yr: o.yr || 2027, day: 0, phase: 'season', me: o.me, set: { len: o.len || 60, mode: o.mode || 'gm', open: 0, dh: 1 }, nid: 1, P: {}, fa: [], names: new Set(), base: { ...G.BASE0 }, mail: [], news: [], hist: [], rec: {}, log: [], hof: [], opt: { lu: 1, ros: 1, pit: 1 }, gm: o.gm || '단장' };
    L.rng = new G.Rng(L.seed); const r = L.rng;
    L.teams = G.CLUBS.map((c, id) => ({ id, ...c, ros: [], act: [], w: 0, l: 0, d: 0, rs: 0, ra: 0, l10: [], hw: 0, hl: 0, stk: 0, inv: { sc: 3, dv: 3, md: 3, mk: 3 }, fan: 50 + r.i(-6, 6), trust: 60, cash: 0, bud: 0, plan: 'mid', rot: [], ri: 0, pen: null, ag: +(.75 + r.f() * .6).toFixed(2), ttl: 0, h2h: [0, 0, 0, 0, 0, 0] }));
    for (const t of L.teams) {
      const q = r.n(0, 2.1);
      const slots = [['SP', 5, 3], ['RP', 8, 1.5], ['C', 2, 0], ['1B', 1, 2], ['2B', 1, 2], ['3B', 1, 2], ['SS', 1, 2], ['LF', 1, 2], ['CF', 1, 2], ['RF', 1, 2], ['DH', 1, 1], ['SS', 1, -4], ['2B', 1, -4], ['3B', 1, -3], ['CF', 1, -4], ['LF', 1, -3], ['SP', 3, -5], ['RP', 4, -6], ['C', 1, -6], ['1B', 1, -5], ['RF', 1, -5], ['SS', 1, -7]];
      for (const [pos, n, d] of slots) for (let i = 0; i < n; i++) { const young = d <= -5; const p = G.mkPlayer(L, r, { pos: pos, age: young ? r.i(19, 25) : clamp(Math.round(r.n(27.5, 3.6)), 21, 37), q: q + (young ? 1 : d + 1) }); G.addTo(L, p, t.id); }
      for (const pos of [['SP'], ['SP'], ['1B', 'LF', 'RF']]) { const p = G.mkPlayer(L, r, { pos: r.pick(pos), age: r.i(26, 32), fo: 1, q: 8, sd: 5.5 }); G.addTo(L, p, t.id); }
      for (const p of G.ros(L, t)) { p.sv = p.fo ? r.i(0, 1) : clamp(p.age - r.i(19, 23), 0, 15); p.ct = { y: p.fo ? 1 : p.sv >= G.YSV ? r.i(1, 4) : 1, s: +(G.fairPay(L, p) * (p.sv >= G.YSV ? r.n(1, .18) : 1)).toFixed(2) }; p.ct.s = Math.max(.3, p.ct.s); }
    }
    for (let i = 0; i < 26; i++) { const p = G.mkPlayer(L, r, { pos: r.pick(['SP', 'RP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF']), age: r.i(25, 35), q: -5 }); p.sv = clamp(p.age - 22, 0, 12); L.fa.push(p.id); p.ct = { y: 0, s: 0 }; }
    for (const t of L.teams) { G.autoRoster(L, t); }
    G.rebase(L);
    for (const t of L.teams) { t.bud = Math.round(117 + 48 * t.mkt + r.n(0, 3)); const f = clamp((t.bud - G.invCost(t) - r.i(9, 17)) / G.payroll(L, t), .6, 1.6); for (const p of G.ros(L, t)) p.ct.s = Math.max(.3, +(p.ct.s * f).toFixed(2)); G.setPlan(L, t); G.autoRoster(L, t); }
    if (G.fixL) G.fixL(L); G.newSeason(L, true);
    return L;
  };
  // 그해 1군 주전들의 평균 능력을 기준(50)으로 삼아 기록이 해마다 흔들리지 않게 함
  G.rebase = (L) => {
    const b = {}, w = {}; const add = (k, v, x) => { b[k] = (b[k] || 0) + v * x; w[k] = (w[k] || 0) + x; };
    for (const t of L.teams) {
      const a = G.act(L, t), hit = a.filter(p => !G.isP(p)).sort(by(p => G.war(p, L.base))).slice(0, 12); hit.forEach((p, i) => { for (const k of ['con', 'gap', 'pow', 'eye', 'avk', 'spd']) add(k, p.r[k], i < 9 ? 1 : .35); });
      const sp = a.filter(p => p.pos === 'SP').sort(by(p => G.war(p, L.base))).slice(0, 5), rp = a.filter(p => p.pos === 'RP').slice(0, 8);
      for (const p of sp) for (const k of ['stf', 'mov', 'ctl']) add(k, p.r[k], 1.15); for (const p of rp) for (const k of ['stf', 'mov', 'ctl']) add(k, p.r[k] + (k === 'stf' ? 5 : k === 'ctl' ? 1 : 0), .45);
    }
    for (const k in b) L.base[k] = b[k] / w[k];
    // 능력 눈금이 해마다 부풀지 않게 첫해 평균 쪽으로 조금씩 당김
    if (!L.base0) L.base0 = { ...L.base }; else if (L.hist.length) for (const k in L.base0) { const d = clamp((L.base0[k] - L.base[k]) * .5, -1.5, 1.5); L.base[k] += d; for (const id in L.P) { const p = L.P[id]; if (p.r[k] != null) { p.r[k] = clamp(p.r[k] + d, 20, 80); p.p[k] = clamp(p.p[k] + d, 20, 80); } } }
  };
  G.setPlan = (L, t) => { const rank = L.teams.slice().sort(by(x => G.power(L, x))).indexOf(t), age = sum(G.act(L, t), p => p.age) / Math.max(1, t.act.length); t.plan = rank <= 1 ? 'win' : rank >= 4 && age < 29.5 ? 'build' : 'mid'; };
  G.power = (L, t) => { const a = G.act(L, t); return sum(a.filter(p => !G.isP(p)).map(p => G.war(p, L.base)).sort((x, y) => y - x).slice(0, 10), x => x) + sum(a.filter(G.isP).map(p => G.war(p, L.base)).sort((x, y) => y - x).slice(0, 10), x => x); };

  // --- 1군 짜기: 투수 14(선발 5~6), 야수 14, 자리마다 볼 사람 ---
  G.autoRoster = (L, t) => {
    const ok = G.ros(L, t).filter(p => !(p.inj > 12)), v = p => G.val(L, p) + (p.fo ? 3 : 0) - (p.inj ? 6 : 0) + (p.lock === 1 ? 40 : p.lock === 2 ? -40 : 0);
    const sp = ok.filter(p => p.pos === 'SP').sort(by(v)), rp = ok.filter(p => p.pos === 'RP').sort(by(v)), h = ok.filter(p => !G.isP(p)).sort(by(v)); const pick = [];
    pick.push(...sp.slice(0, 5)); const long = sp.slice(5, 7); pick.push(...rp.concat(long).sort(by(v)).slice(0, 9)); while (pick.length < 14) { const x = sp.concat(rp).find(p => !pick.includes(p)); if (!x) break; pick.push(x); }
    const hs = h.filter(p => p.pos === 'C').slice(0, 2); for (const pos of ['SS', 'CF', '2B', '3B', '1B', 'LF', 'RF']) { const c = h.filter(p => !hs.includes(p)).sort(by(p => G.batRuns(p, L.base) * .5 + G.defAt(p, pos)))[0]; if (c) hs.push(c); }
    if (!hs.some(p => p.pos !== 'SS' && G.defAt(p, 'SS') > 38)) { const c = h.filter(p => !hs.includes(p)).sort(by(p => G.defAt(p, 'SS')))[0]; if (c) hs.push(c); }
    for (const p of h) { if (hs.length >= 14) break; if (!hs.includes(p) && p.pos !== 'C') hs.push(p); } for (const p of h) { if (hs.length >= 14) break; if (!hs.includes(p)) hs.push(p); }
    t.act = pick.concat(hs).map(p => p.id); for (const p of G.ros(L, t)) p.lv = t.act.includes(p.id) ? 1 : 2;
    G.setPit(L, t);
  };
  // 로테이션과 불펜 역할
  G.setPit = (L, t) => {
    const a = G.act(L, t).filter(G.isP), v = p => G.war(p, L.base);
    let rot = a.filter(p => p.pos === 'SP').sort(by(v)).slice(0, 5); if (rot.length < 5) rot = rot.concat(a.filter(p => !rot.includes(p)).sort(by(p => p.r.sta)).slice(0, 5 - rot.length));
    const old = (t.rot || []).filter(i => rot.some(p => p.id === i)); t.rot = old.concat(rot.map(p => p.id).filter(i => !old.includes(i)));
    const rp = a.filter(p => !t.rot.includes(p.id)).sort(by(p => G.pitRA(p.r, L.base, 1) * -1)).map(p => p.id); t.pen = { cl: rp[0], su: rp.slice(1, 4), mid: rp.slice(4) };
  };
  G.penOf = (L, t) => t.act.filter(i => G.isP(L.P[i]) && !t.rot.includes(i));
  // 비는 자리(부상, 이적)가 생겼을 때 손봄. 사람이 직접 짜는 중이면 모자란 자리만 채움
  G.fixTeam = (L, t) => {
    t.act = t.act.filter(i => L.P[i].tid === t.id); const mine = G.hum(L, t.id) && !G.optOf(L, t.id).ros, hurt = t.act.filter(i => L.P[i].inj > 0).length;
    if (!mine) { if (hurt || t.act.length !== G.ACT) G.autoRoster(L, t); }
    else {
      const need = (f, n) => { let c = G.act(L, t).filter(p => f(p) && !p.inj).length; while (c < n) { const x = G.ros(L, t).filter(p => f(p) && p.lv === 2 && !p.inj).sort(by(p => G.val(L, p)))[0]; if (!x) break; const out = G.act(L, t).filter(p => p.inj > 0)[0] || (t.act.length >= G.ACT ? G.act(L, t).filter(p => !f(p)).sort((a, b) => G.val(L, a) - G.val(L, b))[0] : null); if (out) { t.act = t.act.filter(i => i !== out.id); out.lv = 2; } t.act.push(x.id); x.lv = 1; c++; } };
      need(p => G.isP(p), 11); need(p => p.pos === 'C', 1); need(p => !G.isP(p), 11);
    }
    const ps = t.act.filter(i => G.isP(L.P[i]) && !L.P[i].inj); const good = t.rot.length === 5 && t.rot.every(i => ps.includes(i)) && t.pen && ps.includes(t.pen.cl);
    if (!good) { if (mine || G.hum(L, t.id) && !G.optOf(L, t.id).pit) { t.rot = t.rot.filter(i => ps.includes(i)); const c = ps.filter(i => !t.rot.includes(i)).map(i => L.P[i]).sort(by(p => p.r.sta + (p.pos === 'SP' ? 40 : 0))); while (t.rot.length < 5 && c.length) t.rot.push(c.shift().id); const rest = ps.filter(i => !t.rot.includes(i)); const pen = t.pen || { su: [], mid: [] }; const cl = rest.includes(pen.cl) ? pen.cl : rest.slice().sort(by(i => -G.pitRA(L.P[i].r, L.base, 1)))[0]; const su = (pen.su || []).filter(i => rest.includes(i) && i !== cl); t.pen = { cl, su, mid: rest.filter(i => i !== cl && !su.includes(i)) }; } else G.setPit(L, t); }
    // 떠난 선수가 직접 짠 타순에 남아 있으면 그 자리만 채움
    if (G.hum(L, t.id) && !G.optOf(L, t.id).lu) for (const [k, vs] of [['lu', 'R'], ['luL', 'L']]) if (t[k] && t[k].some(x => L.P[x.id]?.tid !== t.id)) t[k] = G.lineup(L, t, vs);
  };
  G.pickSP = (L, t, post) => {
    const gd = L.gd || 0, ok = t.rot.filter(i => L.P[i] && L.P[i].tid === t.id && !L.P[i].inj && gd - (L.P[i].ls ?? -9) >= (post ? 4 : 5)); let id = null;
    if (post) id = ok.slice().sort(by(i => G.war(L.P[i], L.base)))[0];
    else for (let k = 0; k < 5; k++) { const c = t.rot[(t.ri + k) % t.rot.length]; if (ok.includes(c)) { id = c; t.riN = (t.ri + k + 1) % t.rot.length; break; } }
    if (!id) id = t.act.filter(i => G.isP(L.P[i]) && !L.P[i].inj && gd - (L.P[i].ls ?? -9) >= 4).sort(by(i => L.P[i].r.sta - L.P[i].fat))[0] || t.act.find(i => G.isP(L.P[i]));
    return id;
  };
  // --- 라인업. 수비 자리와 방망이 값을 함께 보아 가장 좋은 짝을 찾음 ---
  const assign = (cost) => { const n = cost.length, m = cost[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0); for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const mn = Array(m + 1).fill(1e9), us = Array(m + 1).fill(false); do { us[j0] = true; const i0 = p[j0]; let d = 1e9, j1 = 0; for (let j = 1; j <= m; j++) if (!us[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < mn[j]) { mn[j] = c; way[j] = j0; } if (mn[j] < d) { d = mn[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (us[j]) { u[p[j]] += d; v[j] -= d; } else mn[j] -= d; j0 = j1; } while (p[j0]); do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); } const res = Array(n); for (let j = 1; j <= m; j++) if (p[j]) res[p[j] - 1] = j - 1; return res; };
  const FP = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  G.autoLineup = (L, t, vs, all) => {
    const hs = G.act(L, t).filter(p => !G.isP(p) && !p.inj); if (hs.length < 9) return null;
    const bat = new Map(hs.map(p => [p.id, G.batRuns(p, L.base, vs) - (all ? 0 : Math.max(0, p.fat - 45) * .9) + (p.mor - 60) * .1]));
    const cost = FP.map(pos => hs.map(p => -(bat.get(p.id) + (pos === 'DH' ? 0 : (G.defAt(p, pos) - 50) * G.DEFR[pos] * (G.defAt(p, pos) < 32 ? 2.2 : 1)))));
    const a = assign(cost), lu = FP.map((pos, i) => ({ id: hs[a[i]].id, pos })); return G.orderLU(L, lu, vs);
  };
  G.orderLU = (L, lu, vs) => {
    const x = lu.map(e => { const p = L.P[e.id], q = G.paProb(p.r, L.base, L.base, { edge: G.plat(p, vs) }); return { e, ob: q.bb * 2.2 + q.ba * .5 - q.k * .25 + (p.r.spd - 50) * .003, pw: q.hr * 5 + (p.r.gap - 50) * .003, all: G.batRuns(p, L.base, vs) }; });
    const out = Array(9), take = (f) => { const b = x.sort(by(f))[0]; x.splice(x.indexOf(b), 1); return b.e; };
    out[2] = take(q => q.all); out[3] = take(q => q.all * .02 + q.pw * 2); out[1] = take(q => q.all * .03 + q.ob); out[0] = take(q => q.all * .015 + q.ob * 1.5); out[4] = take(q => q.all * .02 + q.pw); for (const i of [5, 6, 7, 8]) out[i] = take(q => q.all); return out;
  };
  G.lineup = (L, t, vs) => {
    if (G.hum(L, t.id) && !G.optOf(L, t.id).lu && t.lu) {
      const lu = (vs === 'L' && t.luL ? t.luL : t.lu).map(x => ({ ...x })), ok = i => t.act.includes(i) && !L.P[i].inj; const bad = lu.filter(x => !ok(x.id));
      if (!bad.length) return lu; const inn = new Set(lu.filter(x => ok(x.id)).map(x => x.id)), cand = G.act(L, t).filter(p => !G.isP(p) && !p.inj && !inn.has(p.id));
      for (const b of bad) { const c = cand.sort(by(p => G.batRuns(p, L.base, vs) * .5 + G.defAt(p, b.pos)))[0]; if (!c) return G.autoLineup(L, t, vs); b.id = c.id; cand.splice(cand.indexOf(c), 1); } return lu;
    }
    return G.autoLineup(L, t, vs) || G.emergency(L, t, vs);
  };
  G.emergency = (L, t, vs) => { const h = G.ros(L, t).filter(p => !G.isP(p)).sort((a, b) => (a.inj ? 1 : 0) - (b.inj ? 1 : 0)).slice(0, 9); while (h.length < 9) h.push(G.act(L, t).find(p => !h.includes(p))); return h.map((p, i) => ({ id: p.id, pos: FP[i] })); };

  // --- 시즌 ---
  G.newSeason = (L, first) => {
    const r = L.rng, n = 6, rounds = []; const ids = r.shuffle([0, 1, 2, 3, 4, 5]);
    for (let k = 0; k < 5; k++) { const a = [ids[0]].concat(ids.slice(1).map((_, i) => ids[1 + (i + k) % 5])), g = []; for (let i = 0; i < 3; i++) g.push((k + i) % 2 ? [a[i], a[n - 1 - i]] : [a[n - 1 - i], a[i]]); rounds.push(g); }
    L.sched = []; for (let c = 0; c < L.set.len / 15; c++) for (const g of rounds) for (let s = 0; s < 3; s++) L.sched.push(g.map(([a, h]) => c % 2 ? [h, a] : [a, h]));
    L.day = 0; L.gd = 0; L.phase = 'season'; L.res = []; L.post = null; L.log = []; L.stand = [];
    for (const t of L.teams) { Object.assign(t, { w: 0, l: 0, d: 0, rs: 0, ra: 0, l10: [], hw: 0, hl: 0, stk: 0, ri: 0, rev: 0, att: 0, hg: 0, h2h: [0, 0, 0, 0, 0, 0] }); }
    for (const id in L.P) { const p = L.P[id]; p.fat = 0; p.ls = -9; p.bl = undefined; { const o = p.st[L.yr - 2]; if (o) { delete o.x; delete o.y; } } if (p.tid >= 0) p.st[L.yr] = { t: p.tid }; p.d0 = null; }
    G.rebase(L); for (const t of L.teams) { G.setPlan(L, t); G.fixTeam(L, t); if (!G.hum(L, t.id)) G.autoRoster(L, t); G.goal(L, t); } if (G.aiAp) G.aiAp(L);
  };
  G.goal = (L, t) => { const rank = L.teams.slice().sort(by(x => G.power(L, x))).indexOf(t) + 1; t.goal = rank <= 1 ? 2 : rank <= 3 ? 3 : rank <= 4 ? 4 : 5; };
  // 경기일 번호를 달력 날짜로
  G.dateOf = (L, d) => { const per = { 30: 2, 60: 3, 120: 6 }[L.set.len], off = { 30: [6, 7], 60: [5, 6, 7], 120: [2, 3, 4, 5, 6, 7] }[L.set.len]; const start = new Date(L.yr, 3, 1); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); start.setDate(start.getDate() + Math.floor(d / per) * 7 + off[d % per] - 1); return start; };
  G.dstr = (L, d) => { const x = G.dateOf(L, d ?? L.day); return `${x.getMonth() + 1}월 ${x.getDate()}일 ${'일월화수목금토'[x.getDay()]}요일`; };
  G.stand = (L) => L.teams.slice().sort((a, b) => G.pct(b) - G.pct(a) || b.w - a.w || (b.rs - b.ra) - (a.rs - a.ra));
  G.pct = (t) => t.w + t.l ? t.w / (t.w + t.l) : 0;
  G.gb = (top, t) => ((top.w - t.w) + (t.l - top.l)) / 2;
  G.st = (p, yr) => p.st[yr] || (p.st[yr] = { t: p.tid });
  const addB = (s, b) => { s.b = s.b || { g: 0, ...G.nb() }; s.b.g++; for (const k in b) s.b[k] += b[k]; };
  // 한 경기의 기록을 선수와 구단에 더함
  G.applyGame = (L, g, post) => {
    const res = g.res, r = L.rng, yr = post ? 'p' + L.yr : L.yr;
    for (const id in g.box) { const p = L.P[id], s = post ? (p.st[yr] = p.st[yr] || { t: p.tid }) : G.st(p, yr); addB(s, g.box[id]); p.fat = Math.min(100, p.fat + (g.s.some(x => x.f.C == id) ? 15 : 8.5)); if (!post) { p.gl = (p.gl || []).concat([[L.day, g.box[id].ab, g.box[id].h, g.box[id].hr, g.box[id].bi]]).slice(-10); } }
    for (const id in g.pbox) {
      const p = L.P[id], x = g.pbox[id], s = post ? (p.st[yr] = p.st[yr] || { t: p.tid }) : G.st(p, yr); s.p = s.p || { g: 0, gs: 0, w: 0, l: 0, sv: 0, hd: 0, qs: 0, cg: 0, sho: 0, ...G.np() }; const z = s.p; z.g++; if (x.gs) z.gs++; for (const k in G.np()) z[k] += x[k];
      if (res.w == id) z.w++; if (res.l == id) z.l++; if (res.s == id) z.sv++; if (res.hd && res.hd.includes(+id)) z.hd++; if (x.gs && x.o >= 18 && x.er <= 3) z.qs++; if (x.gs && x.o >= 27 && g.s.some(q => q.pits.length === 1 && q.pits[0] == id)) { z.cg++; if (!x.r) z.sho++; }
      if (x.gs) { p.ls = L.gd; p.fat = 40; } else p.fat = Math.min(100, p.fat + 9 + x.np * 1.0); if (!post) p.gl = (p.gl || []).concat([[L.day, x.o, x.h, x.er, x.k, x.np]]).slice(-10);
    }
    for (const id in g.fbox) { const p = L.P[id], s = post ? p.st[yr] : G.st(p, yr); const f = s.f = s.f || { po: 0, a: 0, e: 0, dr: 0 }; for (const k in f) f[k] += g.fbox[id][k]; }
    for (const [i, s] of g.s.entries()) { for (const x of s.ord) if (x.pos !== 'DH' && L.P[x.id].pl) { const pl = L.P[x.id].pl; pl[x.pos] = Math.min(100, (pl[x.pos] ?? 5) + 60 / L.set.len); } }
    for (const [m, k] of [[g.xb, 'x'], [g.xp, 'y']]) for (const id in m) { const p = L.P[id], s = post ? p.st[yr] : G.st(p, yr); if (s && !post) s[k] = G.addX(s[k] || G.nx(), m[id]); }
    if (!post && g.bl) for (const [id, k] of g.bl) { const p = L.P[id]; p.bl = (p.bl || []).concat(k).slice(-50); }
    // 부상
    for (const s of g.s) for (const id of s.used) { const p = L.P[id], pr = .0034 * (60 / L.set.len) ** .6 * (1.6 - p.dur * .012) * (p.age > 32 ? 1.35 : 1) * (1.24 - .08 * s.t.inv.md) * (G.coach ? 1.15 - .06 * G.coach(L, s.t, 'trn').lv : 1) * (g.pbox[id]?.gs ? 2.4 : 1) * (p.fat > 70 ? 1.5 : 1); if (r.f() < pr && !post) G.hurt(L, p); }
    if (post) return;
    const A = L.teams[res.a], H = L.teams[res.h]; A.rs += res.sa; A.ra += res.sh; H.rs += res.sh; H.ra += res.sa;
    if (res.sa === res.sh) { A.d++; H.d++; for (const t of [A, H]) t.l10 = t.l10.concat(0).slice(-10); }
    else { const [W, X] = res.sh > res.sa ? [H, A] : [A, H]; W.w++; X.l++; if (W === H) H.hw++; else H.hl++; W.h2h[X.id]++; W.l10 = W.l10.concat(1).slice(-10); X.l10 = X.l10.concat(-1).slice(-10); W.stk = W.stk > 0 ? W.stk + 1 : 1; X.stk = X.stk < 0 ? X.stk - 1 : -1; W.fan = clamp(W.fan + .5 * 60 / L.set.len, 5, 99); X.fan = clamp(X.fan - .45 * 60 / L.set.len, 5, 99); }
    const dow = G.dateOf(L, L.day).getDay(), att = Math.round(clamp((5200 + H.fan * 145) * H.mkt * (dow === 0 || dow === 6 ? 1.18 : dow === 5 ? 1.05 : .88) * (1 + (H.inv.mk - 3) * .05) * r.n(1, .07), 1800, 22000) / 10) * 10; H.att += att; H.hg++; res.att = att; H.rev += att * 60 / L.set.len * .000158;
  };
  const INJ = [['허벅지 뒤 근육', .3, 8, 24], ['손목', .2, 5, 18], ['발목', .2, 5, 20], ['허리', .15, 6, 22], ['옆구리', .15, 8, 25], ['무릎', .1, 18, 60]], INJP = [['어깨 피로', .35, 6, 18], ['팔꿈치 염증', .3, 10, 34], ['손가락 물집', .2, 3, 8], ['어깨 염좌', .1, 25, 60], ['팔꿈치 인대', .05, 60, 110]];
  // 부상 기간은 60경기 시즌의 경기일 기준으로 잡고 시즌 길이에 맞춰 늘리거나 줄임
  G.hurt = (L, p) => { const r = L.rng, t = G.isP(p) ? INJP : INJ, x = t[r.w(t.map(q => q[1]))], d = Math.max(2, Math.round(r.i(x[2], x[3]) * .55 * L.set.len / 60 * (p.tid >= 0 ? 1.18 - .06 * L.teams[p.tid].inv.md : 1))); p.inj = d; p.injn = x[0]; if (d > L.set.len * .5) { for (const k of G.isP(p) ? ['stf', 'ctl'] : ['spd', 'pow']) p.r[k] = Math.max(20, p.r[k] - r.i(1, 4)); } if (G.hum(L, p.tid)) G.mailT(L, p.tid, { k: 'inj', t: `${p.nm} 부상: ${x[0]}`, b: `${G.POSK[p.pos]} ${josa(p.nm, '이', '가')} ${x[0]} 부상을 당했어요. 앞으로 ${d}경기일쯤 쉬어야 해요.`, p: [p.id] }); };

  // --- 사람이 맡은 구단. 함께하는 리그(L.co)에서는 자리마다 편지, 자동 설정, 코치 시간을 따로 둠 ---
  const SK = ['mail', 'opt', 'gym', 'scp', 'gm', 'lastBox'];
  G.seatOf = (L, t) => L.co && L.co.s.find(x => x.t === t);
  G.hum = (L, t) => t === L.me || !!G.seatOf(L, t);
  G.optOf = (L, t) => t === L.me ? L.opt : G.seatOf(L, t)?.st.opt || { lu: 1, ros: 1, pit: 1 };
  G.seat = (L, t) => { if (t === L.me) return; const a = G.seatOf(L, L.me), b = G.seatOf(L, t); a.st = {}; for (const k of SK) a.st[k] = L[k]; if (L.off) a.st.offers = L.off.offers; L.me = t; for (const k of SK) L[k] = b.st[k]; if (L.off) L.off.offers = b.st.offers || {}; L.mail = L.mail || []; b.st = {}; };
  G.each = (L, f) => { if (!L.co) return f(L.me); const m = L.me; for (const s of L.co.s) { G.seat(L, s.t); f(s.t); } G.seat(L, m); };
  G.mailT = (L, t, m) => { if (t === L.me) return G.mail(L, m); if (!G.seatOf(L, t)) return; const me = L.me; G.seat(L, t); G.mail(L, m); G.seat(L, me); };

  // --- 소식 ---
  G.mail = (L, m) => { m.d = L.phase === 'season' ? L.day : -1; m.yr = L.yr; m.id = (L.mid = (L.mid || 0) + 1); L.mail.unshift(m); if (L.mail.length > 90) L.mail.length = 90; };
  G.newsAdd = (L, m) => { m.d = L.day; m.yr = L.yr; L.news.unshift(m); if (L.news.length > 80) L.news.length = 80; };
  G.newsGame = (L, g) => {
    const s = g.res, r = L.rng, W = L.teams[s.sh > s.sa ? s.h : s.a], X = L.teams[s.sh > s.sa ? s.a : s.h], hi = Math.max(s.sa, s.sh), lo = Math.min(s.sa, s.sh); if (hi === lo) return;
    const N = (t, b, w, p) => G.newsAdd(L, { t, b, w, p, tm: W.id });
    for (const id in g.pbox) { const x = g.pbox[id], p = L.P[id]; if (x.gs && x.o >= 27 && !x.h && p.tid === W.id) return N(`${p.nm}, 노히트 노런!`, `${W.nick}의 ${josa(p.nm, '이', '가')} ${X.nick} 타선에 안타를 하나도 내주지 않았어요. 삼진 ${x.k}개, 투구 수 ${x.np}개.`, 9, id); if (x.gs && x.o >= 27 && !x.r && p.tid === W.id) return N(r.pick([`${p.nm} 완봉승, 공 ${x.np}개로 9이닝을 지웠다`, `${p.nm}, 혼자서 끝냈다`]), `${W.nick} ${hi} 대 0 승리. 삼진 ${x.k}개를 잡고 안타는 ${x.h}개만 내줬어요.`, 7, id); if (x.k >= 12 && p.tid === W.id) return N(`${p.nm}, 삼진 ${x.k}개`, `${josa(X.nick, '은', '는')} 방망이에 공을 맞히기조차 어려웠어요. ${W.nick} ${hi} 대 ${lo} 승리.`, 6, id); }
    for (const id in g.box) { const x = g.box[id], p = L.P[id]; if (x.h && x.d && x.t && x.hr && x.h - x.d - x.t - x.hr > 0) return N(`${p.nm} 사이클링 히트`, `단타, 2루타, 3루타, 홈런을 한 경기에 모두 쳤어요.`, 9, id); if (x.hr >= 3) return N(`${p.nm}, 한 경기 홈런 ${x.hr}개`, `${x.bi}타점을 올리며 ${L.teams[p.tid].nick} 타선을 이끌었어요.`, 8, id); if (x.hr >= 2 && p.tid === W.id) return N(`${p.nm} 홈런 두 방, ${W.nick} ${hi} 대 ${lo} 승리`, `${x.bi}타점. ${X.nick} 투수진은 막을 방법이 없었어요.`, 4, id); if (x.h >= 5) return N(`${p.nm} 하루 ${x.h}안타`, `치는 대로 안타가 됐어요.`, 6, id); }
    if (g.log.walk) return N(`${W.nick}, ${X.nick}에 끝내기 승리`, `${hi} 대 ${lo}. 마지막에 ${josa(L.P[g.log.walk].nm, '이', '가')} 해결했어요.`, 5, g.log.walk);
    if (W.stk >= 6) return N(`${W.nick} ${W.stk}연승`, `${josa(X.nick, '을', '를')} ${hi} 대 ${lo}로 꺾고 연승을 이어 갔어요. 지금 ${W.w}승 ${W.l}패.`, 5); if (X.stk <= -6) return N(`${X.nick} ${-X.stk}연패의 늪`, `${W.nick}에 ${lo} 대 ${hi}로 또 졌어요. 팬들의 걱정이 커지고 있어요.`, 4);
    if (hi - lo >= 10) return N(`${W.nick}, ${X.nick}에 ${hi} 대 ${lo} 대승`, `안타가 쏟아진 하루였어요.`, 3); if (r.f() < .25 && s.mvp) N(r.pick([`${W.nick} ${hi} 대 ${lo} ${X.nick}`, `${L.P[s.mvp].nm} 활약, ${W.nick} 승리`]), `${josa(L.P[s.mvp].nm, '이', '가')} 승리를 이끌었어요.`, 1, s.mvp);
  };

  // --- 하루 진행 ---
  G.today = (L) => L.phase === 'season' && L.day < L.sched.length ? L.sched[L.day] : null;
  G.myGame = (L) => { const d = G.today(L); return d && d.find(x => x.includes(L.me)); };
  G.playOne = (L, a, h, post) => { const g = new G.Game(L, a, h, { post }); while (!g.over) { g.aiSubs(); const e = g.step(); if (e.walk) g.log.walk = e.b; } return g; };
  // mine: 직접 지휘해서 끝낸 내 경기(있으면 그 결과를 씀)
  G.simDay = (L, mine) => {
    if (L.phase !== 'season') return; const games = L.sched[L.day], r = L.rng, out = []; if (mine && !games.some(x => x[0] === mine.tid[0] && x[1] === mine.tid[1])) return;
    for (const [a, h] of games) {
      const me = a === L.me || h === L.me; const g = me && mine ? mine : G.playOne(L, a, h);
      G.applyGame(L, g); for (const s of g.s) if (s.t.riN != null) { s.t.ri = s.t.riN; s.t.riN = null; } G.newsGame(L, g); out.push([a, h, g.res.sa, g.res.sh, g.inn, g.res.w || 0, g.res.l || 0, g.res.s || 0, g.res.att]); if (me) L.lastBox = G.boxOf(g); else if (L.co) for (const t of [a, h]) if (G.hum(L, t)) G.seatOf(L, t).st.lastBox = G.boxOf(g);
    }
    L.res[L.day] = out; L.day++; L.gd++; if (G.pjDay) G.pjDay(L);
    for (const t of L.teams) for (const i of t.ros) { const p = L.P[i]; p.fat = Math.max(0, p.fat - (G.isP(p) ? 13 : 7.4 + p.dur * .012)); if (p.inj) { p.inj--; if (!p.inj && G.hum(L, t.id)) { G.mailT(L, t.id, { k: 'ok', t: `${p.nm} 복귀 준비 끝`, b: `부상에서 회복했어요. ${G.optOf(L, t.id).ros ? '1군 자동 관리가 자리를 알아서 정해요.' : '선수단에서 1군에 올릴 수 있어요.'}`, p: [p.id] }); } } }
    for (const t of L.teams) { if (t.act.some(i => L.P[i].inj > 0) || t.act.length !== G.ACT) G.fixTeam(L, t); }
    if (L.day % 6 === 0) L.log.push(L.teams.map(t => t.w - t.l));
    const per = G.PER[L.set.len]; if (L.day % per === 0) G.monthly(L); if (L.day % 3 === 0) { for (const t of L.teams) G.futures(L, t); G.each(L, () => { if (G.events) G.events(L); if (G.aiOffer) G.aiOffer(L); }); if (G.aiTrades) G.aiTrades(L); }
    // 오래 답하지 않은 일은 저절로 닫힘
    const end = L.day >= L.sched.length, lim = Math.ceil(L.set.len / 5); G.each(L, () => { for (const m of L.mail) if (!m.done && (m.k === 'ev' || m.k === 'offer') && (end || L.day > (m.till ?? m.d + lim))) { m.done = 1; m.pk = '답할 때를 놓쳤어요.'; } });
    if (end) G.startPost(L);
  };
  // 경기 기록지로 남길 것만 추림
  G.boxOf = (g) => ({ tid: g.tid.slice(), line: g.line.map(x => x.slice()), sc: g.score.slice(), err: g.err.slice(), res: g.res, s: g.s.map(s => ({ bat: [...s.used].filter(i => g.box[i]).map(i => { const o = s.ord.findIndex(x => x.id === i); return { id: i, pos: o >= 0 ? s.ord[o].pos : 'PH', o, x: g.box[i] }; }).sort((a, b) => (a.o < 0 ? 99 : a.o) - (b.o < 0 ? 99 : b.o)), pit: s.pits.map(i => ({ id: i, x: g.pbox[i] })) })), wp: g.wpH.map(x => +x.toFixed(3)) });
  // 한 달마다 성장, 2군은 뛰면서 자람
  G.monthly = (L) => {
    if (G.report) G.each(L, () => G.report(L)); const r = L.rng, share = G.PER[L.set.len] / L.set.len * .62; for (const t of L.teams) { const up = []; for (const p of G.ros(L, t)) { const b = G.seenOvr(L, p), d = G.develop(L, r, p, share, { coach: t.inv.dv + (G.coach ? G.coach(L, t, G.isP(p) ? 'pit' : 'bat').lv - 2.5 : 0), play: p.inj ? .1 : p.lv === 1 ? .55 + (t.lu0 ? 0 : .2) : .9 }); if (G.hum(L, t.id)) { p.d0 = p.d0 || {}; for (const k in d) p.d0[k] = (p.d0[k] || 0) + d[k]; const a = G.seenOvr(L, p); if (Math.abs(a - b) >= 2) up.push([p.id, b, a]); }
      p.mor = clamp(p.mor + (p.lv === 1 ? 1.5 : p.age > 24 && G.val(L, p) > 48 ? -4 : 0) + (G.pct(t) - .5) * 12 + (55 - p.mor) * .08, 5, 98); }
    if (up.length) G.mailT(L, t.id, { k: 'dev', t: '이번 달 육성 보고', b: '코치진이 달라진 선수를 정리했어요.', dev: up.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1])) }); }
  };
  // 2군 기록: 수준이 낮은 상대와 붙은 것으로 어림잡아 뽑음
  G.futures = (L, t) => {
    const r = L.rng, fb = {}; for (const k in L.base) fb[k] = L.base[k] - 9;
    for (const p of G.ros(L, t)) if (p.lv === 2 && !p.inj) { const s = G.st(p, L.yr);
      if (G.isP(p)) { const z = s.p2 = s.p2 || { g: 0, ...G.np() }; const n = p.pos === 'SP' ? r.i(17, 24) : r.i(4, 9), q = G.paProb(fb, p.r, fb, {}); z.g++; for (let i = 0; i < n; i++) { z.bf++; if (r.f() < q.bb) z.bb++; else if (r.f() < q.k) { z.k++; z.o++; } else if (r.f() < q.hr) { z.hr++; z.h++; } else if (r.f() < G.il(G.lo(.32) + q.ba)) z.h++; else z.o++; } z.er = Math.round(Math.max(0, (z.h - z.hr) * .33 + z.bb * .27 + z.hr * 1.35 - z.bf * .012)); z.r = z.er; }
      else { const z = s.b2 = s.b2 || { g: 0, ...G.nb() }, q = G.paProb(p.r, fb, fb, {}); z.g += 3; for (let i = 0; i < 12; i++) { z.pa++; if (r.f() < q.bb) { z.bb++; continue; } z.ab++; if (r.f() < q.k) z.k++; else if (r.f() < q.hr) { z.hr++; z.h++; z.bi += r.i(1, 3); } else if (r.f() < G.il(G.lo(.32) + q.ba)) { z.h++; if (r.f() < .22) z.d++; if (r.f() < .3) z.bi++; } } } }
  };

  // --- 기록 계산 ---
  G.avg = (b) => b.ab ? b.h / b.ab : 0; G.obp = (b) => { const d = b.ab + b.bb + b.hbp + b.sf; return d ? (b.h + b.bb + b.hbp) / d : 0; }; G.slg = (b) => b.ab ? (b.h + b.d + 2 * b.t + 3 * b.hr) / b.ab : 0; G.ops = (b) => G.obp(b) + G.slg(b);
  G.era = (p) => p.o ? p.er * 27 / p.o : p.er ? 99.99 : 0; G.whip = (p) => p.o ? (p.h + p.bb) * 3 / p.o : 0; G.ip = (p) => Math.floor(p.o / 3) + (p.o % 3 ? ['', ' ⅓', ' ⅔'][p.o % 3] : ''); G.fip = (p, c) => p.o ? (13 * p.hr + 3 * (p.bb + p.hb) - 2 * p.k) * 3 / p.o + (c ?? 3.5) : 0;
  G.woba = (b) => { const s = b.h - b.d - b.t - b.hr, d = b.ab + b.bb + b.sf + b.hbp; return d ? (.69 * b.bb + .72 * b.hbp + .88 * s + 1.25 * b.d + 1.58 * b.t + 2.03 * b.hr) / d : 0; };
  // 리그 평균(WAR과 wRC+의 기준)
  G.lgAvg = (L, yr) => { const b = G.nb(), p = G.np(); for (const id in L.P) { const s = L.P[id].st[yr]; if (!s) continue; if (s.b) for (const k in b) b[k] += s.b[k]; if (s.p) for (const k in p) p[k] += s.p[k]; } const w = G.woba(b) || .33, ra = p.o ? p.r * 27 / p.o : 4.7, era = p.o ? p.er * 27 / p.o : 4.3; return { b, p, w, ra, era, fc: p.o ? era - (13 * p.hr + 3 * (p.bb + p.hb) - 2 * p.k) * 3 / p.o : 3.4, rpa: b.pa ? b.r / b.pa : .12 }; };
  G.swar = (L, p, s, lg) => {
    let w = 0; if (s.b && s.b.pa && !G.isP(p)) { const pa = s.b.pa; w += ((G.woba(s.b) - lg.w) / 1.22 * pa + s.b.sb * .2 - s.b.cs * .42 + POSRun(p) * pa / 600 + (s.f ? clamp(s.f.dr * .55, -14, 14) : 0) - (s.f ? s.f.e * .3 : 0) + 20 * pa / 600) / 10; }
    if (s.p && s.p.o) { const x = s.p, f = G.fip(x, lg.fc) * .6 + G.era(x) * .4, st = x.gs / x.g; w += ((lg.era * (st > .5 ? 1.21 : 1.05) - f) / 9 * x.o / 3) / 10; } return w;
  };
  const POSRun = (p) => G.POSR[p.pos] || 0;
  G.wrc = (b, lg) => b.pa ? Math.round(((G.woba(b) - lg.w) / 1.22 / lg.rpa + 1) * 100) : 0;
}
