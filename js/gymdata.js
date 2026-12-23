// 훈련장의 셈: 선수마다의 폼 점수, 코치 시간, 훈련 효과, 잘 치는 자리
{
  const { clamp, noise } = G;
  // k: 이어진 능력, at: 그 자세가 보이는 때, az·el: 보기 좋은 쪽(오른손 기준), cue: 눌러야 하는 순간
  G.CHK = {
    pit: {
      bal: { n: '축발 균형', k: 'ctl', at: m => m.knee, cue: '앞무릎이 가장 높이 올라온 순간', az: 1.75, el: .12, good: '다리를 들었을 때 머리가 축발 바로 위에 있어요. 몸이 흔들리지 않아 같은 곳에 던질 수 있어요.', bad: '다리를 들 때 상체가 뒤로 넘어가요. 던질 때마다 중심이 달라져서 공이 흩어져요.' },
      dir: { n: '내딛는 방향', k: 'mov', at: m => m.release - .2, cue: '앞발이 땅에 닿는 순간', az: 3.1, el: .5, good: '앞발이 홈플레이트를 곧게 향해요. 몸의 힘이 모두 공으로 가요.', bad: '앞발이 옆으로 벗어나 떨어져요. 몸이 일찍 열려서 공 끝이 밋밋해져요.' },
      sep: { n: '골반과 어깨의 꼬임', k: 'stf', at: m => m.release - .2, cue: '앞발이 땅에 닿는 순간', az: 2.2, el: .3, good: '골반은 먼저 열리고 어깨는 아직 닫혀 있어요. 고무줄처럼 꼬였다가 풀리며 빠른 공이 나와요.', bad: '골반과 어깨가 함께 돌아가요. 꼬임이 없어서 팔 힘만으로 던지게 돼요.' },
      glv: { n: '글러브 쪽 팔', k: 'stf', at: m => m.release - .06, cue: '글러브가 가슴 앞에 모이는 순간', az: 2.75, el: .12, good: '글러브를 가슴 앞에 단단히 모아요. 몸통이 빠르게 돌아가는 받침대가 돼요.', bad: '글러브가 옆으로 빠져나가요. 몸통이 끌려가면서 힘이 새요.' },
      arm: { n: '공을 놓는 높이', k: 'ctl', at: m => m.release, cue: '공이 손에서 떠나는 순간', az: 2.9, el: .1, good: '팔꿈치가 어깨 높이까지 올라오고, 늘 같은 자리에서 공을 놓아요.', bad: '팔꿈치가 처져서 공을 놓는 자리가 낮고 들쭉날쭉해요.' },
    },
    bat: {
      open: { n: '어깨 닫아 두기', k: 'avk', at: m => m.launch - .05, cue: '방망이가 막 나오기 시작하는 순간', az: 1.35, el: .5, good: '방망이가 나오기 직전까지 앞 어깨가 닫혀 있어요. 변화구도 끝까지 볼 수 있어요.', bad: '방망이보다 어깨가 먼저 열려요. 바깥쪽 공과 변화구에 헛스윙이 많아져요.' },
      bal: { n: '중심 지키기', k: 'eye', at: m => m.contact, cue: '방망이가 공에 맞는 순간', az: 0.1, el: .12, good: '몸의 중심이 두 발 사이에 있어요. 공의 높낮이를 차분히 볼 수 있어요.', bad: '몸이 홈플레이트 쪽으로 쏠려요. 머리가 함께 내려가 공이 흔들려 보여요.' },
      wt: { n: '체중 옮기기', k: 'pow', at: m => m.contact, cue: '방망이가 공에 맞는 순간', az: -1.45, el: .1, good: '뒤에 모았던 힘을 앞다리로 옮기며 쳐요. 타구가 멀리 뻗어요.', bad: '몸이 뒤에 남아 있어요. 팔로만 치게 되어 타구에 힘이 없어요.' },
      head: { n: '머리 고정', k: 'con', at: m => m.contact, cue: '방망이가 공에 맞는 순간', az: -1.1, el: .22, good: '눈이 끝까지 공을 봐요. 방망이 한가운데에 맞힐 수 있어요.', bad: '치기 전에 고개가 먼저 들려요. 공을 끝까지 못 봐서 빗맞아요.' },
      tim: { n: '공을 만나는 자리', k: 'gap', at: m => m.contact, cue: '방망이가 공에 맞는 순간', az: -1.45, el: .55, good: '홈플레이트 앞쪽에서 공을 만나요. 방망이가 가장 빠를 때 맞아서 강한 타구가 나와요.', bad: '공이 이미 몸 옆까지 들어온 뒤에 만나요. 밀려서 파울이나 약한 뜬공이 돼요.' },
    },
  };
  G.kind = p => G.isP(p) ? 'pit' : 'bat';
  G.form = (p) => { if (!p.fm) { p.fm = {}; const C = G.CHK[G.kind(p)]; for (const c in C) p.fm[c] = Math.round(clamp(63 + (p.r[C[c].k] - 50) * .55 + noise(p.id, 'fm' + c) * 13, 22, 94)); } return p.fm; };
  G.badOf = (v) => clamp((74 - v) / 40, 0, 1);
  G.worst = (p) => Object.entries(G.form(p)).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  G.GYM = 3;
  const wk = L => L.yr + ':' + (L.phase === 'season' ? Math.floor(L.day / 6) : L.phase);
  G.gymLeft = L => (L.gym && L.gym.k === wk(L) ? L.gym.n : G.GYM);
  G.gymUse = L => { const n = G.gymLeft(L); if (n <= 0) return false; L.gym = { k: wk(L), n: n - 1 }; return true; };
  // eff: 0~1. 능력은 잠재력까지 남은 만큼에 따라 오름
  G.gymGain = (L, p, ks, eff) => { const out = {}, sc = Math.min(1.35, Math.pow(60 / L.set.len, .6)), ag = p.age < 26 ? 1.15 : p.age < 30 ? 1 : .6; for (const k of ks) { const d = eff * clamp(.25 + (p.p[k] - p.r[k]) * .06, .2, .95) * ag * sc / Math.sqrt(ks.length); p.r[k] = clamp(p.r[k] + d, 20, 80); p.p[k] = Math.max(p.p[k], p.r[k]); out[k] = d; } p.mor = clamp(p.mor + 1, 0, 100); return out; };
  // 아홉 칸에서 잘 치는 정도(0~1). 칸은 포수 쪽에서 본 왼쪽 위부터
  G.hot = (p) => Array.from({ length: 9 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3, lefty = p.b === 'L', inn = lefty ? 2 - c : c, v = .5 + (c === 1 ? .08 : 0) + (r === 1 ? .12 : 0) + noise(p.id, 'hz' + i) * .23 + (p.r.pow - p.r.con) * .003 * (inn === 0 ? 1 : -1) * .8; return clamp(v, .08, .95); });
}
