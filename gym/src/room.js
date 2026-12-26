// 훈련장 3D: 선수 한 명의 투구·타격 폼을 어느 때로든 돌려 보고, 공과 방망이가 지나간 길을 그린다.
// 경기장 좌표: x = 1루 쪽, y = 3루 쪽, h = 높이(m). three 좌표로는 (x, h, −y).
import * as THREE from 'three';
import { loadAthletes, merge } from './gfx/athlete.js';
import { loadClips } from './gfx/clips.js';
import { Park } from './gfx/park.js';
import { Props } from './gfx/props.js';
import { Actor, MOVE, yawOf } from './gfx/actor.js';
import { groundH } from './sim/ground.js';
import { uv } from './sim/base.js';
import { aimWithSpin, simulate, sampleAt, launch } from './play/physics.js';
import { spinVector } from './play/pitches.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1), qa = new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const win = (t, a, b, c, d) => ss(t, a, b) * (1 - ss(t, c, d));
export const w3 = (p) => V(p[0], p[2], -p[1]);
export const TYPE = { ff: 'four', si: 'two', fc: 'cutter', sl: 'slider', sw: 'sweeper', cu: 'curve', ch: 'change', fs: 'fork' };
const spinFor = (type, left, k = 0) => left ? (v) => { const s = spinVector(type, [v[1], v[0], v[2]], k); return [-s[1], -s[0], -s[2]]; } : (v) => spinVector(type, v, k);

// 동작 자료마다의 바탕: 공을 놓을 때의 팔 각도, 다리를 가장 높이 들었을 때의 발 높이 / 앞발이 떠서 닿기까지의 때와 자리
const PB = { Pitch_Sub: [-33, 0.66], Pitch_Side: [0, 0.66], Pitch_A: [17, 0.8], Pitch_B: [38, 0.82], Pitch_C: [42, 0.55], Pitch_Over: [48, 0.86] };
const FB = { Swing_A: [0.55, 1.42, 0.37, -0.01, 0.66, -0.11, 1.36], Swing_B: [0.35, 0.82, 0.37, 0.04, 0.65, 0.08, 1.26], Swing_C: [0.50, 1.22, 0.23, 0.07, 0.64, -0.12, 1.2], Swing_Low: [0.55, 1.42, 0.31, 0, 0.48, -0.10, 1.42] };
export const pitchClip = (aa) => { let b = 'Pitch_C', e = 1e9; for (const k in PB) { const d = Math.abs(PB[k][0] - aa); if (d < e) { e = d; b = k; } } return b; };
const bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 1.4);

