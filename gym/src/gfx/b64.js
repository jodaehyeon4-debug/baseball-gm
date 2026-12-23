// base64 글로 담은 자료를 되돌려 읽음(아티팩트에서는 .bin 파일을 내려받을 수 없어서 .txt로 둠)
export async function bin(url) { const r = await fetch(url); if (!r.ok) throw new Error('못 읽음: ' + url + ' ' + r.status); const s = atob((await r.text()).trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
