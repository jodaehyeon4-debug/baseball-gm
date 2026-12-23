import load from './load.mjs'; const G = load(['core','players','game','league','office','story','staff']);
const Y=+process.argv[2]||12, t0=Date.now(); const L=G.newLeague({seed:+process.argv[3]||5,me:0,len:60,mode:process.argv[4]||'mg'}); G.mkDraft(L);
for(let y=0;y<Y;y++){ while(L.phase==='season')G.simDay(L); while(L.phase==='post')G.simPost(L); const g=G.lgAvg(L,L.yr),h=L.hist.at(-1);
 const ps=Object.values(L.P).filter(p=>p.tid>=0); const reg=ps.filter(p=>p.lv===1); const m=k=>{const a=reg.filter(p=>p.r[k]!=null);return (a.reduce((x,p)=>x+p.r[k],0)/a.length).toFixed(0)};
 console.log(L.yr,G.avg(g.b).toFixed(3),g.era.toFixed(2),'우승',L.teams[h.champ].nick,'|',h.st.map(s=>L.teams[s[0]].ab+s[1]).join(' '),'|나이',(reg.reduce((a,p)=>a+p.age,0)/reg.length).toFixed(1),'능력',m('con'),m('pow'),m('stf'),m('ctl'),m('rng'),'|명단',L.teams.map(t=>t.ros.length).join(','),'연봉',L.teams.map(t=>Math.round(G.payroll(L,t))+'/'+Math.round(t.bud)).join(' '),'P',Object.keys(L.P).length,'S급',reg.filter(p=>G.val(L,p)>=68).length, 'MVP',h.aw.mvp.nm,h.aw.mvp.pos,L.P[h.aw.mvp.id]?.st[L.yr].w,'외',ps.filter(p=>p.fo).length);
 let k=0; while(L.phase==='off'&&k++<9) G.offNext(L); }
console.log('ms',Date.now()-t0,'저장 크기',(JSON.stringify(L,(k,v)=>k==='names'?0:v).length/1e6).toFixed(2)+'MB','명전',L.hof.length,'트레이드',(L.trd||[]).length); console.log(L.news.slice(0,14).map(n=>n.t+' — '+n.b).join('\n'));
