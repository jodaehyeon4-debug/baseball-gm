// 폼: 선수마다 타고난 투구폼과 타격폼, 거기서 나오는 공과 방망이의 성질, 투수와 타자의 궁합
{
  const { clamp, noise } = G, r1 = x => Math.round(x * 10) / 10;
  const mix = (id, k) => (noise(id, k) + 2.2) / 4.4;                       // 0~1
  const near = (id, k, ks) => { let s = 0; for (const x of ks) s += x[1]; let v = new G.Rng((id * 2654435761 ^ k.length * 7919 ^ k.charCodeAt(0) * 104729) >>> 0), u = (v.f(), v.f()) * s; for (const x of ks) if ((u -= x[1]) < 0) return x[0]; return ks[0][0]; };
  // 팔 각도: 0이 옆, 90이 머리 위, 음수는 허리 아래
  G.ARM = [[-90, '언더핸드'], [3, '사이드암'], [21, '낮은 스리쿼터'], [36, '스리쿼터'], [54, '오버핸드']];
  G.armN = (a) => { let n = ''; a = Math.round(a); for (const [x, t] of G.ARM) if (a >= x) n = t; return n; };
  G.KICK = { lift: '레그킥', tap: '토탭', no: '노스텝' };
  // 타고난 폼은 선수 번호에서 늘 똑같이 나옴. 연구소에서 바꾼 만큼만 p.sm에 적음
  const born = (p) => {
    const i = p.id, n = k => noise(i, 'st' + k);
    if (G.isP(p)) {
      const c = near(i, 'arm', [['u', 4], ['s', 9], ['l', 19], ['t', 46], ['o', 22]]), [m, s] = { u: [-14, 5], s: [11, 5], l: [29, 4], t: [45, 5], o: [60, 4] }[c];
      return { aa: clamp(m + n('a') * s, -28, 70), lk: mix(i, 'lk'), tp: near(i, 'tempo', [['slow', 2], ['even', 6], ['quick', 2.4], ['stop', 1.6]]), st: clamp(n('s') * .5, -1, 1), cf: clamp(n('c') * .6, -.6, 1.2), wu: mix(i, 'w') > .72 ? 1 : 0, gl: mix(i, 'g') };
    }
    return { at: clamp(10 + n('t') * 4.6, 0, 22), ti: clamp(32 + n('i') * 5, 20, 46), pd: clamp(3 + n('d') * 5.5, -11, 16), op: clamp(n('o') * .6, -1, 1), cr: mix(i, 'cr'), hh: mix(i, 'hh'), kk: near(i, 'kick', [['lift', 46], ['tap', 32], ['no', 22]]), kh: mix(i, 'kh'), wd: mix(i, 'wd'), of: mix(i, 'of') > .62 ? 1 : 0, wg: mix(i, 'wg') };
  };
  const memo = new WeakMap();
  G.sty = (p) => { const k = p.sm ? JSON.stringify(p.sm) : '', m = memo.get(p); if (m && m.k === k && m.pos === p.pos) return m.s; const s = born(p); if (p.sm) for (const x in p.sm) if (typeof s[x] === 'number') s[x] = clamp(s[x] + +p.sm[x] || 0, -30, 70); else if (Object.hasOwn(G.KICK, p.sm[x])) s[x] = p.sm[x]; memo.set(p, { k, pos: p.pos, s }); return s; };
  // 타고난 폼의 좋고 나쁨과 훈련으로 고친 만큼(p.fg)이 경기에서도 능력에 조금 보태짐
  const fu = new WeakMap();
  G.formUp = (p) => { const m = fu.get(p), g = p.fg ? JSON.stringify(p.fg) : ''; if (m && m.g === g) return m.o; const C = G.CHKK[G.isP(p) ? 'pit' : 'bat'], o = {}; for (const c in C) { const k = C[c], v = noise(p.id, 'fm' + c) * 13 + (p.fg?.[c] || 0); o[k] = (o[k] || 0) + clamp(v * .06, -1.4, 1.8); } fu.set(p, { g, o }); return o; };
  G.CHKK = { pit: { bal: 'ctl', dir: 'mov', sep: 'stf', glv: 'stf', arm: 'ctl' }, bat: { open: 'avk', bal: 'eye', wt: 'pow', head: 'con', tim: 'gap' } };

  // --- 투구의 성질. ivb: 덜 가라앉는 정도(cm), hb: 옆으로 휘는 정도(+ 팔 쪽), rel: 놓는 높이, ext: 앞으로 끌고 나온 길이, vaa: 홈에 들어오는 각도 ---
  //        [위아래, 옆] 스리쿼터 45도일 때 cm
  const SH = { ff: [41, 18], si: [21, 38], fc: [22, -6], sl: [3, -12], sw: [4, -36], cu: [-30, -22], ch: [16, 34], fs: [7, 20] };
  G.shape = (p, k = 'ff') => {
    const s = G.sty(p), a = s.aa, [v, h] = SH[k], t = (a - 45) * Math.PI / 180 * .55, m = 1 + ((p.r.mov - 50) * .006 + ((p.pt[k] ?? 50) - 50) * .006), c = Math.cos(t), z = Math.sin(t);
    const ivb = (v * c + (k === 'cu' || k === 'sw' || k === 'sl' ? -1 : 1) * Math.abs(h) * z * .7) * m, hb = (h * c - Math.abs(v) * z * Math.sign(h || 1) * .6) * m, vel = p.vel * G.PITCH[k][1];
    const rel = (p.ht || 184) / 100 * (.66 + .31 * Math.sin(clamp(a, -30, 90) * Math.PI / 180 * .9)) + .2, ext = 1.88 + (p.ht - 184) * .008 + s.st * .13;
    return { ivb: r1(ivb), hb: r1(hb), rel: +rel.toFixed(2), ext: +ext.toFixed(2), vel, vaa: +(-5.05 - (rel - 1.72) * 2.5 + (ivb - 41) * .032 + (vel - 146) * .035).toFixed(2) - (k === 'ff' ? 0 : k === 'si' ? .9 : k === 'fc' ? 1 : k === 'cu' ? 4.4 : 2.5) };
  };
  // 공의 위력 점수: 100이 리그 평균. 구속, 움직임, 직구와의 빠르기 차이, 앞으로 끌고 나온 길이를 함께 봄
  G.stuffp = (p, k) => { const q = p.pt[k] ?? 50, s = G.shape(p, k), sp = k === 'ff' ? (s.vaa + 5.05) * 5 : k === 'si' ? (21 - s.ivb) * .35 : k === 'sw' ? (Math.abs(s.hb) - 36) * .3 : 0; return Math.round(clamp(100 + (q - 50) * .85 + (p.vel - 146) * .55 + (s.ext - 1.88) * 14 + sp, 55, 150)); };
  // --- 구종 배합. 같은 손 타자에게 좋은 공과 반대 손 타자에게 좋은 공 ---
  const HD = { ff: [0, 0], si: [.7, -.7], fc: [-.2, .3], sl: [.4, -.2], sw: [1, -.9], cu: [-.1, .2], ch: [-.6, .7], fs: [-.1, .5] }, W0 = { ff: 2.5, si: 1.5, fc: 1, sl: 1.1, sw: .8, cu: .75, ch: .8, fs: .8 };
  G.WH = { ff: .8, si: .5, fc: .95, sl: 1.35, sw: 1.3, cu: 1.2, ch: 1.3, fs: 1.55 };
  const use = (p, same, mx) => { const ks = Object.keys(p.pt), o = {}; let t = 0; for (const k of ks) t += (o[k] = W0[k] * Math.exp((p.pt[k] - 50) / 26 + HD[k][same ? 0 : 1] * .5 + (mx ? (mx[k] || 0) * .55 : 0))); for (const k of ks) o[k] /= t; return o; };
  const worth = (p, u, same) => { let v = 0, s = 0; for (const k in u) { v += u[k] * (p.pt[k] + HD[k][same ? 0 : 1] * 9 + (k === 'ff' ? 0 : 4)); s += u[k] * u[k]; } return v - s * 30; };
  const mm = new WeakMap();
  // same: 투수와 타자의 손이 같은가. u: 구종마다의 비율, d: 배합을 바꿔서 얻은 이득, h: 손에 따른 구종의 이득
  G.mixOf = (p, same) => { const key = JSON.stringify([p.pt, p.mx || 0]); let m = mm.get(p); if (!m || m.key !== key) mm.set(p, m = { key }); const i = same ? 1 : 0; if (m[i]) return m[i]; const u0 = use(p, same), u = p.mx ? use(p, same, p.mx) : u0; let h = 0; for (const k in u) h += u[k] * HD[k][i ? 0 : 1]; return (m[i] = { u, h, d: p.mx ? clamp(worth(p, u, same) - worth(p, u0, same), -9, 9) : 0 }); };

  // --- 타격 접근법 ---
  G.APR = { '': ['평소대로', '타고난 대로 쳐요.'], pow: ['강하게 휘두르기', '방망이가 빨라져 타구가 세지지만 헛스윙이 늘어요.'], con: ['맞히는 데 집중', '짧게 쳐서 삼진이 줄지만 타구가 약해져요.'], eye: ['오래 보기', '볼넷이 늘지만 불리한 볼카운트도 잦아져요.'], air: ['당겨 띄우기', '올려 치는 각을 키우고 당겨 쳐서 담장이 가까운 쪽을 노려요. 힘이 있어야 이득이에요.'] };
  const AP = { pow: { bs: 3, k: .2, bb: -.05 }, con: { bs: -2.6, k: -.2, bb: -.01 }, eye: { bs: -.4, k: .05, bb: .19 }, air: { at: 4, pd: 5, k: .035, bs: .3 } };
  G.apOf = (b) => AP[b.ap] || null;
  // 방망이 빠르기(km/h). 리그 평균은 111쯤
  G.batSpd = (b, pow = b.r.pow) => 110.6 + (pow - 50) * .235 + noise(b.id, 'bs') * 1.5 + (b.sm?.bs || 0) + (G.apOf(b)?.bs || 0);
  // 궁합: 로그 승산에 더할 값. n: 오늘 이 투수가 상대한 타자 수, rp: 구원인가
  G.mu = (b, p, n, rp) => {
    const side = b.b === 'S' ? (p.t === 'R' ? 'L' : 'R') : b.b, same = side === p.t, s = G.sty(p), z = G.sty(b), x = G.mixOf(p, same), low = clamp((45 - s.aa) / 40, -.6, 1.7), ap = G.apOf(b);
    const pl = (same ? -1 : 1) * .05 * (1 + low * 1.05);                                     // 팔이 낮을수록 같은 손에 강하고 반대 손에 약함
    const nk = Object.keys(p.pt).length, tto = rp ? n * .008 - .035 : (n - 11) * .0062 * (1.5 - nk * .14);   // 눈에 익고 지치는 만큼. 던지는 공이 적을수록 빨리 읽힘
    const f = G.shape(p, 'ff'), ride = clamp((f.vaa + 5.05) / .75, -1.8, 1.8) * (x.u.ff || 0) * 1.8, up = (z.at + (ap?.at || 0) - 10) / 5;
    const dk = -pl - tto + x.h * .05 + x.d * .022 + ride * .045 + ride * up * .05 + (ap?.k || 0) + (up * .006), dbb = pl * .5 + tto * .5 + (ap?.bb || 0) - x.d * .004;
    return { same, side, k: dk, bb: dbb, q: pl * .5 + tto * .5 - x.h * .02 - x.d * .006 - ride * up * .035, at: z.at + (ap?.at || 0), pd: z.pd + (ap?.pd || 0), ti: z.ti, sink: (x.u.si || 0), ride, tto };
  };
  // 말로 풀어 쓴 폼
  G.styTx = (p) => {
    const s = G.sty(p); if (G.isP(p)) return [['팔 각도', `${G.armN(s.aa)} (${Math.round(s.aa)}도)`], ['다리 들기', s.lk > .72 ? '가슴까지 높이' : s.lk < .3 ? '낮고 빠르게' : '허리 높이'], ['박자', { slow: '느긋하게', even: '고르게', quick: '빠르게', stop: '한 번 멈칫' }[s.tp]], ['내딛는 발', s.cf > .55 ? '몸을 가로질러' : s.cf < -.3 ? '조금 열고' : '홈을 곧게']];
    return [['발 박자', G.KICK[s.kk] + (s.kk === 'lift' ? s.kh > .6 ? ' (높게)' : '' : '')], ['서는 모양', (s.op > .35 ? '열린 자세' : s.op < -.35 ? '닫힌 자세' : '나란한 자세') + (s.cr > .66 ? ', 깊이 숙임' : s.cr < .3 ? ', 꼿꼿이 섬' : '')], ['손의 높이', s.hh > .66 ? '귀 위로 높이' : s.hh < .33 ? '가슴 앞에 낮게' : '어깨 높이'], ['올려 치는 각', `${Math.round(s.at)}도 (${s.at > 13 ? '뜬공이 많음' : s.at < 7 ? '땅볼과 직선타가 많음' : '알맞음'})`], ['미는 쪽', s.pd > 7 ? '당겨 치기' : s.pd < -2 ? '밀어 치기' : '고르게']];
  };
  G.styN = (p) => { const s = G.sty(p); return G.isP(p) ? G.armN(s.aa) : (s.op > .35 ? '오픈 ' : s.op < -.35 ? '클로즈드 ' : '') + G.KICK[s.kk]; };
}
