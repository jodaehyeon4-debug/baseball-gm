// 타구: 방망이와 공이 만나는 순간에서 타구 속도와 각도를 만들고, 날아간 자리와 수비수의 자리를 견주어 결과를 정함
{
  const { clamp, il } = G, D2R = Math.PI / 180;
  // --- 날아가는 길을 미리 셈해 둔 표: 속도 80~200km/h, 각도 -4~80도 ---
  const V0 = 80, VS = 8, VN = 16, A0 = -4, AS = 4, AN = 22, TD = [], TT = [];
  for (let i = 0; i < VN; i++) for (let j = 0; j < AN; j++) {
    const v = (V0 + i * VS) / 3.6, a = (A0 + j * AS) * D2R; let x = 0, y = 1, u = v * Math.cos(a), w = v * Math.sin(a), t = 0; const dt = .02, lift = .0045 * clamp((A0 + j * AS + 4) / 20, 0, 1);
    while (y > 0 && t < 9) { const s = Math.hypot(u, w), k = .0068 * s; u += (-k * u - lift * s * w * .75) * dt; w += (-9.81 - k * w + lift * s * u * .75) * dt; x += u * dt; y += w * dt; t += dt; }
    TD.push(x); TT.push(t);
  }
  const look = (T, v, a) => { const f = clamp((v - V0) / VS, 0, VN - 1.001), g = clamp((a - A0) / AS, 0, AN - 1.001), i = f | 0, j = g | 0, p = f - i, q = g - j, o = i * AN + j; return (T[o] * (1 - q) + T[o + 1] * q) * (1 - p) + (T[o + AN] * (1 - q) + T[o + AN + 1] * q) * p; };
  G.carry = (v, a) => look(TD, v, a); G.hang = (v, a) => look(TT, v, a);

  // --- 수비 자리: [홈에서 거리 m, 방향 도(왼쪽이 음수)] ---
  G.SPOT = { P: [17, 0], '1B': [33, 33], '2B': [44, 13], SS: [44, -13], '3B': [34, -33], LF: [89, -27], CF: [98, 0], RF: [89, 27] };
  G.SHF = { std: ['보통', '가장 기본이 되는 자리'], pull: ['당겨 치는 쪽', '타자가 잘 보내는 쪽으로 세 걸음'], deep: ['외야 깊게', '장타를 막고 짧은 안타를 내줌'], shal: ['외야 얕게', '짧은 안타를 막고 장타를 내줌'], auto: ['타자에 맞춰', '타구 기록을 보고 분석팀이 정함'] };
  const IF = ['P', '1B', '3B', '2B', 'SS'], OF = ['LF', 'CF', 'RF'], SP0 = {}; for (const k in G.SPOT) SP0[k] = [G.SPOT[k][0], G.SPOT[k][1] * D2R];
  // 수비수마다 잡을 확률. sh: {i 내야가 옮긴 각, o 외야가 옮긴 각, d 외야 깊이}
  const chance = (B, k, dv, sh, inn) => {
    const s = SP0[k], of = k[1] === 'F', r = (of ? s[0] + sh.d : s[0]) - (inn && !of && k !== 'P' ? 10 : 0), th = s[1] + (k === 'P' ? 0 : of ? sh.o : sh.i) * D2R, da = Math.abs(B.a * D2R - th), g = dv - 50;
    if (B.gb) { if (of) return 0; const lat = r * Math.sin(Math.min(da, 1.5)), t = r / Math.max(12, B.v / 3.6 * .74), up = k === 'P' ? .75 : 1.05 + (t - .28) * 4.6 + g * .034; return .985 * il((up - lat) / .42); }
    const d = Math.sqrt(r * r + B.d * B.d - 2 * r * B.d * Math.cos(da));
    if (!of && B.d > r + 2) { // 내야수 앞을 지나가는 직선타
      const t = r / (B.v / 3.6 * Math.cos(B.la * D2R) * .95), h = 1 + r * Math.tan(B.la * D2R) - 4.6 * t * t, lat = r * Math.sin(Math.min(da, 1.5)), p = h > 3.6 ? 0 : .9 * il((2.5 - h) / .14) * il(((k === 'P' ? .35 : .75 + t * 1.0 + g * .02) - lat) / .3); if (p > .02) return p; if (k === 'P') return 0; }
    if (k === 'P') return 0; const v = (of ? 7.5 : 6) + g * .036, c = v * Math.max(0, B.t - (of ? 1.3 : .9)) + 1.1; return .992 * il((c - d) / (of ? 1.55 : 1.3));
  };
  const NS = { i: 0, o: 0, d: 0 };
  // 모든 수비수를 지나 안타가 될 확률과, 누가 잡을지
  G.reach = (B, dv, sh = NS, adj = 0, inn = 0) => { const L = []; let q = 1; for (const k of B.gb ? IF : [...IF, ...OF]) { let p = chance(B, k, dv ? dv[k] : 50, sh, inn); if (p < .004) continue; if (adj) p = il(G.lo(clamp(p, .001, .999)) - adj); L.push([k, p]); q *= 1 - p; } return { L, q }; };
  // 땅볼을 잡은 뒤 1루에서 살 확률
  G.beat = (B, k, spd, left, arm = 50) => { const s = SP0[k], r = s[0], t = r / Math.max(12, B.v / 3.6 * .74), dx = r * Math.sin(s[1]) - 19.4, dy = r * Math.cos(s[1]) - 19.4, th = k === '1B' ? .5 : Math.hypot(dx, dy) / (33 + (arm - 50) * .12); return il((t + 1.12 + th - (4.42 - (spd - 50) * .0125 - (left ? .09 : 0))) / .1); };
  // 타구의 종류
  G.kindOf = (la) => la < 8 ? 'GB' : la < 24 ? 'LD' : la < 50 ? 'FB' : 'PU';
  // --- 맞는 순간. bs 방망이 빠르기, vel 공 빠르기 ---
  G.contact = (r, br, pr, base, m, bs, vel, gb, tac) => {
    const cm = (br.con - base.con) * .1 - (pr.mov - base.mov) * .035, sd = 1.02 - cm * .045, off = -(gb - 46) * .018 - (br.con - 50) * .0 + (pr.mov - base.mov) * .004, z = r.n(off, sd);
    const c = 9.5 + (m.at - 10) * .5, la = clamp(c + z * 25 + r.n(0, 4), -70, 88), x = Math.abs(z) , e = -Math.log(1 - r.f()) * .172;
    const top = 1.23 * bs + .2 * vel * .92, sq = clamp(1.068 - .062 * z * z - e + m.q * .22 + cm * .006 - (pr.mov - base.mov) * .0009 - (pr.stf - base.stf) * .0004, .32, 1.09);
    let v = top * sq; if (tac && tac.hr) v *= .945; return { v: clamp(v, 45, 196), la: tac && tac.hr ? la * .75 - 2 : la, sq };
  };
  G.isBrl = (v, la) => { const e = v / 1.609 - 98; return e >= 0 && la >= 26 - e * 1.1 && la <= 30 + e * 1.2 && la >= 8 && la <= 50; };
  // --- 기대값 표: 평균 수비, 평균 구장, 고른 방향일 때 안타 확률과 wOBA ---
  const XV = 90, XS = 6, XN = 18, LA0 = -30, LS = 4, LN = 24; let XB = null, XW = null;
  const build = () => { XB = []; XW = []; const wall = a => 97 + 25 * Math.cos(a * 2 * D2R) ** 1.1; for (let i = 0; i < XN; i++) for (let j = 0; j < LN; j++) { const v = XV + i * XS, la = LA0 + j * LS; let h = 0, w = 0, n = 0; for (let a = -42; a <= 42; a += 6) { const W = Math.exp(-((a + 6) ** 2) / 900); n += W; const B = G.mkBall(v, la, a, 1); if (!B.gb && B.d > wall(Math.min(44, Math.abs(a))) + 3.5) { h += W; w += W * 2.03; continue; } const R = G.reach(B); let q = R.q; if (B.gb) { let s = 1; for (const [k, p] of R.L) { q += s * p * G.beat(B, k, 50, 0); s *= 1 - p; } } const [d2, d3] = G.bases(B, 50, 0); h += W * q; w += W * q * (.88 * (1 - d2 - d3) + 1.25 * d2 + 1.58 * d3); } XB.push(h / n); XW.push(w / n); } };
  const xl = (T, v, la) => { const f = clamp((v - XV) / XS, 0, XN - 1.001), g = clamp((la - LA0) / LS, 0, LN - 1.001), i = f | 0, j = g | 0, p = f - i, q = g - j, o = i * LN + j; return (T[o] * (1 - q) + T[o + 1] * q) * (1 - p) + (T[o + LN] * (1 - q) + T[o + LN + 1] * q) * p; };
  G.xba = (v, la) => { if (!XB) build(); return xl(XB, v, la); }; G.xw = (v, la) => { if (!XW) build(); return xl(XW, v, la); };
  G.mkBall = (v, la, a, park) => { const gb = la < 6.5 || v < 62 && la < 20; return { v, la, a, gb, d: gb ? 0 : G.carry(v, la) * park, t: gb ? 0 : G.hang(v, la) }; };
  // 안타가 된 타구가 2루타, 3루타가 될 확률. gp: 중장거리 능력 차이
  G.bases = (B, spd, gp) => { if (B.gb) { const l = Math.abs(B.a) > 37 && B.v > 128 ? .55 : .025; return [l, l > .1 ? .02 : 0]; } const g = Math.min(...OF.map(k => { const s = SP0[k]; return Math.sqrt(s[0] ** 2 + B.d ** 2 - 2 * s[0] * B.d * Math.cos(B.a * D2R - s[1])); })), x = il((B.d - 82) * .062 + (g - 13) * .1 + (B.v - 145) * .018 + gp * .024 + (Math.abs(B.a) > 36 ? .7 : 0) - 2.1), t3 = clamp((x - .1) * .11 * (1 + (spd - 50) * .045) + (B.a > 12 ? .012 : 0), 0, .22) * (B.d > 72 ? 1 : .2); return [x * (1 - t3), t3]; };
}
// 모의실험: 같은 만남을 수천 번 되풀이해 기대 성적을 셈함. 분석실에서 씀
{
  const { clamp } = G, avgP = { id: 0, t: 'R', ht: 184, vel: 146, gb: 46, pos: 'SP', pt: { ff: 52, sl: 50, ch: 48, cu: 46 }, r: null, sm: null, fake: 1 };
  G.trial = (L, b, p, o = {}) => {
    const base = L.base, r = new G.Rng(o.seed || 11), N = o.n || 2400, q = p || { ...avgP, r: { stf: base.stf, mov: base.mov, ctl: base.ctl } }, bb0 = b.ap; if (o.ap != null) b.ap = o.ap; const mx0 = q.mx; if (o.mx !== undefined) q.mx = o.mx;
    const O = { n: N, bb: 0, k: 0, h: 0, d: 0, t: 0, hr: 0, w: 0, bip: 0, v: 0, br: 0, gb: 0 }, ub = G.formUp(b), up = G.formUp(q), br = {}, pr = {}; for (const k in b.r) br[k] = b.r[k] + (ub[k] || 0); for (const k of ['stf', 'mov', 'ctl']) pr[k] = q.r[k] + (up[k] || 0) + (o.rp && k === 'stf' ? 5 : 0);
    const M = G.mu(b, q, o.bf ?? 11, o.rp), P = G.paProb(br, pr, base, { dk: M.k, dbb: M.bb }), bs = G.batSpd(b, 50 + br.pow - base.pow), pull = M.side === 'R' ? -1 : 1, dvs = o.dv || null, hs = (L.tune || 0) + (br.con - base.con) * .0062 - (pr.mov - base.mov) * .002;
    for (let i = 0; i < N; i++) { if (r.f() < P.bb + .0125) { O.bb++; O.w += .7; continue; } if (r.f() < P.k) { O.k++; continue; } const c = G.contact(r, br, pr, base, M, bs, q.vel * .95, q.gb); let a = pull * r.n(M.pd + 9 + (c.la < 8 ? 6 : c.la > 28 ? -5 : 0), 20); a = Math.abs(a) > 44 ? Math.sign(a) * r.n(37, 5) : a; a = clamp(a, -44, 44); const B = G.mkBall(c.v, c.la, a, 1); O.bip++; O.v += c.v; if (c.la < 8) O.gb++; if (G.isBrl(c.v, c.la)) O.br++; if (!B.gb && B.d > G.wallAt([97, 114, 121, 113, 97], a) + 3.2) { O.hr++; O.h++; O.w += 2.03; continue; } const R = G.reach(B, dvs, o.sh, hs); let who = null; for (const [k, z] of R.L) if (r.f() < z) { who = k; break; } if (who && !(B.gb && r.f() < G.beat(B, who, br.spd, M.side === 'L'))) continue; O.h++; const [d2, d3] = who ? [0, 0] : G.bases(B, br.spd, br.gap - base.gap), u = r.f(); if (u < d3) { O.t++; O.w += 1.58; } else if (u < d3 + d2) { O.d++; O.w += 1.25; } else O.w += .88; }
    b.ap = bb0; q.mx = mx0; O.woba = O.w / N; O.avg = O.h / (N - O.bb); O.slg = (O.h + O.d + 2 * O.t + 3 * O.hr) / (N - O.bb); O.obp = (O.h + O.bb) / N; O.kp = O.k / N; O.bp = O.bb / N; return O;
  };

  // --- 직접 던지기: 놓는 때가 어긋날수록 노린 자리에서 멀어짐. e는 어긋난 시간(초), 누르지 않으면 9 ---
  G.duelAim = (sp, e, pr) => { const sd = (.06 + (e > 1 ? .34 : Math.min(.2, e) * 1.5)) * clamp(1.5 - pr.ctl * .01, .7, 1.4), n = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; return [sp[0] + n() * sd, sp[1] + n() * sd]; };
  // 타자의 판단: 자리, 구종, 앞 공과의 차이를 보고 칠지 정함. 놓는 때를 놓친 공은 힘이 빠져 치기 쉬움
  G.duelBat = ({ b, p, pr, k, to, e, s, prev, same, zb }) => {
    const R = Math.random, [px, ph] = to, w = .25, dx = Math.max(0, Math.abs(px) - w - .037), dh = Math.max(0, ph - zb[1] - .037, zb[0] - .037 - ph), out = Math.hypot(dx, dh), z = out <= 0, two = s === 2, mid = Math.max(Math.abs(px) / w, Math.abs(ph - (zb[0] + zb[1]) / 2) / ((zb[1] - zb[0]) / 2));
    const st = (G.stuffp(p, k) - 100) * .004 + (pr.stf - p.r.stf) * .008, dv = prev ? Math.abs(G.PITCH[prev.k][1] - G.PITCH[k][1]) : 0, near = prev ? Math.hypot(prev.to[0] - to[0], prev.to[1] - to[1]) : .4, soft = e > 1 ? .16 : clamp((e - .03) * 1.1, 0, .14);
    const fool = (dv > .06 ? .06 : prev && prev.k === k ? -.05 : 0) + (dv > .03 && near < .3 ? .05 : 0) + st - soft + (same && ['sl', 'sw', 'si'].includes(k) ? .03 : 0) + (!same && ['ch', 'fs'].includes(k) ? .04 : 0);
    if (!(R() < (z ? .68 + (two ? .2 : 0) + (1 - mid) * .1 : clamp(CH - out * 2.6 + (two ? .1 : 0) - (b.r.eye - 50) * .006 + fool * .7, .02, .6)))) return { r: z ? 'C' : 'B' };
    if (R() < clamp((z ? .125 + mid * .07 : .34 + out * .7) * G.WH[k] + fool * .8 - (b.r.avk - 50) * .004, .03, .8)) return { r: 'S' };
    if (R() < .4 + (mid > .8 ? .08 : 0)) return { r: 'F' };
    return { r: 'X', q: clamp(QB - mid * .24 - (z ? 0 : .2) - fool * 1.1 + (R() - .5) * .6 + (b.r.pow - 50) * .004, .03, 1) };
  };
  const CH = .3, QB = .8;
}
