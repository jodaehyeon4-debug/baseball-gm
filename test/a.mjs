import { open } from './pw.mjs'; const x = await open(); const { p, shot, act } = x; await p.waitForTimeout(900); await shot('title'); await act('newgame'); await shot('new'); await p.click('[data-v="me:2"]'); await p.fill('#gmn', '새단장'); await p.click('[data-a=start]'); await p.waitForTimeout(300); await shot('home0');
await act('adv', '6'); await act('adv', '6'); await act('adv','6'); await p.waitForTimeout(200); await shot('home');
for (const v of ['team', 'line', 'cal', 'stat', 'trade', 'grow', 'money', 'mail', 'set']) { await act('go', v); await p.waitForTimeout(80); await shot(v); }
await act('go','team'); await p.click('#view .nm'); await shot('card'); await act('close');
console.log(x.errs); await x.done();
