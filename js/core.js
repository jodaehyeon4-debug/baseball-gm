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
  G.CLUBS = [
    { city: '섬진강', nick: '웨이브스', ab: 'SW', c1: '#0b5c73', c2: '#f2c14e', park: '섬진강 볼파크', mkt: 0.96, hr: 0.92, hit: 1.02, dim: [97, 114, 120, 112, 96] },
    { city: '지리산', nick: '울브스', ab: 'JW', c1: '#6e1f33', c2: '#d9d4cc', park: '노고단 야구장', mkt: 0.9, hr: 1.16, hit: 1.01, dim: [95, 110, 117, 110, 95] },
    { city: '전주', nick: '블레이즈', ab: 'JB', c1: '#d6382d', c2: '#20242c', park: '한옥마을 스타디움', mkt: 1.2, hr: 1.06, hit: 1.0, dim: [98, 114, 121, 114, 98] },
    { city: '군산', nick: '앵커스', ab: 'GA', c1: '#1d3f8f', c2: '#f4f4f0', park: '내항 베이스볼파크', mkt: 1.02, hr: 0.88, hit: 0.98, dim: [100, 117, 124, 117, 100] },
    { city: '무주', nick: '스노폭스', ab: 'MF', c1: '#5a4aa8', c2: '#ffffff', park: '덕유산 파크', mkt: 0.86, hr: 1.1, hit: 1.03, dim: [98, 113, 122, 113, 98] },
    { city: '새만금', nick: '크레인스', ab: 'SC', c1: '#23272e', c2: '#e8503a', park: '새만금 돔', mkt: 1.08, hr: 0.97, hit: 0.98, dim: [99, 115, 122, 115, 99] },
  ];
  const SUR = '김김김김김김김김이이이이이이이박박박박최최최정정정강강조조윤윤장장임임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반'.split('');
  const G1 = '민서지현준도윤하건우성재승태영동상진정형규시은찬호원석인창경대광기용주종한세유수선강해희'.split('');
  const G2 = '준우현민호성훈석진영수빈혁재원찬윤섭욱규환건태철범식용균일호열겸율결후교한휘'.split('');
  const REAL = new Set('김도영 김도현 박해민 문보경 박성한 구자욱 양의지 최형우 양현종 류현진 김광현 이정후 김하성 강백호 노시환 문동주 박세웅 하영민 원태인 최정 박병호 나성범 김현수 오지환 임찬규 손주영 안우진 고영표 소형준 박영현 정해영 김택연 이대호 김태균 박건우 손아섭 전준우 윤동희 나승엽 김재환 정수빈 김혜성 송성문 이주형 안현민 황재균 장성우 박동원 홍창기 신민재 김영웅 이재현 김지찬 박찬호 김선빈 채은성 문현빈 한준수 곽빈 이승엽 선동열 이종범 박재홍 구대성 정민철 송진우 이강철 정우영 고우석 유영찬 김서현 정우주 손아섭 최원태 한동희 황성빈 고승민 이의리 윤영철 신민혁 구창모 김주원 박민우 서호철'.split(' '));
  const F1 = ['마커스', '데릭', '루카스', '카를로스', '엔리케', '브랜든', '코너', '호르헤', '타일러', '에릭', '라몬', '미겔', '저스틴', '오스카', '딜런', '라파엘', '트레버', '헥터', '제이슨', '윌머', '네이선', '파블로', '콜튼', '이반', '조던', '세자르'];
  const F2 = ['웰스', '로하스', '브룩스', '카브레라', '맥케이', '페레즈', '할로웨이', '산타나', '그레인저', '오르티스', '핀리', '모랄레스', '대븐포트', '바르가스', '켈러먼', '리베라', '스톤', '구스만', '레이놀즈', '살라자르', '휘태커', '몬테로', '파커', '벨트란', '애쉬포드', '나바로'];
  G.krName = (r, used) => { for (let k = 0; k < 60; k++) { const a = r.pick(G1); let b = r.pick(G2); if (a === b) continue; const n = r.pick(SUR) + a + b; if (REAL.has(n) || used && used.has(n)) continue; used && used.add(n); return n; } return r.pick(SUR) + r.pick(G1) + r.pick(G2); };
  G.foName = (r, used) => { for (let k = 0; k < 60; k++) { const n = r.pick(F1) + ' ' + r.pick(F2); if (used && used.has(n)) continue; used && used.add(n); return n; } return r.pick(F1) + ' ' + r.pick(F2); };
  G.SCH = { h: ['남원', '전주', '군산', '익산', '정읍', '순천', '광주', '목포', '여수', '부안', '김제', '완주', '고창', '임실', '구례', '하동', '진주', '대전', '청주', '원주'], u: ['호원', '한울', '만경', '백제', '모악', '동진', '금강', '섬진'] };
}
