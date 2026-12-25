// 선수: 만들기, 능력 계산, 스카우트의 눈, 성장과 노쇠
{
  const { clamp, noise } = G;
  G.BK = ['con', 'gap', 'pow', 'eye', 'avk', 'spd', 'stl', 'rng', 'arm', 'hnd'];
  G.PK = ['stf', 'mov', 'ctl', 'sta'];
  G.KN = { con: '컨택', gap: '중장거리', pow: '홈런 힘', eye: '선구안', avk: '삼진 피하기', spd: '빠르기', stl: '도루', rng: '수비 범위', arm: '어깨', hnd: '글러브질', stf: '구위', mov: '공 움직임', ctl: '제구', sta: '체력' };
  G.PITCH = { ff: ['직구', 1], si: ['투심', 0.98], fc: ['커터', 0.95], sl: ['슬라이더', 0.89], sw: ['스위퍼', 0.86], cu: ['커브', 0.79], ch: ['체인지업', 0.87], fs: ['포크볼', 0.89] };
  const ADJ = {
    C: { con: -3, pow: 0, spd: -13, eye: 0, rng: -8, arm: 6, hnd: 4 }, '1B': { con: 2, pow: 7, spd: -9, eye: 2, rng: -8, arm: -5, hnd: 2 },
    '2B': { con: 1, pow: -6, spd: 4, avk: 2, rng: 6, arm: 0, hnd: 6 }, '3B': { con: 1, pow: 3, spd: -2, rng: 1, arm: 7, hnd: 2 },
    SS: { con: -1, pow: -5, spd: 5, rng: 10, arm: 7, hnd: 7 }, LF: { con: 2, pow: 4, spd: 1, rng: 0, arm: -4, hnd: -2 },
    CF: { con: 0, pow: -2, spd: 10, rng: 12, arm: 2, hnd: 2 }, RF: { con: 1, pow: 5, spd: 1, rng: 1, arm: 6, hnd: 0 }, DH: { con: 2, pow: 7, spd: -9, eye: 2, rng: -15, arm: -10, hnd: -12 },
  };
  const COMP = { C: [0, .4, .6, 5], '1B': [.15, .05, .8, 0], '2B': [.5, .1, .4, 5], '3B': [.3, .4, .3, 4], SS: [.5, .25, .25, 8], LF: [.55, .2, .25, -1.5], CF: [.8, .1, .1, 10], RF: [.45, .4, .15, 3] };
  const LEARN = {
    C: { '1B': 55 }, '1B': { LF: 45, '3B': 30 }, '2B': { SS: 45, '3B': 65, LF: 25, '1B': 40 }, '3B': { '1B': 78, '2B': 42, SS: 30, LF: 40 }, SS: { '2B': 80, '3B': 78, CF: 25, '1B': 40 },
    LF: { RF: 75, CF: 40, '1B': 45 }, CF: { LF: 92, RF: 88 }, RF: { LF: 92, CF: 52, '1B': 40 }, DH: { '1B': 50, LF: 35 },
  };
  // 나이에 따른 기량 차이(전성기에서 얼마나 모자란가)
  G.gapAt = (a) => a >= 27 ? 0 : [23, 20, 16.5, 13, 10, 7, 4.5, 2.6, 1.2][clamp(a - 18, 0, 8)];

  G.mkPlayer = (L, r, o) => {
    const who = o.nm ? { nm: o.nm } : G.pickWho(L, r, o); if (who.pos) o = { ...o, pos: who.pos, age: who.age ?? o.age, q: who.q ?? o.q }; const id = L.nid++, pit = o.pos === 'SP' || o.pos === 'RP', age = o.age;
    const p = { id, nm: who.nm, age, fo: o.fo ? 1 : 0, pos: o.pos, b: 'R', t: 'R', r: {}, p: {}, no: 0, tid: -1, lv: 1, ct: { y: 0, s: 0.3 }, sv: 0, mor: 60, fat: 0, inj: 0, st: {}, tr: '' };
    const q = o.q || 0, sd = o.sd || 8.5, lose = G.gapAt(age) * (o.fo ? 0.3 : 1);
    const old = age > 31 ? Math.min(14, (age - 31) ** 1.35) : 0;
    if (pit) {
      p.t = r.f() < 0.28 ? 'L' : 'R'; p.b = p.t === 'L' ? (r.f() < .8 ? 'L' : 'R') : (r.f() < .15 ? 'L' : 'R');
      const sp = o.pos === 'SP';
      for (const k of G.PK) {
        const m = k === 'sta' ? (sp ? 58 : 31) : 50 + q + (sp ? 0 : -1.5);
        const v = clamp(r.n(m, k === 'sta' ? 7 : sd), 20, 80); p.p[k] = v; p.r[k] = clamp(v - lose * (k === 'sta' ? .5 : 1) - (k === 'mov' ? old * .5 : old), 20, 80);
      }
      p.gb = clamp(r.n(46, 7), 28, 66); p.vel = Math.round(clamp(144 + (p.r.stf - 50) * .22 + r.n(0, 2.4) + (sp ? 0 : 1.5), 130, 161));
      const pool = r.shuffle(['sl', 'cu', 'ch', 'fs', 'si', 'fc', 'sw']), n = sp ? r.i(3, 4) : r.i(2, 3); p.pt = { ff: Math.round(clamp(r.n(p.r.stf, 6), 25, 80)) };
      for (let i = 0; i < n - 1; i++) p.pt[pool[i]] = Math.round(clamp(r.n(p.r.stf - 3, 8), 20, 80));
    } else {
      const u = r.f(); p.b = u < .55 ? 'R' : u < .95 ? 'L' : 'S';
      p.t = ['C', '2B', '3B', 'SS'].includes(o.pos) ? 'R' : (p.b === 'L' && r.f() < .55 ? 'L' : 'R');
      const a = ADJ[o.pos];
      const tool = r.n(0, 4);
      for (const k of G.BK) {
        const hit = ['con', 'gap', 'pow', 'eye', 'avk'].includes(k);
        let v = 50 + (a[k] || 0) + (hit ? q + tool : k === 'rng' || k === 'hnd' || k === 'arm' ? q * .35 : 0) + r.n(0, k === 'spd' ? 10 : hit ? sd : 6.5);
        if (k === 'gap') v = v * .65 + p.p.con * .35;
        if (k === 'avk') v = v * .75 + p.p.con * .32 - p.p.pow * .07;
        if (k === 'stl') v = p.p.spd * .75 + 12 + r.n(0, 7);
        v = clamp(v, 20, 80); p.p[k] = v;
        const f = k === 'spd' ? .1 : k === 'arm' ? .2 : k === 'rng' || k === 'hnd' ? .5 : 1;
        p.r[k] = clamp(v - lose * f - old * (k === 'spd' || k === 'stl' ? 1.3 : k === 'eye' ? .2 : .9), 20, 80);
      }
      p.pl = { [o.pos]: 100, ...(LEARN[o.pos] || {}) };
      for (const k in p.pl) if (k !== o.pos) p.pl[k] = Math.round(clamp(p.pl[k] + r.n(0, 14), 0, 100));
    }
    if (o.aq) p.aq = 1; if (who.tr) G.color(p, who.tr);
    p.eth = clamp(Math.round(r.n(50, 15)), 10, 95);   // 성실함
    p.loy = clamp(Math.round(r.n(50, 15)), 10, 95);   // 팀 사랑
    p.dur = clamp(Math.round(r.n(50, 14)), 10, 95);   // 튼튼함
    p.org = o.fo ? '해외' : age <= 19 || r.f() < .62 ? r.pick(G.SCH.h) + '고' : r.pick(G.SCH.u) + '대';
    p.ht = Math.round(r.n(pit ? 185 : 181, 5)); p.wt = Math.round(p.ht - 96 + r.n(0, 7) + (pit ? 0 : ((p.r.pow || 50) - 50) * .25));
    if (G.milBorn) G.milBorn(p); L.P[id] = p; return p;
  };
  G.isP = (p) => p.pos === 'SP' || p.pos === 'RP';
  // 그 자리에서의 수비 점수(50이 그 자리 평균)
  G.defAt = (p, pos) => {
    if (pos === 'DH') return 50; if (G.isP(p)) return pos === 'P' ? 50 : 15;
    const c = COMP[pos], v = p.r.rng * c[0] + p.r.arm * c[1] + p.r.hnd * c[2] - c[3], lv = p.pl[pos] ?? 5;
    if (p.t === 'L' && (pos === 'C' || pos === '2B' || pos === '3B' || pos === 'SS')) return 15;
    return clamp(v - (100 - lv) * (pos === 'C' ? .32 : .19), 15, 85);
  };
  // --- 확률 모형: 평균은 L.base(그해 리그 평균 능력), 계수는 10점당 로그 승산 ---
  G.RATE = { hbp: 0.0125, bb: 0.0865, k: 0.2115, hr: 0.0268 };
  G.CO = { eye: .29, ctl: .29, avk: .28, stf: .28, pow: .45, movh: .27, con: .112, movb: .035, fld: .17 };
  const lo = (p) => Math.log(p / (1 - p)), il = (x) => 1 / (1 + Math.exp(-x));
  const LB = { bb: lo(G.RATE.bb), k: lo(G.RATE.k), hr: lo(G.RATE.hr) };
  G.il = il; G.lo = lo;
  G.BASE0 = { con: 50, gap: 50, pow: 50, eye: 50, avk: 50, spd: 50, stf: 50, mov: 50, ctl: 50 };
  // 타석 확률. b, p: 능력 묶음, o: {plat, pf, home}
  G.paProb = (br, pr, base, o) => {
    const C = G.CO, e = (o && o.edge || 0), dk = o && o.dk || 0, db = o && o.dbb || 0;
    return {
      bb: il(LB.bb + ((br.eye - base.eye) * C.eye - (pr.ctl - base.ctl) * C.ctl) / 10 + e * .5 + db),
      k: il(LB.k + ((pr.stf - base.stf) * C.stf - (br.avk - base.avk) * C.avk) / 10 - e + dk),
      hr: il(LB.hr + ((br.pow - base.pow) * C.pow - (pr.mov - base.mov) * C.movh) / 10 + e * 1.2 + (o && o.lhr || 0)),
      ba: ((br.con - base.con) * C.con - (pr.mov - base.mov) * C.movb) / 10 + e * .5 + (o && o.lhit || 0),
    };
  };
  const BAB = 0.312;
  // 기대 wOBA 비슷한 값에서 600타석당 득점 기여를 구함
  const lw = (q, gap, spd) => { const bb = q.bb + .0125, r1 = 1 - bb, k = r1 * q.k, c = r1 - k, hr = c * q.hr, ip = c - hr, h = ip * il(lo(BAB) + q.ba), x = clamp(.215 + gap * .004, .08, .4), t = clamp(.02 + spd * .0012, .002, .08); return .32 * bb + h * (.46 * (1 - x - t) + .77 * x + 1.05 * t) + 1.4 * hr - .27 * (k + ip - h); };
  G.lgRun = lw(G.paProb(G.BASE0, G.BASE0, G.BASE0), 0, 0);
  G.batRuns = (p, base, vs) => { const e = vs ? G.plat(p, vs) : 0; return 600 * (lw(G.paProb(p.r, base, base, { edge: e }), p.r.gap - base.gap, p.r.spd - base.spd) - G.lgRun) + (p.r.spd - 50) * .12; };
  const POSR = { C: 9, SS: 7, '2B': 3, CF: 3, '3B': 2.5, LF: -5, RF: -5, '1B': -9, DH: -13 };
  G.POSR = POSR;
  G.DEFR = { C: .62, SS: .75, '2B': .65, '3B': .5, CF: .65, LF: .45, RF: .48, '1B': .28, DH: 0 };
  G.posRuns = (p, pos) => POSR[pos] + (G.defAt(p, pos) - 50) * G.DEFR[pos];
  G.pitRA = (r, base, rp) => { const q = G.paProb(base, rp ? { ...r, stf: r.stf + 5, ctl: r.ctl + 1 } : r, base); return 4.75 + 39 * (lw(q, 0, 0) - G.lgRun) * 1.05; };
  G.plat = (b, throws) => { const s = b.b === 'S' ? (throws === 'R' ? 'L' : 'R') : b.b; return s === throws ? -.045 : .05; };
  // 한 시즌 기대 승리 기여(WAR)
  G.war = (p, base, r) => {
    const q = r ? { ...p, r } : p; base = base || G.BASE0;
    if (G.isP(p)) { const rp = p.pos === 'RP', ra = G.pitRA(q.r, base, rp); return rp ? (4.95 - ra) / 9 * 62 / 10 * 1.35 : (5.75 - ra) / 9 * 158 / 10 * (.8 + clamp(q.r.sta, 30, 75) * .0036); }
    return (G.batRuns(q, base) + Math.max(G.posRuns(q, p.pos), POSR.DH) + 20) / 10;
  };
  G.ovr = (p, base, r) => { const w = G.war(p, base, r); return clamp(Math.round(p.pos === 'RP' ? 41 + w * 13 : 39.5 + w * 5.4), 20, 80); };
  G.pot = (p, base) => Math.max(G.ovr(p, base), p.age >= 30 ? 0 : G.ovr(p, base, p.p));
  // 스카우트의 눈으로 본 값
  G.eyeSd = (L, p) => { const me = L.teams[L.me], lv = me ? me.inv.sc : 3, f = 1.45 - .18 * lv; const b = p.tid === L.me ? (p.lv === 1 ? 1.6 : 3) : p.tid === -3 ? 7.5 * (G.isSc(L, p) ? .35 : 1) : p.tid < 0 ? 4 : p.lv === 1 ? 3.2 : 5; return L.set.open ? 0 : b * f; };
  G.isSc = (L, p) => L.co ? !!((p.sc || 0) >> L.me & 1) : !!p.sc;
  G.seen = (L, p, k, pot) => { const v = pot ? Math.max(p.p[k], p.r[k]) : p.r[k], sd = G.eyeSd(L, p) * (pot ? 1.25 * (p.age < 25 ? 1 : .5) : 1); let x = clamp(Math.round(v + noise(p.id, (pot ? 'p' : '') + k) * sd), 20, 80); if (pot) x = Math.max(x, G.seen(L, p, k)); return x; };
  G.seenOvr = (L, p, pot) => { const r = {}; for (const k in p.r) r[k] = G.seen(L, p, k, pot); const o = G.ovr(p, L.base, r); return pot ? Math.max(o, G.seenOvr(L, p)) : o; };
  G.grade = (v) => v >= 68 ? 'S' : v >= 59 ? 'A' : v >= 50 ? 'B' : v >= 41 ? 'C' : 'D';

  // --- 성장. share: 한 해의 몇 분의 몇인가, o: {coach 1~5, play 0~1} ---
  G.TRAIN = { con: ['타격 접근', ['con', 'avk']], pow: ['장타 만들기', ['pow', 'gap']], eye: ['공 골라내기', ['eye']], fld: ['수비', ['rng', 'hnd']], run: ['주루', ['spd', 'stl']], stf: ['구위', ['stf']], ctl: ['제구', ['ctl']], mov: ['공 움직임', ['mov']], sta: ['체력', ['sta']] };
  G.develop = (L, r, p, share, o) => {
    const ks = G.isP(p) ? G.PK : G.BK, a = p.age, out = {};
    const foc = p.tr && G.TRAIN[p.tr] ? G.TRAIN[p.tr][1] : null, work = .65 + p.eth * .007, coach = .82 + o.coach * .06, play = .75 + .4 * o.play;
    for (const k of ks) {
      const was = p.r[k], phys = k === 'spd' || k === 'stl' || k === 'rng', soft = k === 'eye' || k === 'mov' || k === 'ctl' || k === 'hnd';
      let d = 0; const f = foc ? (foc.includes(k) ? 1.55 : .88) : 1;
      if (a < 29) d += (p.p[k] - was) * (a < 22 ? .27 : a < 25 ? .34 : .4) * work * coach * play * f;
      const st = phys ? 28 : soft ? 33 : 31;
      if (a >= st) d -= Math.min(5.5, .32 * (a - st + 1) ** 1.32) * (1.25 - p.dur * .005) * (foc && foc.includes(k) ? .7 : 1);
      d = d * share + r.n(0, 1.7) * Math.sqrt(share) * (a < 30 ? 1 : .85);
      if (foc && foc.includes(k) && a < 31) p.p[k] = clamp(p.p[k] + .5 * share * coach, 20, 80);
      p.r[k] = clamp(was + d, 20, 80);
      if (a < 26) p.p[k] = clamp(p.p[k] + r.n(0, 2.1) * Math.sqrt(share), 20, 80);
      if (p.r[k] > p.p[k]) p.p[k] = p.p[k] * .4 + p.r[k] * .6; if (a >= 29) p.p[k] = p.r[k];
      out[k] = p.r[k] - was;
    }
    if (G.isP(p)) p.vel = Math.round(clamp(p.vel + out.stf * .2, 128, 162));
    return out;
  };
}
