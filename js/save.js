// 저장: 이 기기(IndexedDB)에 자동으로, 클로드 계정으로 연 사람은 다른 컴퓨터에서도 이어지게 한 벌 더, 파일로 내보내기
{
  const S = G.save = { mem: null, cloud: null, uid: null };
  const open = () => new Promise((ok, no) => { try { const q = indexedDB.open('gmdiary', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } });
  const tx = async (m, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('s', m), r = f(t.objectStore('s')); t.oncomplete = () => { ok(r && r.result); d.close(); }; t.onerror = () => no(t.error); }); };
  S.put = async (k, v) => { try { await tx('readwrite', s => s.put(v, k)); return true; } catch (e) { S.mem = S.mem || {}; S.mem[k] = v; return false; } };
  S.get = async (k) => { try { return await tx('readonly', s => s.get(k)); } catch (e) { return S.mem && S.mem[k]; } };
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
  S.zip = async (s) => b64(await pipe(new TextEncoder().encode(s), new CompressionStream('gzip')));
  S.unzip = async (s) => new TextDecoder().decode(await pipe(Uint8Array.from(atob(s), c => c.charCodeAt(0)), new DecompressionStream('gzip')));
  S.info = (L) => ({ n: L.teams.length, at: Date.now(), yr: L.yr, day: L.day, ph: L.phase, tm: L.me, gm: L.gm, len: L.set.len, w: L.teams[L.me].w, l: L.teams[L.me].l });
  // 저장 한 벌은 { info, data(글) }
  S.local = async (L) => { const o = { info: S.info(L), data: G.dump(L) }; if (L.co) return S.put('co', o); const ok = await S.put('auto', o); S.last = o; S.dirty = true; return ok; };
  S.init = async () => { try { if (!window.claude || !claude.use) return; const [db, us] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !us) return; const id = await us.id(); if (!id) return; S.cloud = db; S.uid = id; const h = await S.doc('head').get(); S.head = h.exists ? h.data() : null; S.dl = await claude.use('downloads'); } catch (e) { S.cloud = null; } };
  S.doc = (n) => S.cloud.doc('data/users/' + S.uid + '/' + n);
  const CH = 200000;
  S.push = async () => { // 계정 저장: 조각을 먼저 쓰고 머리글을 마지막에 바꿔, 중간에 끊겨도 이전 것이 남음
    if (!S.cloud || !S.last || S.busy || !S.dirty) return false; S.busy = 1; try { const o = S.last, z = await S.zip(o.data), n = Math.ceil(z.length / CH), side = S.head && S.head.side === 'a' ? 'b' : 'a'; for (let i = 0; i < n; i++) await S.doc('save_' + side + i).set({ d: z.slice(i * CH, (i + 1) * CH) }); const h = { info: o.info, n, side }; await S.doc('head').set(h); S.head = h; if (S.last === o) S.dirty = false; S.busy = 0; return true; } catch (e) { S.busy = 0; S.err = e.code || String(e); return false; }
  };
  S.pull = async () => { const h = S.head; let z = ''; for (let i = 0; i < h.n; i++) { const d = await S.doc('save_' + h.side + i).get(); if (!d.exists) throw new Error('저장 조각이 없음'); z += d.data().d; } return { info: h.info, data: await S.unzip(z) }; };
  S.file = async (L) => 'GM1:' + await S.zip(G.dump(L));
  // 바깥에서 온 파일은 글자를 화면에 그대로 심지 않도록 모양을 확인하고, 이름은 그릴 때마다 막음
  S.read = async (t) => { t = t.trim(); if (!t.startsWith('GM1:')) throw new Error('이 게임의 저장 파일이 아니에요.'); const s = await S.unzip(t.slice(4)), o = JSON.parse(s); if (!Array.isArray(o.teams) || !o.P) throw new Error('파일이 망가졌어요.'); if (o.teams.length === 6) throw new Error('예전 여섯 구단 판의 저장 글이라 열 수 없어요.'); if (o.v !== 2 || o.teams.length !== G.CLUBS.length || !Object.hasOwn(G.PER, o.set?.len)) throw new Error('파일이 망가졌어요.'); const er = () => { throw new Error('파일이 망가졌어요.'); }, num = v => Number.isInteger(v) || er();
    // 글자는 태그와 따옴표를 없애고, 칸 이름은 영문과 숫자만 남김
    const bad = (x) => { for (const k of Object.keys(x)) { const v = x[k]; if (!Array.isArray(x) && (!/^[\w:.-]*$/.test(k) || k === '__proto__')) { delete x[k]; continue; } if (typeof v === 'string') { if (/[<>"'`]/.test(v)) x[k] = v.replace(/[<>`]/g, '').replace(/"/g, '”').replace(/'/g, '’'); } else if (v && typeof v === 'object') bad(v); } }; bad(o);
    num(o.me); if (o.me < 0 || o.me >= G.CLUBS.length) er(); for (const k of ['yr', 'day']) num(o[k]); for (const id in o.P) { const p = o.P[id]; if (!p || p.id !== +id) er(); num(p.id); num(p.no); num(p.age); if (!Object.hasOwn(G.POSK, p.pos) || !p.st) er(); for (const y in p.st) if (!/^p?\d{4}$/.test(y)) delete p.st[y]; }
    o.teams.forEach((t, i) => { if (t.id !== i || !Array.isArray(t.ros) || !t.ros.every(x => o.P[x] && Number.isInteger(x))) er(); const c = G.CLUBS[i]; for (const k in c) if (k in t && typeof c[k] === 'string') t[k] = c[k]; });
    const ml = (a) => { for (const m of a || []) num(m.id); }; ml(o.mail); if (o.co) for (const s of o.co.s || []) ml(s.st && s.st.mail); return JSON.stringify(o); };
}
