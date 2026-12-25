// 한 경기: 타석마다 확률로 결과를 뽑고, 주자·아웃·점수·기록을 굴린다
{
  const { clamp, il, josa } = G;
  G.STR0 = { run: 0, bunt: 0, hook: 0, sh: 'auto' }; G.strOf = (t) => t.str || G.STR0;
  const nb = () => ({ pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, r: 0, bi: 0, bb: 0, k: 0, hbp: 0, sb: 0, cs: 0, sf: 0, sh: 0, gdp: 0 });
  const np = () => ({ o: 0, h: 0, r: 0, er: 0, bb: 0, k: 0, hr: 0, hb: 0, bf: 0, np: 0 });
  G.nb = nb; G.np = np;
  // 타구와 투구 분석 기록. n 인플레이, v 속도 합, hh 시속 153km 넘는 타구, br 배럴, sw8 8~32도, xw 기대 wOBA 합, xb 기대 안타 합, s 스윙, w 헛스윙, p 투구 수, g 땅볼, pu 당긴 타구, mx 가장 빠른 타구
  const nx = () => ({ n: 0, v: 0, l: 0, hh: 0, br: 0, sw: 0, xw: 0, xb: 0, s: 0, w: 0, p: 0, g: 0, pu: 0, mx: 0 }); G.nx = nx;
  G.addX = (a, b) => { for (const k in b) if (k !== 'pt') a[k] = k === 'mx' ? Math.max(a.mx || 0, b.mx) : +((a[k] || 0) + b[k]).toFixed(2); if (b.pt) { a.pt = a.pt || {}; for (const k in b.pt) { const q = a.pt[k] = a.pt[k] || [0, 0, 0, 0, 0]; b.pt[k].forEach((v, i) => { q[i] = +(q[i] + v).toFixed(2); }); } } return a; };
  // 승리 확률: 지금 점수 차와 남은 공격에서 어림잡음
  const RE = [[.5, .27, .1], [.9, .54, .23], [1.14, .7, .33], [1.41, .97, .37], [1.5, .94, .45], [1.82, 1.2, .51], [2.02, 1.42, .6], [2.36, 1.6, .78]];
  const phi = (z) => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), q = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
  G.reOf = (b, o) => o > 2 ? 0 : RE[[0, 1, 2, 4, 3, 5, 6, 7][(b[0] ? 1 : 0) + (b[1] ? 2 : 0) + (b[2] ? 4 : 0)]][o];

  G.Game = class {
    // L 리그, a 원정, h 홈 구단 번호, o: {rng, post, user: 직접 지휘하는 편(0 원정, 1 홈, null)}
    constructor(L, a, h, o = {}) {
      this.L = L; this.r = o.rng || L.rng; this.post = !!o.post; this.user = o.user ?? null; this.tid = [a, h]; this.P = L.P;
      const park = L.teams[h]; this.air = 1.016 + Math.log(park.hr) * .07; this.lhit = Math.log(park.hit) * 1.3 + .035 + (L.tune || 0); this.xb = {}; this.xp = {};
      this.inn = 1; this.half = 0; this.outs = 0; this.bases = [null, null, null]; this.score = [0, 0]; this.line = [[], []]; this.over = false; this.box = {}; this.pbox = {}; this.fbox = {};
      this.err = [0, 0]; this.log = []; this.phantom = 0; this.wpH = [.52]; this.lead = null; this.cnt = 0;
      const sp = [G.pickSP(L, L.teams[a], this.post), G.pickSP(L, L.teams[h], this.post)];
      this.s = [0, 1].map(i => {
        const t = L.teams[this.tid[i]], lu = G.lineup(L, t, this.P[sp[1 - i]].t);
        const s = { t, ord: lu.map(x => ({ id: x.id, pos: x.pos })), idx: 0, pit: sp[i], used: new Set(lu.map(x => x.id).concat(sp[i])), pits: [sp[i]], dec: {} };
        s.bench = t.act.filter(id => !G.isP(this.P[id]) && !s.used.has(id) && !this.P[id].inj);
        s.pen = G.penOf(L, t).filter(id => id !== sp[i] && !this.P[id].inj);
        this.field(s); return s;
      });
      for (const s of this.s) { for (const x of s.ord) this.box[x.id] = nb(); this.pbox[s.pit] = np(); this.pbox[s.pit].gs = 1; }
      this.line[0].push(0);
    }
    field(s) { s.f = {}; for (const x of s.ord) if (x.pos !== 'DH') s.f[x.pos] = x.id; s.f.P = s.pit; }
    get off() { return this.s[this.half]; } get def() { return this.s[1 - this.half]; }
    get bat() { const s = this.off; return this.P[s.ord[s.idx].id]; } get pit() { return this.P[this.def.pit]; }
    // 지친 투수의 능력
    prate(p) {
      const u = G.formUp(p), x = this.pbox[p.id], rp = !x.gs, cap = this.cap(p, rp), over = Math.max(0, x.np - cap), f = over * .32 + (p.fat > 25 ? (p.fat - 25) * .12 : 0), q = p.r, m = (p.mor - 60) * .02;
      return { stf: q.stf + (u.stf || 0) + (rp && p.pos === 'RP' ? 5 : rp ? 3 : 0) - f + m, mov: q.mov + (u.mov || 0) - f * .8, ctl: q.ctl + (u.ctl || 0) + (rp ? 1 : 0) - f * .8 + m };
    }
    cap(p, rp) { return rp ? 12 + p.r.sta * .5 : 48 + p.r.sta * .75; }
    brate(p) { const f = p.fat > 45 ? (p.fat - 45) * .08 : 0, m = (p.mor - 60) * .025 - f; const u = G.formUp(p); return { con: p.r.con + m + (u.con || 0), gap: p.r.gap + (u.gap || 0), pow: p.r.pow + m + (u.pow || 0), eye: p.r.eye + (u.eye || 0), avk: p.r.avk + m + (u.avk || 0), spd: p.r.spd }; }
    wp() {
      if (this.over) return this.score[1] > this.score[0] ? 1 : this.score[1] < this.score[0] ? 0 : .5;
      const left = Math.max(0, (9 - this.inn)) * 2 + (this.half ? 0 : 1), re = G.reOf(this.bases, this.outs) - .5 * 0, n = left + (1 - this.outs / 3.3);
      const d = this.score[1] - this.score[0] + (this.half ? 1 : -1) * re + (this.half ? 0 : .52) + left % 2 * 0;
      return clamp(phi((d + .06 * this.s.length) / Math.sqrt(1.18 * Math.max(n, .25))), .002, .998);
    }
    // --- 바꾸기 ---
    newPit(si, id) { const s = this.s[si]; s.pit = id; s.used.add(id); s.pen = s.pen.filter(x => x !== id); s.pits.push(id); s.f.P = id; this.pbox[id] = this.pbox[id] || np(); this.pbox[id].in = { d: this.score[si] - this.score[1 - si], on: this.bases.filter(Boolean).length, o: this.outs, inn: this.inn }; return { k: 'sub', si, id, tx: `${s.t.nick} 투수 교체, ${G.POSK[this.P[id].pos] || '투수'} ${this.P[id].nm}` }; }
    pinchHit(si, id) {
      const s = this.s[si], slot = s.ord[s.idx], out = slot.id; s.bench = s.bench.filter(x => x !== id); s.used.add(id); slot.id = id; this.box[id] = this.box[id] || nb(); slot.ph = slot.pos === 'DH' ? 0 : 1; this.field(s);
      return { k: 'sub', si, id, tx: `${s.t.nick} 대타 ${this.P[id].nm} (${this.P[out].nm} 대신)` };
    }
    pinchRun(si, b, id) {
      const s = this.s[si], old = this.bases[b].id, slot = s.ord.find(x => x.id === old); s.bench = s.bench.filter(x => x !== id); s.used.add(id); slot.id = id; slot.ph = slot.pos === 'DH' ? 0 : 1; this.box[id] = this.box[id] || nb(); this.bases[b] = { ...this.bases[b], id }; this.field(s);
      return { k: 'sub', si, id, tx: `${s.t.nick} 대주자 ${this.P[id].nm} (${this.P[old].nm} 대신)` };
    }
    // 대타가 들어간 자리를 수비 나갈 때 알맞게 메움
    fixField(s) {
      for (const slot of s.ord) if (slot.ph) {
        slot.ph = 0; const p = this.P[slot.id]; if (G.defAt(p, slot.pos) >= 36) continue;
        const c = s.bench.map(id => [id, G.defAt(this.P[id], slot.pos)]).sort((a, b) => b[1] - a[1])[0];
        if (c && c[1] > G.defAt(p, slot.pos) + 4) { s.bench = s.bench.filter(x => x !== c[0]); s.used.add(c[0]); slot.id = c[0]; this.box[c[0]] = this.box[c[0]] || nb(); }
      }
      this.field(s);
    }
    // --- 컴퓨터 감독 ---
    aiPit(si) {
      const s = this.s[si], p = this.P[s.pit], x = this.pbox[s.pit]; if (!s.pen.length) return null;
      const d = this.score[si] - this.score[1 - si], rp = !x.gs, cap = this.cap(p, rp), on = this.bases.filter(Boolean).length, clean = !on && !this.outs, late = this.inn >= 7;
      const hk = G.strOf(s.t).hook * 6, role = s.t.pen || {}, cl = s.pen.includes(role.cl) && this.P[role.cl].fat < 40 ? role.cl : null, su = (role.su || []).filter(i => s.pen.includes(i) && this.P[i].fat < 38);
      let out = false;
      if (!rp) out = x.np > cap - hk + (clean ? 0 : 6) || hk > 0 && x.bf >= 18 && late && Math.abs(d) <= 2 && clean || x.r >= 6 && x.o < 18 || (x.np > cap - 10 && on >= 2 && Math.abs(d) <= 3) || x.r >= 8 || late && x.np > cap - 12 && clean && d >= 0 && d <= 4;
      else out = x.np > cap || clean && x.o >= 3 && x.np > cap - 13 || x.o >= 3 && clean && late && this.score[1 - si] !== this.score[si] || x.r >= 3 && x.o < 6;
      if (cl && s.pit !== cl && this.inn >= 9 && clean && d > 0 && d <= 3) return cl;
      if (s.pit === role.cl && x.np < cap + 6 && x.o < 6) return null;
      if (!out) return null;
      const rest = s.pen.filter(i => i !== role.cl), fresh = (a) => a.slice().sort((a, b) => (G.ovr(this.P[b], this.L.base) - this.P[b].fat * .7) - (G.ovr(this.P[a], this.L.base) - this.P[a].fat * .7));
      if (this.inn >= 9 && cl && (d === 0 || d > 0 && d <= 3)) return cl;
      if (late && d >= -1 && d <= 3 && su.length) return fresh(su)[0];
      const mid = rest.filter(i => !(role.su || []).includes(i)); const pool = mid.length ? mid : rest.length ? rest : s.pen;
      if (this.inn <= 5) return pool.slice().sort((a, b) => (this.P[b].r.sta - this.P[b].fat) - (this.P[a].r.sta - this.P[a].fat))[0];
      return Math.abs(d) <= 3 ? fresh(pool)[0] : pool.slice().sort((a, b) => this.P[a].fat - this.P[b].fat)[0];
    }
    aiPH(si) {
      const s = this.s[si], d = this.score[si] - this.score[1 - si]; if (this.inn < 7 || d > 1 || d < -4 || !s.bench.length) return null;
      const slot = s.ord[s.idx], cur = this.P[slot.id], v = (p) => G.batRuns(p, this.L.base, this.pit.t), base = v(cur);
      const c = s.bench.filter(i => slot.pos === 'DH' || G.defAt(this.P[i], slot.pos) >= 34 || s.bench.some(j => j !== i && G.defAt(this.P[j], slot.pos) >= 40)).map(i => [i, v(this.P[i])]).sort((a, b) => b[1] - a[1])[0];
      return c && c[1] > base + 12 && this.r.f() < .7 ? c[0] : null;
    }
    // 컴퓨터가 고르는 작전
    aiTac() {
      const t = {}, [a, b, c] = this.bases, d = this.score[this.half] - this.score[1 - this.half], r = this.r, S = G.strOf(this.off.t), ag = (this.off.t.ag ?? 1) * [.35, .65, 1, 1.45, 2][S.run + 2], bn = [0, .4, 1, 2, 3.4][S.bunt + 2];
      if (a && !b && this.outs < 3) { const q = this.P[a.id]; if (r.f() < .105 * ag * Math.exp((q.r.stl - 52) * .062) * (Math.abs(d) > 5 ? .2 : 1)) t.steal = 1; }
      else if (b && !c && this.outs === 1) { const q = this.P[b.id]; if (r.f() < .012 * ag * Math.exp((q.r.stl - 52) * .06)) t.steal = 1; }
      if (!t.steal && this.outs === 0 && (a || b) && !c && Math.abs(d) <= 1 && this.inn >= (S.bunt > 0 ? 6 - S.bunt * 2 : 6)) { const w = G.batRuns(this.bat, this.L.base); if (w < -4 + (S.bunt > 0 ? S.bunt * 7 : 0) && r.f() < .32 * bn) t.bunt = 1; }
      if (c && this.outs < 2 && this.inn >= 8 && d >= -1 && d <= 0) t.infin = 1;
      if (!t.steal && !t.bunt && a && !b && this.outs < 2 && r.f() < .015 * ag * [.2, .6, 1, 1.8, 3][S.run + 2]) t.hr = 1;
      const pw = this.bat; if (b && !a && this.outs === 2 && this.inn >= 8 && d >= -1 && d <= 1 && G.batRuns(pw, this.L.base) > 30 && r.f() < .5) t.ibb = 1;
      return t;
    }
    // 다음 타석 앞에서 컴퓨터가 할 교체(그편을 사람이 맡았으면 하지 않음)
    aiSubs() {
      const ev = [], di = 1 - this.half, oi = this.half;
      if (this.user !== di || this.auto) { const id = this.aiPit(di); if (id) ev.push(this.newPit(di, id)); }
      if (this.user !== oi || this.auto) { const id = this.aiPH(oi); if (id) ev.push(this.pinchHit(oi, id)); }
      return ev;
    }
    // --- 점수와 주자 ---
    runIn(run, ev, rbi) {
      const oi = this.half; if (oi === 1 && this.inn >= 9 && this.score[1] > this.score[0] && !this.hrun) return;   // 끝내기 점수가 난 뒤의 주자는 세지 않음
      this.score[oi]++; this.line[oi][this.inn - 1]++; this.box[run.id].r++; const pb = this.pbox[run.rp]; pb.r++; if (!run.ue && this.phantom < 3) pb.er++;
      if (rbi) this.box[ev.b].bi++; ev.runs = (ev.runs || 0) + 1; ev.home = (ev.home || []).concat(run.id);
      const d = this.score[oi] - this.score[1 - oi]; if (d === 1 && (this.lead === null || this.lead.si !== oi)) this.lead = { si: oi, w: this.s[oi].pit, l: run.rp }; if (d === 0) this.lead = null;
    }
    out(n = 1) { this.outs += n; this.phantom += n; this.pbox[this.def.pit].o += n; }
    fo(id, k, n = 1) { const f = this.fbox[id] || (this.fbox[id] = { po: 0, a: 0, e: 0, dr: 0 }); f[k] += n; }
    // 한 타석(또는 도루 하나)을 진행. tac: 작전, 없으면 컴퓨터가 고름
    step(tac) {
      if (this.over) return null; this.duel = tac?.duel || null;
      const r = this.r, L = this.L, oi = this.half, off = this.off, def = this.def, b = this.bat, p = this.pit, base = L.base, bs = this.bases, bx = this.box[b.id], px = this.pbox[p.id];
      const ai = this.aiTac(); tac = tac ? { ...ai, steal: 0, bunt: 0, hr: 0, ibb: 0, infin: 0, ...tac } : ai;
      if (tac.dDef) { const k = tac.dDef; tac.ibb = k === 'ibb' ? 1 : 0; tac.infin = k === 'infin' ? 1 : 0; }
      const ev = { k: 'pa', b: b.id, p: p.id, inn: this.inn, half: oi, o0: this.outs, sc0: this.score.slice(), bs0: bs.map(x => x && x.id), mv: [], tac, n: this.cnt++ };
      const mv = (id, f, t, out) => ev.mv.push([id, f, t, out ? 1 : 0]);
      // 도루
      if (tac.steal) {
        const f = bs[0] && !bs[1] ? 0 : bs[1] && !bs[2] ? 1 : -1;
        if (f >= 0) {
          const run = bs[f], q = this.P[run.id], c = this.P[def.f.C], pr = clamp(.735 + (q.r.stl - 55) * .0075 - (c.r.arm - 55) * .005 - (p.t === 'L' && !f ? .05 : 0) - (f ? .06 : 0), .25, .95);
          ev.k = 'sb'; ev.run = run.id; bs[f] = null;
          if (r.f() < pr) { bs[f + 1] = run; this.box[run.id].sb++; mv(run.id, f + 1, f + 2); ev.res = 'SB'; ev.tx = `${this.P[run.id].nm}, ${f + 2}루 도루 성공!`; }
          else { this.box[run.id].cs++; this.out(); this.fo(def.f.C, 'a'); this.fo(def.f[f ? '3B' : 'SS'], 'po'); mv(run.id, f + 1, f + 2, 1); ev.res = 'CS'; ev.tx = `${this.P[run.id].nm}, ${f + 2}루에서 태그 아웃. 포수 ${c.nm}의 송구가 빨랐어요.`; }
          return this.done(ev);
        }
      }
      bx.pa++; px.bf++;
      const adv = (from, to, rbi) => { const run = bs[from]; bs[from] = null; mv(run.id, from + 1, to + 1); if (to >= 3) this.runIn(run, ev, rbi); else bs[to] = run; };
      const push = () => { if (bs[0]) { if (bs[1]) { if (bs[2]) adv(2, 3, true); adv(1, 2); } adv(0, 1); } bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1); };
      if (tac.ibb) { bx.bb++; px.bb++; push(); ev.res = 'IBB'; ev.tx = `${b.nm} 고의사구, 1루로 걸어 나가요.`; ev.seq = ''; return this.done(ev, 1); }
      const hands = p.t, br = this.brate(b), pr = this.prate(p), M = G.mu(b, p, px.bf - 1, !px.gs), hm = oi ? .022 : -.022, o = { dk: M.k - hm, dbb: M.bb + hm * .5 }; ev.mu = M; M.q += hm * .4;
      // 번트
      if (tac.bunt) {
        px.np += 2; const s = br.con * .3 + br.spd * .2 + 25, u = r.f(), lead = bs[2] ? 2 : bs[1] ? 1 : bs[0] ? 0 : -1; ev.seq = r.f() < .5 ? 'X' : 'FX'; ev.ball = { t: 'BU', a: r.n(0, 26), d: r.n(12, 3), pos: r.pick(['P', '3B', 'C', '1B']) };
        if (u < .06 + (br.spd - 50) * .003 + (lead < 0 ? .06 : 0)) { bx.ab++; bx.h++; px.h++; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, i + 1, true); bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1); ev.res = '1B'; ev.hit = 1; ev.tx = `${b.nm}의 기습 번트 안타! 1루에서 살았어요.`; }
        else if (lead >= 0 && u < .62 + s * .004) { if (lead < 2 || this.outs < 2) bx.sh++; else bx.ab++; this.out(); this.fo(def.f['1B'], 'po'); this.fo(def.f[ev.ball.pos], 'a'); mv(b.id, 0, 1, 1); if (this.outs < 3) for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, i + 1, true); ev.res = 'SH'; ev.tx = `${b.nm}의 희생번트 성공. 주자가 한 베이스씩 나아가요.`; }
        else if (lead >= 0 && u < .88) { bx.ab++; this.out(); this.fo(def.f['3B'], 'po'); const ld = bs[lead]; bs[lead] = null; mv(ld.id, lead + 1, lead + 2, 1); for (let i = lead - 1; i >= 0; i--) if (bs[i]) adv(i, i + 1); bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1); ev.res = 'FC'; ev.tx = `${b.nm}의 번트가 너무 셌어요. 앞 주자 ${this.P[ld.id].nm} 아웃.`; }
        else { bx.ab++; this.out(); this.fo(def.f.C, 'po'); mv(b.id, 0, 1, 1); ev.res = 'OUT'; ev.ball.t = 'PU'; ev.tx = `${b.nm}의 번트가 떠올라 잡혔어요.`; }
        return this.done(ev, 1);
      }
      const du = tac.duel, q = G.paProb(br, pr, base, o); if (du) { q.bb = du.res === 'BB' ? 2 : -1; q.k = du.res === 'K' ? 2 : -1; } if (tac.cnt && !du) { const [B, S] = tac.cnt; q.k = Math.min(.85, q.k * [1, 1.3, 2.1][S] * [1, .9, .8, .65][B]); q.bb = Math.min(.75, q.bb * [1, .75, .45][S] * [1, 1.6, 2.9, 5.5][B]); } if (tac.hr) { q.k *= .97; q.bb *= .75; }
      const u = r.f();
      if (!du && u < G.RATE.hbp) { bx.hbp++; px.hb++; push(); ev.res = 'HBP'; ev.seq = this.seq('X', px, true); ev.tx = `${b.nm}, 몸에 맞는 공으로 1루에 나가요.`; return this.done(ev, 1); }
      if (r.f() < q.bb) { bx.bb++; px.bb++; push(); ev.res = 'BB'; ev.seq = this.seq('BB', px); ev.tx = `${b.nm} 볼넷.`; return this.done(ev, 1); }
      if (r.f() < q.k) {
        bx.ab++; bx.k++; px.k++; this.out(); this.fo(def.f.C, 'po'); ev.res = 'K'; ev.seq = this.seq('K', px); const look = ev.seq.endsWith('C'); mv(b.id, 0, 1, 1);
        ev.tx = look ? `${b.nm}, 꼼짝 못 하고 루킹 삼진.` : `${b.nm} 헛스윙 삼진!`;
        if (tac.hr && bs[0] && !bs[1] && this.outs < 3 && r.f() < .62) { const run = bs[0]; bs[0] = null; this.out(); this.box[run.id].cs++; mv(run.id, 1, 2, 1); ev.tx += ` 뛰던 ${this.P[run.id].nm}도 2루에서 아웃.`; }
        return this.done(ev, 1);
      }
      ev.seq = this.seq('X', px); bx.ab++;
      const side = M.side, pull = side === 'R' ? -1 : 1;   // 왼쪽(3루 쪽)이 음수
      // 맞는 순간: 타구 속도와 각도, 방향
      const bs0 = G.batSpd(b, 50 + br.pow - base.pow), pk = this.lastPt || 'ff', c = G.contact(r, br, pr, base, M, bs0, p.vel * G.PITCH[pk][1], p.gb, tac); if (du) { c.v = clamp(c.v * .3 + (66 + du.q * 106 + (br.pow - base.pow) * .7) * .7, 55, 188); c.la = c.la * (.45 - du.q * .2) + (19 + du.q * 4 + (M.at - 10) * .6 + (r.f() < .6 ? -1 : 1) * Math.pow(1 - du.q, 1) * 62) * (.55 + du.q * .2); } const pdir = M.pd + 9 + (c.la < 8 ? 6 : c.la > 28 ? -5 : 0) - clamp((p.vel - 146) * .25, -3, 3); let a = pull * r.n(pdir, 20);
      if (du && du.e != null) a = pull * clamp(12 - du.e * 640 + r.n(0, 13), -43, 43); if (tac.hr) a -= pull * 6; a = Math.abs(a) > 44 ? Math.sign(a) * r.n(37, 5) : a; a = clamp(a, -44, 44);
      const B = G.mkBall(c.v, c.la, a, this.air), wall = G.wallAt(L.teams[this.tid[1]].dim, a), ev0 = Math.round(c.v), la0 = Math.round(c.la), xw = G.xw(c.v, c.la), xb = G.xba(c.v, c.la);
      { const X = this.xb[b.id] = this.xb[b.id] || nx(), Y = this.xp[p.id] = this.xp[p.id] || nx(); for (const z of [X, Y]) { z.n++; z.v += c.v; z.l += c.la; if (c.v >= 153) z.hh++; if (G.isBrl(c.v, c.la)) z.br++; if (c.la >= 8 && c.la <= 32) z.sw++; z.xw += xw; z.xb += xb; if (c.la < 8) z.g++; if (a * pull > 15) z.pu++; z.mx = Math.max(z.mx, ev0); } const q = Y.pt?.[pk]; if (q) { q[3]++; q[4] += xw; } if (!this.post) { const k = ev0 * 1e6 + (la0 + 90) * 1e3 + Math.round(a + 45) * 10; ev.bl = k; (this.bl = this.bl || []).push([b.id, k]); } }
      const mark = (z) => { if (this.bl && ev.bl) this.bl[this.bl.length - 1][1] += z; };
      if (!B.gb && B.d > wall + 3.2) {
        const run = bs.filter(Boolean).length + 1; bx.h++; bx.hr++; px.h++; px.hr++; mark(4);
        this.hrun = 1; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, 3, true); this.runIn({ id: b.id, rp: p.id }, ev, true); this.hrun = 0; mv(b.id, 0, 4);
        const dist = Math.round(B.d); ev.res = 'HR'; ev.hit = 1; ev.ball = { t: 'HR', a, d: dist, pos: a < -14 ? 'LF' : a > 14 ? 'RF' : 'CF', ev: ev0, la: la0, xb };
        ev.tx = `${b.nm}, ${G.dirK(a)} 담장을 넘기는 ${run === 4 ? '만루 홈런!!' : run > 1 ? run + '점 홈런!' : '솔로 홈런!'} 비거리 ${dist}미터.`; return this.done(ev, 1);
      }
      // 수비: 타구가 떨어질 자리에 누가 닿을 수 있나
      const dvs = {}; for (const k in G.SPOT) dvs[k] = k === 'P' ? 50 : k === 'C' ? 50 : G.defAt(this.P[def.f[k]], k); const sh = this.shiftOf(def.t, b, M, tac), hs = this.lhit + (br.con - base.con) * .0062 - (pr.mov - base.mov) * .002;
      const Q = G.reach(B, dvs, sh, hs, tac.infin), Q0 = G.reach(B, null, undefined, hs); let who = null; for (const [k, z] of Q.L) if (r.f() < z) { who = k; break; }
      const nr = Q0.L.slice().sort((x, y) => y[1] - x[1])[0]; let pos = who || (nr ? nr[0] : B.gb ? (a < 0 ? 'SS' : '2B') : a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF');
      const ty = B.gb ? 'GB' : c.la >= 50 ? 'PU' : c.la < 24 ? 'LD' : 'FB', inf = B.gb && who && r.f() < G.beat(B, who, br.spd + (tac.hr ? 25 : 0), side === 'L', this.P[def.f[who]].r.arm ?? 50), hit = !who || inf, linIn = !B.gb && who && who[1] !== 'F';
      const fid = def.f[pos], F = this.P[fid], dv = dvs[pos], run1 = bs[0], run2 = bs[1], run3 = bs[2]; if (nr && nr[0] !== 'P') this.fo(def.f[nr[0]], 'dr', ((who ? 1 : 0) - (1 - Q0.q)) * .78);   // 평균 수비수보다 막아 낸 점수
      ev.ball = { t: ty, a, d: B.gb ? 34 : Math.max(8, Math.round(Math.min(B.d, wall - 1))), pos, ev: ev0, la: la0, xb };
      if (hit) {
        bx.h++; px.h++; const v = r.f(), spd = (z) => (this.P[z.id].r.spd - 50) * .008, two = this.outs === 2 ? .2 : 0, go = tac.hr ? .25 : 0, [p2, p3] = inf ? [0, 0] : G.bases(B, br.spd, br.gap - base.gap), n = v < p3 ? 3 : v < p3 + p2 ? 2 : 1; mark(n);
        ev.hit = 1; ev.res = n + 'B';
        if (n === 3) { bx.t++; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, 3, true); bs[2] = { id: b.id, rp: p.id }; mv(b.id, 0, 3); ev.ball.d = Math.round(Math.max(ev.ball.d, wall - r.i(3, 14))); }
        else if (n === 2) {
          bx.d++; if (B.gb) ev.ball.d = r.i(74, 90); if (bs[2]) adv(2, 3, true); if (bs[1]) adv(1, 3, true); if (bs[0]) { if (r.f() < .4 + spd(run1) + two + go) adv(0, 3, true); else adv(0, 2); }
          bs[1] = { id: b.id, rp: p.id }; mv(b.id, 0, 2);
        } else {
          ev.inf = inf ? 1 : 0; if (B.gb) ev.ball.d = inf ? 36 : r.i(58, 78);
          if (bs[2]) adv(2, 3, true);
          if (bs[1]) { const pr2 = inf ? .05 : .56 + spd(run2) + two + go - ((def.f[a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF'] ? this.P[def.f[a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF']].r.arm : 50) - 50) * .005 + sh.d * .012; if (r.f() < pr2) { if (r.f() < .035) { bs[1] = null; mv(run2.id, 2, 4, 1); this.out(); this.fo(def.f.C, 'po'); ev.thr = run2.id; } else adv(1, 3, true); } else if (!inf || !bs[2]) adv(1, 2); }
          if (this.outs < 3 && bs[0]) { if (!inf && !bs[2] && r.f() < .27 + spd(run1) + (a > 8 ? .16 : -.05) + go) adv(0, 2); else if (!bs[1]) adv(0, 1); else { if (!bs[2]) adv(1, 2); adv(0, 1); } }
          bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1);
        }
        ev.tx = G.hitTx(r, ev, b, n) + (ev.thr ? ` 홈까지 뛴 ${this.P[ev.thr].nm}는 아웃!` : '');
        return this.done(ev, 1);
      }
      // 실책
      const er = (ty === 'GB' ? .031 : ty === 'PU' ? .006 : .009) * Math.exp(-(F.r.hnd - 52) * .03) * (pos === 'P' ? 1.2 : 1);
      if (r.f() < er) {
        this.err[1 - oi]++; this.fo(fid, 'e'); this.phantom++; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, i + 1, false); bs[0] = { id: b.id, rp: p.id, ue: 1 }; mv(b.id, 0, 1); ev.res = 'E'; ev.tx = `${G.POSK[pos]} ${F.nm}의 실책! ${josa(b.nm, '이', '가')} 1루에서 살아요.`; return this.done(ev, 1);
      }
      ev.res = 'OUT';
      if (ty === 'GB') {
        const can = run1 && this.outs < 2, dp = can && !tac.hr && !tac.infin && r.f() < clamp(.5 - (br.spd - 50) * .006 + (dv - 50) * .003 - (Math.abs(a) > 38 ? .2 : 0), .15, .75);
        if (dp) { this.out(2); this.fo(def.f['1B'], 'po'); this.fo(def.f[pos === 'SS' || pos === '3B' ? '2B' : 'SS'], 'po'); this.fo(def.f[pos === 'SS' || pos === '3B' ? '2B' : 'SS'], 'a'); this.fo(fid, 'a'); bs[0] = null; mv(run1.id, 1, 2, 1); mv(b.id, 0, 1, 1); bx.gdp++; ev.res = 'GDP'; if (this.outs < 3) { if (bs[2]) adv(2, 3, false); if (bs[1]) adv(1, 2); } ev.tx = `${G.POSK[pos]} 앞 땅볼, 병살타! 한꺼번에 아웃 둘.`; }
        else if (can && tac.infin && run2 && run3) { this.out(); if (pos === 'C') this.fo(fid, 'po'); else { this.fo(fid, 'a'); this.fo(def.f.C, 'po'); } bs[2] = null; mv(run3.id, 3, 4, 1); adv(1, 2); adv(0, 1); bs[0] = { id: b.id, rp: run3.rp }; mv(b.id, 0, 1); ev.res = 'FC'; ev.tx = `${G.POSK[pos]} 앞 땅볼. 앞으로 나온 수비가 홈으로 던져 3루 주자 ${josa(this.P[run3.id].nm, '을', '를')} 잡았어요.`; }
        else if (can && !tac.hr && r.f() < .42) { this.out(); this.fo(fid, 'a'); this.fo(def.f[pos === 'SS' || pos === '3B' ? '2B' : 'SS'], 'po'); bs[0] = null; mv(run1.id, 1, 2, 1); if (bs[2] && this.outs < 3 && !tac.infin) adv(2, 3, true); if (bs[1]) adv(1, 2); bs[0] = { id: b.id, rp: run1.rp }; mv(b.id, 0, 1); ev.res = 'FC'; ev.tx = `${G.POSK[pos]} 앞 땅볼. 1루 주자가 2루에서 아웃되고 ${josa(b.nm, '은', '는')} 1루에 살아요.`; }
        else {
          this.out(); if (pos === '1B') this.fo(fid, 'po'); else { this.fo(fid, 'a'); this.fo(def.f['1B'], 'po'); } mv(b.id, 0, 1, 1);
          if (this.outs < 3) { if (bs[2] && (r.f() < (tac.infin ? .12 : .52) || bs[1] && bs[0])) adv(2, 3, true); if (bs[1] && !bs[2] && (a > -6 || bs[0])) adv(1, 2); if (bs[0] && !bs[1]) adv(0, 1); }
          ev.tx = `${G.POSK[pos]} ${F.nm} 앞 땅볼, 1루에서 아웃.` + (ev.runs ? ' 그 사이 3루 주자가 홈에 들어왔어요.' : '');
        }
      } else {
        this.out(); this.fo(fid, 'po'); mv(b.id, 0, 1, 1);
        if (tac.hr && run1 && !run2 && ty === 'LD' && this.outs < 3 && r.f() < .55) { bs[0] = null; this.out(); this.fo(def.f['1B'], 'po'); mv(run1.id, 1, 1, 1); ev.dbl = run1.id; }
        if (ty === 'FB' && this.outs < 3) { if (bs[2] && r.f() < .74 + (this.P[run3.id].r.spd - 50) * .008 + clamp((ev.ball.d - 88) * .012, -.9, .3) - (F.r.arm - 50) * .006) { adv(2, 3, true); bx.ab--; bx.sf++; ev.res = 'SF'; } if (bs[1] && !bs[2] && a > -10 && r.f() < .22) adv(1, 2); }
        ev.tx = ev.res === 'SF' ? `${G.POSK[pos]} 쪽 깊은 뜬공. 3루 주자가 태그업해서 득점! 희생플라이.` : ty === 'LD' ? `${b.nm}의 잘 맞은 타구가 ${G.POSK[pos]} ${F.nm}의 글러브로 빨려 들어가요.${ev.dbl ? ` 뛰던 ${josa(this.P[ev.dbl].nm, '은', '는')} 돌아오지 못해 함께 아웃.` : ''}` : ty === 'PU' ? `${b.nm}, ${G.POSK[pos]} 뜬공으로 물러나요.` : `${G.POSK[pos]} ${F.nm}, 뒤로 물러나며 뜬공을 잡아요.`;
      }
      return this.done(ev, 1);
    }
    // 공 하나하나의 결과 글자: B 볼, C 지켜본 스트라이크, S 헛스윙, F 파울, X 침. 공 개수도 여기서 셈
    // 수비 자리를 옮긴 각도
    shiftOf(t, b, M, tac) { const k = tac.sh || G.strOf(t).sh, s = M.side === 'R' ? -1 : 1, w = clamp((M.pd - 3) / 8, -1, 1) * (G.coach ? .4 + .15 * G.coach(this.L, t, 'anl').lv + (G.coach(this.L, t, 'anl').sp === 'sh' ? .15 : 0) : .8), o = { i: 0, o: 0, d: 0 }; if (k === 'pull') { o.i = s * 6; o.o = s * 6; } else if (k === 'auto') { o.i = s * w * 6; o.o = s * w * 5; o.d = clamp((b.r.pow - this.L.base.pow) * .16, -4, 4); } else if (k === 'deep') o.d = 6; else if (k === 'shal') o.d = -7; return o; }
    seq(k, px, hbp) { if (this.duel) { const d = this.duel; px.np += d.seq.length; this.pts = d.pts; this.lastPt = d.pts.split(' ').at(-1); return d.seq; }
      const r = this.r; let nb0, s, end;
      if (k === 'K') { nb0 = r.w([.2, .32, .3, .18]); s = 2; end = r.f() < .24 ? 'C' : 'S'; } else if (k === 'BB') { nb0 = 3; s = r.w([.16, .36, .48]); end = 'B'; } else { nb0 = r.w([.33, .32, .22, .13]); s = r.w([.34, .33, .33]); end = hbp ? 'H' : 'X'; if (hbp && nb0 === 3) nb0 = 2; }
      const a = []; for (let i = 0; i < nb0; i++) a.push('B'); for (let i = 0; i < s; i++) a.push('s'); r.shuffle(a); let ns = 0; const out = [];
      for (const c of a) { if (c === 'B') out.push('B'); else { ns++; out.push(r.f() < .44 ? 'C' : r.f() < .48 ? 'S' : 'F'); } if (ns === 2) while (r.f() < .22) out.push('F'); }
      out.push(end); px.np += out.length;
      // 공마다 구종을 고르고 분석 기록에 더함
      const p = this.pit, b = this.bat, M = G.mixOf(p, (b.b === 'S' ? (p.t === 'R' ? 'L' : 'R') : b.b) === p.t).u, ks = Object.keys(M), w1 = ks.map(q => M[q]), w2 = ks.map(q => M[q] * G.WH[q] * Math.exp((p.pt[q] - 50) / 30)), X = this.xb[b.id] = this.xb[b.id] || nx(), Y = this.xp[p.id] = this.xp[p.id] || nx(); Y.pt = Y.pt || {}; let pts = '';
      for (const c of out) { const q = ks[r.w(c === 'S' ? w2 : w1)], e = Y.pt[q] = Y.pt[q] || [0, 0, 0, 0, 0], sw = c === 'S' || c === 'F' || c === 'X', wh = c === 'S'; e[0]++; if (sw) { e[1]++; X.s++; Y.s++; } if (wh) { e[2]++; X.w++; Y.w++; } X.p++; Y.p++; pts += q + ' '; this.lastPt = q; } this.pts = pts.trim();
      return out.join('');
    }
    done(ev, pa) { if (ev.seq) ev.pts = this.pts;
      const oi = this.half, off = this.off; ev.o1 = this.outs; ev.sc = this.score.slice(); ev.np = this.pbox[ev.p].np;
      if (pa) off.idx = (off.idx + 1) % 9;
      const walk = oi === 1 && this.inn >= 9 && this.score[1] > this.score[0];
      if (walk) { this.over = true; ev.walk = 1; ev.end = 1; if (ev.runs) ev.tx += ' 끝내기!'; }
      else if (this.outs >= 3) {
        ev.lob = this.bases.filter(Boolean).length; ev.end = 1; this.outs = 0; this.phantom = 0; this.bases = [null, null, null];
        const max = this.post ? 15 : 11;
        if (oi === 0) { if (this.inn >= 9 && this.score[1] > this.score[0]) this.over = true; else { this.half = 1; this.line[1].push(0); this.fixField(this.s[0]); } }
        else if (this.inn >= 9 && this.score[0] !== this.score[1] || this.inn >= max) this.over = true;
        else { this.half = 0; this.inn++; this.line[0].push(0); this.fixField(this.s[1]); }
      }
      ev.bs1 = this.bases.map(x => x && x.id);
      const w = this.wp(); ev.wpa = w - this.wpH[this.wpH.length - 1]; this.wpH.push(w); if (this.over) this.finish(); return ev;
    }
    finish() {
      const [a, h] = this.score; this.res = { a: this.tid[0], h: this.tid[1], sa: a, sh: h };
      if (a === h) return; const wi = h > a ? 1 : 0, li = 1 - wi, W = this.s[wi], ld = this.lead; let w = ld ? ld.w : W.pits[0];
      if (w === W.pits[0] && this.pbox[w].o < 15 && W.pits.length > 1) w = W.pits.slice(1).sort((x, y) => (this.pbox[y].o * 2 - this.pbox[y].r * 3) - (this.pbox[x].o * 2 - this.pbox[x].r * 3))[0];
      this.res.w = w; this.res.l = ld ? ld.l : this.s[li].pits[0]; const last = W.pits[W.pits.length - 1], lx = this.pbox[last];
      if (last !== w && lx.in && lx.o && lx.in.d > 0 && (lx.in.d <= 3 && lx.o >= 3 || lx.in.d <= lx.in.on + 2 || lx.o >= 9)) this.res.s = last;
      this.res.hd = W.pits.concat(this.s[li].pits).filter(id => { const x = this.pbox[id]; return x.in && x.in.d > 0 && x.in.d <= 3 && x.o && id !== w && id !== this.res.s && id !== this.res.l && id !== last && x.r < x.in.d; });
      let best = null; for (const s of [W]) { for (const x of [...s.used]) { const b = this.box[x], p = this.pbox[x]; const v = (b ? b.h + b.d + b.t * 2 + b.hr * 3 + b.bi * 1.2 + b.r * .6 + b.bb * .5 : 0) + (p ? p.o * .42 + p.k * .25 - p.er * 1.7 - p.h * .2 : 0); if (!best || v > best[1]) best = [x, v]; } } this.res.mvp = best[0];
    }
    // 컴퓨터끼리 끝까지
    sim() { while (!this.over) { this.aiSubs(); this.step(); } return this.res; }
  };
  G.wallAt = (dim, a) => { const x = (clamp(a, -45, 45) + 45) / 22.5, i = Math.min(3, Math.floor(x)); return dim[i] + (dim[i + 1] - dim[i]) * (x - i); };
  G.dirK = (a) => a < -28 ? '왼쪽' : a < -9 ? '좌중간' : a < 9 ? '가운데' : a < 28 ? '우중간' : '오른쪽';
  G.hitTx = (r, ev, b, n) => {
    const d = G.dirK(ev.ball.a), rn = ev.runs ? ` 주자 ${ev.runs === 1 ? '한 명' : ev.runs === 2 ? '두 명' : '세 명'}이 홈으로!` : '';
    if (ev.inf) return `${b.nm}, 깊은 땅볼을 치고 전력 질주. 내야안타!` + rn;
    if (n === 3) return `${d} 깊숙이 빠졌어요. ${b.nm} 3루까지, 3루타!` + rn;
    if (n === 2) return r.pick([`${d}을 가르는 2루타!`, `${b.nm}의 타구가 ${d} 담장 앞까지 굴러가요. 2루타!`, `${d} 라인 드라이브, 여유 있게 2루에!`]).replace('가운데을', '가운데를') + rn;
    return (ev.ball.t === 'GB' ? r.pick(['내야를 뚫고 나가는 안타.', '수비 사이로 빠져나가는 안타.']) : r.pick([`${d} 앞에 떨어지는 안타!`, `${b.nm}, ${d} 쪽으로 깨끗한 안타!`])) + rn;
  };
}
