// 중계 3D: 경기 엔진(js/game.js)이 낸 한 타석의 결과를 야구장 위의 움직임으로 바꾼다.
// 결과는 이미 정해져 있으므로, 공이 닿는 때와 사람이 뛰는 때를 실제 빠르기에 맞춰 짜고 아슬아슬한 앞뒤만 결과에 맞춘다.
// 쓰는 법은 2D 중계(js/park.js의 G.Park)와 같다: setup(g), play(ev) → { T, C, at(t), end() }, draw(dt), boom()
import * as THREE from 'three';
import { Actor, MOVE, yawOf } from './gfx/actor.js';
import { merge } from './gfx/athlete.js';
import { pitchClip, TYPE, uv, sampleAt, MOVE as _M } from './room.js';
import { groundH } from './sim/ground.js';
import { pathAt, BAG, STEP_AT, B } from './sim/base.js';
import { wallRadius } from './play/field.js';
import { TEAMS } from './gfx/teams.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mixv = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const short = (n) => (n.length > 5 ? n.split(' ').pop() : n);
const OUT = { P: 'pitcher', C: 'catcher', '1B': 'first' }, IFS = ['1B', '2B', 'SS', '3B'], OFS = ['LF', 'CF', 'RF'];
const SWING = ['Swing_A', 'Swing_C', 'Swing_B', 'Swing_Low'], GRAV = 9.81;
// 베이스마다 접전이 잘 보이는 낮은 자리와 화각
const BCAM = { 1: [[21.8, -9.2, 1.9], 32], 2: [[19.0, 16.6, 1.9], 32], 3: [[-9.2, 21.8, 1.9], 32], 4: [[8.4, -4.2, 1.6], 34] };
// 빨라지고, 달리고, 멈추는 길. a, b: 빨라지는 동안과 멈추는 동안의 비율
const prof = (u, a, b) => { u = clamp(u, 0, 1); const A = 1 - a / 2 - b / 2; return (u < a ? (u * u) / (2 * a) : u < 1 - b || b < 1e-4 ? a / 2 + u - a : A - (1 - u) ** 2 / (2 * b)) / A; };