// 아쉬운 폼을 몸에 얹는 선수. bad: { 이름: 0~1 }. 몸 좌표는 x 왼쪽, −y 앞, z 위
class Trainee extends Actor {
  // 팔이나 다리의 끝을 옮김. f: 지금 자리를 받아 새 자리로 바꾸는 셈
  limbTo(c, leg, f, q = null) { const s = this.a.solver, I = this.I, [u, w, l, e] = leg ? ['thigh_', 'thigh_tw_', 'shin_', 'foot_'] : ['uparm_', 'uparm_tw_', 'fore_', 'hand_'], H = I[e + c], p = s.pos(H, V()), r = s.quat(H, new THREE.Quaternion()), pole = s.bend(I[u + c], I[l + c], H, V()); if (q) r.premultiply(q); f(p); s.ik(this.P, I[u + c], I[w + c], I[l + c], H, p, pole, 1, r); }
  // 선수마다의 고유한 폼(js/form.js의 G.sty)을 바탕 동작 위에 얹음
  style(m, t, name, dt) {
    if (!(m.release && m.knee) && !(m.contact && m.launch)) return; const S = this.sty, s = this.a.solver, P = this.P, I = this.I, turn = (b, ax, a) => { if (Math.abs(a) > 1e-4) s.turn(P, I[b], qa.setFromAxisAngle(ax, a)); };
    if (m.release) {
      const k = m.knee, r = m.release, [a0, f0] = PB[name] || PB.Pitch_C, d = clamp((S.aa - a0) * Math.PI / 180, -0.5, 0.5) * win(t, r - 0.42, r - 0.1, r + 0.06, r + 0.32);
      turn('spine1', AY, d * 0.42); turn('neck', AY, -d * 0.3); turn('uparm_r', AY, d * 0.62);
      const pk = 0.44 + 0.52 * S.lk, up = win(t, k - 0.5, k - 0.1, k + 0.1, k + 0.42) * (pk / f0 - 1), cf = -0.20 * S.cf * ss(t, k + 0.12, r - 0.26) * (1 - ss(t, r + 0.02, r + 0.3)), fw = -0.07 * S.st * ss(t, k + 0.15, r - 0.26) * (1 - ss(t, r, r + 0.25));
      if (Math.abs(up) + Math.abs(cf) + Math.abs(fw) > 0.002) this.limbTo('l', 1, (p) => { p.z += Math.max(0, p.z - 0.08) * up; p.x += cf; p.y += fw; });
      const h = (S.gl - 0.5) * 0.26 * (1 - ss(t, k - 0.05, k + 0.22)) + (S.wu ? 0.50 * win(t, k * 0.12, k * 0.5, k * 0.62, k * 1.0) : 0);
      if (Math.abs(h) > 0.002) for (const c of ['l', 'r']) this.limbTo(c, 0, (p) => { p.z += h; p.y -= 0.12 * Math.max(0, h); });
      return;
    }
    const c = m.contact, l = m.launch, F = FB[name] || FB.Swing_A; if (this.hs > 0 && this.act) this.hs = Math.max(0, this.hs - dt * 7);
    const st = Math.max(1 - ss(t, l - 0.42, l - 0.08), ss(this.hs || 0, 0, 1)), e0 = F[1], s0 = F[0];
    // 앞발: 서는 자리와 발 박자
    if (st > 0.001 || t < e0 + 0.1) {
      const kk = S.kk, u = clamp((t - s0) / (e0 - s0), 0, 1), px = F[2] + (S.wd - 0.5) * 0.14, py = F[3] + 0.20 * S.op, X = F[4], Y = F[5]; let x, y, z;
      if (kk === 'no') { x = X - 0.03; y = Y + (py - Y) * 0.6 * (1 - ss(u, 0.1, 0.9)); z = 0.045 * bump(u); }
      else if (kk === 'tap') { const v = 0.46, a = ss(u, 0, v), b = ss(u, v + 0.04, 1); x = px - 0.15 * a + (X - px + 0.15) * b; y = py + (Y - py) * b; z = 0.13 * bump(u / v) + 0.08 * bump((u - v - 0.04) / (0.96 - v)); }
      else { const a = ss(u, 0, 0.46), b = ss(u, 0.5, 1); x = px - (0.10 + 0.08 * S.kh) * a + (X - px + 0.10 + 0.08 * S.kh) * b; y = py + (Y - py) * b; z = (0.24 + 0.34 * S.kh) * bump(u ** 0.9); }
      const w = this.hs > 0 && this.act ? st : 1 - ss(t, e0 - 0.02, e0 + 0.1);
      // 몸을 낮추거나 세움
      const dn = -0.13 * (S.cr - 0.42) * st; if (Math.abs(dn) > 0.002) { const L = ['l', 'r'].map((q) => [q, s.pos(I['foot_' + q], V())]); P.p[2] += dn; s.fk(P); for (const [q, g] of L) this.limbTo(q, 1, (p) => p.copy(g)); }
      if (w > 0.001) this.limbTo('l', 1, (p) => { p.lerp(V(x, y, 0.108 + z), w); });
    }
    turn('spine1', AX, 0.42 * (S.cr - 0.42) * st); turn('spine1', AZ, 0.30 * S.op * st); turn('neck', AX, -0.26 * (S.cr - 0.42) * st);
    // 두 손의 높이와 방망이를 눕힌 정도. 친 다음에는 올려 치는 각만큼 손이 높이 돌아감
    const H = I.hand_l, h0 = clamp(1.16 + 0.40 * S.hh - F[6], -0.24, 0.3) * st + clamp((S.at - 10) * 0.018, -0.16, 0.2) * ss(t, c + 0.03, c + 0.2), g = (S.wg - 0.85) * 0.62 * st, bk = Math.min(0, h0) * 0.45;
    if (Math.abs(h0) + Math.abs(g) > 0.003) { const o = s.pos(H, V()), q = new THREE.Quaternion().setFromAxisAngle(AY, g), R = s.pos(I.hand_r, V()).sub(o).applyQuaternion(q).add(o); this.limbTo('l', 0, (p) => { p.z += h0; p.x += bk; }, q); this.limbTo('r', 0, (p) => { p.copy(R); p.z += h0; p.x += bk; }, q); }
    if (S.of) { const w = ss(t, c + 0.1, c + 0.32); if (w > 0.001) this.limbTo('r', 0, (p) => { p.x += 0.10 * w; p.y -= 0.22 * w; p.z -= 0.38 * w; }); }
  }
  overlay(dt) {
    super.overlay(dt); const B = this.bad || {}, A = this.act; if (!A) { if (this.sty && this.m0) { this.hs = 1; this.style(this.m0, 0, this.n0, dt); } return; } const s = this.a.solver, P = this.P, I = this.I, m = MOVE[A.name], t = A.t, turn = (b, ax, a) => { if (Math.abs(a) > 1e-4) s.turn(P, I[b], qa.setFromAxisAngle(ax, a)); }; if (this.sty) this.style(m, t, A.name, dt);
    if (m.release) {
      const k = m.knee, r = m.release;
      if (B.bal) { const w = B.bal * win(t, k - 0.42, k - 0.02, k + 0.12, k + 0.42); turn('spine1', AX, -0.30 * w); turn('spine2', AY, 0.12 * w); }
      if (B.sep) { const w = B.sep * win(t, r - 0.55, r - 0.24, r - 0.16, r - 0.01); turn('spine1', AZ, 0.30 * w); turn('chest', AZ, 0.34 * w); }
      if (B.arm) { const w = B.arm * win(t, r - 0.32, r - 0.09, r + 0.05, r + 0.22); turn('uparm_r', AY, 0.62 * w); }
      if (B.glv) { const w = B.glv * win(t, r - 0.34, r - 0.08, r + 0.08, r + 0.3); turn('uparm_l', AZ, 1.05 * w); turn('uparm_l', AY, -0.35 * w); }
      if (B.dir) { const w = B.dir * ss(t, k + 0.12, r - 0.24); if (w > 0.001) { const H = I.foot_l, e = s.pos(H, V()), q = s.quat(H, new THREE.Quaternion()).premultiply(qa.setFromAxisAngle(AZ, 0.45 * w)), pole = s.bend(I.thigh_l, I.shin_l, H, V()); e.x += 0.40 * w; s.ik(P, I.thigh_l, I.thigh_tw_l, I.shin_l, H, e, pole, 1, q); } }
    } else if (m.contact) {
      const c = m.contact, l = m.launch;
      if (this.aim) { const w = win(t, l - 0.02, c - 0.02, c + 0.04, c + 0.3); turn('spine1', AX, -this.aim * w); }
      if (B.bal) { const w = B.bal * win(t, l - 0.35, c - 0.05, c + 0.1, c + 0.45); turn('spine1', AX, 0.24 * w); turn('spine2', AX, 0.12 * w); }
      if (B.wt) { const w = B.wt * win(t, l - 0.12, c - 0.02, c + 0.12, c + 0.45); turn('spine1', AY, -0.26 * w); turn('spine2', AY, -0.12 * w); }
      if (B.open) { const w = B.open * win(t, l - 0.45, l - 0.10, l + 0.01, c); turn('spine2', AZ, 0.30 * w); turn('chest', AZ, 0.30 * w); }
      if (B.head) { const w = B.head * win(t, l - 0.02, c - 0.01, c + 0.12, c + 0.4); turn('neck', AZ, 0.42 * w); turn('head', AZ, 0.55 * w); turn('head', AX, -0.22 * w); }
    }
  }
}

