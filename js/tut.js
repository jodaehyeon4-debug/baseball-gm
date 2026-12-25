// 처음 안내: 화면 구석의 쪽지가 한 가지씩 해 보게 함. 직접 누르면 넘어가고, '다음'을 누르면 대신 해 줌
{
  const U = G.ui, A = U.act; let T = null;
  const nav = v => `#nav [data-v="${v}"]`, go = v => ({ at: () => nav(v), ok: () => U.v === v && !U.V(), do: () => { U.close(); U.go(v); } });
  const STEPS = () => { const gm = !U.easy(), me = U.L.teams[U.L.me]; return [
    { t: `여기가 ${gm ? '단장실' : '감독실'}이에요`, b: `다음 경기, 순위, 소식을 한눈에 봐요. 올해 목표는 <b>${G.goalTx(me.goal)}</b>이에요. 하나씩 같이 해 볼까요?` },
    { t: '선수단을 열어 보세요', b: '메뉴에서 <b>선수단</b>을 눌러 주세요.', ...go('team') },
    { t: '선수 이름을 눌러 보세요', b: `이름을 누르면 능력과 기록이 나와요. 능력은 ${gm ? '50쯤이 보통이고 60이 넘으면 아주 좋아요.' : 'S가 가장 좋고 D가 가장 낮아요.'}`, at: () => '#view [data-a="pl"]', ok: () => U.pid, do: () => U.card(U.t.team === 'p' ? me.rot[0] : G.ros(U.L, me).filter(p => !G.isP(p)).sort((a, b) => G.val(U.L, b) - G.val(U.L, a))[0].id) },
    { t: '라인업을 열어 보세요', b: '선수 카드는 닫아도 돼요. 이번에는 <b>라인업</b>을 눌러 주세요.', ...go('line') },
    { t: '타순은 두 번 눌러 바꿔요', b: '두 선수를 차례로 누르면 자리가 바뀌어요. 어려우면 그대로 두세요. 코치가 날마다 알아서 짜 줘요.', at: () => '#view .lu' },
    ...(gm ? [{ t: '이적 시장을 열어 보세요', b: '트레이드는 <b>이적 시장</b>에서 해요.', ...go('trade') },
      { t: '선수를 바꿔 볼까요?', b: `구단을 고르고 양쪽 표에서 <b>넣기</b>를 눌러요. 막대가 다 차면 상대가 받아들여요. 부족하면 무엇을 더 바라는지 물어보세요. 시즌 ${Math.ceil(U.L.set.len * .72)}경기쯤까지, 그리고 겨울에 할 수 있어요.`, at: () => '#view [data-a="tdto"]' }] : []),
    { t: '이제 경기를 해 볼까요?', b: `<b>${gm ? '단장실' : '감독실'}</b>로 돌아가 주세요.`, ...go('home') },
    { t: '경기 지휘하기를 눌러 보세요', b: '바쁠 때는 위쪽 단추로 한 경기나 한 주를 바로 넘겨도 돼요.', at: () => '#view [data-a="live"]', ok: () => U.V(), do: () => A.live() },
    { t: '작전을 골라 진행해요', b: '노란 단추를 누르면 한 타석이 지나가요. 번트나 도루, 투수 교체도 여기서 해요. 한 번 눌러 보세요.', live: 1, at: () => '#ct .pri', ok: () => T.act.tac },
    { t: '직접 뛸 수도 있어요', b: '<b>직접 치기</b>나 <b>직접 던지기</b>를 누르면 3D 야구장에서 내가 승부해요. 끝까지 보기 힘들면 <b>남은 경기 맡기기</b>를 눌러요.', live: 1, at: () => '#ct [data-a="lduel"]', ok: () => T.act.lduel },
    { t: '다 배웠어요!', b: `한 시즌을 치러 5위 안에 들면 가을야구에 나가요. 겨울에는 ${gm ? '재계약, 드래프트, 자유계약으로 팀을 다시 꾸려요.' : '구단이 선수단을 정리하고 새 시즌을 준비해요.'} 이 안내는 <b>설정</b>에서 다시 볼 수 있어요.`, end: 1 },
  ]; };
  const box = () => { let e = $('#tut'); if (!e) { e = document.createElement('div'); e.id = 'tut'; e.setAttribute('role', 'region'); e.setAttribute('aria-label', '처음 안내'); document.body.append(e); const r = document.createElement('div'); r.id = 'tutr'; document.body.append(r); } return e; };
  const show = () => { const s = T.s[T.i], e = box(); T.act = {}; e.className = 'on'; e.innerHTML = `<div class="row sp" style="flex-wrap:nowrap"><b>${s.t}</b><span class="num">${T.i + 1} / ${T.s.length}</span></div><p aria-live="polite">${s.b}</p><div class="row"><button class="btn pri sm" data-a="tutn">${s.end ? '시작하기' : '다음'}</button>${s.end ? '' : '<button class="tx" data-a="tutx">그만 보기</button>'}</div>`; ring(); };
  // 눌러야 할 곳을 테두리로 짚어 줌. 다른 창에 가려지면 숨김
  const ring = () => { const r = $('#tutr'), s = T && T.s[T.i], q = s && s.at && s.at(), e = q && document.querySelector(q), b = e && e.getBoundingClientRect(); $('#tut').classList.toggle('live', !!U.V()); if (!b || !b.width || $('#modal').classList.contains('on') || b.top > innerHeight - 8 || U.gy && U.gy().Y) { r.className = ''; return; } r.className = 'on'; const y = Math.max(4, b.top - 5), h = Math.min(innerHeight - 4, b.bottom + 5) - y; r.style.cssText = `left:${b.left - 5}px;top:${y}px;width:${b.width + 10}px;height:${h}px`; };
  const next = () => { if (!T) return; if (++T.i >= T.s.length) return U.tutOff(); if (T.s[T.i].live && !U.V()) { T.i = T.s.length - 1; } show(); };
  const tick = () => { if (!T) return; if (!U.L || $('#title').classList.contains('on') || U.L.phase !== 'season') return U.tutOff(); const s = T.s[T.i]; if (s.ok && s.ok()) return next(); if (s.live && !U.V()) { T.i = T.s.length - 2; return next(); } ring(); };
  U.tut = () => { U.tutOff(); if (!U.L || U.L.phase !== 'season') return U.toast('시즌이 시작되면 볼 수 있어요.'); T = { i: 0, s: STEPS(), act: {}, iv: setInterval(tick, 200) }; U.close(); U.go('home'); show(); };
  U.tutOff = () => { if (!T) return; clearInterval(T.iv); T = null; $('#tut').className = ''; $('#tutr').className = ''; try { localStorage.setItem('gmtut', '1'); } catch (e) { } };
  U.tutNew = () => { let d = 0; try { d = localStorage.getItem('gmtut'); } catch (e) { } if (!d) U.tut(); }; U.tutAt = () => T && T.i;
  A.tut = () => U.tut(); A.tutx = () => { U.tutOff(); U.toast('설정에서 다시 볼 수 있어요.'); }; A.tutn = () => { const s = T && T.s[T.i]; if (!s) return; if (s.do && !(s.ok && s.ok())) { s.do(); if (s.ok()) next(); return; } next(); };
  document.addEventListener('click', e => { const b = T && e.target.closest('[data-a]'); if (b) T.act[b.dataset.a] = 1; }, true);
}