export class Cast {
  // o: { home, away: { id, nick, c, team, dim, songs }, look(p, side), sty(p), spot, shift(g), P(id), sound }
  constructor(R, o) {
    this.R = R; this.o = o; this.t = 0; this.adv = null; this.run = new Map(); this.q = []; this.acts = []; this.off = [0, 1, 2, 3, 4].map((i) => ({ k: 'c_o' + i, id: null, n: 0 })); this.tick = 0; this.ball = null; this.cp = V(); this.cl = V(); this.cf = 30; this.cut = true; this.shot = 'cf'; this.rel = {}; this.near = 1; this.lite = false;
    this.wallG = (a) => o.wall(a); this.wallE = (a) => wallRadius(clamp(45 - a, 0, 90));
    for (const k in R.pool) R.pool[k].show(false); R.clear(); R.a = null; R.f = null; R.scene.traverse((x) => { if (x.name === 'cast') x.visible = false; });
    const G = this.G = new THREE.Group(); G.name = 'cast'; R.scene.add(G);
    this.b = R.props.newBall(); this.b.castShadow = false; G.add(this.b); R.props.ball.visible = false;
    const sc = document.createElement('canvas'); sc.width = sc.height = 64; const g = sc.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(0.5, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); this.sh.renderOrder = 4; G.add(this.sh);
    // 뜬공이 지나간 길
    const N = this.tn = 26, tg = new THREE.BufferGeometry(), al = new Float32Array(N * 2); for (let i = 0; i < N; i++) al[i * 2] = al[i * 2 + 1] = (i / (N - 1)) ** 1.6; tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); tg.setAttribute('a', new THREE.BufferAttribute(al, 1)); const ix = []; for (let i = 0; i < N - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } tg.setIndex(ix);
    this.tr = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(1.,1.,1.,v*.55); }' })); this.tr.frustumCulled = false; this.tr.renderOrder = 6; this.tr.visible = false; G.add(this.tr); this.tp = [];
    const p = R.park; p.fans?.show(true); p.clubs?.({ name: o.home.nick, c: o.home.c }, { name: o.away.nick, c: o.away.c }); this.fans = p.fans; this.hush = [-9, -9];
  }
  free() { for (const k in this.R.pool) if (k.startsWith('c_')) this.R.pool[k].show(false); this.G.removeFromParent(); this.R.park.fans?.show(false); Actor.view.k = 1; this.R.r.shadowMap.autoUpdate = true; this.dead = true; }
  setLite(v) { this.lite = v; Actor.view.k = v ? 1.7 : 1; this.R.r.shadowMap.autoUpdate = !v; this.R.r.shadowMap.needsUpdate = true; this.R.park.lite(v, this.R.r); }
  resize(w, h, dpr) { this.R.size(w, h, dpr); }

  // ── 자리 셈 ──
  // 엔진마다 다른 담장까지의 거리를 이 야구장에 맞춤. a: 가운데에서 오른쪽으로 도, d: 홈에서 m
  md(a, d) { const g = this.wallG(a), e = this.wallE(a); return d < 50 ? d : d > g ? e + d - g : 50 + ((d - 50) * (e - 50)) / (g - 50); }
  pol(a, d) { const r = (a * Math.PI) / 180, m = this.md(a, d); return uv(m * Math.cos(r), m * Math.sin(r)); }
  polE(a, m) { const r = (a * Math.PI) / 180; return uv(m * Math.cos(r), m * Math.sin(r)); }
  actor(key, outfit, p, side, left) {
    const a = this.R.actor(key, outfit, { ...this.o.look(p, side), face: p.id % 2 }); if (a.a.outfit !== outfit) a.a.setOutfit(outfit); a.setLeft(!!left); a.sty = null; a.bad = null; a.m0 = null; a.h = 0; a.goal = null; a.a.fade(1); a.p = p; a.stop(0); a.glove(null); a.seen_ = 1; a.root.visible = true; if (a.gaze !== this) { a.gaze = this; } a.look(() => this.bp || [0, 0, 1]); this.acts.push(a); return a;
  }
  runner(id, outfit = 'runner') { let s = this.off.find((x) => x.id === id); if (!s) { s = this.off.filter((x) => !this.use.has(x.id)).sort((a, b) => a.n - b.n)[0]; s.id = id; } s.n = ++this.tick; this.use.add(id); const p = this.o.P(id); return this.actor(s.k, outfit, p, this.offS, outfit === 'batter' && this.side(p) === 'L'); }
  side(p) { return p.b === 'S' ? (this.pit.t === 'R' ? 'L' : 'R') : p.b; }

  // ── 상황 세우기 ──
  setup(g) {
    const o = g.half, defS = o ? 'away' : 'home', def = g.def, sp = this.o.spot, sh = this.o.shift(g); this.offS = o ? 'home' : 'away'; this.half = o; this.g = g; this.q = []; this.run.clear(); this.acts = []; this.use = new Set([g.bat.id, ...g.bases.filter(Boolean).map((b) => b.id)]); this.pit = g.pit; this.t = 0; this.adv = null; for (const s of this.off) if (!this.use.has(s.id)) s.id = null; else s.n = ++this.tick;
    for (const k in this.R.pool) if (k.startsWith('c_')) this.R.pool[k].show(false); const on1 = g.bases[0] && !g.bases[1], S2 = g.bat && this.side(g.bat) === 'L' ? 1 : -1;
    this.F = {}; for (const k of ['P', 'C', ...IFS, ...OFS]) {
      const p = g.L.P[def.f[k]] || g.pit, a = (this.F[k] = this.actor('c_' + k, OUT[k] || 'fielder', k === 'P' ? g.pit : p, defS, p.t === 'L' && k !== 'C')); a.k = k; let x, y;
      if (k === 'P') [x, y] = uv(18.36, 0); else if (k === 'C') [x, y] = uv(-1.02, 0); else if (k === '1B' && on1) [x, y] = [26.82, -0.05]; else { const of = k[1] === 'F'; [x, y] = this.pol(sp[k][1] + (of ? sh.o : sh.i) * S2, sp[k][0] + (of ? sh.d : 0)); }
      a.setLeft((k === 'P' ? g.pit : p).t === 'L' && k !== 'C'); a.base(k === 'C' ? 'CatchSet' : k === 'P' ? 'Idle' : k === '1B' && on1 ? 'Target' : 'HandsKnees', 0); a.place(x, y, k === 'P' ? yawOf(...uv(-1, 0)) : k === 'C' ? yawOf(...uv(1, 0)) : k === '1B' && on1 ? yawOf(12.9 - x, 12.9 - y) : yawOf(-x, -y)); a.h = groundH(x, y); a.at0 = [x, y];
    }
    // 투수: 그 선수의 폼으로 서고, 공을 놓는 자리를 미리 재어 둠
    const P = this.F.P, st = this.o.sty(g.pit); this.pc = pitchClip(st.aa); this.pst = st; P.base('Hold_' + this.pc, 0); const rk = g.pit.id + (P.left ? 'L' : 'R'); if (!this.rel[rk]) { P.sty = st; P.play(this.pc, { hold: true, root: false, blend: 0 }); P.act.led = true; P.act.t = MOVE[this.pc].release; P.first = true; P.update(0, null); P.root.updateMatrixWorld(true); this.rel[rk] = P.handBall(); P.stop(0); P.sty = null; P.first = true; } this.rl = this.rel[rk];
    // 주자와 타자
    this.rn = {}; g.bases.forEach((b, i) => { if (!b) return; const a = this.runner(b.id), k = i + 1, s = k * B + { 1: 3.3, 2: 4.6, 3: 2.6 }[k], { p } = pathAt(s, k === 3 ? 0.5 : 0.12); a.base('Lead', 0); a.place(p[0], p[1], yawOf(12.9 - p[0], 12.9 - p[1])); a.s = s; a.k0 = k; this.rn[b.id] = a; });
    const bp = g.bat, L = this.side(bp) === 'L', b = (this.bt = this.runner(bp.id, 'batter')); this.sw = SWING[bp.id % 4]; this.left = L; b.setLeft(L); const m = MOVE[this.sw], yaw = yawOf(...uv(0, L ? -1 : 1)); b.place(0, 0, yaw); const c = b.at([m.bat[0], m.bat[1], 0]), q = uv(0.3, 0); b.place(q[0] - c[0], q[1] - c[1], yaw); b.sty = this.o.sty(bp); b.m0 = m; b.n0 = this.sw; b.hs = 1; b.base('Stance_' + this.sw.slice(6), 0); b.s = 0; b.bat = 1;
    // 심판
    this.U = {}; const um = (k, x, y, yw, outfit, base) => { const a = (this.U[k] = this.R.actor('c_u' + k, outfit, { team: TEAMS.ump, name: '', num: '', tone: '#f3ddcb', scale: 1, sleeve: 0, face: k % 2 })); a.stop(0); a.base(base, 0); a.place(x, y, yw); a.goal = null; a.look(() => this.bp); this.acts.push(a); return a; }, u0 = uv(-2.35, L ? 0.3 : -0.3);
    um(0, u0[0], u0[1], yawOf(...uv(1, 0)), 'plateump', 'UmpSet'); um(1, 30.5, -1.8, yawOf(-30.5, 1.8), 'umpire', 'HandsKnees'); um(2, ...(g.bases.some(Boolean) ? [34.6, 31.4] : [31.5, 36.5]), yawOf(-1, -1), 'umpire', 'HandsKnees');
    this.hold(P, 'pocket'); this.cue('cf', true); this.tr.visible = false; this.tp = []; this.board();
  }
  board() { const g = this.g; if (!g) return; const T = g.tid.map((i) => g.L.teams[i]), key = [g.inn, g.half, g.score, g.outs, g.bat.id, g.pit.id, g.bases.map(Boolean)].join('/'); if (key === this.bk) return; this.bk = key; this.R.park.board.draw({ inning: g.inn, top: !g.half, score: g.score, lines: g.line, hits: [0, 1].map((i) => [...g.s[i].used].reduce((s, id) => s + (g.box[id]?.h || 0), 0)), b: 0, s: 0, o: g.outs, bases: g.bases.map((b) => (b ? 1 : 0)), pitcher: short(g.pit.nm), batter: short(g.bat.nm), teams: T.map((t) => t.nick), colors: [this.o.away.c, this.o.home.c] }); }

  // ── 몸 움직이기 ──
  ad(t, f) { this.q.push({ t, f, n: this.q.length }); }
  // 하던 동작에서 몸이 나아간 만큼 뿌리를 옮겨 두고 새 동작으로 넘어감
  shift(a) { const A = a.act, m = A && MOVE[A.name]; if (!m?.anc) return; const f = clamp(A.t / 0.1, 0, m.anc.length - 1), i = Math.min(m.anc.length - 2, Math.floor(f)), k = f - i, s = a.a.scale, l = (m.anc[i][0] + (m.anc[i + 1][0] - m.anc[i][0]) * k) * s * (a.left ? -1 : 1) * (A.mirror ? -1 : 1), w = (m.anc[i][1] + (m.anc[i + 1][1] - m.anc[i][1]) * k) * s, [fx, fy] = a.dir(); a.x += fx * w - fy * l; a.y += fy * w + fx * l; if (a.k === 'P') a.h = groundH(a.x, a.y); }
  go(a, name, o = {}) { this.shift(a); if (!/^(Pitch|Swing|Bunt|Take|Stance)/.test(name)) { a.sty = null; a.m0 = null; } a.play(name, { blend: 0.18, ...o }); return a; }
  free_(a, base) { if (a.act) { this.shift(a); a.stop(0.28); } a.sty = null; a.m0 = null; if (base) a.base(base); }
  // t0부터 t1까지 그 자리에서 p1로 감. o: face(닿았을 때 보는 각), up: 뜬공을 올려다봄, base: 닿은 뒤 바탕
  to(a, t0, t1, p1, o = {}) { this.ad(t0, () => { const d = dist([a.x, a.y], p1); if (d < 0.05) return; if (a.act && !o.keep) this.free_(a); if (o.up) a.base('TrackFly'); else a.base(o.base || (a.k?.[1] === 'F' ? 'ReadyOF' : 'Ready')); const p0 = [a.x, a.y], T = Math.max(0.05, t1 - t0); this.run.set(a, { t0, t1: t0 + T, L: d, at: (s) => mixv(p0, p1, s / d), dir: yawOf(p1[0] - p0[0], p1[1] - p0[1]), a: Math.min(0.32, 0.5 / T), b: Math.min(0.3, 0.45 / T), face: o.face, slow: d / T < 2.6, on: o.on }); }); }
  // 주루: 홈에서 잰 길 s0 → s1. o: slide, through(1루를 지나 달림), jog
  dash(a, t0, t1, s1, o = {}) { this.ad(t0, () => { if (a.act || a.bat) { this.free_(a); if (a.bat) { a.a.setOutfit('runner'); a.bat = 0; } } a.setLeft(false); a.base('Idle'); const s0 = a.s || 0, start = [a.x, a.y], L = s1 - s0, T = Math.max(0.2, t1 - t0), n = Math.round(s1 / B), ab = Math.abs(L); if (ab < 0.3) return;
    const sl = o.slide ? 3.6 : 0; this.run.set(a, { t0, t1: t0 + T, L, a: Math.min(0.3, 0.9 / T), b: o.slide || o.through ? 0.0001 : Math.min(0.3, 0.6 / T), run: 1, s0, slide: sl, slid: 0, pos: (s) => { const q = pathAt(clamp(s0 + s, 0.01, 4 * B - 0.02), 0.12, L > B * 1.2 ? 1 : 0), w = clamp(1 - Math.abs(s) / 5, 0, 1); if (s0 < 0.5) q.p = mixv(q.p, start, w * w); return q; }, back: L < 0, end: () => { a.s = s1; if (o.through) { const e = pathAt(Math.min(B - 0.01, s1), 0.12); this.run.set(a, { t0: this.t, t1: this.t + 1.5, L: 7, a: 0.0001, b: 0.9, at: (s) => [e.p[0] + s, e.p[1] - s * 0.1], dir: yawOf(1, -0.1), face: yawOf(-1, 1) }); } else if (!o.slide) { a.base(n > 3 ? 'Idle' : 'Idle'); a.goal = yawOf(12.9 - a.x, 12.9 - a.y); } if (o.end) o.end(); } }); }); }
  slideNow(a, r) { r.slid = 1; this.go(a, 'Slide', { hold: true, blend: 0.14, root: false }); this.snd('slide', 0.5); this.ad(this.t + 1.15, () => { if (a.act?.name === 'Slide') { a.play('SlideUp', { blend: 0.2, base: 'Idle' }); } }); this.sort(); }
  move(dt) {
    for (const [a, r] of this.run) {
      const u = (this.t - r.t0) / (r.t1 - r.t0), s = r.L * prof(u, r.a, r.b); if (r.run) { const q = r.pos(s); if (r.slide && !r.slid && Math.abs(r.L - s) < r.slide) this.slideNow(a, r); a.move(q.p[0], q.p[1], dt, r.back ? yawOf(-q.d[0], -q.d[1]) : yawOf(q.d[0], q.d[1])); a.s = r.s0 + s; }
      else { const p = r.at(s); let f = r.dir; if (r.slow || (r.face !== undefined && u > 0.88)) f = r.face ?? a.yaw; a.move(p[0], p[1], dt, r.slow && r.face === undefined ? null : f); if (a.k === 'P') a.h = groundH(p[0], p[1]); }
      if (u >= 1) { this.run.delete(a); a.vx *= 0.3; a.vy *= 0.3; if (r.face !== undefined) a.goal = r.face; r.end?.(); r.on?.(); }
    }
    for (const a of this.acts) if (!this.run.has(a)) { a.vx *= Math.exp(-dt * 14); a.vy *= Math.exp(-dt * 14); if (a.goal !== null && a.goal !== undefined) a.turn(a.goal, dt, 10); }
  }
  // 글러브가 p에 닿게 서는 자리
  body(a, clip, p, yaw) { const g = MOVE[clip].glove, s = a.a.scale, l = g[0] * s * (a.left ? -1 : 1), f = g[1] * s, fx = Math.sin(yaw), fy = -Math.cos(yaw); return [p[0] - (fx * f - fy * l), p[1] - (fy * f + fx * l)]; }
  gloveAt(a, clip, b, yaw) { const g = MOVE[clip].glove, s = a.a.scale, l = g[0] * s * (a.left ? -1 : 1), f = g[1] * s, fx = Math.sin(yaw), fy = -Math.cos(yaw); return [b[0] + fx * f - fy * l, b[1] + fy * f + fx * l, g[2] * s]; }
  // t에 p에서 공을 잡음. 돌려주는 값: 잡는 동작의 이름
  catch_(a, t, p, clip, yaw, o = {}) { const m = MOVE[clip]; this.ad(t - m.catch, () => { a.goal = yaw; this.go(a, clip, { from: 0, blend: 0.16, ...(o.keep ? {} : { base: 'Set' }), hold: !!o.hold }); }); this.ad(t - 0.22, () => { const d = p; a.glove(d, { lead: 0.2, hold: 0.06, out: 0.25, max: 0.7 }); }); this.ad(t, () => { this.hold(a, 'pocket'); this.snd('glove', o.g ?? 0.6); }); }
  // t에 던지기 시작해 to에 닿음. 닿는 때를 돌려줌
  throwTime(from, to, arm = 50) { const d = dist(from, to), v = clamp(d * 1.5 + 12, 14, 34 + (arm - 50) * 0.08); return (d / v) * (1.03 + d * 0.004); }
  throw_(a, t, tgt, tArr, o = {}) { const near = o.d < 9, clip = near ? 'Toss' : o.d > 45 ? 'ThrowLong' : o.quick ? 'ThrowSide' : 'Throw', rel = MOVE[clip].release; this.ad(t, () => { const yw = yawOf(tgt[0] - a.x, tgt[1] - a.y); a.goal = yw; this.go(a, clip, { blend: 0.16, base: 'Ready' }); }); this.ad(t + 0.12, () => this.hold(a, 'hand')); this.ad(t + rel, () => { const f = a.handBall(), T = Math.max(0.12, tArr - this.t), t0 = this.t, h = (GRAV * T * T) / 8 * 0.85; this.fly((x) => { const u = clamp((x - t0) / T, 0, 1), q = mixv(f, tgt, u); q[2] += 4 * h * u * (1 - u); return q; }); }); return rel; }
  relOf(d, quick) { return MOVE[d < 9 ? 'Toss' : d > 45 ? 'ThrowLong' : quick ? 'ThrowSide' : 'Throw'].release; }

  // ── 공 ──
  hold(a, hand) { if (this.bs?.a === a && this.bs.hand === hand) return; this.bs = { a, hand, t: this.t, from: this.bp ? [...this.bp] : null }; this.tr0 = 0; }
  fly(f, tr) { this.bs = { f }; this.tr0 = tr ? 1 : 0; if (tr) this.tp = []; }
  ballNow() { const s = this.bs; if (!s) return null; if (s.f) return s.f(this.t); if (!s.a.visible) return null; const p = s.hand === 'hand' ? s.a.handBall() : s.a.pocket(); if (s.from && this.t - s.t < 0.12 && dist(s.from, p) < 3) return mixv(s.from, p, clamp((this.t - s.t) / 0.12, 0, 1)); return p; }
  snd(k, g = 1, at = 0) { this.o.sound?.play(k, g, 0, at); }
  yell(k, side, g = 1, at = 0) { const now = performance.now() / 1000; if (now < this.hush[side]) return; this.hush[side] = now + 0.9; this.o.sound?.play('c_' + k, g * (side ? 0.6 : 1), side ? -0.35 : 0.35, at); }
  pose(side, o) { this.fans?.set(side, o); }

  // ── 한 타석 ──
  play(ev, pits) {
    const g = this.g, F = this.F, bt = this.bt, bl = ev.ball, res = ev.res, mv = ev.mv || [], sb = ev.k === 'sb', K = ev.seq ? ev.seq[ev.seq.length - 1] : sb ? 'B' : null, bat = this.half ? 0 : 1, arm = 1 - bat, m = MOVE[this.pc]; this.q = []; this.t = 0; this.lt = 0; this.T0 = 0; this.close = null; let T;
    if (!K || res === 'IBB') { this.walk(mv, 0.2); this.ad(0, () => { this.free_(bt); this.pose(bat, { up: 0.2, clap: 1, rate: 2.2, for: 2.4 }); }); this.sort(); return this.pack(2.6, 0.3); }
    const C = this.pitch(ev, pits?.at(-1), K, bl); // 공이 홈에 닿는 때
    const spd = (id) => this.o.P(id)?.r?.spd ?? 50, runs = [], nat = (fr, to, id) => (fr === 0 ? 4.25 - (spd(id) - 50) * 0.011 + (to - 1) * 3.5 : 0.45 + (to - fr) * 3.62 - (spd(id) - 50) * 0.01 * (to - fr) - 0.35);
    const reactF = (k) => (k[1] === 'F' ? 0.42 : 0.3);
    if (sb) {
      const [id, fr, to, out] = mv[0], r = this.rn[id], cov = to === 2 ? (this.left ? 'SS' : '2B') : to === 3 ? '3B' : null, bag = BAG[to], c = F.C; let arr = C + 1.95;
      if (cov) { const a = F[cov], y = yawOf(-bag[0], -bag[1]), bd = [bag[0] - Math.sin(y) * -0.25, bag[1] + Math.cos(y) * -0.25], gp = this.gloveAt(a, 'TagLow', bd, y); this.ad(C, () => this.hold(c, 'pocket')); this.to(a, C - 0.9, C + 1.35, bd, { face: y }); const d = dist([c.x, c.y], bag); this.throw_(c, C + 0.18, gp, arr, { d }); this.catch_(a, arr, gp, 'TagLow', y); this.ad(arr + 0.5, () => this.ump(out ? 'UmpOut' : 'UmpSafe', 2)); this.snd_(arr, 'mitt'); }
      if (r) this.dash(r, C - 1.25, out ? arr + 0.42 : arr + 0.05, to * B, { slide: 1 }); this.ad(arr + 0.45, () => { this.yell(out ? 'yea1' : 'yea', out ? arm : bat, 0.9); this.pose(out ? arm : bat, { up: 0.7, clap: 1, rate: 2.4, for: 3 }); }); this.ad(C - 0.9, () => this.yell('ooh', bat, 0.5)); this.ad(C + 0.12, () => this.cue('high', true, bag)); this.ad(arr - 0.7, () => this.cue('base', true, to)); this.sort(); return this.pack(arr + 1.9, C);
    }
    if (!bl) { // 치지 못함
      this.ad(C, () => this.hold(F.C, 'pocket')); T = C + 1.5;
      if (res === 'K') { this.ad(C + 0.35, () => this.ump(K === 'C' ? 'UmpStrike3' : 'UmpOut', 0)); this.ad(C + 0.15, () => { this.yell('yea1', arm, 0.95); this.yell('groan', bat, 0.35, 0.3); this.pose(arm, { up: 0.7, clap: 1, rate: 2.4, for: 3 }); this.pose(bat, { sad: 0.25, for: 2 }); }); if (ev.end) this.ad(C + 0.9, () => { this.cue('ace', true); this.go(F.P, 'Cheer', { base: 'Idle' }); }); T = C + (ev.end ? 3.2 : 2.2); const cs = mv.find((q) => q[1] === 1 && q[3]); if (cs && this.rn[cs[0]]) { const s = F.SS, bag = BAG[2], y = yawOf(-1, -1), arr = C + 1.95, gp = this.gloveAt(s, 'TagLow', bag, y); this.to(s, C - 0.7, C + 1.3, bag, { face: y }); this.throw_(F.C, C + 0.18, gp, arr, { d: 39 }); this.catch_(s, arr, gp, 'TagLow', y); this.dash(this.rn[cs[0]], C - 1.1, arr + 0.42, 2 * B, { slide: 1 }); this.ad(C + 0.12, () => this.cue('high', true, bag)); T = arr + 1.6; } }
      else { if (res === 'HBP') { this.ad(C - 0.16, () => this.go(bt, 'HitBy', { hold: true, root: false })); this.ad(C, () => this.yell('gasp', bat, 0.8)); } else this.ad(C + 0.3, () => { this.yell('clap', bat, 0.6); this.pose(bat, { up: 0.2, clap: 1, rate: 2.2, for: 2.4 }); }); this.walk(mv, C + (res === 'HBP' ? 1.4 : 0.7)); this.ad(C + (res === 'HBP' ? 1.5 : 0.8), () => this.cue('high')); T = C + (res === 'HBP' ? 4 : 3); }
      this.sort(); return this.pack(T, C);
    }
    // ── 친 공 ──
    const a = bl.a, from = this.hitP, E = this.md(a, bl.d); let ty = bl.t, tF, who = bl.pos, P1, land = null, h1 = 0.1, zAt; const bun = ty === 'BU', ground = ty === 'GB' || bun, vb = (bl.ev || 90) / 3.6, homer = ty === 'HR';
    this.ad(C, () => { this.snd(bun ? 'dull' : bl.ev > 140 || homer ? 'bat' : bl.ev > 105 || !bl.ev ? 'bat' : 'dull', 1); this.free0 = 1; });
    const hang = (d) => { let T0 = this.o.hang(bl.ev || 90, clamp(bl.la ?? 40, 6, 80)), c = this.o.carry(bl.ev || 90, clamp(bl.la ?? 40, 6, 80)); return clamp(T0 * Math.sqrt(clamp(d / Math.max(8, c), 0.6, 1.5)), 0.45, 6.8); };
    // 공중의 길: 앞으로는 바람에 느려지고, 위로는 포물선
    const air = (d, T0, z1 = 0.05) => { const ka = 0.25 + T0 * 0.09, vy = (z1 - from[2]) / T0 + (GRAV * T0) / 2, e = this.polE(a, d); return (x) => { const u = clamp((x - C) / T0, 0, 1), s = (1 - Math.exp(-ka * u)) / (1 - Math.exp(-ka)), tt = u * T0; return [from[0] + (e[0] - from[0]) * s, from[1] + (e[1] - from[1]) * s, from[2] + vy * tt - (GRAV * tt * tt) / 2]; }; };
    // 땅볼: 통통 튀며 점점 느려짐. r까지 가는 데 걸리는 때 tr
    const grd = (r, tr) => { const e = this.polE(a, r), ka = 0.5; return (x) => { const w = clamp((x - C) / tr, 0, 1), s = (1 - Math.exp(-ka * w)) / (1 - Math.exp(-ka)), D = s * r, n = Math.abs(Math.sin(D * 0.36 + 0.9)), z = 0.04 + Math.max(0, from[2] - D * 0.12) * (D < 7 ? 1 : 0) + n * 0.55 * Math.exp(-D * 0.045); return [from[0] + (e[0] - from[0]) * s, from[1] + (e[1] - from[1]) * s, D < 6 ? Math.max(z * 0.5, from[2] * (1 - D / 6)) : z]; }; };
    this.ad(C + 0.09, () => this.cue('high', true)); this.shotBall = 1;
    const ofk = a < -15 ? 'LF' : a < 15 ? 'CF' : 'RF', infield = !homer && ((!ev.hit && (ground || bl.d < 58)) || ev.inf || res === 'E' && bl.d < 58 || bun), end = []; for (const k in F) if (k !== 'C' && k !== 'P') this.ad(C - 0.25, () => { if (F[k].baseName === 'HandsKnees') F[k].base(k[1] === 'F' ? 'ReadyOF' : 'Ready'); });
    if (homer) {
      const over = this.md(a, bl.d), T0 = hang(bl.d), f = air(over, T0, 5); const Fk = F[bl.pos], wl = this.polE(a, this.wallE(a) - 1.6); this.ad(C, () => this.fly(f, 1)); this.to(Fk, C + 0.5, C + 0.5 + Math.max(2.4, dist([Fk.x, Fk.y], wl) / 6.6), wl, { up: 1, face: yawOf(-wl[0], -wl[1]) });
      this.ad(C + 0.25, () => { this.yell('ooh', bat, 0.8); this.pose(bat, { up: 0.45, rate: 0.5, for: 2.4 }); }); const tl = C + T0; this.ad(tl - 0.35, () => { this.hush = [0, 0]; this.yell('roar', bat, 1.15); this.yell('groan', arm, 0.5, 0.2); this.pose(bat, { up: 0.96, clap: 1, rate: 2.6, for: 8 }); this.pose(arm, { sad: 0.55, for: 4 }); }); this.ad(tl, () => { this.bs = null; });
      for (const [id, fr, to] of mv) { const r = fr ? this.rn[id] : bt; if (!r) continue; const t0 = fr ? tl - 0.8 : C + 0.6, L = fr ? to * B - r.s : 4 * B; this.dash(r, t0, t0 + L / 5.4, to * B - 0.2, { jog: 1, end: () => r.show(false) }); }
      this.fk = [Fk, 25, E]; if (T0 > 2.6) this.ad(tl - 1.7, () => this.cue('fly', true)); this.ad(tl + 0.75, () => this.cue('trot', true)); T = tl + 4.6; this.T0 = tl; this.sort(); return this.pack(T, C);
    }
    let caught = !ev.hit && !ground && res !== 'E'; const air0 = !ground, Fk0 = F[who] || F.P;
    if (ground && (infield || !ev.hit)) { // 내야에서 잡음
      const r0 = Math.hypot(Fk0.x, Fk0.y); let r = bun ? clamp(bl.d, 4, 16) : who === 'P' ? 16 : r0 * (ev.inf ? 1.03 : 0.95), v = bun ? 6 : Math.max(13, vb * 0.72), tr = r / v; if (who === 'C') r = Math.min(r, 6); P1 = this.polE(a, r); const need = reactF(who) + Math.max(0, dist([Fk0.x, Fk0.y], P1) - 0.9) / 6.4; tr = Math.max(tr, need, 0.5); tF = C + tr; this.ad(C, () => this.fly(grd(r, tr))); const y0 = yawOf(-P1[0], -P1[1]), sd = [-P1[0], -P1[1]], lx = P1[0] - Fk0.x, ly = P1[1] - Fk0.y, lat = (-(-Math.cos(y0)) * lx + Math.sin(y0) * ly) * (Fk0.left ? -1 : 1), clip = Math.abs(lat) < 2.2 || bun ? 'Field' : lat > 0 ? 'FieldFH' : 'FieldBH', q = [...P1, 0.1], bd = this.body(Fk0, clip, q, y0); this.to(Fk0, C + reactF(who), tF - 0.1, bd, { face: y0 }); this.catch_(Fk0, tF, q, clip, y0); h1 = 0.1; }
    else if (air0) { // 뜬공, 직선타
      const lin = ty === 'LD' && who[1] !== 'F' && !ev.hit; let d = E; if (lin) d = Math.hypot(Fk0.x, Fk0.y) + 0.4; let T0 = lin ? clamp(d / Math.max(20, vb * 0.86), 0.55, 1.6) : hang(bl.d);
      if (!ev.hit) { P1 = this.polE(a, Math.min(d, this.wallE(a) - 0.7)); const L = dist([Fk0.x, Fk0.y], P1), t0 = reactF(who); if (!lin) T0 = Math.max(T0, t0 + L / 8.4); const dive = !lin && L / Math.max(0.3, T0 - t0) > 7.4 && T0 < 4.2, hi = lin ? (r_) => r_ : null, clip = dive ? 'Dive' : lin ? (L > 2.6 ? 'Dive' : 'Receive') : T0 > 2 ? 'CatchHigh' : 'Receive', y = dive || clip === 'Dive' ? yawOf(P1[0] - Fk0.x, P1[1] - Fk0.y) : yawOf(-P1[0], -P1[1]), z1 = MOVE[clip].glove[2], q = [...P1, z1], bd = this.body(Fk0, clip, q, y); tF = C + T0; const f = air(Math.hypot(...P1), T0, z1); this.ad(C, () => this.fly(f, 1)); this.to(Fk0, C + t0, Math.min(tF - (clip === 'Dive' ? 0.3 : 0.12), Math.max(C + t0 + 0.4, C + t0 + dist([Fk0.x, Fk0.y], bd) / 6.6)), bd, { up: T0 > 2 && !dive, face: y }); this.catch_(Fk0, tF, q, clip, y, { g: 0.9 }); if (res === 'E') this.drop(Fk0, tF); }
      else this.gather(ofk, a, E, hang(bl.d), C, res, (o) => { tF = o.tF; P1 = o.P1; who = ofk; }, air, 0);
    } else this.gather(ofk, a, E, 0, C, res, (o) => { tF = o.tF; P1 = o.P1; who = ofk; }, air, bl.ev || 110, bl.pos);
    if (res === 'E' && ground) this.drop(Fk0, tF);
    const Fk = F[who] || F.P; if (ev.hit) this.ad(Math.min(tF - 0.2, C + (ground ? 1.4 : hang(bl.d))), () => { this.yell('yea', bat, 0.9); this.pose(bat, { up: 0.7, clap: 1, rate: 2.4, for: 3.4 }); });
    // ── 송구와 주루 ──
    const outs = mv.filter((q) => q[3]), bout = outs.find((q) => q[1] === 0), rout = outs.filter((q) => q[1] > 0 && q[2] > q[1]), arrive = {}; let plan = [], last = tF;
    if (ground && !ev.hit && res !== 'E') { if (rout.length) plan.push(rout[0][2]); if (bout) plan.push(1); if (res === 'SH' || (!plan.length && bun)) plan = [1]; }
    else if (ev.inf || (ev.hit && ground && infield)) plan = [1]; else if (ev.thr) plan = [4]; else if (ev.dbl) plan = [1];
    else if (ev.hit) { const n = +res[0], deep = mv.some((q) => q[2] === 4 && q[1] && q[1] < 3); plan = [deep ? 4 : n === 1 ? 2 : 3]; } else if (res === 'SF') plan = [4]; else if (res === 'E') plan = [];
    let cur = Fk, tb = tF, tried = [who];
    plan.forEach((bs, i) => {
      const bag = STEP_AT(bs), cov = bs === 4 ? 'C' : bs === 1 ? '1B' : bs === 3 ? '3B' : a < 0 ? '2B' : 'SS', out = bs === 1 ? !!bout || !!ev.dbl : outs.some((q) => q[2] === bs && q[1]), self = cov === who && i === 0; let ck = self ? (bs === 1 ? 'P' : bs === 4 ? 'P' : bs === 3 ? 'SS' : cov === '2B' ? 'SS' : '2B') : cov; const safeT = bs === 1 && !out ? C + nat(0, 1, ev.b) : bs === 2 && !out ? C + (+res[0] === 2 ? nat(0, 2, ev.b) : 0) : 0;
      if (self && bs === 1 && Math.hypot(P1[0] - bag[0], P1[1] - bag[1]) < 9) { const L = dist(P1, bag), arr = tF + 0.55 + L / 5.6; this.ad(tF + 0.55, () => this.hold(cur, 'hand')); this.to(cur, tF + 0.5, arr, bag, { face: yawOf(-1, 1) }); arrive[1] = arr; tb = arr; last = arr; return; }
      const c = F[ck]; tried.push(ck); const fp = i ? [cur.x, cur.y] : P1, src = i ? STEP_AT(plan[i - 1]) : P1, y = yawOf(src[0] - bag[0], src[1] - bag[1]), force = bs === 1 || (bs < 4 && ground && out), clip = bs === 1 && i + 1 === plan.length ? 'Stretch' : force ? 'Receive' : 'TagLow', yw = clip === 'TagLow' ? (bs === 4 ? yawOf(0.4, 1) + 0 : y) : y, bd = [bag[0] + Math.sin(yw) * (bs === 4 ? 0.7 : 0.1), bag[1] - Math.cos(yw) * (bs === 4 ? 0.7 : 0.1)], gp = this.gloveAt(c, clip, bd, yw), d = dist(src, gp), quick = i > 0, wait = i ? 0.2 : infield ? 0.36 : 0.42, r0 = this.relOf(d, quick), tt = this.throwTime(src, gp, cur.p?.r?.arm); let t0 = tb + wait, arr = t0 + r0 + tt; const cT = dist([c.x, c.y], bd) / 6.3 + C + 0.35; if (arr < cT) { t0 += cT - arr; arr = cT; } if (safeT && !ev.dbl && arr < safeT + 0.14) { t0 += safeT + 0.14 - arr; arr = safeT + 0.14; }
      this.to(c, C + 0.35, Math.min(arr - 0.4, Math.max(cT, C + 1)), bd, { face: yw, base: 'Target' }); this.throw_(cur, t0, gp, arr, { d, quick }); this.catch_(c, arr, gp, clip, yw, { hold: 0 }); arrive[bs] = arr; tb = arr; last = arr; cur = c; if (bs === 1) this.ad(arr + (out ? 0.12 : 0.2), () => this.ump(out ? 'UmpOut' : 'UmpSafe', 1)); else if (bs === 4) this.ad(arr + 0.75, () => this.ump(out ? 'UmpOut' : 'UmpSafe', 0)); else if (out) this.ad(arr + 0.3, () => this.ump('UmpOut', 2));
    });
    let Tr = 0; for (const [id, fr, to, out] of mv) {
      const r = fr ? this.rn[id] : bt; if (!r) continue; let t0 = C + (fr ? 0.3 : 0.36), t1 = C + nat(fr, to, id); const wait = air0 && caught; if (wait && fr && !out && to > fr) { this.ad(C + 0.4, () => { r.goal = null; }); this.dash(r, C + 0.5, tF - 0.6, fr * B + 0.3); this.ad(tF - 0.5, () => r.base('TagUp')); t0 = tF + 0.12; t1 = t0 + 3.75 - (spd(id) - 50) * 0.01; }
      if (fr === 0 && caught) { this.dash(r, t0, C + 4.2, B * 0.72); continue; } if (ev.dbl === id) { this.dash(r, C + 0.3, C + 1.1, fr * B + 7); this.dash(r, tF + 0.1, Math.max(tF + 1.4, (arrive[1] || 0) + 0.25), fr * B + 0.3, { slide: 0 }); continue; }
      const ba = arrive[to], tg = to > 1 && to < 5, near = ba && Math.abs(ba - t1) < 1.6; if (out && ba) t1 = Math.max(t1, ba + (to > 1 && !(ground && fr === to - 1) ? 0.45 : 0.16)); else if (ba && t1 > ba - 0.15) t1 = Math.max(t0 + 1.5, ba - 0.12);
      const scr = to === 4 && !out; this.dash(r, t0, t1, to * B - (scr ? 0.2 : 0.15), { slide: tg && near, through: fr === 0 && to === 1 && (infield || res === 'E'), end: () => { if (scr || out) this.ad(this.t + (near ? 1.9 : 0.4), () => { if (scr) r.base('Idle'); }); if (scr) { this.hush[bat] = 0; this.yell('roar1', bat, 0.95); this.pose(bat, { up: 0.85, clap: 1, rate: 2.5, for: 4.5 }); this.pose(arm, { sad: 0.35, for: 2.6 }); } this.sort(); } }); Tr = Math.max(Tr, t1); if (ba && Math.abs(ba - t1) < (to === 1 && out ? 0.95 : 0.6) && (to === 4 || to === plan.at(-1))) this.close = [ba, to];
    }
    // 두 아웃 뒤에는 타구가 땅에 닿기 전이라도 모두 뜀
    if (ev.end) for (const id in this.rn) if (!mv.some((q) => q[0] === +id)) { const r = this.rn[id]; this.dash(r, C + 0.3, C + 4, (r.k0 + 1) * B - (r.k0 === 3 ? 0.3 : 4)); }
    // 뜬공은 떨어질 무렵 외야수를 가까이 잡아 줌
    if (!ground && tF - C > 2.3 && Math.hypot(...P1) > 56) { this.fk = [Fk, 17]; this.ad(tF - 1.55, () => this.cue('fly', true)); this.ad(tF + (plan.length ? 0.8 : 1.7), () => this.cue('high', !!plan.length, plan.length ? BAG[plan[0]] : null)); }
    if (this.close) { const [ba, to] = this.close, tp = Math.max(tF + 0.5, ba - 0.75); this.ad(tp, () => this.cue('base', true, to)); if (Tr > ba + 1.2 && to === 1) this.ad(ba + 1, () => this.cue('high', true)); }
    if (!ev.hit && res !== 'E') this.ad(caught ? tF + 0.05 : last + 0.1, () => { const big = ev.end || res === 'GDP' || (bl.ev || 0) > 150; this.yell(big ? 'yea1' : 'clap', arm, big ? 0.9 : 0.5); this.pose(arm, { up: big ? 0.6 : 0.15, clap: 1, rate: 2.4, for: 2.6 }); if (big) { this.yell('groan', bat, 0.5, 0.2); this.pose(bat, { sad: 0.4, for: 2.2 }); } }); if (res === 'E') this.ad(tF + 0.1, () => { this.yell('gasp', arm, 0.8); this.yell('yea', bat, 0.75, 0.35); this.pose(arm, { sad: 0.5, for: 2.5 }); }); if (!caught && (bl.ev || 0) > 150 && !ground) this.ad(C + 0.25, () => this.yell('ooh', bat, 0.7));
    // 나머지 수비수: 공이 간 쪽을 받쳐 줌
    for (const k of OFS) if (!tried.includes(k)) { const f = F[k], w = k === 'CF' ? 0.42 : 0.3, p = mixv([f.x, f.y], this.polE(a, Math.min(this.wallE(a) - 3, Math.hypot(...P1) + 9)), infield ? w * 0.4 : w); this.to(f, C + 0.5, C + 0.5 + dist([f.x, f.y], p) / 5.2, p, { face: yawOf(P1[0] - p[0], P1[1] - p[1]) }); }
    for (const k of IFS) if (!tried.includes(k)) { const f = F[k], bn = { '1B': 1, '2B': 2, SS: 2, '3B': 3 }[k], p = mixv([f.x, f.y], BAG[bn], k === '1B' || k === '3B' ? 0.85 : 0.35); this.to(f, C + 0.45, C + 0.45 + dist([f.x, f.y], p) / 4.8, p, { face: yawOf(P1[0] - p[0], P1[1] - p[1]) }); }
    if (!tried.includes('P')) { const p = uv(15, a > 0 ? 3 : -3); this.to(F.P, C + 0.7, C + 2, p, { face: yawOf(P1[0] - p[0], P1[1] - p[1]) }); } if (!tried.includes('C')) this.ad(C + 0.4, () => { F.C.base('Ready'); });
    T = Math.max(caught ? tF + 1.3 : 0, last + 1.1, Math.min(Tr, last + 2.2) + 0.7); this.sort(); return this.pack(T, C);
  }
  snd_(t, k) { this.ad(t, () => this.snd(k, 0.6)); }
  // 외야로 빠진 공을 따라가 줍기
  gather(k, a, d, T0, C, res, ret, air, gv, inf) {
    const F = this.F[k], W = this.wallE(a) - 0.8, n = +res[0]; let r2, tL; if (gv) { r2 = Math.min(W, d); const v = Math.max(15, (gv / 3.6) * 0.62); tL = r2 / v; } else { r2 = Math.min(W, d + (n === 1 ? 7 : n === 2 ? 11 : 13)); tL = T0 + (r2 - Math.min(d, r2)) / 9; } const P1 = this.polE(a, r2), L = dist([F.x, F.y], P1), tr = Math.max(tL, 0.42 + Math.max(0, L - 0.8) / 6.9), tF = C + tr, y = yawOf(-P1[0], -P1[1]), q = [...P1, 0.1], clip = 'Field';
    if (gv) { const e = P1, ka = 0.9, f0 = this.hitP; this.ad(C, () => this.fly((x) => { const w = clamp((x - C) / tr, 0, 1), s = (1 - Math.exp(-ka * w)) / (1 - Math.exp(-ka)), D = s * r2, nn = Math.abs(Math.sin(D * 0.3 + 0.9)); return [f0[0] + (e[0] - f0[0]) * s, f0[1] + (e[1] - f0[1]) * s, D < 6 ? Math.max(0.05, f0[2] * (1 - D / 6)) : 0.04 + nn * 0.6 * Math.exp(-D * 0.03)]; })); }
    else { const f = air(Math.min(d, r2), T0), e0 = this.polE(a, Math.min(d, r2)), Tr = tr - T0; this.ad(C, () => this.fly((x) => { if (x < C + T0) return f(x); const w = clamp((x - C - T0) / Math.max(0.1, Tr), 0, 1), s = 1 - (1 - w) ** 1.8, z = Math.abs(Math.sin(w * Math.PI * 2.4)) * 1.1 * (1 - w) ** 2; return [e0[0] + (P1[0] - e0[0]) * s, e0[1] + (P1[1] - e0[1]) * s, 0.04 + z]; }, 1)); this.ad(C + T0, () => { this.tr0 = 0; this.snd('hop', 0.3); }); }
    this.to(F, C + 0.42, tF - 0.1, this.body(F, clip, q, y), { face: y }); this.catch_(F, tF, q, clip, y);
    // 놓친 내야수가 몸을 날림
    if (gv && this.F[inf] && inf !== 'P' && inf !== 'C') { const I = this.F[inf], r = Math.hypot(I.x, I.y) * 1.02, p = this.polE(a, r), D = dist([I.x, I.y], p), tp = C + (r / r2) * tL * 0.85; if (D > 1.4) { const yy = yawOf(p[0] - I.x, p[1] - I.y), go = Math.max(0, Math.min(D - 2.6, (tp - C - 0.5) * 6)), s = [I.x + ((p[0] - I.x) * go) / D, I.y + ((p[1] - I.y) * go) / D]; this.to(I, C + 0.28, tp - 0.3, s, { face: yy }); if (D < 9) this.ad(tp - 0.28, () => { I.goal = yy; this.go(I, 'Dive', { base: 'Idle' }); this.snd('dive', 0.4); }); } }
    ret({ tF, P1 });
  }
  // 실책: 글러브에 맞고 튀어나온 공을 다시 주움
  drop(a, t) { this.ad(t + 0.06, () => { const f = [...(this.bp || [a.x, a.y, 0.3])], d = a.dir(), t0 = this.t, e = [f[0] + d[0] * 1.5 + d[1] * 0.9, f[1] + d[1] * 1.5 - d[0] * 0.9]; this.fly((x) => { const w = clamp((x - t0) / 0.9, 0, 1), s = 1 - (1 - w) ** 2; return [f[0] + (e[0] - f[0]) * s, f[1] + (e[1] - f[1]) * s, Math.max(0.04, f[2] * (1 - w) + Math.abs(Math.sin(w * 7)) * 0.35 * (1 - w))]; }); const y = yawOf(e[0] - a.x, e[1] - a.y); this.to(a, t0 + 0.5, t0 + 1.2, this.body(a, 'Field', [...e, 0.1], y), { face: y }); this.catch_(a, t0 + 1.45, [...e, 0.06], 'Field', y); this.sort(); }); }
  walk(mv, t) { for (const [id, fr, to] of mv) { const r = fr ? this.rn[id] : this.bt; if (r) this.dash(r, t, t + ((to - fr) * B) / 3, to * B - 0.2, { jog: 1 }); } }
  ump(k, i) { const u = this.U[i]; if (!u) return; const f = u; if (i) f.goal = yawOf(this.bp[0] - f.x, this.bp[1] - f.y); f.play(k, { blend: 0.2, root: false }); }
  // 공 하나: 던지고, 치거나 지켜봄
  pitch(ev, q, K, bl) {
    const P = this.F.P, m = MOVE[this.pc], S = this.pst, r = S.tp === 'slow' ? 0.92 : S.tp === 'quick' ? 1.2 : 1.06, tR = (m.release - 0.12) / r, bt = this.bt, w = MOVE[this.sw], sc = bt.a.scale, sw = K === 'S' || K === 'X' || K === 'F', bun = bl?.t === 'BU'; this.ad(0, () => { P.sty = S; P.play(this.pc, { from: 0.12, rate: r, hold: true, root: false, blend: 0.25 }); });
    let v = q ? q.x * 0.24 : 0, z = q ? 0.78 - q.y * 0.28 : 0.8; if (K === 'X') { v = 0.02; z = bun ? 0.9 : w.bat[2] * sc; } else if (K === 'S') { v = clamp(v, -0.3, 0.3); z = clamp(z - 0.12, 0.35, 1.1); } else if (K === 'H') v = this.left ? 0.62 : -0.62; const kmh = q?.v || 143, k = q?.k || 'ff', f = this.R.pitch(TYPE[k] ? k : 'ff', [v, clamp(z, 0.12, 1.7)], kmh, P.left, this.rl), Tp = f.Tp || 18.4 / (kmh / 3.6) , C = tR + Tp; this.hitP = [...uv(0.3, v), z];
    this.ad(tR - 0.35 / r, () => this.hold(P, 'hand')); this.ad(tR, () => { const t0 = tR; this.fly((x) => { const s = sampleAt(f.tr, clamp(x - t0, 0, f.T)); return [s.x, s.y, s.h]; }); });
    if (bun) { this.ad(C - 0.7, () => { this.go(bt, 'Bunt', { ev: 'contact', evAt: 0.7, hold: true, root: false, blend: 0.25 }); }); }
    else { this.ad(0, () => { bt.play(this.sw, { ev: 'contact', evAt: C, root: false, hold: true, blend: 0.25 }); if (S.kk) bt.hs = 1; }); if (!sw) this.ad(C - (w.contact - w.launch) - 0.06, () => { if (K !== 'H') bt.play('Take_' + this.sw.slice(6), { blend: 0.2, hold: true, root: false }); }); }
    for (const k of IFS) if (this.F[k].baseName === 'HandsKnees') this.ad(tR - 0.5, () => this.F[k].base('Ready')); for (const k of OFS) this.ad(tR - 0.4, () => this.F[k].base('ReadyOF'));
    this.ad(C - 0.3, () => { const s = sampleAt(f.tr, f.T); this.F.C.glove([s.x, s.y, Math.max(0.2, s.h)], { lead: 0.28, hold: 0.25, out: 0.3, max: 0.75 }); }); if (K !== 'X') this.ad(C + 0.04, () => { if (K === 'F') this.snd('tip', 0.8); else this.snd('mitt', 1); if (K === 'S') this.snd('swing', 0.5); });
    this.ad(C + 0.55, () => { if (P.act?.name === this.pc) { this.free_(P, 'Ready'); } }); return C;
  }
  // 승부가 갈리기 전의 공 하나(천천히 볼 때)
  one(q) { this.q = []; this.t = this.lt = 0; const K = q.c, bt = this.bt, P = this.F.P, C = this.pitch({}, q, K, null), u = this.arm0; if (K === 'F') this.ad(C, () => { const p = [...this.hitP], s = (q.x > 0 ? 1 : -1) * (this.left ? -1 : 1); this.fly((x) => { const w = x - C; return [p[0] - 9 * w + s * 9 * w, p[1] - 9 * w - s * 9 * w, p[2] + 13 * w - 4.9 * w * w]; }); }); else this.ad(C, () => this.hold(this.F.C, 'pocket')); if (K === 'C' || K === 'S') this.ad(C + 0.35, () => this.ump('UmpStrike', 0)); this.ad(C + 1.35, () => { this.back(); }); this.sort(); return this.pack(C + 1.75, C); }
  back() { const P = this.F.P, bt = this.bt, p = P.at0; P.stop(0.3); P.sty = null; P.base('Hold_' + this.pc); P.x = p[0]; P.y = p[1]; P.h = groundH(...p); P.first = true; P.goal = null; P.yaw = yawOf(...uv(-1, 0)); this.hold(P, 'pocket'); bt.stop(0.35); bt.hs = 1; bt.sty = this.o.sty(bt.p); bt.m0 = MOVE[this.sw]; bt.n0 = this.sw; bt.base('Stance_' + this.sw.slice(6)); for (const k of IFS) if (this.F[k].baseName === 'Ready') this.F[k].base('HandsKnees'); }
  sort() { this.q.sort((a, b) => a.t - b.t || a.n - b.n); }
  pack(T, C) { return { T, C, at: (t) => { const d = Math.max(0, t - this.lt); this.adv = (this.adv || 0) + d; this.lt = t; }, end: () => {} }; }
  // 시간을 dt만큼 흘림: 사건을 차례로 하고, 몸과 공을 옮김
  step(dt) { this.t += dt; let n = 0; while (this.q.length && this.q[0].t <= this.t && n++ < 200) { const e = this.q.shift(), n0 = this.q.length; e.f(); if (this.q.length > n0) this.sort(); } this.move(dt); for (const a of this.acts) a.update(dt, this.R.cam); this.bp = this.ballNow() || this.bp; }

  // ── 카메라 ──
  cue(s, cut, p) { this.shot = s; this.cx = p || null; if (cut) this.cut = true; }
  camera(dt) {
    const c = this.R.cam, asp = c.aspect, b = this.bp || [0, 0, 1], s = this.shot; let p, l, f, k = 5; const wide = (deg) => (2 * Math.atan(Math.tan((deg * Math.PI) / 360) * Math.max(1, 1.62 / asp)) * 180) / Math.PI;
    if (s === 'cf') { p = [...uv(114, -8.5), 9.2]; l = [...uv(6, 0.15), 1.25]; f = wide(3.55); }
    else if (s === 'ace') { const P = this.F.P; p = [...uv(5, -6), 1.7]; l = [P.x, P.y, 1.25]; f = wide(22); }
    else if (s === 'trot') { const r = this.bt, [dx, dy] = r.dir(); p = [r.x + dx * 9 + 5, r.y + dy * 9 + 2.4, 1.9]; const q = Math.hypot(p[0], p[1]); l = [r.x, r.y, 1.15]; f = wide(23); k = 4; if (q < 4) p[0] += 4; }
    else if (s === 'fly') { const [a, w] = this.fk, q = uv(-14, 0), D = Math.hypot(a.x - q[0], a.y - q[1]); p = [...q, 13]; l = [a.x, a.y, w * 0.2]; f = wide((2 * Math.atan(w / 2 / 1.62 / D) * 180) / Math.PI); k = 6; }
    else if (s === 'base') { const [q, g] = BCAM[this.cx], b0 = BAG[this.cx]; p = q; l = [b0[0], b0[1], 0.85]; f = wide(g); }
    else { // 홈 뒤 높은 곳에서 공을 따라감
      const [u, v] = [(b[0] + b[1]) * Math.SQRT1_2, (b[0] - b[1]) * Math.SQRT1_2], r = Math.hypot(u, v), far = clamp((r - 25) / 70, 0, 1), z = clamp(b[2], 0, 40); let tu = this.cx ? 17 : 15 + (Math.max(u, 0) - 15) * (0.5 + 0.4 * far), tv = v * (0.62 + 0.3 * far); p = [...uv(-22 + far * 7, 0), 12 - far * 1.5]; l = [...uv(tu, tv), 0.6 + z * 0.24]; const span = this.cx ? 24 : 20.5 + z * 0.6 - far * 1.5, D = Math.hypot(tu + 22 - far * 7, 12); f = wide(clamp((2 * Math.atan(span / 2 / D) * 180) / Math.PI, 14, 46)); k = 3.4;
    }
    const L = V(l[0], l[2], -l[1]), Q = V(p[0], p[2], -p[1]); if (this.cut) { this.cp.copy(Q); this.cl.copy(L); this.cf = f; this.cut = false; } else { const e = 1 - Math.exp(-dt * k); this.cp.lerp(Q, e); this.cl.lerp(L, e); this.cf += (f - this.cf) * e; } c.position.copy(this.cp); c.lookAt(this.cl); c.fov = this.cf;
    let d = 60; for (const a of this.acts) d = Math.min(d, Math.hypot(c.position.x - a.x, c.position.z + a.y)); c.near = clamp((d - 1.5) * 0.5, 0.15, 12); c.updateProjectionMatrix();
    const span = clamp(this.cp.distanceTo(this.cl) * Math.tan((this.cf * Math.PI) / 360) * asp * 1.15, 9, 34); this.R.park.follow(V(this.cl.x, 0, this.cl.z), span);
  }
  paint() {
    const b = this.bs ? this.bp : null, c = this.R.cam, m = this.b, k0 = (2 * Math.tan((c.fov * Math.PI) / 360)) / Actor.view.h; m.visible = !!b; this.sh.visible = !!b && !!this.bs.f && b[2] > 0.3; if (b) {
      m.position.set(b[0], b[2], -b[1]); const d = c.position.distanceTo(m.position), held = !!this.bs.a, s = held ? 1 : Math.max(1, (d * k0 * 3.4 * Math.max(1, Actor.view.h / 760)) / 0.0732); m.scale.setScalar(s); if (this.bs.f) m.rotation.x += 0.7; const g = clamp(1.3 - b[2] * 0.01, 0.5, 1.2) * 0.0732 * s * 3.2; this.sh.position.set(b[0], groundH(b[0], b[1]) + 0.03, -b[1]); this.sh.scale.set(g, 1, g);
      if (this.tr0) { const L = this.tp; if (!L.length || L.at(-1).distanceTo(m.position) > 0.4) L.push(m.position.clone()); if (L.length > this.tn) L.shift(); const A = this.tr.geometry.attributes.position, n = L.length, w = V(), e = V(); for (let i = 0; i < this.tn; i++) { const j = Math.max(0, i - (this.tn - n)), q = L[j], r = L[Math.min(n - 1, j + 1)]; e.subVectors(r, L[Math.max(0, j - 1)]); w.subVectors(c.position, q).cross(e).normalize().multiplyScalar(0.0366 * s * 0.8 * (i / this.tn)); A.setXYZ(i * 2, q.x + w.x, q.y + w.y, q.z + w.z); A.setXYZ(i * 2 + 1, q.x - w.x, q.y - w.y, q.z - w.z); } A.needsUpdate = true; this.tr.visible = n > 2; } else this.tr.visible = false;
    } else this.tr.visible = false;
  }
  draw(dt) {
    if (this.dead) return; let d = this.adv ?? Math.min(dt, 0.05); this.adv = null; const n = Math.max(1, Math.ceil(d / 0.09)); if (this.g) for (let i = 0; i < n; i++) this.step(d / n); this.camera(dt); for (const a of this.acts) if (a.visible) a.detail(this.R.cam); this.paint(); this.R.park.update(dt); if (this.lite && (this.hf = !this.hf)) this.R.r.shadowMap.needsUpdate = true; this.R.r.render(this.R.scene, this.R.cam);
  }
  boom() { const h = this.half ? 0 : 1; this.pose(h, { up: 0.97, clap: 1, rate: 2.6, for: 9 }); }
  final(win) { const s = win > 0 ? 0 : 1; this.hush = [0, 0]; this.yell('roar', s, 1.1); this.pose(s, { up: 0.97, clap: 1, rate: 2.6, for: 12 }); this.pose(1 - s, { sad: 0.5, for: 6 }); }
}