// 지나간 길을 그리는 관. 자라나는 길이는 drawRange로
class Trail {
  constructor(scene, color, r = 0.02, o = {}) { this.c = color; this.r = r; this.o = o; this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o.a ?? 0.85, depthWrite: false, depthTest: !o.top, toneMapped: false })); this.m.renderOrder = o.top ? 8 : 6; this.m.frustumCulled = false; scene.add(this.m); this.n = 0; }
  set(pts, times = null) { this.m.geometry.dispose(); this.ts = times; if (!pts || pts.length < 2) { this.m.visible = false; this.n = 0; return this; } const c = new THREE.CatmullRomCurve3(pts.map(w3), false, 'centripetal'); this.n = pts.length - 1; this.seg = this.n * 2; const cv = new THREE.Curve(); cv.getPoint = (u, t = V()) => { const f = u * this.n, i = Math.min(this.n - 1, Math.floor(f)); return t.copy(c.points[i]).lerp(c.points[i + 1], f - i); }; this.m.geometry = new THREE.TubeGeometry(cv, this.seg, this.r, 7); this.m.visible = true; this.all(); return this; }
  all() { this.m.geometry.setDrawRange(0, Infinity); }
  upto(t) { if (!this.n) return; const T = this.ts; let i = 0; while (i < T.length - 1 && T[i + 1] <= t) i++; const f = i + (i < T.length - 1 ? clamp((t - T[i]) / (T[i + 1] - T[i]), 0, 1) : 0); this.m.geometry.setDrawRange(0, Math.floor(f / this.n * this.seg) * 7 * 6); this.m.visible = f > 0.05; }
  hide() { this.m.visible = false; return this; }
  free() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); }
}
// 방망이가 쓸고 간 면
class Sweep {
  constructor(scene, color) { this.m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; void main(){ gl_FragColor=vec4(c,(.05+.50*pow(v,2.4))); \n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); }
  set(L) { const p = [], a = [], ix = []; L.forEach((x, i) => { p.push(...w3(x.hand).toArray(), ...w3(x.tip).toArray()); a.push(0, 1); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } }); const g = this.m.geometry; g.dispose(); const G = this.m.geometry = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('a', new THREE.Float32BufferAttribute(a, 1)); G.setIndex(ix); this.ts = L.map((x) => x.t); return this; }
  upto(t) { if (!this.ts) return; let i = 0; while (i < this.ts.length && this.ts[i] <= t) i++; this.m.visible = i > 1; this.m.geometry.setDrawRange(0, Math.max(0, i - 1) * 6); }
  hide() { this.m.visible = false; }
}

