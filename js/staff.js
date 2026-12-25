// 코치진, 육성 연구소, 군 복무, 분석팀 보고, 작전 성향
{
  const { clamp, by, sum, josa, noise } = G;
  // --- 코치 ---
  G.JOB = { bat: ['타격 코치', '야수가 더 빨리 자라고 타격 연구가 잘 풀려요.'], pit: ['투수 코치', '투수가 더 빨리 자라고 투구 연구가 잘 풀려요.'], anl: ['분석팀장', '타자마다 공이 갈 곳을 맞혀 수비수를 알맞게 세워요.'], trn: ['트레이너', '선수가 덜 다치고 연구 중의 부상도 막아 줘요.'] };
  const SPC = { bat: [['bs', '방망이 속도'], ['at', '스윙 각도'], ['eye', '공 고르기'], ['kick', '발 박자']], pit: [['vel', '구속'], ['new', '새 구종'], ['arm', '팔 각도'], ['cmd', '제구']], anl: [['sh', '수비 위치'], ['px', '기록 읽기']], trn: [['inj', '부상 예방'], ['rec', '회복']] };
  G.SPN = Object.fromEntries(Object.values(SPC).flat()); const PAY = [0, .3, .6, 1.1, 1.8, 2.8];
  const mkC = (L, job, lv) => { const r = L.rng, id = (L.cid = (L.cid || 0) + 1); return (L.C[id] = { id, nm: G.krName(r, L.names), age: r.i(38, 63), job, lv: lv || 1 + r.w([14, 30, 32, 18, 6]), sp: r.pick(SPC[job])[0] }), id; };
  G.coPay = c => PAY[c.lv]; G.coach = (L, t, job) => t.stf && L.C && L.C[t.stf[job]] || { lv: 2, sp: '', nm: '' };
  G.stCost = (L, t) => t.stf ? sum(Object.keys(G.JOB), j => t.stf[j] ? PAY[L.C[t.stf[j]].lv] : 0) : 0;
  // 예전 저장도 이어 할 수 있게 모자란 것을 채움
  G.fixL = (L) => {
    if (!L.C) { L.C = {}; L.cm = []; for (const t of L.teams) { t.stf = {}; for (const j in G.JOB) t.stf[j] = mkC(L, j, L.rng.i(2, 3)); t.pj = []; } market(L); }
    for (const t of L.teams) t.pj = t.pj || []; if (L.off && L.off.step === 'fa') for (const i of L.fa) if (!L.P[i].ask) L.P[i].ask = G.ask(L, L.P[i], -1); for (const id in L.P) if (L.P[id].ml == null) born(L.P[id]); return L;
  };
  const market = (L) => { for (const i of L.cm) delete L.C[i]; L.cm = []; for (const j in G.JOB) for (let k = 0; k < 4; k++) L.cm.push(mkC(L, j)); };
  G.hire = (L, id) => { const t = L.teams[L.me], c = L.C[id]; if (!c || !L.cm.includes(id)) return '이미 다른 곳으로 간 코치예요.'; const old = t.stf[c.job]; if (G.room(L, t) + PAY[L.C[old].lv] - PAY[c.lv] < 0 && PAY[c.lv] > PAY[L.C[old].lv]) return '연봉 여유가 모자라요.'; t.stf[c.job] = id; L.cm = L.cm.filter(i => i !== id).concat(old); return ''; };
  G.coachYear = (L) => { for (const id in L.C) { const c = L.C[id]; c.age++; if (c.age < 58 && c.lv < 5 && L.rng.f() < .07) c.lv++; } for (const t of L.teams) for (const j in G.JOB) if (L.C[t.stf[j]].age >= 68 || !G.hum(L, t.id) && L.rng.f() < .2) { const o = L.C[t.stf[j]]; t.stf[j] = mkC(L, j, G.hum(L, t.id) ? 2 : clamp(o.lv + L.rng.i(-1, 1), 2, 4)); if (G.hum(L, t.id)) G.mailT(L, t.id, { k: 'ok', t: `${o.nm} 코치 은퇴`, b: `${G.JOB[j][0]} 자리에 ${L.C[t.stf[j]].nm} 코치가 임시로 왔어요. 코치진 화면에서 바꿀 수 있어요.` }); delete L.C[o.id]; } const used = new Set(L.teams.flatMap(t => Object.values(t.stf))); for (const id in L.C) if (!used.has(+id) && !L.cm.includes(+id)) delete L.C[id]; market(L); };

  // --- 연구소 ---
  // len: 시즌의 몇 분의 몇, sp: 코치 특기, ok: 고를 수 있는 선수, go: 성공했을 때(q 0~1), no: 실패했을 때, w: 어떤 이론인지
  const up = (p, k, v) => { p.r[k] = clamp(p.r[k] + v, 20, 80); if (v > 0) p.p[k] = Math.max(p.p[k], p.r[k]); }, sm = (p, k, v) => { p.sm = { ...(p.sm || {}), [k]: +(((p.sm || {})[k] || 0) + v).toFixed(1) }; };
  const PJ = G.PJ = {
    vel: { P: 1, n: '구속 끌어올리기', len: .32, sp: 'vel', risk: .1, ok: p => p.age <= 31, d: '무거운 공과 가벼운 공을 번갈아 던져 팔 속도를 높여요.', w: '구속이 1km 오르면 구위도 함께 올라요. 대신 팔꿈치가 다칠 위험이 커져요.', go: (L, p, q) => { const v = Math.round(1 + q * 2.5); p.vel = Math.min(161, p.vel + v); up(p, 'stf', 1.2 + q * 2.2); return `구속이 ${v}km 올랐어요.`; }, no: (L, p) => { up(p, 'ctl', -.8); return '구속은 그대로이고 제구만 조금 흔들려요.'; } },
    armD: { P: 1, n: '팔 각도 낮추기', len: .3, sp: 'arm', risk: .03, ok: p => G.sty(p).aa > 0, d: '팔을 내려 공이 옆으로 더 휘게 만들어요.', w: '팔이 낮을수록 같은 손 타자에게 강하고 반대 손 타자에게 약해져요. 놓는 높이가 낮아져 높은 직구가 떠오르는 듯 보여요.', go: (L, p, q) => { sm(p, 'aa', -Math.round(12 + q * 8)); up(p, 'mov', .8 + q * 1.4); return `이제 ${josa(G.armN(G.sty(p).aa), '으로', '로')} 던져요.`; }, no: (L, p) => { up(p, 'ctl', -1.2); return '몸에 맞지 않아 원래 폼으로 돌아갔어요.'; } },
    armU: { P: 1, n: '팔 각도 올리기', len: .3, sp: 'arm', risk: .04, ok: p => G.sty(p).aa < 58, d: '팔을 세워 직구가 덜 가라앉게 만들어요.', w: '팔이 높으면 공에 위로 도는 힘이 붙어요. 왼손과 오른손 타자를 고르게 상대할 수 있어요.', go: (L, p, q) => { sm(p, 'aa', Math.round(10 + q * 8)); up(p, 'stf', .8 + q * 1.4); return `이제 ${josa(G.armN(G.sty(p).aa), '으로', '로')} 던져요.`; }, no: (L, p) => { up(p, 'ctl', -1.2); return '몸에 맞지 않아 원래 폼으로 돌아갔어요.'; } },
    new: { P: 1, n: '새 구종 배우기', len: .28, sp: 'new', risk: .02, ok: p => Object.keys(p.pt).length < 6, opt: p => Object.keys(G.PITCH).filter(k => k !== 'ff' && !p.pt[k]).map(k => [k, G.PITCH[k][0]]), d: '손가락 자리와 회전을 촬영해 가며 새 공을 익혀요.', w: '던지는 공이 많을수록 타순이 돌아도 타자 눈에 늦게 익어요. 스위퍼와 투심은 같은 손, 체인지업과 포크볼은 반대 손 타자에게 좋아요.', go: (L, p, q, x) => { p.pt = { ...p.pt, [x]: Math.round(clamp(p.r.stf - 7 + q * 14, 30, 78)) }; up(p, 'mov', .5 + q); return `${josa(G.PITCH[x][0], '을', '를')} 던질 수 있게 됐어요.`; }, no: () => '새 공이 손에 익지 않아 접었어요.' },
    cmd: { P: 1, n: '같은 자리에서 놓기', len: .24, sp: 'cmd', risk: 0, ok: () => true, d: '공을 놓는 자리를 날마다 재면서 똑같이 던지는 연습을 해요.', w: '볼넷을 줄이는 가장 확실한 길이에요. 놓는 자리가 같으면 구종도 숨길 수 있어요.', go: (L, p, q) => { up(p, 'ctl', 1.4 + q * 2.4); return '제구가 좋아졌어요.'; }, no: () => '아직 달라진 점이 없어요.' },
    bs: { n: '방망이 속도 높이기', len: .3, sp: 'bs', risk: .05, ok: p => p.age <= 32, d: '무거운 방망이와 가벼운 방망이를 번갈아 휘둘러요.', w: '방망이가 1km 빨라지면 타구는 1.2km쯤 빨라져요. 배럴 타구가 늘어 홈런이 많아져요.', go: (L, p, q) => { sm(p, 'bs', 1 + q * 1.6); up(p, 'pow', .8 + q * 1.6); return '방망이가 눈에 띄게 빨라졌어요.'; }, no: (L, p) => { up(p, 'con', -.6); return '빠르기는 그대로이고 맞히는 감각만 조금 흐려졌어요.'; } },
    atU: { n: '올려 치는 각 키우기', len: .28, sp: 'at', risk: .01, ok: p => G.sty(p).at < 17, d: '방망이가 조금 더 위로 올라가며 공을 만나게 고쳐요.', w: '올려 치는 각은 5도에서 20도 사이가 좋다고 해요. 힘 있는 타자는 뜬공이 홈런이 되지만, 힘이 없으면 평범한 뜬공만 늘어요.', go: (L, p, q) => { sm(p, 'at', Math.round(3 + q * 3)); up(p, 'gap', .5 + q); if (p.r.pow > 54) up(p, 'pow', 1 + q * 1.8); return `올려 치는 각이 ${Math.round(G.sty(p).at)}도가 됐어요.`; }, no: (L, p) => { up(p, 'con', -.7); return '예전 스윙으로 돌아갔어요.'; } },
    atD: { n: '스윙을 평평하게', len: .28, sp: 'at', risk: .01, ok: p => G.sty(p).at > 4, d: '공이 오는 길에 방망이를 오래 머물게 해요.', w: '높은 직구에 헛스윙이 줄고 직선타와 땅볼이 늘어요. 발 빠른 타자에게 잘 맞아요.', go: (L, p, q) => { sm(p, 'at', -Math.round(3 + q * 3)); up(p, 'avk', .8 + q * 1.4); if (p.r.pow > 54) up(p, 'pow', -1.6 - q); return `올려 치는 각이 ${Math.round(G.sty(p).at)}도가 됐어요.`; }, no: (L, p) => { up(p, 'pow', -.6); return '예전 스윙으로 돌아갔어요.'; } },
    kick: { n: '발 박자 바꾸기', len: .26, sp: 'kick', risk: .01, ok: () => true, opt: p => Object.entries(G.KICK).filter(([k]) => k !== G.sty(p).kk), d: '치기 전에 앞발을 어떻게 움직일지 새로 익혀요.', w: '레그킥은 힘을 모으기 좋고, 노스텝은 때를 맞추기 쉬워 삼진이 줄어요. 토탭은 그 가운데예요.', go: (L, p, q, x) => { const f = { lift: 2, tap: 1, no: 0 }, d = f[x] - f[G.sty(p).kk]; p.sm = { ...(p.sm || {}), kk: x }; up(p, 'pow', d * (.7 + q * .8) + .3); up(p, 'avk', -d * (.7 + q * .3) + .6 * q); return `이제 ${josa(G.KICK[x], '으로', '로')} 쳐요.`; }, no: (L, p) => { up(p, 'con', -.8); return '박자가 맞지 않아 예전대로 치기로 했어요.'; } },
    eye: { n: '공 고르는 눈', len: .24, sp: 'eye', risk: 0, ok: () => true, d: '투수가 공을 놓는 장면만 보고 구종과 자리를 맞히는 훈련이에요.', w: '존 밖의 공을 참으면 볼넷이 늘고, 치기 좋은 공을 기다릴 수 있어요.', go: (L, p, q) => { up(p, 'eye', 1.4 + q * 2.4); return '나쁜 공을 잘 참게 됐어요.'; }, no: () => '아직 달라진 점이 없어요.' },
    pos: { n: '새 수비 자리', len: .3, sp: '', risk: .01, ok: p => Object.keys(G.SPOT).some(k => k !== 'P' && (p.pl?.[k] ?? 5) < 70), opt: p => ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'].filter(k => (p.pl?.[k] ?? 5) < 70 && !(p.t === 'L' && ['C', '2B', '3B', 'SS'].includes(k))).map(k => [k, G.POSK[k]]), d: '다른 자리의 발놀림과 송구를 익혀요.', w: '여러 자리를 볼 수 있으면 투수에 따라 타순을 바꾸기 쉬워요.', go: (L, p, q, x) => { p.pl = { ...p.pl, [x]: Math.round(Math.min(100, (p.pl[x] ?? 5) + 35 + q * 30)) }; return `${josa(G.POSK[x], '을', '를')} 볼 수 있게 됐어요.`; }, no: () => '아직 경기에 나갈 만큼은 아니에요.' },
  };
  G.pjSlots = (L, t) => 2 + (t.inv.dv >= 4 ? 1 : 0) + (t.inv.dv >= 5 ? 1 : 0);
  G.pjLen = (L, k) => Math.max(5, Math.round(PJ[k].len * L.set.len));
  // 성공할 확률. 나이, 성실함, 코치의 솜씨와 특기에서 나옴
  G.pjP = (L, t, p, k) => { const c = G.coach(L, t, PJ[k].P ? 'pit' : 'bat'); return clamp(.38 + (c.lv - 2.5) * .075 + (c.sp === PJ[k].sp ? .12 : 0) + (p.eth - 50) * .004 + (26 - p.age) * .018 + (t.inv.dv - 3) * .03, .1, .92); };
  G.pjStart = (L, id, k, x) => {
    const p = L.P[id], t = L.teams[L.me], j = Object.hasOwn(PJ, k) && PJ[k]; if (!p || p.tid !== L.me || !j || !!j.P !== G.isP(p) || !j.ok(p)) return '이 선수에게는 맞지 않는 연구예요.'; if (j.opt && !j.opt(p).some(o => o[0] === x)) return '무엇을 익힐지 골라 주세요.'; if (L.phase !== 'season') return '연구는 시즌 중에 할 수 있어요.'; if (t.pj.some(q => q.id === id)) return '이미 연구소에 있는 선수예요.'; if (t.pj.length >= G.pjSlots(L, t)) return '연구소 자리가 꽉 찼어요.'; if (p.inj) return '다친 선수는 쉬어야 해요.';
    t.pj.push({ id, k, x: j.opt ? x : '', d: 0, n: G.pjLen(L, k), z: 0 }); return '';
  };
  G.pjStop = (L, id) => { const t = L.teams[L.me]; t.pj = t.pj.filter(q => q.id !== id); };
  // 하루가 지날 때마다: 진행, 중간 보고, 끝
  G.pjDay = (L) => {
    const r = L.rng; for (const t of L.teams) { if (!t.pj) continue; for (const q of t.pj.slice()) { const p = L.P[q.id], j = PJ[q.k]; if (!p || p.tid !== t.id) { t.pj = t.pj.filter(x => x !== q); continue; } if (p.inj) continue; q.d++; const pr = G.pjP(L, t, p, q.k); if (r.f() < pr) q.z++;
      if (r.f() < j.risk / q.n * (1.4 - .2 * (G.coach(L, t, 'trn').lv - 1) * .7)) { G.hurt(L, p); continue; }
      if (q.d === Math.ceil(q.n / 2) && G.hum(L, t.id)) { const s = q.z / q.d - .5; G.mailT(L, t.id, { k: 'lab', t: `연구소 중간 보고: ${p.nm}`, b: `${j.n}, 절반이 지났어요. ${s > .12 ? '아주 순조로워요. 끝까지 가면 좋은 결과가 나올 거예요.' : s > -.1 ? '반반이에요. 조금 더 지켜봐야 해요.' : '생각보다 더뎌요. 그만두고 다른 선수에게 자리를 줄 수도 있어요.'}`, p: [p.id] }); }
      if (q.d >= q.n) { t.pj = t.pj.filter(x => x !== q); const f = q.z / q.n, win = r.f() < clamp(.5 + (f - .46) * 2.4, .05, .97), tx = win ? j.go(L, p, clamp(f + r.n(0, .15), 0, 1), q.x) : j.no(L, p); (p.lab = p.lab || []).push([L.yr, q.k, win ? 1 : 0, q.x || 0]); p.lab = p.lab.slice(-6); if (G.hum(L, t.id)) { G.mailT(L, t.id, { k: 'lab', t: `${p.nm}, ${j.n} ${win ? '성공!' : '실패'}`, b: tx, p: [p.id] }); if (win) p.mor = clamp(p.mor + 5, 0, 98); } } }
      // 컴퓨터 구단도 연구소를 씀
      if (!G.hum(L, t.id) && t.pj.length < 2 && r.f() < .1 * 60 / L.set.len) { const p = L.P[r.pick(t.ros)], ks = Object.keys(PJ).filter(k => !!PJ[k].P === G.isP(p) && k !== 'pos' && PJ[k].ok(p) && (k !== 'atU' || p.r.pow > 55) && (k !== 'atD' || p.r.pow < 50)); if (p.age <= 28 && !p.inj && !t.pj.some(q => q.id === p.id) && ks.length) { const k = r.pick(ks), o = PJ[k].opt ? PJ[k].opt(p) : null; if (!o || o.length) t.pj.push({ id: p.id, k, x: o ? r.pick(o)[0] : '', d: 0, n: G.pjLen(L, k), z: 0 }); } } }
  };

  // --- 군 복무: 한국 선수는 만 28살이 되기 전에 상무에서 한 시즌을 보냄 ---
  const born = (p) => { p.ml = p.fo || p.age >= 28 || p.age > 21 && (noise(p.id, 'mil') + 2.2) / 4.4 < (p.age - 20) / 9 ? 1 : 0; }; G.milBorn = born;
  G.MILMAX = 28;
  G.enlist = (L, p) => { if (!p || p.ml !== 0 || p.tid < 0) return false; const t = p.tid; if (L.off?.exp) L.off.exp = L.off.exp.filter(i => i !== p.id); const T = L.teams[t]; if (T.pj) T.pj = T.pj.filter(q => q.id !== p.id); G.drop(L, p); p.tid = -4; p.own = t; p.back = L.yr + (L.phase === 'season' ? 1 : 2); p.lv = 2; p.inj = 0; return true; };
  G.army = (L, t) => Object.values(L.P).filter(p => p.tid === -4 && p.own === t);
  // 겨울에 한 해가 지날 때: 돌아오는 선수
  G.milBack = (L) => { for (const p of Object.values(L.P)) if (p.tid === -4 && p.back <= L.yr + 1) { const t = p.own; p.ml = 1; p.mor = 68; delete p.own; delete p.back; G.addTo(L, p, t); if (p.sv < G.YSV) p.ct.y = 0; else p.ct.y = Math.max(1, p.ct.y); G.mailT(L, t, { k: 'ok', t: `${p.nm}, 전역했어요`, b: '상무에서 한 시즌을 뛰고 팀으로 돌아왔어요. 이제 군 복무 걱정 없이 뛸 수 있어요.', p: [p.id] }); } };
  // 더 미룰 수 없는 선수는 보내고, 컴퓨터 구단은 젊은 2군 선수를 미리 보냄
  G.milAuto = (L, only) => { for (const t of L.teams) { const h = G.hum(L, t.id) && L.set.mode !== 'mg'; for (const p of G.ros(L, t)) if (p.ml === 0 && p.age >= G.MILMAX) { G.enlist(L, p); G.mailT(L, t.id, { k: 'ok', t: `${p.nm}, 상무 입대`, b: '더는 미룰 수 없는 나이가 되어 입대했어요. 다음 겨울에 돌아와요.', p: [p.id] }); } if (h || only) continue; const c = G.ros(L, t).filter(p => p.ml === 0 && p.age >= 20 && p.pos !== 'C' && (p.lv === 2 || p.age >= 26)).sort((a, b) => b.age - a.age).slice(0, Math.max(0, 3 - G.army(L, t.id).length)); for (const p of c) if (G.ros(L, t).length > 48) G.enlist(L, p); } for (const i of L.fa) if (L.P[i].ml === 0 && L.P[i].age >= 27) L.P[i].ml = 1; };

  G.milOk = L => L.phase === 'off' && L.off?.step !== 'awards' || L.phase === 'season' && L.day < 4;

  // --- 분석팀 보고: 기록과 기대값이 크게 다른 선수, 바꾸면 좋을 것 ---
  // 구장과 수비 때문에 생기는 치우침을 없애는 값: 리그 전체의 실제 / 기대
  let xk = '', xv = 1; G.xfix = () => { const L = G.ui?.L; if (!L) return xv; const k = L.seed + ':' + L.yr + ':' + L.day; if (k === xk) return xv; xk = k; let a = 0, b = 0; for (const id in L.P) { const s = L.P[id].st[L.yr]; if (s?.x && s.b) { const q = s.b; a += .88 * (q.h - q.d - q.t - q.hr) + 1.25 * q.d + 1.58 * q.t + 2.03 * q.hr; b += s.x.xw; } } return (xv = b > 50 ? clamp(a / b, .85, 1.3) : 1); };
  G.xwb = (s) => { const b = s.b, x = s.x; if (!b || !x || !b.pa) return null; const d = b.ab + b.bb + b.sf + b.hbp; return d ? (.69 * b.bb + .72 * b.hbp + x.xw * G.xfix()) / d : 0; };
  G.xwp = (s) => { const p = s.p, y = s.y; return p && y && p.bf ? (.69 * p.bb + .72 * p.hb + y.xw * G.xfix()) / p.bf : null; };
  G.wop = (s) => { const p = s.p, y = s.y; if (!p || !p.bf) return null; const nh = p.h - p.hr; return (.69 * p.bb + .72 * p.hb + nh * (.77 * .88 + .21 * 1.25 + .02 * 1.58) + 2.03 * p.hr) / p.bf; };
  // 기록보다 실제 내용이 좋은 선수일수록 큰 값
  G.luck = (p, yr) => { const s = p.st[yr]; if (!s) return null; if (G.isP(p)) { const a = G.wop(s), b = G.xwp(s); return a == null || b == null ? null : a - b; } const x = G.xwb(s); return x == null ? null : x - G.woba(s.b); };
  G.bestAp = (L, b, n = 2600) => Object.keys(G.APR).map(a => [a, G.trial(L, b, null, { ap: a, n })]).sort((x, y) => y[1].woba - x[1].woba);
  G.bestMx = (p) => { const ks = Object.keys(p.pt), o = p.mx, f = m => { p.mx = m; return (G.mixOf(p, true).d + G.mixOf(p, false).d) / 2; }; let b = 0, bm = null; const go = (i, m) => { if (i === ks.length) { const v = f(m); if (v > b + .05) { b = v; bm = m; } return; } for (const z of [0, 1, -1]) go(i + 1, z ? { ...m, [ks[i]]: z } : m); }; go(0, {}); p.mx = o; return [bm, b]; };
  G.report = (L) => {
    const t = L.teams[L.me], a = G.ros(L, t).filter(p => p.lv === 1), rows = [], q = L.day * .9, S = p => p.st[L.yr]; const c = a.map(p => [p, G.isP(p) ? (S(p)?.p?.bf || 0) >= q * 1.2 ? G.luck(p, L.yr) : null : (S(p)?.b?.pa || 0) >= q * 1.6 ? G.luck(p, L.yr) : null]).filter(x => x[1] != null).sort((x, y) => y[1] - x[1]);
    if (c[0] && c[0][1] > .018) rows.push([c[0][0].id, G.isP(c[0][0]) ? '맞은 타구는 약한데 안타가 많았어요. 곧 나아질 거예요.' : '타구는 좋은데 운이 없었어요. 기다리면 기록이 올라와요.']); const z = c.at(-1); if (z && z[1] < -.018) rows.push([z[0].id, G.isP(z[0]) ? '성적은 좋지만 강한 타구를 많이 맞고 있어요. 조심해야 해요.' : '기록이 실제 타구보다 좋아요. 값이 높을 때 트레이드를 생각해 볼 만해요.']);
    const h = a.filter(p => !G.isP(p) && !p.ap && (S(p)?.b?.pa || 0) > q * 1.5)[L.day % 5]; if (h) { const b = G.bestAp(L, h, 1800); if (b[0][0] && b[0][1].woba - b.find(x => !x[0])[1].woba > .006) rows.push([h.id, `모의실험에서는 '${G.APR[b[0][0]][0]}'가 더 좋았어요.`]); } const v = a.filter(p => p.pos === 'SP' && !p.mx)[L.day % 4]; if (v) { const b = G.bestMx(v); if (b[1] > 2.5) { const k = Object.keys(b[0]).find(k => b[0][k] > 0); if (k) rows.push([v.id, `${josa(G.PITCH[k][0], '을', '를')} 더 던지면 타자가 어려워할 거예요.`]); } }
    if (rows.length) G.mail(L, { k: 'rep', t: '분석팀 보고', b: '이번 달 기록에서 눈여겨볼 점을 뽑았어요. 이름을 누르면 분석실에서 볼 수 있어요.', rows });
  };
  // 컴퓨터 구단 타자 가운데 일부도 자기에게 맞는 접근법을 씀
  G.aiAp = (L) => { for (const t of L.teams) if (!G.hum(L, t.id)) for (const p of G.ros(L, t)) if (!G.isP(p)) { const s = G.sty(p), b = L.base; p.ap = noise(p.id, 'ap' + L.yr) < .25 ? '' : p.r.pow > b.pow + 6 && s.at < 12 ? 'air' : p.r.avk < b.avk - 6 ? 'con' : p.r.pow > b.pow + 4 ? 'pow' : p.r.eye > b.eye + 5 ? 'eye' : ''; } };
}
