// 단장실: 트레이드, 계약, 가을야구, 시상, 드래프트, 자유계약, 겨울 훈련, 다음 시즌
{
  const { clamp, by, sum, josa } = G;
  const wAt = (L, p, i) => { const w = G.warOf(L, p); if (p.age + i <= 27) { const wp = Math.max(w, G.war(p, L.base, p.p)), k = p.age >= 27 ? 0 : clamp((i + .4) / Math.max(1.5, 27 - p.age), 0, 1) * (p.lv === 1 ? .8 : .66); return w + (wp - w) * k; } return w - Math.max(0, p.age + i - 31) * .38 * (p.age + i > 34 ? 1.3 : 1); };
  G.years = (p) => p.fo ? 1 : p.sv < G.YSV ? Math.max(p.ct.y, G.YSV - p.sv) : p.ct.y;
  // 트레이드 가치(억): 앞으로 묶여 있는 동안 연봉보다 얼마나 더 해 줄까
  G.tval = (L, p, plan) => {
    const n = Math.min(7, G.years(p)); let v = 0; const rem = L.phase === 'season' ? Math.max(1, L.sched.length - L.day) : L.set.len, fit = p.inj ? clamp(1 - p.inj / rem, 0, 1) : 1, left = L.phase === 'season' ? 1 - L.day / L.sched.length : 1;
    for (let i = 0; i < n; i++) { const w = wAt(L, p, i), m = w > 0 ? G.mkt(w) : .2, cheap = !p.fo && p.sv + i < G.YSV && i >= p.ct.y ? m * (.16 + .115 * (p.sv + i)) : p.ct.s; const f = (i === 0 ? left * (plan === 'win' ? 1.5 : plan === 'build' ? .6 : 1) : (plan === 'build' ? 1.15 : plan === 'win' ? .85 : 1)); v += (m * 1.12 * (i ? 1 : fit) - cheap) * f * .93 ** i; }
    return p.pos === 'RP' ? v * .85 : v;
  };
  const pack = (a) => a.slice().sort((x, y) => y - x).reduce((t, v, i) => t + (v > 0 ? v * [1, .85, .6, .4, .25][Math.min(4, i)] : v), 0);
  // 상대 구단의 생각. give: 내가 보내는 선수, take: 내가 받을 선수. from: 나, to: 상대
  G.tradeEval = (L, from, to, give, take) => {
    const T = L.teams[to], F = L.teams[from], P = i => L.P[i]; if (!give.length && !take.length) return { ok: 0, m: 0, tx: '선수를 골라 주세요.' };
    const inn = pack(give.map(i => G.tval(L, P(i), T.plan))), out = sum(take, i => Math.max(.4, G.tval(L, P(i), T.plan))) * 1.08 + .6 * take.length;
    const pay = (a) => sum(a, i => P(i).ct.s), stop = (tx) => ({ ok: 0, m: clamp(inn / Math.max(.8, out), 0, 1.4), tx, stop: 1 });
    if (T.ros.length + give.length - take.length > G.CAP) return stop('우리 선수단 자리가 모자라요. 한 명 더 데려가 주시죠.'); if (F.ros.length + take.length - give.length > G.CAP) return stop(`이대로면 ${F.nick} 선수단이 ${G.CAP}명을 넘어요.`);
    if (G.foOver(L, T, take, give) || G.foOver(L, F, give, take)) return stop(G.foTx);
    if (G.room(L, F) + pay(give) - pay(take) < 0 && pay(take) > pay(give)) return stop(`${F.nick}의 연봉 예산을 넘어요.`); if (G.room(L, T) + pay(take) - pay(give) < -3 && pay(give) > pay(take)) return stop('그 연봉은 우리가 감당하기 어려워요.');
    const cnt = (t, f, o, i) => G.ros(L, t).filter(p => f(p) && !o.includes(p.id)).length + i.filter(x => f(P(x))).length; for (const [t, o, i] of [[T, take, give], [F, give, take]]) { if (cnt(t, p => p.pos === 'C', o, i) < 2) return stop(`${t.nick}에 포수가 모자라요.`); if (cnt(t, G.isP, o, i) < 14) return stop(`${t.nick}에 투수가 모자라요.`); if (cnt(t, p => !G.isP(p), o, i) < 14) return stop(`${t.nick}에 야수가 모자라요.`); }
    if (L.co && G.hum(L, to)) { const f = L.teams[from].plan, a = pack(give.map(i => G.tval(L, P(i), 'mid'))) + 3, b = pack(take.map(i => G.tval(L, P(i), 'mid'))) + 3, q = a / Math.max(.5, b); return q < .4 || q > 2.5 ? stop('너무 한쪽으로 기운 트레이드라 리그가 막았어요.') : { ok: 1, m: 1, hum: 1, tx: '좋은 이야기 같네요. 제안을 보내 주시면 생각해 볼게요.' }; }
    const m = inn / Math.max(.8, out); const ok = inn >= out; return { ok: ok ? 1 : 0, m: clamp(m, 0, 1.5), inn, out, tx: ok ? (m > 1.35 ? '정말요? 당장 하시죠!' : '좋습니다. 이 조건이면 하겠습니다.') : m > .85 ? '거의 다 왔어요. 조금만 더 얹어 주세요.' : m > .55 ? '우리 쪽이 손해예요. 더 좋은 선수가 필요해요.' : m > .2 ? '이 정도로는 이야기가 안 됩니다.' : '농담이시죠?' };
  };
  G.doTrade = (L, a, b, fromA, fromB) => { const nA = fromA.map(i => L.P[i].nm), nB = fromB.map(i => L.P[i].nm), A = L.teams[a], B = L.teams[b]; for (const i of fromA) { const y = L.P[i].st[L.yr]; G.addTo(L, L.P[i], b); if (y) y.t = b; L.P[i].mor = clamp(L.P[i].mor - 4, 5, 95); } for (const i of fromB) { const y = L.P[i].st[L.yr]; G.addTo(L, L.P[i], a); if (y) y.t = a; } for (const t of [A, B]) { if (t.lu) { t.lu = t.lu.slice(); } G.fixTeam(L, t); if (!G.hum(L, t.id) || G.optOf(L, t.id).ros) G.autoRoster(L, t); } G.newsAdd(L, { t: `트레이드: ${A.nick}와 ${B.nick}`.replace(/([가-힣]+)와 /, (m, n) => josa(n, '과', '와') + ' '), b: `${A.nick}에서 ${nA.join(', ') || '현금'}, ${B.nick}에서 ${nB.join(', ') || '현금'}. 두 팀이 유니폼을 바꿔 입혔어요.`, w: 7, tm: a }); L.trd = (L.trd || []).concat({ yr: L.yr, d: L.day, a, b, A: nA, B: nB }).slice(-40); };
  // 상대가 더 바라는 선수 한 명
  G.tradeAsk = (L, from, to, give, take) => { const c = L.teams[from].ros.filter(i => !give.includes(i)).map(i => { const e = G.tradeEval(L, from, to, give.concat(i), take); return e.ok ? [i, G.tval(L, L.P[i], L.teams[from].plan)] : null; }).filter(Boolean).sort((a, b) => a[1] - b[1]); return c.length ? c[0][0] : null; };
  // 내 선수를 시장에 내놓고 구단마다 제안을 받음
  G.shop = (L, id) => { const me = L.me, p = L.P[id], out = []; for (const t of L.teams) { if (t.id === me || G.hum(L, t.id)) continue; const v = G.tval(L, p, t.plan); if (v < .6) continue; const c = t.ros.filter(i => !L.P[i].fo || p.fo).map(i => [i, Math.max(.4, G.tval(L, L.P[i], t.plan)) * 1.08 + .6]).filter(x => x[1] <= v).sort((a, b) => b[1] - a[1]).slice(0, 26); let best = null; for (let i = 0; i < c.length; i++) { const one = [c[i][0]]; const s1 = c[i][1]; if ((!best || s1 > best[1]) && G.tradeEval(L, me, t.id, [id], one).ok) best = [one, s1]; for (let j = i + 1; j < c.length; j++) { const s = s1 + c[j][1]; if (s <= v && (!best || s > best[1] * 1.03) && G.tradeEval(L, me, t.id, [id], [c[i][0], c[j][0]]).ok) best = [[c[i][0], c[j][0]], s]; } } if (best) out.push({ t: t.id, get: best[0] }); } return out; };
  G.canTrade = (L) => L.phase === 'season' ? L.day <= L.sched.length * .72 : L.phase === 'off' && L.off.step !== 'awards';
  G.aiOffer = (L) => {
    if (!G.canTrade(L)) return; const r = L.rng, per = 3 / L.sched.length;
    if (L.set.mode === 'gm' && r.f() < per * 9) { // 나에게 오는 제안
      const o6 = L.teams.filter(t => !G.hum(L, t.id)); if (!o6.length) return; const t = r.pick(o6), me = L.teams[L.me], want = me.ros.filter(i => { const v = G.tval(L, L.P[i], t.plan); return v > 4 && !L.P[i].fo; }); if (!want.length) return; const w = r.pick(want), o = G.shop(L, w).find(x => x.t === t.id); if (!o) return; if (L.mail.some(m => m.k === 'offer' && !m.done && m.of.t === t.id)) return;
      G.mail(L, { k: 'offer', t: `${t.nick} 단장의 트레이드 제안`, b: `${josa(L.P[w].nm, '을', '를')} 데려가고 싶어 해요. ${t.plan === 'win' ? '올해 우승을 노리는 팀이에요.' : t.plan === 'build' ? '몇 년 뒤를 보고 젊은 선수를 모으는 팀이에요.' : ''}`, of: { t: t.id, give: [w], get: o.get }, till: L.day + Math.ceil(L.set.len / 12) + (L.co ? L.co.n : 0) });
    }
  };
  // 컴퓨터 구단끼리는 이름값이 비슷한 선수만 맞바꿈: 팀의 간판 셋은 지키고, 지금 실력과 앞날을 함께 견줌
  const fame = (L, p) => Math.max(G.val(L, p), G.val(L, p) * .35 + G.pot(p, L.base) * .65);
  const face = (L, t) => t.ros.slice().sort(by(i => G.val(L, L.P[i]))).slice(0, 3);
  G.aiTrades = (L) => {
    if (!G.canTrade(L) || L.set.mode === 'mg' && L.rng.f() < .5) return; const r = L.rng, per = 3 / L.sched.length; if (L.teams.filter(t => !G.hum(L, t.id)).length < 2) return;
    for (let k = 0; k < 11; k++) if (r.f() < per * 6) { const [a, b] = r.shuffle(L.teams.filter(t => !G.hum(L, t.id))).slice(0, 2); if (a.plan === b.plan && r.f() < .5) continue; const fa = face(L, a), fb = face(L, b), ga = r.pick(a.ros.filter(i => !L.P[i].fo && !fa.includes(i) && G.tval(L, L.P[i], a.plan) > 2) || []); if (!ga) continue; const va = G.tval(L, L.P[ga], a.plan), wa = fame(L, L.P[ga]), c = b.ros.filter(i => !L.P[i].fo && !fb.includes(i) && Math.abs(fame(L, L.P[i]) - wa) <= 5 && Math.abs(G.val(L, L.P[i]) - G.val(L, L.P[ga])) <= 12 && G.tval(L, L.P[i], a.plan) >= va * .97 && G.tval(L, L.P[ga], b.plan) >= G.tval(L, L.P[i], b.plan) * .97); if (!c.length) continue; const gb = r.pick(c); if (L.P[ga].pos === 'C' || L.P[gb].pos === 'C' || G.isP(L.P[ga]) !== G.isP(L.P[gb])) continue; if (G.room(L, a) + L.P[ga].ct.s - L.P[gb].ct.s < 0 || G.room(L, b) + L.P[gb].ct.s - L.P[ga].ct.s < 0) continue; G.doTrade(L, a.id, b.id, [ga], [gb]); return; }
  };

  // --- 계약 협상 ---
  G.ask = (L, p, tid) => {   // 선수가 바라는 조건
    const w = wAt(L, p, 0) * .7 + wAt(L, p, 1) * .3, y = p.fo ? 1 : p.age <= 29 ? 4 : p.age <= 32 ? 3 : p.age <= 34 ? 2 : 1, own = p.tid === tid && tid >= 0; let s = Math.max(p.aq ? 1.5 : p.fo ? 4 : .5, G.mkt(w) * (p.age >= 34 ? .85 : 1) * (1 + .1 * G.noise(p.id, 'greed')));
    if (own) s *= 1.06 - (p.loy - 50) * .003 - (p.mor - 55) * .002; return { y, s: +s.toFixed(1) };
  };
  // 제안을 얼마나 마음에 들어 하나. 1 이상이면 받아들임
  G.offerScore = (L, p, tid, o, a) => { a = a || G.ask(L, p, tid); const t = L.teams[tid]; const dy = o.y - a.y, yr = dy >= 0 ? Math.min(2, dy) * .035 : dy * .075; return o.s / a.s + yr * (p.age >= 31 ? 1.3 : .6) + (G.pct(t) - .5) * .18 + (t.fan - 50) * .0008; };
  G.talk = (L, p, o) => { // 우리 선수와 재계약
    const n = p.neg = p.neg && p.neg.yr === L.yr ? p.neg : { yr: L.yr, left: 3 }; if (n.left <= 0) return { ok: 0, tx: '올해는 더 이야기하고 싶지 않다고 해요.' }; if (p.ext === L.yr) return { ok: 0, tx: '올해 이미 새 계약을 맺었어요.', free: 1 }; const plus = L.phase === 'season' || L.off?.step === 'awards' ? 1 : 0;
    if (G.room(L, L.teams[L.me]) + (p.ct.y > 0 ? p.ct.s : 0) - o.s < 0) return { ok: 0, tx: '연봉 예산이 모자라요.', free: 1 };
    const v = G.offerScore(L, p, L.me, o); if (v >= .995) { p.ct = { y: o.y + plus, s: L.phase === 'season' ? p.ct.s : o.s, nx: L.phase === 'season' ? o.s : undefined }; if (L.phase === 'season') { p.ct.s = o.s; } p.mor = Math.min(98, p.mor + 12); p.neg = null; p.ext = L.yr; if (L.off && L.off.exp) L.off.exp = L.off.exp.filter(i => i !== p.id); G.newsAdd(L, { t: `${p.nm}, ${L.teams[L.me].nick}와 ${o.y}년 더`.replace(/스와 /, '스와 '), b: `한 해 ${G.won(o.s)}원, 모두 ${G.won(o.s * o.y)}원 계약이에요.`, w: 5, p: p.id, tm: L.me }); return { ok: 1, tx: '좋습니다. 이 팀에서 더 뛰고 싶었어요!' }; }
    n.left--; if (v < .7) p.mor = Math.max(5, p.mor - 5); return { ok: 0, tx: v > .92 ? '거의 됐어요. 조금만 더 생각해 주세요.' : v > .8 ? '제 가치를 조금 더 봐 주셨으면 해요.' : v > .6 ? '이 조건으로는 어렵겠습니다.' : '솔직히 기분이 상하네요.', left: n.left };
  };
  G.release = (L, p) => { const t = L.teams[p.tid]; const [now, owe] = G.relCost(L, p); G.drop(L, p); p.ct = { y: 0, s: 0 }; p.rel = [L.yr, t.id]; if (p.fo || p.age > 36) delete L.P[p.id]; else { L.fa.push(p.id); if (L.off && L.off.step === 'fa') p.ask = G.ask(L, p, -1); } t.dd = +((t.dd || 0) + now).toFixed(2); t.owe = (t.owe || 0) + owe; return owe; };
  // 방출한 값: 올해 연봉에 그대로 남는 돈, 내년 예산에서 빠지는 돈
  G.relCost = (L, p) => { const s = p.ct.y > 0 ? p.ct.s : 0, vet = p.sv >= G.YSV; return [L.phase === 'off' ? (vet && L.off.step !== 'awards' ? s * .5 : 0) : s, p.ct.y > 1 && vet ? s * (p.ct.y - 1) * .5 : 0]; };
  G.relBy = (L, p, t) => !!p.rel && p.rel[0] === L.yr && p.rel[1] === t;
  // 시즌 중 바로 데려올 수 있는 값
  G.quick = (L, p) => +Math.max(p.fo ? 3 : .4, G.mkt(G.warOf(L, p)) * .6).toFixed(1);
  G.sign = (L, p, tid, o) => { G.addTo(L, p, tid); p.ct = { y: o.y, s: +(+o.s).toFixed(2) }; p.mor = 65; G.st(p, L.yr).t = tid; };

  // --- 가을야구: 와일드카드 결정전(4위가 1승을 안고 시작) → 준플레이오프 5전 3선승 → 플레이오프 5전 3선승 → 한국시리즈 7전 4선승 ---
  G.POST = [['와일드카드 결정전', 3, 2], ['준플레이오프', 2, 3], ['플레이오프', 1, 3], ['한국시리즈', 0, 4]]; G.PON = 5;
  G.startPost = (L) => { const s = G.stand(L), nm = s.slice(0, G.PON).map((t, i) => `${i + 1}위 ${t.nick}`).join(', '); L.phase = 'post'; L.stand = s.map(t => t.id); L.post = { r: [{ nm: G.POST[0][0], hi: s[3].id, lo: s[4].id, need: 2, wc: 1, w: [1, 0], g: [] }], i: 0 }; for (const id in L.P) { L.P[id].fat = 0; } G.each(L, () => G.mail(L, { k: 'post', t: `정규시즌 ${s.findIndex(t => t.id === L.me) + 1}위로 마감`, b: `${nm}. 가을야구가 시작돼요. 4위와 5위가 먼저 만나는데, 4위는 한 번만 이기거나 비겨도 올라가고 5위는 두 번 모두 이겨야 해요.` })); L.gd += 2; };
  G.postGame = (L) => { if (L.phase !== 'post') return null; const x = L.post.r[L.post.i], n = x.g.length, hiHome = x.wc ? 1 : x.need === 3 ? [1, 1, 0, 0, 1][n] : [1, 1, 0, 0, 0, 1, 1][n]; return hiHome ? [x.lo, x.hi] : [x.hi, x.lo]; };
  G.simPost = (L, mine) => {
    const x = L.post.r[L.post.i]; if (!x || L.phase !== 'post') return; const [a, h] = G.postGame(L), g = mine || G.playOne(L, a, h, 1); G.applyGame(L, g, 1); const { sa, sh } = g.res, tie = sa === sh, w = sh > sa ? h : a; if (!tie) x.w[w === x.hi ? 0 : 1]++; else if (x.wc) x.w[0]++; x.g.push([a, h, sa, sh, g.res.mvp]); if (a === L.me || h === L.me) L.lastBox = G.boxOf(g); L.gd++;
    if (tie && !x.wc) x.g.pop();
    for (const t of L.teams) for (const i of t.ros) { const p = L.P[i]; p.fat = Math.max(0, p.fat - (G.isP(p) ? 15 : 9)); if (p.inj) p.inj--; } if (!tie) L.teams[w].rev += 1.6;
    if (Math.max(...x.w) >= x.need) { const win = x.w[0] >= x.need ? x.hi : x.lo, los = win === x.hi ? x.lo : x.hi, N = G.POST[L.post.i + 1]; x.win = win;
      if (N) { L.post.r.push({ nm: N[0], hi: L.stand[N[1]], lo: win, need: N[2], w: [0, 0], g: [] }); L.post.i++; L.gd += 2; for (const id in L.P) L.P[id].fat = 0; G.newsAdd(L, { t: `${L.teams[win].nick}, ${josa(N[0], '으로', '로')}`, b: `${josa(L.teams[los].nick, '을', '를')} 꺾고 ${josa(L.teams[L.stand[N[1]]].nick, '과', '와')} 만나요.`, w: 8, tm: win }); }
      else { const mv = {}; for (const q of x.g) if ((q[2] > q[3] ? q[0] : q[1]) === win) mv[q[4]] = (mv[q[4]] || 0) + 1; const best = Object.entries(mv).sort((a, b) => b[1] - a[1])[0][0]; L.post.champ = win; L.post.run = los; L.post.mvp = +best; L.teams[win].ttl++; L.teams[win].fan = clamp(L.teams[win].fan + 9, 5, 99); L.teams[win].rev += 8; G.newsAdd(L, { t: `${L.teams[win].full} 우승!`, b: `${L.yr}년의 주인공이 됐어요. 한국시리즈 최우수선수는 ${L.P[best].nm}.`, w: 10, tm: win }); G.startOff(L); }
    }
  };

  // --- 시상 ---
  G.leaders = (L, yr, k, n = 10) => {
    const ps = Object.values(L.P).filter(p => p.st[yr]), team = L.phase === 'season' && yr === L.yr ? Math.max(1, L.day) : L.set.len, qa = team * 3.1, qo = team * 3; const B = p => p.st[yr].b, Q = p => p.st[yr].p;
    const lg = k === 'war' ? G.lgAvg(L, yr) : null; const f = { avg: [p => B(p)?.pa >= qa && G.avg(B(p))], ops: [p => B(p)?.pa >= qa && G.ops(B(p))], era: [p => Q(p)?.o >= qo && -G.era(Q(p))], whip: [p => Q(p)?.o >= qo && -G.whip(Q(p))], k: [p => Q(p)?.k], w: [p => Q(p)?.w], sv: [p => Q(p)?.sv], hd: [p => Q(p)?.hd], war: [p => G.swar(L, p, p.st[yr], lg)] }[k] || [p => B(p)?.[k]];
    return ps.map(p => [p.id, f[0](p)]).filter(x => x[1] !== false && x[1] != null && !Number.isNaN(x[1]) && (x[1] !== 0 || k === 'era')).sort((a, b) => b[1] - a[1]).slice(0, n).map(([i, v]) => [i, k === 'era' || k === 'whip' ? -v : v]);
  };
  G.TITLE = { avg: '타격왕', hr: '홈런왕', bi: '타점왕', sb: '도루왕', era: '평균자책점 1위', w: '다승왕', k: '탈삼진왕', sv: '세이브왕' };
  G.awards = (L) => {
    const yr = L.yr, lg = G.lgAvg(L, yr), ps = Object.values(L.P).filter(p => p.st[yr] && (p.st[yr].b || p.st[yr].p)), W = p => G.swar(L, p, p.st[yr], lg), A = { gg: {} }; for (const p of ps) p.st[yr].w = +W(p).toFixed(1);
    const nm = (p) => p && { id: p.id, nm: p.nm, t: p.st[yr].t, pos: p.pos }, top = L.stand.slice(0, G.PON); const best = (f, s = W) => ps.filter(f).sort(by(s))[0];
    A.mvp = nm(best(() => 1, p => W(p) + (top.includes(p.st[yr].t) ? .5 : 0) + (G.isP(p) ? -.2 : 0))); A.cy = nm(best(p => G.isP(p) && p.st[yr].p)); A.roy = nm(best(p => !p.fo && p.age <= 26 && Object.keys(p.st).filter(y => +y < yr && ((p.st[y].b?.pa || 0) > L.set.len * .8 || (p.st[y].p?.o || 0) > L.set.len * .9)).length === 0 && p.sv <= 4 && !p.rk));
    for (const pos of ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH']) A.gg[pos] = nm(best(p => pos === 'P' ? G.isP(p) : p.pos === pos)); A.tl = {}; for (const k in G.TITLE) { const x = G.leaders(L, yr, k, 1)[0]; if (x) A.tl[k] = { ...nm(L.P[x[0]]), v: x[1] }; }
    for (const [k, l] of [['mvp', '최우수선수'], ['cy', '최고 투수상'], ['roy', '신인왕']]) if (A[k]) (L.P[A[k].id].aw = L.P[A[k].id].aw || []).push([yr, l]); for (const k in A.tl) (L.P[A.tl[k].id].aw = L.P[A.tl[k].id].aw || []).push([yr, G.TITLE[k]]); for (const k in A.gg) if (A.gg[k]) (L.P[A.gg[k].id].aw = L.P[A.gg[k].id].aw || []).push([yr, '골든글러브']);
    // 한 시즌 최고 기록
    for (const k of ['avg', 'hr', 'bi', 'sb', 'h', 'era', 'w', 'k', 'sv', 'war']) { const x = G.leaders(L, yr, k, 5); L.rec[k] = (L.rec[k] || []).concat(x.map(([i, v]) => ({ nm: L.P[i].nm, t: L.P[i].st[yr].t, yr, v }))).sort((a, b) => (k === 'era' ? a.v - b.v : b.v - a.v)).slice(0, 5); } return A;
  };

  // --- 겨울 ---
  G.OFF = [['awards', '시상과 결산'], ['contract', '재계약'], ['draft', '신인 드래프트'], ['fa', '자유계약 시장'], ['camp', '전지훈련']];
  G.startOff = (L) => {
    const r = L.rng, rank = L.stand.indexOf(L.me) + 1, me = L.teams[L.me], A = G.awards(L);
    { const e = G.lgAvg(L, L.yr).era; L.tune = clamp((L.tune || 0) - (e - 4.4) * .05, -.2, .2); }
    const h = { yr: L.yr, st: L.stand.map(i => { const t = L.teams[i]; return [i, t.w, t.l, t.d, t.rs, t.ra]; }), champ: L.post.champ, run: L.post.run, smvp: L.P[L.post.mvp].nm, po: L.post.r.map(x => ({ nm: x.nm, hi: x.hi, lo: x.lo, w: x.w })), aw: A, me: L.me, rank }; L.hist.push(h);
    const eff = L.post.champ === L.me ? 1 : L.post.run === L.me ? 2 : rank <= G.PON ? 3 : rank <= 8 ? 4 : rank <= 9 ? 5 : 6, d = clamp((me.goal - eff) * 9 + (eff === 1 ? 16 : 0) - (G.room(L, me) < -2 ? 8 : 0), -30, 34); me.trust = clamp(me.trust + d, 0, 100); h.goal = me.goal; h.dt = d;
    L.phase = 'off'; L.off = { step: 'awards', exp: [], fa: [], round: 0, offers: {}, fired: me.trust <= 8 && !L.co ? 1 : 0 };
    for (const t of L.teams) { const base = 14 + 34 * t.mkt + t.fan * .4, rev = t.rev + base; t.inc = +rev.toFixed(1); const carry = clamp(G.room(L, t) * .3, 0, 8) - (t.owe || 0); t.fan = 50 + (t.fan - 50) * .72; t.nbud = Math.round(clamp((t.bud) * .55 + rev * .45 + (t.trust - 60) * (t.id === L.me ? .05 : 0), 108, 235)); t.carry = +carry.toFixed(1); t.owe = 0; if (!G.hum(L, t.id)) { t.trust = 60; t.inv = { sc: clamp(Math.round(t.nbud / 52), 2, 4), dv: clamp(Math.round(t.nbud / 50), 2, 4), md: 3, mk: 3 }; } }
  };
  const retire = (L, p) => { const yrs = Object.keys(p.st).filter(y => /^\d/.test(y)); const cw = sum(yrs, y => p.st[y].w || 0) * 144 / L.set.len + (p.cw || 0); const mine = yrs.some(y => p.st[y].t === L.me) || p.tid === L.me; if (cw >= 32 && yrs.length >= 6) { L.hof.push({ nm: p.nm, pos: p.pos, yr: L.yr, w: +cw.toFixed(0), aw: (p.aw || []).length, t: p.tid >= 0 ? p.tid : p.st[yrs[yrs.length - 1]].t, st: G.career(p) }); G.newsAdd(L, { t: `${p.nm}, 명예의 전당에`, b: `${yrs.length}시즌을 뛰고 유니폼을 벗어요.`, w: 8 }); } else if (mine && p.tid === L.me) G.newsAdd(L, { t: `${p.nm} 은퇴`, b: `${p.age}살, 정든 그라운드를 떠나요.`, w: 4, tm: L.me }); if (p.tid === L.me) L.off.ret = (L.off.ret || []).concat(p.nm); G.drop(L, p); delete L.P[p.id]; };
  G.career = (p) => { const b = { g: 0, ...G.nb() }, q = { g: 0, gs: 0, w: 0, l: 0, sv: 0, hd: 0, ...G.np() }; let hb = 0, hp = 0; for (const y in p.st) if (/^\d/.test(y)) { const s = p.st[y]; if (s.b) { hb = 1; for (const k in b) b[k] += s.b[k] || 0; } if (s.p) { hp = 1; for (const k in q) q[k] += s.p[k] || 0; } } return { b: hb ? b : null, p: hp ? q : null }; };
  // 자리마다 모자란 정도(양수면 필요)
  G.need = (L, t, pos) => { const a = G.ros(L, t).filter(p => p.pos === pos).map(p => G.val(L, p)).sort((x, y) => y - x), n = { SP: 5, RP: 7, C: 2, DH: 0 }[pos] ?? 1; let s = 0; for (let i = 0; i < n; i++) s += 50 - (a[i] ?? 32); return n ? s / n : -5; };
  G.offNext = (L) => {
    const r = L.rng, o = L.off, me = L.teams[L.me];
    if (o.step === 'awards') {
      // 나이와 근속, 계약이 한 해씩 지나감
      for (const id of Object.keys(L.P)) { const p = L.P[id]; if (p.tid === -3) continue; if (p.tid === -4) { p.age++; p.inj = 0; G.develop(L, r, p, .7, { coach: 3, play: .9 }); continue; } const played = p.st[L.yr] && ((p.st[L.yr].b?.pa || 0) + (p.st[L.yr].p?.bf || 0) > L.set.len * .4); p.age++; if (p.tid >= 0 && (played || p.lv === 1)) p.sv++; else if (p.tid >= 0 && r.f() < .35) p.sv++; if (p.ct.y > 0) p.ct.y--; p.neg = null; p.inj = Math.max(0, p.inj - Math.round(L.set.len * .7)); if (p.age >= 34 && (G.val(L, p) < 43 || p.age >= 37 && r.f() < .35 || p.age >= 41)) { retire(L, p); continue; } if (p.tid < 0 && (p.age > 33 || r.f() < .3)) { G.drop(L, p); delete L.P[id]; } }
      if (G.milBack) G.milBack(L); for (const t of L.teams) { t.bud = Math.round(t.nbud + t.carry); t.dd = 0; for (const p of G.ros(L, t).sort((a, b) => (a.fo || a.sv >= G.YSV ? 1 : 0) - (b.fo || b.sv >= G.YSV ? 1 : 0))) if (p.ct.y <= 0) { if (!p.fo && p.sv < G.YSV) p.ct = { y: 1, s: +G.fairPay(L, p).toFixed(2) }; else if (G.hum(L, t.id)) o.exp.push(p.id); else { const a = G.ask(L, p, t.id), keep = p.fo ? G.val(L, p) > 55 && r.f() < .75 : r.f() < .45 + p.loy * .004 && G.val(L, p) > 45; if (keep && G.room(L, t) > a.s + 2) p.ct = { y: a.y, s: a.s }; else if (p.fo) { G.drop(L, p); if (G.val(L, p) > 52) { L.fa.push(p.id); p.ct = { y: 0, s: 0 }; } else delete L.P[p.id]; } else { G.drop(L, p); p.ct = { y: 0, s: 0 }; p.was = t.id; L.fa.push(p.id); } } } }
      o.step = 'contract'; if (G.milAuto) G.milAuto(L); if (L.set.mode === 'mg') { for (const i of o.exp.slice()) { const p = L.P[i], a = G.ask(L, p, p.tid); if (G.val(L, p) > 45 && G.room(L, L.teams[p.tid]) > a.s + 2) p.ct = { y: a.y, s: a.s }; else G.letGo(L, p); } o.exp = []; return G.offNext(L); }
    } else if (o.step === 'contract') { for (const i of o.exp.slice()) G.letGo(L, L.P[i]); o.exp = []; o.step = 'draft'; o.order = L.stand.slice().reverse(); o.pick = 0; o.picked = []; if (L.set.mode === 'mg') { G.draftTo(L, true); return G.offNext(L); } }
    else if (o.step === 'draft') { G.draftTo(L, true); for (const i of L.dr) delete L.P[i]; L.dr = []; o.step = 'fa'; o.round = 0; G.openFA(L); if (L.set.mode === 'mg') { o.auto = 1; while (o.round < G.FAR) G.faRound(L); return G.offNext(L); } }
    else if (o.step === 'fa') { while (o.round < G.FAR) G.faRound(L); G.closeFA(L); G.camp(L); o.step = 'camp'; }
    else if (o.step === 'camp') { G.nextYear(L); }
  };
  G.letGo = (L, p) => { const o = L.off; if (o && o.exp) o.exp = o.exp.filter(i => i !== p.id); p.was = p.tid; G.drop(L, p); p.ct = { y: 0, s: 0 }; if (p.fo && G.val(L, p) < 50) delete L.P[p.id]; else L.fa.push(p.id); };

  // --- 드래프트 ---
  G.DRR = 6;
  G.mkDraft = (L) => { const r = L.rng; L.dr = []; const pos = ['SP', 'SP', 'SP', 'RP', 'RP', 'C', 'SS', 'SS', 'CF', '2B', '3B', '1B', 'LF', 'RF']; for (let i = 0; i < 75; i++) { const hs = r.f() < .68, p = G.mkPlayer(L, r, { pos: i < 14 ? pos[i] : r.pick(pos), age: hs ? 18 : 22, q: clamp(r.n(-1.4, 5.1) - (hs ? 0 : .8), -11, 11), sd: 8.5 }); p.tid = -3; p.org = hs ? r.pick(G.SCH.h) + '고' : r.pick(G.SCH.u) + '대'; p.sc = 0; L.dr.push(p.id); } G.each(L, () => { L.scp = 4 + L.teams[L.me].inv.sc * 3; L.teams[L.me].dw = []; }); };
  G.scout = (L, id) => { const p = L.P[id]; if (p && L.scp > 0 && !G.isSc(L, p)) { L.scp--; p.sc = L.co ? (p.sc || 0) | 1 << L.me : 1; return true; } return false; };
  G.onClock = (L) => { const o = L.off; return o.pick < G.DRR * o.order.length ? o.order[o.pick % o.order.length] : -1; };
  G.draftPick = (L, id) => { const o = L.off, t = G.onClock(L), p = L.P[id]; L.dr = L.dr.filter(i => i !== id); p.sc = 0; G.addTo(L, p, t); const rd = Math.floor(o.pick / o.order.length) + 1; p.ct = { y: 1, s: .3 }; p.sv = 0; p.dft = [L.yr, rd, o.pick + 1]; o.picked.push([t, id, p.nm, p.pos]); o.pick++; };
  G.draftAI = (L) => { const r = L.rng, t = G.onClock(L), T = L.teams[t]; const c = L.dr.map(i => { const p = L.P[i]; return [i, G.ovr(p, L.base, p.p) + G.ovr(p, L.base) * .25 + G.noise(i, 'ai' + t) * (5.2 - T.inv.sc * .6) + (p.age === 18 ? 1 : 0) + clamp(G.need(L, T, p.pos) * .06, -1, 1.5) - (p.pos === 'RP' ? 4 : 0)]; }).sort((a, b) => b[1] - a[1]); const w = G.hum(L, t) && (T.dw || []).find(i => L.dr.includes(i)); if (w) return G.draftPick(L, w); if (c.length) G.draftPick(L, c[0][0]); else L.off.pick++; };
  G.draftTo = (L, all) => { while (G.onClock(L) >= 0 && L.dr.length) { if (G.onClock(L) === L.me && !all) break; G.draftAI(L); } };

  // --- 자유계약 ---
  G.FAR = 8;
  // 컴퓨터 구단은 시장에 나가기 전에 자리를 비워 둠
  const worth = (L, p) => G.val(L, p) + Math.max(0, 27 - p.age) * 1.5 + (G.ovr(p, L.base, p.p) - G.val(L, p)) * .45 + (p.dft && p.dft[0] === L.yr ? 14 - p.dft[1] : 0);
  const trim = (L, t, n) => { while (t.ros.length > n) { const R = G.ros(L, t), k = f => R.filter(f).length, cc = k(p => p.pos === 'C'), sp = k(p => p.pos === 'SP'), pi = k(G.isP), c = R.filter(p => !(p.pos === 'C' && cc <= 3 || p.pos === 'SP' && sp <= 6 || G.isP(p) && pi <= 16 || !G.isP(p) && R.length - pi <= 16)).sort((a, b) => worth(L, a) - worth(L, b))[0]; G.drop(L, c); if (c.fo || worth(L, c) < 40) delete L.P[c.id]; else { c.ct = { y: 0, s: 0 }; L.fa.push(c.id); } } };
  G.openFA = (L) => { const r = L.rng; for (const t of L.teams) if (!G.hum(L, t.id) || L.set.mode === 'mg') trim(L, t, G.CAP - 11); for (let i = 0; i < 40; i++) { const p = G.mkPlayer(L, r, { pos: 'SP', age: 28, fo: 1, aq: i >= 27 ? 1 : 0, sd: 3.8 }); L.fa.push(p.id); } for (const i of L.fa) { const p = L.P[i]; p.ask = G.ask(L, p, -1); p.of = null; } G.each(L, () => { L.off.offers = {}; }); L.off.log = []; };
  const faAI = (L) => {
    const r = L.rng, o = L.off; for (const t of r.shuffle(L.teams.slice())) { if (G.hum(L, t.id) && !o.auto) continue; if (t.ros.length >= G.CAP) continue; let room = G.room(L, t) - 2 - sum(Object.values(o.ai || {}).filter(x => x.t === t.id), x => x.s); const on = Object.entries(o.ai || {}).filter(x => x[1].t === t.id && x[1].fo).map(x => +x[0]);
      const c = L.fa.map(i => { const p = L.P[i], n = G.need(L, t, p.pos), v = G.val(L, p), best = Math.max(0, ...G.ros(L, t).filter(q => q.pos === p.pos).map(q => G.val(L, q))); return [p, (p.fo ? 8 : 0) + v + n * .6 + clamp((room - 15) * .12, 0, 7) - Math.max(0, best - v) * .4 - (p.age > 32 ? 3 : 0)]; }).filter(x => x[1] > 47 && !(o.ai[x[0].id]?.t === t.id)).sort((a, b) => b[1] - a[1]).slice(0, 4);
      for (const [p] of c.slice(0, 3)) { if (p.fo && G.foOver(L, t, [], on.concat(p.id))) continue; const s = p.ask.s * clamp(r.n(1.0, .09), .82, 1.25); if (s > room) continue; const cur = o.ai[p.id]; if (!cur || cur.s < s) { o.ai[p.id] = { t: t.id, y: p.ask.y, s: +s.toFixed(1), fo: p.fo }; if (p.fo) on.push(p.id); room -= s; } } }
  };
  G.faRound = (L) => {
    const r = L.rng, o = L.off; o.ai = o.ai || {}; for (const i of L.fa) { const p = L.P[i]; if (!p.ask) p.ask = G.ask(L, p, -1); }
    // 돈은 많고 좋은 선수는 적으면 몸값이 오름
    if (!o.heat) { const room = sum(L.teams, t => Math.max(0, G.room(L, t))), want = sum(L.fa.map(i => L.P[i]).filter(p => !p.fo && G.val(L, p) > 46), p => p.ask.s) + L.teams.length * 34; o.heat = clamp(Math.sqrt(room / Math.max(1, want)), 1, 1.7); for (const i of L.fa) { const p = L.P[i]; if (p.ask.s > 2) p.ask.s = +(p.ask.s * (p.fo ? 1 + (o.heat - 1) * .4 : o.heat)).toFixed(1); } }
    faAI(L); const done = [], H = L.co ? L.co.s.map(x => [x.t, x.t === L.me ? o.offers : x.st.offers || (x.st.offers = {})]) : [[L.me, o.offers]];
    for (const i of L.fa.slice()) {
      const p = L.P[i], hs = H.filter(x => x[1][i] && !G.relBy(L, p, x[0])).map(([t, f]) => [G.offerScore(L, p, t, f[i], p.ask) + (p.was === t ? (p.loy - 40) * .0015 : 0), t, f]).sort((a, b) => b[0] - a[0]), hu = hs[0]?.[1], m = hs[0]?.[2][i], a = o.ai[i]; if (!m && !a) { p.ask.s = +Math.max(p.fo ? 3 : .4, p.ask.s * .93).toFixed(1); continue; }
      const sm = m ? hs[0][0] : 0, sa = a ? G.offerScore(L, p, a.t, a, p.ask) : 0; const top = Math.max(sm, sa), wait = o.round < 2 && top < 1.06 ? .55 : .12; if (top < .97 || r.f() < wait) { if (top < .97) p.ask.s = +Math.max(p.fo ? 3 : .4, p.ask.s * .95).toFixed(1); continue; }
      const t = sm >= sa ? hu : a.t, d = sm >= sa ? m : a, T = L.teams[t]; if (T.ros.length >= G.CAP || G.room(L, T) < d.s || p.fo && G.foOver(L, T, [], [i])) { if (sm >= sa) { delete hs[0][2][i]; done.push({ i, t, bad: 1, nm: p.nm }); } else delete o.ai[i]; continue; }
      G.sign(L, p, t, d); done.push({ i, t, y: d.y, s: d.s, nm: p.nm, lost: hs.filter(x => x[1] !== t).map(x => x[1]) }); for (const x of hs) delete x[2][i]; delete o.ai[i]; if (d.s >= 7) G.newsAdd(L, { t: `${T.nick}, ${p.nm} 영입`, b: `${d.y}년 동안 모두 ${G.won(d.s * d.y)}원 계약이에요.`, w: 6, p: p.id, tm: t });
    }
    o.round++; o.log = (o.log || []).concat(done.map(d => ({ ...d, r: o.round }))); return done;
  };
  // 시장이 닫힌 뒤: 모자란 자리는 남은 선수나 연습생으로 채우고, 넘치면 정리
  G.closeFA = (L) => {
    const r = L.rng;
    // 컴퓨터 구단은 남은 외국인 자리를 시장에 남은 선수로 채움
    for (let k = 0; k < 4; k++) for (const t of r.shuffle(L.teams.slice())) { if (G.hum(L, t.id) && L.set.mode !== 'mg' || t.ros.length >= G.CAP) continue; const c = L.fa.map(i => L.P[i]).filter(p => p.fo && !G.foOver(L, t, [], [p.id]) && G.val(L, p) > 41 && (p.ask?.s || 4) * .85 < G.room(L, t) + 6).sort(by(p => G.val(L, p) + G.need(L, t, p.pos) * .4))[0]; if (c) G.sign(L, c, t.id, { y: 1, s: +((c.ask?.s || 4) * .9).toFixed(1) }); }
    for (const i of L.fa.slice()) if (L.P[i].fo) { L.fa = L.fa.filter(x => x !== i); delete L.P[i]; }
    for (const t of L.teams) {
      const cnt = f => G.ros(L, t).filter(f).length, add = (pos) => { const c = L.fa.map(i => L.P[i]).filter(p => pos === 'H' ? !G.isP(p) : p.pos === pos).sort(by(p => G.val(L, p)))[0]; const p = c && G.val(L, c) > 30 ? c : G.mkPlayer(L, r, { pos: pos === 'H' ? r.pick(['SS', 'CF', 'LF', '3B']) : pos, age: r.i(23, 27), q: -6 }); G.sign(L, p, t.id, { y: 1, s: .5 }); p.sv = Math.max(p.sv, 1); };
            while (cnt(p => p.pos === 'C') < 2) add('C'); while (cnt(p => p.pos === 'SP') < 6) add('SP'); while (cnt(G.isP) < 16) add('RP'); while (cnt(p => !G.isP(p)) < 16) add('H'); if (!G.hum(L, t.id) || L.set.mode === 'mg') trim(L, t, G.CAP);
    }
    L.fa = L.fa.filter(i => { const p = L.P[i]; p.of = p.ask = null; return true; });
  };
  // 겨울 훈련: 한 해 성장의 나머지
  G.camp = (L) => { const r = L.rng, up = []; for (const id in L.P) { const p = L.P[id]; if (p.tid === -4) continue; const t = L.teams[p.tid]; const h = p.tid >= 0 && G.hum(L, p.tid), b = h ? G.seenOvr(L, p) : 0; const d = G.develop(L, r, p, .38, { coach: t ? t.inv.dv + (G.coach ? G.coach(L, t, G.isP(p) ? 'pit' : 'bat').lv - 2.5 : 0) : 2, play: .7 }); if (h) up.push([p.id, b, G.seenOvr(L, p), d]); if (p.age < 25 && r.f() < .02) { for (const k in p.p) p.p[k] = Math.min(80, p.p[k] + r.n(5, 2)); if (p.tid === L.me) L.off.star = p.id; } } L.off.up = up.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1])); };
  G.nextYear = (L) => {
    for (const me of L.teams) while (G.hum(L, me.id) && me.ros.length > G.CAP) { const c = G.ros(L, me).filter(p => p.pos !== 'C' && !p.fo).sort((a, b) => G.val(L, a) + G.pot(a, L.base) - G.val(L, b) - G.pot(b, L.base))[0]; G.release(L, c); }
    for (const id in L.P) { const p = L.P[id]; p.gl = []; p.was = undefined; p.ask = undefined; if (p.tid === -1 && !L.fa.includes(p.id)) delete L.P[id]; }
    if (G.coachYear) G.coachYear(L); for (const id in L.P) { const p = L.P[id]; if (p.fg) for (const k in p.fg) p.fg[k] = Math.round(p.fg[k] * .7); } L.yr++; L.off = null; L.names = new Set(Object.values(L.P).map(p => p.nm)); G.newSeason(L); G.mkDraft(L); for (const t of L.teams) if (G.hum(L, t.id) && (G.optOf(L, t.id).ros || L.set.mode === 'mg')) G.autoRoster(L, t); G.each(L, () => G.preview(L));
  };
  G.preview = (L) => { const me = L.teams[L.me], g = me.goal; G.mail(L, { k: 'own', t: `구단주의 편지: ${L.yr}년 목표`, b: `올해 목표는 ${G.goalTx(g)}예요. 연봉과 투자에 쓸 수 있는 돈은 모두 ${G.won(me.bud)}원입니다. 잘 부탁해요.` }); };
  G.goalTx = (g) => ({ 1: '우승', 2: '한국시리즈 진출', 3: '5위 안에 들어 가을야구 진출', 4: '8위 안', 5: '꼴찌 벗어나기' })[g];
  // 경질된 뒤 새 팀을 맡음
  G.takeOver = (L, tid) => { L.me = tid; const t = L.teams[tid]; t.trust = 55; L.off.fired = 0; L.opt = { lu: 1, ros: 1, pit: 1 }; for (const m of L.mail) m.done = 1; G.newsAdd(L, { t: `${L.gm} 단장, ${t.nick}로`, b: `새 팀에서 다시 시작해요.`, w: 8, tm: tid }); };
}
