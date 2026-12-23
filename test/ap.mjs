// 접근법과 배합에 늘 이기는 답이 없는지, 선수 값어치 셈이 실제 결과와 맞는지
import load from './load.mjs'; const G = load(['core','players','game','league']); const L=G.newLeague({seed:9,me:0,len:60});
const hs=Object.values(L.P).filter(p=>p.tid>=0&&!G.isP(p)&&p.lv===1),n={},gain=[];
for(const b of hs){const v=Object.keys(G.APR).map(a=>[a,G.trial(L,b,null,{ap:a,n:9000}).woba]).sort((x,y)=>y[1]-x[1]);n[v[0][0]]=(n[v[0][0]]||0)+1;gain.push(v[0][1]-v.find(x=>x[0]==='')[1])}
console.log('가장 좋은 접근법',n,'평균 이득',(gain.reduce((a,b)=>a+b)/gain.length).toFixed(4),'최대',Math.max(...gain).toFixed(3));
for(const a in G.APR){let k=0,bb=0,w=0,hr=0;for(const b of hs.slice(0,40)){const t=G.trial(L,b,null,{ap:a,n:4000});k+=t.kp;bb+=t.bp;w+=t.woba;hr+=t.hr/t.n}console.log(a||'기본',(w/40).toFixed(3),'K',(k/40).toFixed(3),'BB',(bb/40).toFixed(3),'HR',(hr/40).toFixed(4))}
const reg=(X,Y)=>{const mx=X.reduce((a,b)=>a+b)/X.length,my=Y.reduce((a,b)=>a+b)/Y.length;let xy=0,xx=0,yy=0;X.forEach((x,i)=>{xy+=(x-mx)*(Y[i]-my);xx+=(x-mx)**2;yy+=(Y[i]-my)**2});return [xy/xx,my-xy/xx*mx,xy/Math.sqrt(xx*yy)].map(x=>x.toFixed(3))};
const T=hs.map(b=>G.trial(L,b,null,{n:9000}));console.log('타자 값 대 모의(600타석 득점)',reg(hs.map(b=>G.batRuns(b,L.base)),T.map(t=>(t.woba-.335)/1.22*600)));
console.log('각도와 wOBA 나머지',reg(hs.map(b=>G.sty(b).at),T.map((t,i)=>(t.woba-.335)/1.22*600-G.batRuns(hs[i],L.base))),'당김',reg(hs.map(b=>G.sty(b).pd),T.map((t,i)=>(t.woba-.335)/1.22*600-G.batRuns(hs[i],L.base))));
const ps=Object.values(L.P).filter(p=>p.tid>=0&&p.pos==='SP'),avb={...hs[0],id:0,b:'R',r:{...G.BASE0,...L.base,stl:50,rng:50,arm:50,hnd:50},sm:null,ap:''};
const run=p=>{const x=G.trial(L,{...avb,b:'R'},p,{n:7000}),y=G.trial(L,{...avb,b:'L'},p,{n:7000});return [(x.woba+y.woba)/2,x.woba-y.woba]};const R=ps.map(run);
console.log('투수 RA 대 모의',reg(ps.map(p=>G.pitRA(p.r,L.base)),R.map(x=>x[0]*100)));console.log('팔 각도와 나머지',reg(ps.map(p=>G.sty(p).aa),R.map((x,i)=>x[0]*1000-30*G.pitRA(ps[i].r,L.base))));
console.log('팔 각도와 좌우 차이(같은 손-반대 손)',reg(ps.map(p=>G.sty(p).aa),R.map((x,i)=>1000*(ps[i].t==='R'?x[1]:-x[1]))));
const mg=ps.slice(0,30).map(p=>{const ks=Object.keys(p.pt),f=(mx)=>{const q=p.mx;p.mx=mx;const v=(G.mixOf(p,true).d+G.mixOf(p,false).d)/2;p.mx=q;return v};let b=0,bm=null;const go=(i,m)=>{if(i===ks.length){const v=f(m);if(v>b){b=v;bm=m}return}for(const z of [-1,0,1])go(i+1,{...m,[ks[i]]:z})};go(0,{});return b});console.log('가장 좋은 배합의 이득(능력 점수)',mg.map(x=>x.toFixed(1)).join(' '));
