// 난수, 작은 도구, 구단과 이름 자료
var G = globalThis.G = globalThis.G || {};
{
  // 상태를 저장할 수 있는 난수(mulberry32)
  G.Rng = class {
    constructor(s) { this.s = s >>> 0; }
    f() { let t = (this.s = (this.s + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    n(m = 0, sd = 1) { let u = 0; while (!u) u = this.f(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * this.f()); }
    i(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
    pick(a) { return a[Math.floor(this.f() * a.length)]; }
    w(ws) { let t = 0; for (const x of ws) t += x; let r = this.f() * t; for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) < 0) return i; return ws.length - 1; }
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.i(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  };
  G.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  G.sum = (a, f) => { let t = 0; for (const x of a) t += f(x); return t; };
  G.by = (f) => (a, b) => f(b) - f(a);
  // 선수 번호와 열쇳말로 늘 같은 값이 나오는 정규분포 잡음(스카우트가 잘못 본 정도)
  G.noise = (id, key) => { let h = 2166136261 ^ id; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); const r = new G.Rng(h ^ (id * 2654435761)); r.f(); return G.clamp(r.n(), -2.2, 2.2); };
  G.josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); if (c >= 48 && c <= 57) return w + ('013678'.includes(w[w.length - 1]) ? a : b); if (c < 0xac00 || c > 0xd7a3) return w + b; const j = (c - 0xac00) % 28; if (a === '으로' && j === 8) return w + b; return w + (j ? a : b); };
  G.won = (x) => { const m = Math.round(x * 10) * 1000; if (m < 0) return '-' + G.won(-x); const e = Math.floor(m / 10000), r = m % 10000; return e ? e.toLocaleString() + '억' + (r ? ' ' + r.toLocaleString() + '만' : '') : r.toLocaleString() + '만'; };

  G.POS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];
  G.POSK = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', SP: '선발', RP: '구원', CL: '마무리' };
  G.POSS = { P: '투', C: '포', '1B': '一', '2B': '二', '3B': '三', SS: '유', LF: '좌', CF: '중', RF: '우', DH: '지', SP: '선발', RP: '구원', CL: '마무리' };

  // c1 유니폼 색, c2 받침 색. pf 구장 영향: 홈런과 안타
  // 이름만 KBO 구단이고, 문양과 유니폼은 이 게임에서 새로 그린 것. 구장도 실제 이름을 쓰지 않음
  const D1 = [98, 115, 121, 115, 98], D2 = [100, 118, 125, 118, 100], D3 = [95, 109, 119, 109, 95];
  G.CLUBS = [
    { full: 'KIA 타이거즈', nick: 'KIA', city: '광주', ab: 'KIA', c1: '#b8122b', c2: '#1b1b1f', park: '광주 홈구장', mkt: 1.14, hr: 1.05, hit: 1.0, dim: D1 },
    { full: '삼성 라이온즈', nick: '삼성', city: '대구', ab: '삼성', c1: '#0d58a8', c2: '#dfe5ea', park: '대구 홈구장', mkt: 1.16, hr: 1.14, hit: 1.01, dim: D3 },
    { full: 'LG 트윈스', nick: 'LG', city: '서울', ab: 'LG', c1: '#a3123f', c2: '#d9d6d2', park: '서울 잠실 홈구장', mkt: 1.2, hr: .87, hit: 1.0, dim: D2 },
    { full: 'KT 위즈', nick: 'KT', city: '수원', ab: 'KT', c1: '#24242a', c2: '#e23a3a', park: '수원 홈구장', mkt: .94, hr: 1.04, hit: 1.0, dim: D1 },
    { full: '두산 베어스', nick: '두산', city: '서울', ab: '두산', c1: '#17203f', c2: '#efece4', park: '서울 잠실 홈구장', mkt: 1.08, hr: .87, hit: 1.0, dim: D2 },
    { full: '한화 이글스', nick: '한화', city: '대전', ab: '한화', c1: '#d9560b', c2: '#22252e', park: '대전 홈구장', mkt: 1.18, hr: 1.02, hit: 1.0, dim: D1 },
    { full: 'NC 다이노스', nick: 'NC', city: '창원', ab: 'NC', c1: '#1b4a7d', c2: '#c9a86a', park: '창원 홈구장', mkt: .88, hr: 1.06, hit: 1.01, dim: D1 },
    { full: '키움 히어로즈', nick: '키움', city: '서울', ab: '키움', c1: '#6e1634', c2: '#f0b7c4', park: '서울 돔 홈구장', mkt: .84, hr: .9, hit: .99, dim: D1, dome: 1 },
    { full: '롯데 자이언츠', nick: '롯데', city: '부산', ab: '롯데', c1: '#0f2f5f', c2: '#e0394a', park: '부산 홈구장', mkt: 1.14, hr: .97, hit: 1.02, dim: D2 },
    { full: 'SSG 랜더스', nick: 'SSG', city: '인천', ab: 'SSG', c1: '#c4142f', c2: '#f3cf5a', park: '인천 홈구장', mkt: 1.06, hr: 1.15, hit: .99, dim: D3 },
  ];
  const SUR = '김김김김김김김김이이이이이이이박박박박최최최정정정강강조조윤윤장장임임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반'.split('');
  const G1 = '민서지현준도윤하건우성재승태영동상진정형규시은찬호원석인창경대광기용주종한세유수선강해희'.split('');
  const G2 = '준우현민호성훈석진영수빈혁재원찬윤섭욱규환건태철범식용균일호열겸율결후교한휘'.split('');
  const REAL = G.REALN = new Set();   // 실제 선수와 은퇴 선수의 이름(코치 이름을 지을 때 피함). players.js에서 채움
  G.krName = (r, used) => { for (let k = 0; k < 60; k++) { const a = r.pick(G1); let b = r.pick(G2); if (a === b) continue; const n = r.pick(SUR) + a + b; if (REAL.has(n) || used && used.has(n)) continue; used && used.add(n); return n; } return r.pick(SUR) + r.pick(G1) + r.pick(G2); };
  G.SCH = { h: ['전주', '군산', '광주', '순천', '대구', '경북', '경남', '부산', '마산', '포항', '대전', '청주', '원주', '강릉', '인천', '수원', '서울', '성남', '제주', '울산'], u: ['한울', '만경', '백제', '모악', '금강', '한빛', '태백', '낙동'] };
}
