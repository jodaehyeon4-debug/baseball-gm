// 그림: 구단 엠블럼, 유니폼, 아이콘, 작은 그래프
{
  // 구단 문양: 실제 로고가 아니라, 구단 색과 무늬 위에 이름을 적은 이 게임만의 이름표
  const E = [
    (a, b) => `<path d="M0 0h64v64H0z" fill="${b}"/><path d="M0 8L64 0v56L0 64z" fill="${a}"/>`,
    (a, b) => `<path d="M0 47h64v17H0z" fill="${b}"/><path d="M0 52h64v3H0zM0 58h64v3H0z" fill="${a}"/>`,
    (a, b) => `<path d="M7 0h5v64H7zM52 0h5v64h-5z" fill="${b}" opacity=".85"/>`,
    (a, b) => `<path d="M0 64L64 0v18L18 64z" fill="${b}"/>`,
    (a, b) => `<path d="M0 8h64v5H0zM0 51h64v5H0z" fill="${b}"/>`,
    (a, b) => `<path d="M0 64V44l32-14 32 14v20L32 50z" fill="${b}"/>`,
    (a, b) => `<path d="M32 2l30 30-30 30L2 32z" fill="none" stroke="${b}" stroke-width="5"/>`,
    (a, b) => `<path d="M0 0h20L0 20zM64 64H44l20-20zM64 0v20L44 0zM0 64V44l20 20z" fill="${b}"/>`,
    (a, b) => `<path d="M0 45q8-7 16 0t16 0 16 0 16 0v19H0z" fill="${b}"/><path d="M0 45q8-7 16 0t16 0 16 0 16 0" fill="none" stroke="#fff" stroke-width="2.5"/>`,
    (a, b) => `<path d="M0 0h64v11H0z" fill="${b}"/><path d="M0 53h64v11H0z" fill="${b}"/>`,
  ];
  let en = 0;
  G.emb = (id, s = 40) => { const c = G.CLUBS[id], k = 'e' + (++en), n = c.ab, z = /[A-Z]/.test(n) ? n.length > 2 ? 27 : 35 : 25; return `<svg class="emb" width="${s}" height="${s}" viewBox="0 0 64 64" role="img" aria-label="${c.nick}"><clipPath id="${k}"><rect width="64" height="64" rx="13"/></clipPath><g clip-path="url(#${k})"><rect width="64" height="64" fill="${c.c1}"/>${E[id](c.c1, c.c2)}</g><text x="32" y="${32 + z * .355}" text-anchor="middle" font-size="${z}" font-weight="900" fill="#fff" stroke="${c.c1}" stroke-width="7" paint-order="stroke" stroke-linejoin="round" letter-spacing="-.8" font-family="Pretendard Variable,Pretendard,sans-serif">${n}</text></svg>`; };
  // 등번호가 보이는 유니폼 뒷모습
  G.jersey = (p, s = 120) => { const c = G.CLUBS[p.tid] || { c1: '#6b6b6b', c2: '#ddd' }, n = p.tid >= 0 ? p.no : '', nm = p.nm.split(' ').pop(); return `<svg width="${s}" height="${s}" viewBox="0 0 120 120" aria-hidden="true"><path d="M40 8L16 20 2 50l20 10 6-10v64h64V50l6 10 20-10-14-30L80 8c-6 7-34 7-40 0z" fill="#fff"/><path d="M28 50v64h12V30zM92 50v64H80V30z" fill="#e4e4e2"/><path d="M16 20L2 50l20 10 9-16V13zM104 20l14 30-20 10-9-16V13z" fill="${c.c1}"/><path d="M4 45l20 10-2 5L2 50zM116 45L96 55l2 5 20-10z" fill="${c.c2}"/><path d="M40 8c6 7 34 7 40 0l4 2c-8 11-40 11-48 0z" fill="${c.c1}"/><text x="60" y="37" text-anchor="middle" font-size="${nm.length > 4 ? 10 : 13}" font-weight="800" fill="${c.c1}" font-family="Pretendard Variable,Pretendard,sans-serif" letter-spacing="1">${esc(nm)}</text><text x="60" y="88" text-anchor="middle" font-size="52" font-weight="700" fill="${c.c1}" font-family="Barlow Condensed,sans-serif">${n}</text></svg>`; };
  const I = { flask: 'M9 2h6v2h-1v5l6 10c1 2 0 3-2 3H6c-2 0-3-1-2-3l6-10V4H9zm2 8l-2.500 4h7L13 10z', lens: 'M10 3a7 7 0 105 12l5.500 5.500 1.500-1.500-5.500-5.500A7 7 0 0010 3zm-1 3h2v6H9zm-3 3h2v3H6zm6-1h2v4h-2z', bat: 'M20.5 2.2c1.6 1.2 1.7 3 .5 4.3L10.600 17.300 7.200 18.700 4.900 21.300l-2.200-2.200 2.600-2.300 1.400-3.400L17 2.800c1-1.100 2.400-1.300 3.500-.6zM19 15.500a3 3 0 110 6 3 3 0 010-6z', home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z', team: 'M8 11a4 4 0 100-8 4 4 0 000 8zm8 0a3 3 0 100-6 3 3 0 000 6zM1 21c0-5 3-8 7-8s7 3 7 8zm15 0c0-3-1-5-2-6 4-1 8 1 8 6z', line: 'M4 4h3v3H4zm5 0h11v3H9zM4 10.500h3v3H4zm5 0h11v3H9zM4 17h3v3H4zm5 0h11v3H9z', cal: 'M4 5h3V3h2v2h6V3h2v2h3v16H4zm2 5v9h12v-9z', stat: 'M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z', swap: 'M4 8h11V4l6 6-6 6v-4H4zM20 17H9v4l-6-6', grow: 'M12 21v-8c-5 0-8-3-8-8 5 0 8 2 8 6 0-5 3-8 8-8 0 6-3 9-7 9v9z', won: 'M3 5h3l2 9 2.500-9h3L16 14l2-9h3l-1 4h2v2h-2.500l-.6 2H22v2h-3.700L17 20h-2.500L12 11l-2.500 9H7L5.700 15H2v-2h3.100l-.6-2H2V9h2z', mail: 'M3 5h18v14H3zm9 8l7-6H5z', set: 'M10 2h4l.6 3 2 1 2.900-1 2 3.500-2.300 2v2.500l2.300 2-2 3.500-2.900-1-2 1-.6 3h-4l-.6-3-2-1-2.900 1-2-3.500 2.300-2v-2.500l-2.300-2 2-3.500 2.900 1 2-1zm2 6.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7z', x: 'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z' };
  G.ic = (k, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${I[k]}"/></svg>`;
  globalThis.esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // 순위 흐름: 내 팀만 색으로, 나머지는 회색 선에 이름표
  G.raceChart = (L, w = 520, h = 210) => {
    const d = L.log; if (d.length < 2) return '<p class="mut">경기가 쌓이면 여기에 순위 싸움이 그려져요.</p>'; const n = d.length, mx = Math.max(4, ...d.flat().map(Math.abs)), X = i => 8 + i / Math.max(1, n - 1) * (w - 96), Y = v => h / 2 - v / mx * (h / 2 - 14);
    const ends = L.teams.map(t => ({ t, y: Y(d[n - 1][t.id]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 16); const over = ends[ends.length - 1].y - (h - 6); if (over > 0) for (const e of ends) e.y -= over;
    const ln = t => `<polyline points="${d.map((r, i) => X(i).toFixed(1) + ',' + Y(r[t.id]).toFixed(1)).join(' ')}" fill="none" stroke="${t.id === L.me ? 'var(--tm)' : '#b9b7b2'}" stroke-width="${t.id === L.me ? 3.500 : 2}" stroke-linejoin="round"><title>${t.nick} ${t.w}승 ${t.l}패</title></polyline>`;
    return `<svg class="race" viewBox="0 0 ${w} ${h}" role="img" aria-label="구단별 승패 차이 흐름"><path d="M8 ${h / 2}H${w - 88}" stroke="#dddbd6"/>${L.teams.filter(t => t.id !== L.me).map(ln).join('')}${ln(L.teams[L.me])}${ends.map(e => `<text x="${w - 80}" y="${e.y + 4}" font-size="13" fill="${e.t.id === L.me ? 'var(--ink)' : '#6d6b66'}" font-weight="${e.t.id === L.me ? 800 : 500}">${e.t.nick}</text>`).join('')}<text x="10" y="${h / 2 - 5}" font-size="12" fill="#6d6b66">승률 5할</text></svg>`;
  };
  // 승리 확률 흐름(홈 기준 값을 내 팀 기준으로 뒤집어 그림)
  G.wpChart = (wp, mine, w = 300, h = 74) => { const w0 = wp.length < 2 ? [wp[0], wp[0]] : wp, v = mine === 0 ? w0.map(x => 1 - x) : w0, n = Math.max(1, v.length - 1), pt = v.map((x, i) => `${(i / n * w).toFixed(1)},${(h - x * h).toFixed(1)}`); return `<svg class="wp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="승리 확률 흐름"><rect width="${w}" height="${h}" fill="#fff" opacity=".07"/><path d="M0 ${h / 2}H${w}" stroke="#fff" opacity=".3" stroke-dasharray="3 4"/><path d="M0,${h} L${pt.join(' L')} L${w},${h}z" fill="var(--hi)" opacity=".25"/><polyline points="${pt.join(' ')}" fill="none" stroke="var(--hi)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
}