export class Room {
  static async create({ canvas, base, time = 'night', quality = 1, onProgress }) {
    const R = new Room(); let n = 0; const step = (p) => p.then((v) => { onProgress?.(++n / 5); return v; });
    R.r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance', stencil: false }); R.r.shadowMap.enabled = true; R.r.shadowMap.type = THREE.PCFShadowMap; R.canvas = canvas; R.scene = new THREE.Scene(); R.cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 1200);
    const [, clips, park] = await Promise.all([step(loadAthletes({ base, size: 1024, aniso: 4 })), step(loadClips(base + 'anim.txt')), step(Park.load({ base, quality, times: [time] }))]);
    R.clips = clips; R.park = park; R.scene.add(park.group); R.props = await step(Props.load({ base, park })); R.scene.add(R.props.group); await step(park.setTime(time, R.r, R.scene)); park.fans?.show(false); if (park.net) park.net.visible = false; for (const o of park.group.children) if (/net/.test(o.name)) o.visible = false;
    R.pool = {}; R.trails = []; R.sweep = new Sweep(R.scene, '#ffd25c'); R.dots = new THREE.Group(); R.scene.add(R.dots); R.view = { az: 0, el: 0.2, d: 5, x: 0, y: 0, h: 1, f: 40 }; R.want = { ...R.view }; R.t = 0; R.on = true; return R;
  }
  size(w, h, dpr = 1) { this.w = w; this.h = h; Actor.view.h = h * dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  actor(key, outfit, look) {
    let a = this.pool[key]; if (!a) { a = this.pool[key] = new Trainee({ clips: this.clips, outfit, ...look }); a.look0 = JSON.stringify(look); this.scene.add(a.root); } else if (a.look0 !== JSON.stringify(look)) { a.dress(look); a.look0 = JSON.stringify(look); }
    a.show(true); a.look(null); return a;
  }
  // o: { kind: 'pit'|'bat', left, clip, bad, look: { team, name, num, tone, scale, sleeve }, ghost }
  setup(o) {
    for (const k in this.pool) this.pool[k].show(false); this.clear(); this.o = o; const pit = o.kind === 'pit', m = this.m = MOVE[o.clip], out = pit ? 'pitcher' : 'batter';
    const put = (a) => { a.setLeft(!!o.left); if (pit) { const [x, y] = uv(18.36, 0); a.place(x, y, yawOf(...uv(-1, 0))); a.h = groundH(x, y); } else { const yaw = yawOf(...uv(0, o.left ? -1 : 1)); a.place(0, 0, yaw); const g = a.at([m.bat[0], m.bat[1], 0]), q = uv(0.30, 0); a.place(q[0] - g[0], q[1] - g[1], yaw); } a.play(o.clip, { hold: true, root: false, blend: 0 }); a.act.led = true; return a; };
    this.a = this.actor(out, out, o.look); this.a.sty = o.sty || null; this.a.m0 = m; this.a.n0 = o.clip; this.a.hs = 0; put(this.a); this.a.bad = o.bad || null; this.a.a.fade(1); this.g = null; this.put = put; this.dur = m.dur; this.key = pit ? m.release : m.contact;
    this.track = this.bake(this.a); this.seek(0); return this;
  }
  setBad(b) { this.a.bad = b; this.o.bad = b; this.track = this.bake(this.a); this.seek(this.t); }
  // 좋은 폼을 옅게 겹쳐 보임
  ghost(v, bad = null, sty = null) { this.gsty = sty; if (!v) { this.g?.show(false); this.g = null; return; } const pit = this.o.kind === 'pit', out = pit ? 'pitcher' : 'batter'; this.g = this.put(this.actor('g' + out, out, { ...this.o.look, team: { ...this.o.look.team, ...(bad ? { main: '#ff6a4d', accent: '#ff6a4d', jersey: '#ffb3a3', pants: '#ffb3a3' } : { main: '#2fd08a', accent: '#2fd08a', jersey: '#8af0c2', pants: '#8af0c2' }) } })); this.g.bad = bad; this.g.sty = this.gsty || this.o.sty || null; this.g.a.fade(0.4); for (const k in this.g.a.mats) { const m = this.g.a.mats[k]; m.polygonOffset = true; m.polygonOffsetFactor = 3; m.polygonOffsetUnits = 60; } this.seek(this.t); }
  pose(a, t) { a.act.t = t; a.first = true; a.update(0, null); }
  tip() { // 방망이 끝: 방망이가 붙은 왼손 기준 자리
    if (this.tipL) return this.tipL; const D = this.a.a.def, g = merge(['bat'], 0, 0), P = g.attributes.position, i = D.ix.hand_l, q = new THREE.Quaternion().fromArray(D.rest, i * 4).invert(), h = V().fromArray(D.head, i * 3), v = V(); let best = V(); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).sub(h).applyQuaternion(q); if (v.lengthSq() > best.lengthSq()) best = v.clone(); } return (this.tipL = best);
  }
  pt(a, bone, l) { const r = a.a.bonePoint(bone, l.x, l.y, l.z, V()); return [r.x, -r.z, r.y]; }
  bake(a) {
    const L = [], pit = this.o.kind === 'pit', m = this.m, t0 = pit ? m.release - 0.36 : m.launch - 0.16, t1 = pit ? m.release : Math.min(m.dur, m.contact + 0.22), n = pit ? 60 : 110, tip = pit ? null : this.tip(); a.root.updateMatrixWorld(true);
    for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; this.pose(a, t); a.root.updateMatrixWorld(true); L.push(pit ? { t, tip: a.handBall() } : { t, hand: this.pt(a, 'hand_l', V(0, 0.08, 0.03)), tip: this.pt(a, 'hand_l', tip) }); }
    if (!pit) this.sweet = this.sweetAt(a, m.contact); else this.rel = L.at(-1).tip; return L;
  }
  // 그때 방망이의 잘 맞는 자리
  sweetAt(a, t) { this.pose(a, t); a.root.updateMatrixWorld(true); const h = this.pt(a, 'hand_l', V(0, 0.08, 0.03)), e = this.pt(a, 'hand_l', this.tip()); return h.map((v, i) => v + (e[i] - v) * 0.82); }
  // 노림수 연습: 마운드의 투수. tr: 투수 동작의 초
  foe(look, left, sty = null) { const cl = sty ? pitchClip(sty.aa) : 'Pitch_C', a = this.actor('pitcher', 'pitcher', look), [x, y] = uv(18.36, 0); a.setLeft(!!left); a.place(x, y, yawOf(...uv(-1, 0))); a.h = groundH(x, y); a.bad = null; a.sty = sty; a.play(cl, { hold: true, root: false, blend: 0 }); a.act.led = true; const m = this.fm = MOVE[cl]; this.pose(a, m.release); a.root.updateMatrixWorld(true); this.foeRel = a.handBall(); this.pose(a, 0); this.f = a; return a; }
  // 투수로 설 때 맞은편의 타자
  rival(look, left, clip, sty) { const a = this.actor('batter', 'batter', look), m = this.rm = MOVE[clip], yaw = yawOf(...uv(0, left ? -1 : 1)); a.setLeft(!!left); a.h = 0; a.place(0, 0, yaw); const g = a.at([m.bat[0], m.bat[1], 0]), q = uv(0.30, 0); a.place(q[0] - g[0], q[1] - g[1], yaw); a.bad = null; a.sty = sty; a.m0 = m; a.n0 = clip; a.hs = 0; a.a.fade(1); a.play(clip, { hold: true, root: false, blend: 0 }); a.act.led = true; this.pose(a, 0); this.f = a; return a; }
  still() { const a = this.a, c = this.o.clip.slice(6); a.act = null; a.hs = 1; a.base('Stance_' + c); a.first = true; a.update(0.016, null); }
  swing() { const a = this.a; a.play(this.o.clip, { hold: true, root: false, blend: 0.12, from: this.m.launch - 0.02 }); a.act.led = true; }
  // 선수마다 다른 박자. 1이 보통 빠르기
  pace(t) { const S = this.o.sty; if (!S) return 1; if (this.o.kind === 'pit') { const k = this.m.knee, e = this.m.release - 0.35; if (S.tp === 'slow') return t < e ? 0.68 : 1; if (S.tp === 'quick') return t < e ? 1.5 : 1; if (S.tp === 'stop') return t > k - 0.03 && t < k + 0.05 ? 0.12 : 1; return 1; } return S.kk === 'no' && t < this.m.launch - 0.5 ? 1.5 : 1; }
  seek(t) { this.t = clamp(t, 0, this.dur); this.pose(this.a, this.t); if (this.g) this.pose(this.g, this.t); this.paint(); }
  // 공이 지금 어디 있나
  ballAt(t) { const o = this.o; if (o.kind === 'pit') { if (t <= this.m.release) return this.a.handBall(); const f = this.fly; if (!f) return null; const s = t - this.m.release; return s > f.T + 0.05 ? (f.rest || null) : (({ x, y, h }) => [x, y, h])(sampleAt(f.tr, s)); } const f = this.fly; if (!f) return null; const s = t - f.at; if (s < -f.T) return null; if (s <= 0 || !f.hit) { const q = sampleAt(f.tr, s + f.T); return s > 0.09 ? null : [q.x, q.y, q.h]; } const q = sampleAt(f.hit, s); return [q.x, q.y, q.h]; }
  paint() { const b = this.ballAt(this.t), m = this.props.ball; m.visible = !!b; if (b) m.position.set(b[0], b[2], -b[1]); if (this.track && this.lines) { if (this.o.kind === 'bat') this.sweep.upto(this.t); else this.arc?.upto(this.t); } this.ballLine?.upto(this.t); }
  // 팔 또는 방망이가 지나간 길을 보일지
  showLines(v) { this.lines = v; this.sweep.hide(); this.arc?.free(); this.arc = null; if (!v) return; if (this.o.kind === 'bat') this.sweep.set(this.track); else this.arc = new Trail(this.scene, '#ffd25c', 0.016).set(this.track.map((x) => x.tip), this.track.map((x) => x.t)); this.paint(); }
  // 투구: 손에서 떠난 공의 길. to: [가로(1루 쪽 +), 높이]
  pitch(type, to, kmh, left = this.o.left, from = this.rel) { const a = aimWithSpin(from, [...uv(0.30, to[0]), to[1]], (kmh / 3.6) * 1.045, spinFor(TYPE[type] || type, left)), tr = simulate(from, a.v0, { spin: a.spin, airOnly: true, untilU: -0.9, maxT: 3 }); return { tr, T: tr.end.t, Tp: a.T, from, to, type, kmh }; }
  setFly(f, line = '#ffffff') { this.fly = f; this.ballLine?.free(); this.ballLine = null; if (f && line) { const S = f.tr.samples, st = Math.max(1, Math.floor(S.length / 46)), L = S.filter((_, i) => i % st === 0 || i === S.length - 1), t0 = this.o.kind === 'pit' ? this.m.release : f.at - f.T; this.ballLine = new Trail(this.scene, line, 0.022, { a: 0.8 }).set(L.map((s) => [s.x, s.y, s.h]), L.map((s) => s.t + t0)); } this.paint(); }
  // 타격: 던져 준 공이 맞는 순간. late: 늦은 만큼(초)
  toss({ late = 0, type = 'four', kmh = 132, hit = null, to = null, line = '#ffffff' } = {}) { const s = late ? this.sweetAt(this.a, this.m.contact - late) : this.sweet, from = [...uv(16.9, -0.5), 1.8], [x, y] = s, u = (x + y) * Math.SQRT1_2, v = (x - y) * Math.SQRT1_2, a = aimWithSpin(from, to || s, (kmh / 3.6) * 1.045, spinFor(type, false)), tr = simulate(from, a.v0, { spin: a.spin, airOnly: true, untilU: -1.1, maxT: 3 }); let h = null; if (hit) { const L = launch({ ...hit, from: s }); h = simulate(L.p0, L.v0, { spin: L.spin, maxT: 8 }); } this.setFly({ tr, T: a.T, at: this.m.contact - late, hit: h, at0: s }, line); this.seek(this.t); return this.fly; }
  // 홈에서 u만큼 떨어진 곳을 지날 때의 공
  atU(f, u) { const S = f.tr.samples, U = (q) => (q.x + q.y) * Math.SQRT1_2; for (let i = 1; i < S.length; i++) if (U(S[i]) <= u) { const a = S[i - 1], b = S[i], k = (U(a) - u) / (U(a) - U(b) || 1); return { t: a.t + (b.t - a.t) * k, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k }; } return S.at(-1); }
  gap(f, g, u) { const a = this.atU(f, u), b = this.atU(g, u); return Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h); }
  ribbon(f, color, r = 0.024) { const S = f.tr.samples, st = Math.max(1, Math.floor(S.length / 60)), L = S.filter((_, i) => i % st === 0 || i === S.length - 1), t = new Trail(this.scene, color, r, { a: 0.92 }).set(L.map((s) => [s.x, s.y, s.h]), L.map((s) => s.t)); this.trails.push(t); return t; }
  dot(p, color, r = 0.05, a = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshBasicMaterial({ color, transparent: a < 1, opacity: a, toneMapped: false })); m.position.copy(w3(p)); m.renderOrder = 7; this.dots.add(m); return m; }
  // 땅에 긋는 안내선
  line(p, q, color, w = 0.05) { const a = w3(p), b = w3(q), l = a.distanceTo(b), m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); m.position.copy(a).add(b).multiplyScalar(0.5); const d = b.sub(a).normalize(); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(d, AY).normalize(), d, V().crossVectors(V().crossVectors(d, AY), d).normalize())); this.dots.add(m); return m; }
  // 홈플레이트 위의 존. cells: 아홉 칸의 색(없으면 테두리만)
  zone(cells) {
    this.zoneG?.removeFromParent(); this.zoneG = null; if (!cells) return; const g = this.zoneG = new THREE.Group(), W = 0.50, H = ZB[1] - ZB[0], p = uv(0.30, 0); g.position.set(p[0], ZB[0] + H / 2, -p[1]); g.rotation.y = Math.PI / 4 + Math.PI / 2; const mat = (c, a) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: a, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false });
    for (let i = 0; i < 9; i++) if (cells[i]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W / 3 - 0.006, H / 3 - 0.006), mat(cells[i], 0.42)); m.position.set((1 - i % 3) * W / 3, (1 - Math.floor(i / 3)) * H / 3, 0); g.add(m); }
    const bar = (w, h, x, y, a) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', a)); m.position.set(x, y, 0); g.add(m); }; for (const s of [-1, 1]) { bar(0.014, H + 0.014, s * W / 2, 0, 0.95); bar(W + 0.014, 0.014, 0, s * H / 2, 0.95); bar(0.005, H, s * W / 6, 0, 0.55); bar(W, 0.005, 0, s * H / 6, 0.55); } g.renderOrder = 7; g.children.forEach((m) => { m.renderOrder = 7; }); this.scene.add(g);
  }
  clear() { for (const t of this.trails || []) t.free(); this.trails = []; this.fly = null; this.ballLine?.free(); this.ballLine = null; this.arc?.free(); this.arc = null; this.sweep.hide(); this.zone(null); for (const m of [...this.dots.children]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } }
  clearDots() { for (const m of [...this.dots.children]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } }
  // 카메라: 볼 곳 둘레를 돎. az 0 = 홈에서 투수 쪽을 보는 방향
  look(v, cut) { this.want = { ...this.view, ...v }; if (cut) this.view = { ...this.want }; }
  drag(dx, dy) { this.want.az -= dx * 0.006; this.want.el = clamp(this.want.el + dy * 0.005, 0.02, 1.45); }
  zoom(k) { this.want.d = clamp(this.want.d * k, 1.6, 30); }
  frame(dt) { const e = 1 - Math.exp(-dt * 7), v = this.view, w = this.want; for (const k in w) v[k] += (w[k] - v[k]) * e; const [ux, uy] = uv(Math.cos(v.az), Math.sin(v.az)), c = Math.cos(v.el) * v.d, wide = this.w < this.h ? Math.min(1.5, (this.h / this.w) ** 0.5) : 1; this.cam.position.set(v.x - ux * c, Math.max(0.12, v.h + Math.sin(v.el) * v.d), -(v.y - uy * c)); this.cam.fov = 2 * Math.atan(Math.tan(v.f * Math.PI / 360) * wide) * 180 / Math.PI; this.cam.lookAt(v.x, v.h, -v.y); this.cam.near = clamp((v.d - 1.4) * 0.4, 0.08, 3); this.cam.updateProjectionMatrix(); this.a?.detail(this.cam); this.park.follow(V(v.x, 0, -v.y), 9); this.park.update(dt); this.r.render(this.scene, this.cam); }
  shot() { this.r.render(this.scene, this.cam); return this.canvas; }
}
export const ZB = [0.50, 1.05];
export { MOVE, uv, sampleAt, simulate, launch };
