// 한 경기: 타석마다 확률로 결과를 뽑고, 주자·아웃·점수·기록을 굴린다
{
  const { clamp, il, josa } = G;
  const LBAB = { GB: -.92, LD: 1.15, FB: -1.76, PU: -4.1 };
  const nb = () => ({ pa: 0, ab: 0, h: 0, d: 0, t: 0, hr: 0, r: 0, bi: 0, bb: 0, k: 0, hbp: 0, sb: 0, cs: 0, sf: 0, sh: 0, gdp: 0 });
  const np = () => ({ o: 0, h: 0, r: 0, er: 0, bb: 0, k: 0, hr: 0, hb: 0, bf: 0, np: 0 });
  G.nb = nb; G.np = np;
  // 승리 확률: 지금 점수 차와 남은 공격에서 어림잡음
  const RE = [[.5, .27, .1], [.9, .54, .23], [1.14, .7, .33], [1.41, .97, .37], [1.5, .94, .45], [1.82, 1.2, .51], [2.02, 1.42, .6], [2.36, 1.6, .78]];
  const phi = (z) => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), q = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - q : q; };
  G.reOf = (b, o) => o > 2 ? 0 : RE[[0, 1, 2, 4, 3, 5, 6, 7][(b[0] ? 1 : 0) + (b[1] ? 2 : 0) + (b[2] ? 4 : 0)]][o];

  G.Game = class {
    // L 리그, a 원정, h 홈 구단 번호, o: {rng, post, user: 직접 지휘하는 편(0 원정, 1 홈, null)}
    constructor(L, a, h, o = {}) {
      this.L = L; this.r = o.rng || L.rng; this.post = !!o.post; this.user = o.user ?? null; this.tid = [a, h]; this.P = L.P;
      const park = L.teams[h]; this.lhr = Math.log(park.hr) * .95; this.lhit = Math.log(park.hit) * 1.3 + (L.tune || 0);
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
      const x = this.pbox[p.id], rp = !x.gs, cap = this.cap(p, rp), over = Math.max(0, x.np - cap), f = over * .32 + (p.fat > 25 ? (p.fat - 25) * .12 : 0), q = p.r, m = (p.mor - 60) * .02;
      return { stf: q.stf + (rp && p.pos === 'RP' ? 5 : rp ? 3 : 0) - f + m, mov: q.mov - f * .8, ctl: q.ctl + (rp ? 1 : 0) - f * .8 + m };
    }
    cap(p, rp) { return rp ? 12 + p.r.sta * .5 : 48 + p.r.sta * .75; }
    brate(p) { const f = p.fat > 45 ? (p.fat - 45) * .08 : 0, m = (p.mor - 60) * .025 - f; return { con: p.r.con + m, gap: p.r.gap, pow: p.r.pow + m, eye: p.r.eye, avk: p.r.avk + m, spd: p.r.spd }; }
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
      const role = s.t.pen || {}, cl = s.pen.includes(role.cl) && this.P[role.cl].fat < 40 ? role.cl : null, su = (role.su || []).filter(i => s.pen.includes(i) && this.P[i].fat < 38);
      let out = false;
      if (!rp) out = x.np > cap + (clean ? 0 : 6) || x.r >= 6 && x.o < 18 || (x.np > cap - 10 && on >= 2 && Math.abs(d) <= 3) || x.r >= 8 || late && x.np > cap - 12 && clean && d >= 0 && d <= 4;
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
      const t = {}, [a, b, c] = this.bases, d = this.score[this.half] - this.score[1 - this.half], r = this.r, ag = this.off.t.ag ?? 1;
      if (a && !b && this.outs < 3) { const q = this.P[a.id]; if (r.f() < .105 * ag * Math.exp((q.r.stl - 52) * .062) * (Math.abs(d) > 5 ? .2 : 1)) t.steal = 1; }
      else if (b && !c && this.outs === 1) { const q = this.P[b.id]; if (r.f() < .012 * ag * Math.exp((q.r.stl - 52) * .06)) t.steal = 1; }
      if (!t.steal && this.outs === 0 && (a || b) && !c && Math.abs(d) <= 1 && this.inn >= 6) { const w = G.batRuns(this.bat, this.L.base); if (w < -4 && r.f() < .32) t.bunt = 1; }
      if (c && this.outs < 2 && this.inn >= 8 && d >= -1 && d <= 0) t.infin = 1;
      if (!t.steal && !t.bunt && a && !b && this.outs < 2 && r.f() < .015 * ag) t.hr = 1;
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
      const oi = this.half; this.score[oi]++; this.line[oi][this.inn - 1]++; this.box[run.id].r++; const pb = this.pbox[run.rp]; pb.r++; if (!run.ue && this.phantom < 3) pb.er++;
      if (rbi) this.box[ev.b].bi++; ev.runs = (ev.runs || 0) + 1; ev.home = (ev.home || []).concat(run.id);
      const d = this.score[oi] - this.score[1 - oi]; if (d === 1 && (this.lead === null || this.lead.si !== oi)) this.lead = { si: oi, w: this.s[oi].pit, l: run.rp }; if (d === 0) this.lead = null;
    }
    out(n = 1) { this.outs += n; this.phantom += n; this.pbox[this.def.pit].o += n; }
    fo(id, k, n = 1) { const f = this.fbox[id] || (this.fbox[id] = { po: 0, a: 0, e: 0, dr: 0 }); f[k] += n; }
    // 한 타석(또는 도루 하나)을 진행. tac: 작전, 없으면 컴퓨터가 고름
    step(tac) {
      if (this.over) return null;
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
      const hands = p.t, br = this.brate(b), pr = this.prate(p), o = { edge: G.plat(b, hands) + (oi ? .022 : -.022), lhr: this.lhr, lhit: this.lhit };
      // 번트
      if (tac.bunt) {
        px.np += 2; const s = br.con * .3 + br.spd * .2 + 25, u = r.f(), lead = bs[2] ? 2 : bs[1] ? 1 : bs[0] ? 0 : -1; ev.seq = r.f() < .5 ? 'X' : 'FX'; ev.ball = { t: 'BU', a: r.n(0, 26), d: r.n(12, 3), pos: r.pick(['P', '3B', 'C', '1B']) };
        if (u < .06 + (br.spd - 50) * .003 + (lead < 0 ? .06 : 0)) { bx.ab++; bx.h++; px.h++; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, i + 1, true); bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1); ev.res = '1B'; ev.hit = 1; ev.tx = `${b.nm}의 기습 번트 안타! 1루에서 살았어요.`; }
        else if (lead >= 0 && u < .62 + s * .004) { if (lead < 2 || this.outs < 2) bx.sh++; else bx.ab++; this.out(); this.fo(def.f['1B'], 'po'); this.fo(def.f[ev.ball.pos], 'a'); mv(b.id, 0, 1, 1); if (this.outs < 3) for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, i + 1, true); ev.res = 'SH'; ev.tx = `${b.nm}의 희생번트 성공. 주자가 한 베이스씩 나아가요.`; }
        else if (lead >= 0 && u < .88) { bx.ab++; this.out(); this.fo(def.f['3B'], 'po'); const ld = bs[lead]; bs[lead] = null; mv(ld.id, lead + 1, lead + 2, 1); for (let i = lead - 1; i >= 0; i--) if (bs[i]) adv(i, i + 1); bs[0] = { id: b.id, rp: p.id }; mv(b.id, 0, 1); ev.res = 'FC'; ev.tx = `${b.nm}의 번트가 너무 셌어요. 앞 주자 ${this.P[ld.id].nm} 아웃.`; }
        else { bx.ab++; this.out(); this.fo(def.f.C, 'po'); mv(b.id, 0, 1, 1); ev.res = 'OUT'; ev.ball.t = 'PU'; ev.tx = `${b.nm}의 번트가 떠올라 잡혔어요.`; }
        return this.done(ev, 1);
      }
      const q = G.paProb(br, pr, base, o); if (tac.hr) { q.k *= .93; q.hr *= .75; q.ba += .06; q.bb *= .8; }
      const u = r.f();
      if (u < G.RATE.hbp) { bx.hbp++; px.hb++; push(); ev.res = 'HBP'; ev.seq = this.seq('X', px, true); ev.tx = `${b.nm}, 몸에 맞는 공으로 1루에 나가요.`; return this.done(ev, 1); }
      if (r.f() < q.bb) { bx.bb++; px.bb++; push(); ev.res = 'BB'; ev.seq = this.seq('BB', px); ev.tx = `${b.nm} 볼넷.`; return this.done(ev, 1); }
      if (r.f() < q.k) {
        bx.ab++; bx.k++; px.k++; this.out(); this.fo(def.f.C, 'po'); ev.res = 'K'; ev.seq = this.seq('K', px); const look = ev.seq.endsWith('C'); mv(b.id, 0, 1, 1);
        ev.tx = look ? `${b.nm}, 꼼짝 못 하고 루킹 삼진.` : `${b.nm} 헛스윙 삼진!`;
        if (tac.hr && bs[0] && !bs[1] && this.outs < 3 && r.f() < .5) { const run = bs[0]; bs[0] = null; this.out(); this.box[run.id].cs++; mv(run.id, 1, 2, 1); ev.tx += ` 뛰던 ${this.P[run.id].nm}도 2루에서 아웃.`; }
        return this.done(ev, 1);
      }
      ev.seq = this.seq('X', px); bx.ab++;
      const side = b.b === 'S' ? (hands === 'R' ? 'L' : 'R') : b.b, pull = side === 'R' ? -1 : 1;   // 왼쪽(3루 쪽)이 음수
      if (r.f() < q.hr) {
        const a = clamp(pull * r.n(16, 17), -43, 43), run = bs.filter(Boolean).length + 1; bx.h++; bx.hr++; px.h++; px.hr++;
        for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, 3, true); this.runIn({ id: b.id, rp: p.id }, ev, true); mv(b.id, 0, 4);
        const wall = G.wallAt(L.teams[this.tid[1]].dim, a), dist = Math.round(wall + Math.abs(r.n(3, 9)) + (b.r.pow - 40) * .12); ev.res = 'HR'; ev.hit = 1; ev.ball = { t: 'HR', a, d: dist, pos: a < -14 ? 'LF' : a > 14 ? 'RF' : 'CF' };
        ev.tx = `${b.nm}, ${G.dirK(a)} 담장을 넘기는 ${run === 4 ? '만루 홈런!!' : run > 1 ? run + '점 홈런!' : '솔로 홈런!'} 비거리 ${dist}미터.`; return this.done(ev, 1);
      }
      // 인플레이
      const gb = clamp(.44 + (p.gb - 46) * .006 - (b.r.pow - 50) * .0015, .25, .62), rest = 1 - gb, ty = ['GB', 'LD', 'FB', 'PU'][r.w([gb, rest * .37, rest * .5, rest * .13])];
      let a = ty === 'GB' ? pull * r.n(10, 20) : pull * r.n(3, 21); a = clamp(a, -44, 44); let pos;
      if (ty === 'GB') pos = a < -26 ? '3B' : a < -4 ? 'SS' : a < 3 && r.f() < .5 ? 'P' : a < 24 ? '2B' : '1B'; else if (ty === 'PU') pos = r.pick(['3B', 'SS', '2B', '1B', 'C', '2B', 'SS']); else pos = a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF';
      const linIn = ty === 'LD' && r.f() < .24; if (linIn) pos = a < -24 ? '3B' : a < 0 ? 'SS' : a < 22 ? '2B' : '1B';
      const fid = def.f[pos], F = this.P[fid], dv = pos === 'P' ? 50 : G.defAt(F, pos), fl = -(dv - 50) * G.CO.fld / 10 * (ty === 'PU' ? .3 : pos === '1B' ? .7 : 1);
      const ph0 = il(LBAB[ty] + q.ba + (ty === 'GB' ? (br.spd - 50) * .006 + (tac.infin ? .5 : 0) + (tac.hr ? .25 : 0) : 0) - (linIn ? 1.6 : 0)), hit = r.f() < il(G.lo(ph0) + fl), run1 = bs[0], run2 = bs[1], run3 = bs[2];
      if (!hit || ph0 < .9) this.fo(fid, 'dr', (hit ? 0 : 1) * .78 - (1 - ph0) * .78 );   // 평균 수비수보다 막아 낸 점수
      ev.ball = { t: ty, a, d: ty === 'GB' ? 34 : linIn ? 36 : ty === 'PU' ? r.i(18, 42) : ty === 'LD' ? r.i(62, 92) : r.i(74, 104), pos };
      if (hit) {
        bx.h++; px.h++; const x = clamp(ty === 'GB' ? (Math.abs(a) > 34 ? .3 : .02) : linIn ? .03 : (ty === 'LD' ? .27 : .56) + (br.gap - base.gap) * .0062 + (Math.abs(a) > 8 && Math.abs(a) < 24 ? .05 : -.04), .01, .85), t3 = ty === 'GB' || linIn ? 0 : clamp(.032 + (br.spd - 50) * .0022 + (a > 5 ? .012 : -.01), .002, .15);
        const v = r.f(), n = v < t3 ? 3 : v < t3 + x ? 2 : 1, spd = (z) => (this.P[z.id].r.spd - 50) * .008, two = this.outs === 2 ? .2 : 0, go = tac.hr ? .25 : 0;
        ev.hit = 1; ev.res = n + 'B';
        if (n === 3) { bx.t++; for (let i = 2; i >= 0; i--) if (bs[i]) adv(i, 3, true); bs[2] = { id: b.id, rp: p.id }; mv(b.id, 0, 3); ev.ball.d = Math.round(G.wallAt(L.teams[this.tid[1]].dim, a) - r.i(1, 8)); }
        else if (n === 2) {
          bx.d++; ev.ball.d = Math.round(G.wallAt(L.teams[this.tid[1]].dim, a) - r.i(2, 16)); if (bs[2]) adv(2, 3, true); if (bs[1]) adv(1, 3, true); if (bs[0]) { if (r.f() < .4 + spd(run1) + two + go) adv(0, 3, true); else adv(0, 2); }
          bs[1] = { id: b.id, rp: p.id }; mv(b.id, 0, 2);
        } else {
          const inf = ty === 'GB' && r.f() < .16; ev.inf = inf ? 1 : 0; if (ty === 'GB') ev.ball.d = inf ? 36 : r.i(58, 78);
          if (bs[2]) adv(2, 3, true);
          if (bs[1]) { const pr2 = inf ? .05 : .56 + spd(run2) + two + go - ((def.f[a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF'] ? this.P[def.f[a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF']].r.arm : 50) - 50) * .005; if (r.f() < pr2) { if (r.f() < .035) { bs[1] = null; mv(run2.id, 2, 4, 1); this.out(); this.fo(def.f.C, 'po'); ev.thr = run2.id; } else adv(1, 3, true); } else if (!inf || !bs[2]) adv(1, 2); }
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
        else if (can && !tac.hr && r.f() < .42) { this.out(); this.fo(fid, 'a'); this.fo(def.f[pos === 'SS' || pos === '3B' ? '2B' : 'SS'], 'po'); bs[0] = null; mv(run1.id, 1, 2, 1); if (bs[2] && this.outs < 3 && !tac.infin) adv(2, 3, true); if (bs[1]) adv(1, 2); bs[0] = { id: b.id, rp: run1.rp }; mv(b.id, 0, 1); ev.res = 'FC'; ev.tx = `${G.POSK[pos]} 앞 땅볼. 1루 주자가 2루에서 아웃되고 ${josa(b.nm, '은', '는')} 1루에 살아요.`; }
        else {
          this.out(); if (pos === '1B') this.fo(fid, 'po'); else { this.fo(fid, 'a'); this.fo(def.f['1B'], 'po'); } mv(b.id, 0, 1, 1);
          if (this.outs < 3) { if (bs[2] && (r.f() < (tac.infin ? .12 : .52) || bs[1] && bs[0])) adv(2, 3, true); if (bs[1] && !bs[2] && (a > -6 || bs[0])) adv(1, 2); if (bs[0] && !bs[1]) adv(0, 1); }
          ev.tx = `${G.POSK[pos]} ${F.nm} 앞 땅볼, 1루에서 아웃.` + (ev.runs ? ' 그 사이 3루 주자가 홈에 들어왔어요.' : '');
        }
      } else {
        this.out(); this.fo(fid, 'po'); mv(b.id, 0, 1, 1);
        if (ty === 'FB' && this.outs < 3) { if (bs[2] && r.f() < .74 + (this.P[run3.id].r.spd - 50) * .008 + (ev.ball.d - 88) * .012 - (F.r.arm - 50) * .006) { adv(2, 3, true); bx.ab--; bx.sf++; ev.res = 'SF'; } if (bs[1] && !bs[2] && a > -10 && r.f() < .22) adv(1, 2); }
        ev.tx = ev.res === 'SF' ? `${G.POSK[pos]} 쪽 깊은 뜬공. 3루 주자가 태그업해서 득점! 희생플라이.` : ty === 'LD' ? `${b.nm}의 잘 맞은 타구가 ${G.POSK[pos]} ${F.nm}의 글러브로 빨려 들어가요.` : ty === 'PU' ? `${b.nm}, ${G.POSK[pos]} 뜬공으로 물러나요.` : `${G.POSK[pos]} ${F.nm}, 뒤로 물러나며 뜬공을 잡아요.`;
      }
      return this.done(ev, 1);
    }
    // 공 하나하나의 결과 글자: B 볼, C 지켜본 스트라이크, S 헛스윙, F 파울, X 침. 공 개수도 여기서 셈
    seq(k, px, hbp) {
      const r = this.r; let b, s, end;
      if (k === 'K') { b = r.w([.2, .32, .3, .18]); s = 2; end = r.f() < .24 ? 'C' : 'S'; } else if (k === 'BB') { b = 3; s = r.w([.16, .36, .48]); end = 'B'; } else { b = r.w([.33, .32, .22, .13]); s = r.w([.34, .33, .33]); end = hbp ? 'H' : 'X'; if (hbp && b === 3) b = 2; }
      const a = []; for (let i = 0; i < b; i++) a.push('B'); for (let i = 0; i < s; i++) a.push('s'); r.shuffle(a); let ns = 0; const out = [];
      for (const c of a) { if (c === 'B') out.push('B'); else { ns++; out.push(r.f() < .44 ? 'C' : r.f() < .48 ? 'S' : 'F'); } if (ns === 2) while (r.f() < .22) out.push('F'); }
      out.push(end); px.np += out.length; return out.join('');
    }
    done(ev, pa) {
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
