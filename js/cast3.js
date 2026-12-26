// 3D 중계를 경기 화면에 붙임. 다 불러올 때까지는 2D로 보여 주고, 이 기기에서 버거우면 저절로 가볍게 하거나 2D로 돌아감
{
  const U = G.ui; let M = null, S = null;
  // 2D 중계(G.Park)와 같은 쓰임새를 가진 껍데기: 아래에는 3D 화면, 위에는 색종이만 그리는 2D 화면
  class Park3 {
    constructor(flat, R, C, home, away, live) {
      this.flat = flat; this.R = R; this.st = flat.cv.parentNode; R.canvas.classList.add('pk3'); this.st.prepend(R.canvas); flat.cv.classList.add('ov'); this.snd = S; const nick = t => t.nick, c1 = t => t.c1;
      this.C = new C(R, { home: { id: home.id, nick: nick(home), c: c1(home) }, away: { id: away.id, nick: nick(away), c: c1(away) }, look: (p, s) => U.r3look({ ...p, tid: s === 'home' ? home.id : away.id }, s === 'away'), sty: G.sty, spot: G.SPOT, P: i => U.L.P[i], wall: a => G.wallAt(home.dim, a), hang: G.hang, carry: G.carry, sound: S, shift: g => { const k = (live().sh && g.half !== live().si && live().sh) || G.strOf(g.def.t).sh, o = { i: 0, o: 0, d: 0 }; if (k === 'pull') { o.i = 6; o.o = 6; } else if (k === 'auto') { o.i = 3; o.o = 3; } else if (k === 'deep') o.d = 6; else if (k === 'shal') o.d = -7; return o; } });
      this.live = live; this.t = 0; this.slow = 0; this.k = 1; this.frames = 0; this.resize();
    }
    get dead() { return this.off; }
    resize() { if (this.hold) return this.flat.resize(); const r = this.st.getBoundingClientRect(); this.flat.resize(); this.C.resize(Math.max(2, Math.round(r.width)), Math.max(2, Math.round(r.height)), Math.min(devicePixelRatio || 1, 1.5) * (U.gq || 1)); }
    setup(g) { this.C.setup(g); }
    play(ev, a) { return this.C.play(ev, a); }
    one(q) { return this.C.one(q); }
    set ball(v) { }
    draw(dt, real) {
      if (this.hold || this.off) return; this.C.draw(dt); this.t += dt; const f = this.flat, x = f.c; f.t = this.t; x.clearRect(0, 0, f.W, f.H); f.confetti();
      // 느리면 단계마다 가볍게: 사람과 그림자를 덜 세밀하게, 그다음은 화면을 작게 그림. 그래도 느리면 2D로
      this.frames++; if (!real || real > 600 || this.frames < 20) return; this.slow = real > 42 ? this.slow + 1 : Math.max(0, this.slow - .6); if (this.slow < 40) return; this.slow = 0;
      if (!this.C.lite) this.C.setLite(true); else if ((U.gq || 1) > .55) { U.gq = (U.gq || 1) * .8; this.resize(); } else if (real > 85) { U.L.opt.g2 = 1; U.toast('이 기기에서는 3D가 느려서 가벼운 화면으로 바꿨어요.'); U.cast3.off(); }
    }
    boom(c) { this.flat.boom(c); this.C.boom(); }
    // 직접 승부(3D)를 하는 동안 무대를 빌려줌
    lend() { this.hold = 1; this.C.G.visible = false; Actor0(this); }
    back(g) { this.hold = 0; this.C.G.visible = true; this.R.props.ball.visible = false; this.st.prepend(this.R.canvas); this.R.canvas.classList.add('pk3'); this.R.clear(); this.C.cut = true; this.resize(); if (g) this.C.setup(g); }
    free() { if (this.off) return; this.off = 1; this.C.free(); this.R.canvas.remove(); this.R.canvas.classList.remove('pk3'); this.flat.cv.classList.remove('ov'); }
  }
  const Actor0 = (P) => { if (P.C.lite) P.C.setLite(false); };
  // V: 경기 화면의 상태. 다 불러오면 V.nx에 넣어 두고, 타석이 바뀔 때 갈아 끼움
  U.cast3 = async (V, home, away) => {
    if (U.L.opt.g2 || U.no3) return; const now = () => U.V() === V; const tag = document.createElement('div'); tag.className = 'ld3'; tag.innerHTML = '<i></i>3D 야구장을 여는 중'; $('#live .st').append(tag);
    try { M = M || await import(new URL('gym/src/cast.js', document.baseURI).href); const R = await U.r3(); if (!now() || U.L.opt.g2) return; await U.cast3.sound(); while (now() && U.gy().Y) await new Promise(o => setTimeout(o, 200)); if (!now() || U.L.opt.g2) return; const P = new Park3(V.park, R, M.Cast, home, away, () => V); V.nx = P; tag.remove(); if (!V.busy && !V.g.over) U.cast3.swap(V); }
    catch (e) { console.warn('3D 중계 없이 이어 감', e); U.no3 = 1; } finally { tag.remove(); }
  };
  U.cast3.swap = (V) => { const P = V.nx; if (!P) return; V.nx = null; V.park = P; P.setup(V.g); U.mood?.(); };
  U.cast3.off = () => { const V = U.V(); if (!V) return; const P = V.nx || V.park; V.nx = null; if (P.free) { P.free(); V.park = P.flat; P.flat.resize(); if (!V.g.over) P.flat.setup(V.g); } U.mood?.(); };
  U.cast3.sound = async () => { if (!S && M) S = new M.Sound(new URL('gym/assets/', document.baseURI).href); const c = G.snd.ctx; if (S && c && !S.c) S.start(c).then(() => { G.snd.pack = S; S.mute(!G.snd.on); }).catch(() => { }); };
  U.act.lv3 = () => { const V = U.V(); if (!V) return; const on = !!V.park.free || V.nx; U.L.opt.g2 = on ? 1 : 0; if (on) U.cast3.off(); else { U.no3 = 0; U.cast3(V, U.L.teams[V.g.tid[1]], U.L.teams[V.g.tid[0]]); } };
}