// ── 소리 ── 타구, 글러브, 관중 소리 꾸러미와 응원가
import { bin } from './gfx/b64.js';
import { compose } from './snd/song.js';
import { render } from './snd/choir.js';
export class Sound {
  constructor(base) { this.base = base; this.B = {}; this.on = true; this.songs = new Map(); this.bus = null; }
  async start(ctx) {
    if (this.c) return; const c = (this.c = ctx), o = c.createDynamicsCompressor(); o.threshold.value = -12; o.ratio.value = 5; o.connect(c.destination); this.bus = c.createGain(); this.bus.connect(o); const a = await bin(this.base + 'sound.txt'), n = new DataView(a).getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 8, n)));
    await Promise.all(Object.entries(H).map(([k, [at, l]]) => c.decodeAudioData(a.slice(8 + n + at, 8 + n + at + l)).then((b) => { this.B[k] = b; }).catch(() => {}))); const b = this.B.c_mur; if (b) { const s = c.createBufferSource(); this.mur = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.05; s.loopEnd = Math.min(12.05, b.duration); this.mur.gain.value = 0; s.connect(this.mur).connect(this.bus); s.start(); this.level(this.lv || 0); } this.ready = true;
  }
  level(v) { this.lv = v; if (this.mur) this.mur.gain.setTargetAtTime(this.on ? v : 0, this.c.currentTime, 0.4); }
  mute(v) { this.on = !v; if (this.bus) this.bus.gain.setTargetAtTime(v ? 0 : 1, this.c.currentTime, 0.05); }
  play(k, g = 1, pan = 0, at = 0) { const c = this.c; if (!c || !this.on || c.state !== 'running') return false; let b = this.B[k]; if (!b) { const L = Object.keys(this.B).filter((x) => x.startsWith(k) && /\d$/.test(x) && x.length === k.length + 1); b = this.B[L[Math.floor(Math.random() * L.length)]]; } if (!b) return false; const s = c.createBufferSource(), v = c.createGain(); s.buffer = b; s.playbackRate.value = 0.96 + Math.random() * 0.08; v.gain.value = g * 0.85; s.connect(v); if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = pan; v.connect(p).connect(this.bus); } else v.connect(this.bus); s.start(c.currentTime + at); return true; }
  // 응원가: who { name, num, club, kind }. 조금씩 셈해 두었다가 다 되면 부름
  sing(who, g = 0.55) { const k = [who.name, who.num, who.club].join('/'); if (this.cur?.k === k) return; this.hushSong(); let s = this.songs.get(k); if (!s) { s = { k, S: compose(who), buf: null, G: null }; this.songs.set(k, s); if (this.songs.size > 6) this.songs.delete(this.songs.keys().next().value); } this.cur = { k, s, g }; }
  bake(ms = 3) { const u = this.cur; if (!u || u.src || !this.c || !this.on) return; const s = u.s; if (!s.buf) { s.G ||= render(s.S, { people: 7 }); const t = performance.now(); let x; do x = s.G.next(); while (!x.done && performance.now() - t < ms); if (!x.done) return; const d = x.value; s.buf = this.c.createBuffer(1, d.data.length, d.sr); s.buf.getChannelData(0).set(d.data); s.G = null; } const c = this.c, n = c.createBufferSource(), v = (u.v = c.createGain()); n.buffer = s.buf; n.loop = true; v.gain.value = 0; v.gain.setTargetAtTime(u.g, c.currentTime, 0.25); n.connect(v).connect(this.bus); n.start(); u.src = n; u.t0 = c.currentTime; }
  beat() { const u = this.cur; return u?.src ? ((this.c.currentTime - u.t0) * u.s.S.bpm) / 60 : null; }
  hushSong(f = 0.5) { const u = this.cur; if (!u) return; this.cur = null; if (u.src) { u.v.gain.setTargetAtTime(0, this.c.currentTime, f / 3); u.src.stop(this.c.currentTime + f * 1.6); } }
  stopAll() { this.hushSong(0.2); this.level(0); }
}
