'use strict';
// التوزيع: نفس خيارات غرفة المرور. ينتقل بين المشرفين برابط موقّع، فما ينقبل إلا من المدير أو مشرف الأسبوع
const URL0='https://abumuhammadalsyf-sudo.github.io/samla2/',MAX=4,ST=['يحتاج سيارة','يجي بنفسه','عن بعد','غايب','خارج التوزيع'],WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'];
let dist=ls.get('dist')||{},ld=ls.get('lead'),seen=ls.get('seen')||{},C=[],stt=[],day='',kind=0,trip=0,act=0,msg='',planRun=0;
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
// الأحد إلى الخميس، والجمعة والسبت يعرض الأسبوع الجاي
function week(){const d=new Date(),w=d.getDay();d.setDate(d.getDate()+(w>4?7-w:-w));return WD.map((n,i)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);return{n,num:x.getDate(),id:iso(x),trip:+(i===4)}})}
const wid=()=>week()[0].id,mineI=()=>D.v.findIndex(v=>v.n===D.me),leadI=()=>ld&&ld.w===wid()?ld.i:-1,can=()=>!!D&&(D.boss||(leadI()>=0&&leadI()===mineI()));
const has=d=>!!d&&Object.values(d.cars).some(l=>l.length),slot=()=>day+'/'+kind;
function planUp(){const t=today();plans=week().filter(d=>d.id>=t).flatMap(d=>[0,1].map(k=>[d.id,k,dist[d.id+'/'+k]])).filter(x=>has(x[2])).map(([d,k,p])=>[d,k,p.t,Object.entries(p.cars).map(([c,l])=>[+c,l])])}

// ---------- التوقيع والرابط ----------
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),un=s=>b64(s.replace(/-/g,'+').replace(/_/g,'/')),EC={name:'ECDSA',namedCurve:'P-256'},SG={name:'ECDSA',hash:'SHA-256'};
const pubOf=r=>r==='m'?D.pub.m:D.pub.v[+r],myR=()=>D.boss?'m':String(mineI());
async function sign(t){const k=await crypto.subtle.importKey('jwk',{...pubOf(myR()),d:D.sk},EC,false,['sign']);return b64u(await crypto.subtle.sign(SG,k,new TextEncoder().encode(t)))}
async function good(r,t,sig){try{const k=await crypto.subtle.importKey('jwk',pubOf(r),EC,false,['verify']);return await crypto.subtle.verify(SG,k,un(sig),new TextEncoder().encode(t))}catch(e){return false}}
const L=i=>String.fromCharCode(97+i),leadPart=()=>ld&&ld.w===wid()?`${ld.w}.${ld.i}.${ld.ts}.${ld.sig}`:'';
async function planPart(){const w=wid(),e=week().flatMap((d,i)=>[0,1].map(k=>[i,k,dist[d.id+'/'+k]])).filter(x=>has(x[2])).map(([i,k,p])=>[`${i}${k}${p.t}${p.off.join('')}`,p.st,...Object.entries(p.cars).filter(([,l])=>l.length).map(([c,l])=>c+l.map(L).join(''))].join('-')).join('_');
 const ts=Date.now(),t=`${w}.${ts}.${e}`,r=myR();return{ts,s:`${t}.${r}.${await sign('plan.'+t)}`}}
async function fromLink(){const m=location.hash.match(/^#d=([\w.~-]+)/);if(!m)return;history.replaceState(null,'',location.pathname+location.search);const[a,b]=m[1].split('~');let ok=true;
 if(a){const[w,i,ts,sig]=a.split('.');if(await good('m',`lead.${w}.${i}.${ts}`,sig)){if(!ld||+ts>ld.ts){ld={w,i:+i,ts:+ts,sig};ls.set('lead',ld);if(+i===mineI()&&!b)toast('أنت مشرف هالأسبوع. اضغط «وزّع».',6000)}}else ok=false}
 if(b){const[w,ts,e,r,sig]=b.split('.'),allowed=r==='m'||(ld&&ld.w===w&&ld.i===+r);
  if(allowed&&await good(r,`plan.${w}.${ts}.${e}`,sig)){if(+ts>(seen[w]||0)){const d0=new Date(w+'T12:00'),n=D.s.length;for(const k of Object.keys(dist))if(k.slice(0,10)>=w)delete dist[k];
    for(const x of e.split('_')){const[h,st,...cs]=x.split('-'),d=new Date(d0);d.setDate(d.getDate()+ +h[0]);dist[iso(d)+'/'+h[1]]={t:+h[2],off:[...h.slice(3)].map(Number),st,cars:Object.fromEntries(cs.map(c=>[+c[0],[...c.slice(1)].map(q=>q.charCodeAt(0)-97).filter(q=>q>=0&&q<n)]))}}
    seen={[w]:+ts};ls.set('seen',seen);keep()}}else ok=false}
 if(!ok)toast('هالرابط مو من المدير ولا مشرف الأسبوع، فما اعتمدته.',7000)}
function keep(){for(const k of Object.keys(dist).sort().slice(0,-30))delete dist[k];ls.set('dist',dist)}

// ---------- حساب التوزيع ----------
const carOf=i=>C.find(c=>c.on&&c.list.includes(i)),km=(a,b)=>Math.hypot((a.lat-b.lat)*110.9,(a.lng-b.lng)*101.3),memo=new Map();
const last=()=>{const o={...D.seed,...dist},k=Object.keys(o).filter(k=>k<slot()&&has(o[k])).sort().pop();return k?o[k].cars:{}},rpt=(c,i)=>(last()[c.i]||[]).includes(i);
function order(l){const key=[...l].sort((a,b)=>a-b).join();if(memo.has(key))return memo.get(key);let best={km:1e9,l:[]};const S=D.s;
 const go=(left,seq,d)=>{if(d>=best.km)return;if(!left.length){best={km:d,l:seq};return}for(const x of left)go(left.filter(y=>y!==x),[...seq,x],seq.length?d+km(S[seq[seq.length-1]],S[x]):0)};
 go(l,[],0);if(!l.length)best.km=0;const mid={lat:24.575,lng:46.64};if(best.l.length>1&&km(S[best.l[0]],mid)<km(S[best.l[best.l.length-1]],mid))best.l.reverse();memo.set(key,best);return best}
const base=()=>stt=D.s.map(s=>s.f===3?4:s.f===2?(trip?0:1):s.f===1&&!trip?4:0);
// الإخوان = نفس اسم العائلة ونفس رقم ولي الأمر
const bros=()=>{const g={};D.s.forEach((s,i)=>{const p=(s.tel||[]).filter(t=>/والد/.test(t[0])).map(t=>t[1])[0];if(p)(g[p]=g[p]||[]).push(i)});return Object.values(g).filter(x=>x.length>1)};
function auto(){const av=C.filter(c=>c.on),need=stt.map((s,i)=>s===0?i:-1).filter(i=>i>=0);C.forEach(c=>c.list=[]);if(!av.length)return;
 const units=[],used=new Set();for(const b of bros()){const u=b.filter(i=>need.includes(i));if(u.length>1){units.push(u);u.forEach(i=>used.add(i))}}need.forEach(i=>used.has(i)||units.push([i]));
 const n=av.length,cost=(g,k)=>{const l=g.flat();if(k===n)return l.length*1000;if(l.length>MAX)return 5000*(l.length-MAX);let c=order(l).km+Math.max(0,new Set(l.map(i=>D.s[i].a)).size-1)*2+l.length*l.length*.15;for(const i of l)if(rpt(av[k],i))c+=60;return l.length?c:0};
 let seed=7,best=null,bc=1e12;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let t=0;t<50;t++){const G=Array.from({length:n+1},()=>[]);for(const u of units.map(u=>[rnd(),u]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])){let k=0,m=1e12;for(let j=0;j<=n;j++){const d=cost([...G[j],u],j)-cost(G[j],j)+rnd()*3;if(d<m){m=d;k=j}}G[k].push(u)}
  let up=true;while(up){up=false;for(let a=0;a<=n;a++)for(let b=0;b<=n;b++){if(a===b)continue;const c0=cost(G[a],a)+cost(G[b],b);
   out:for(let x=0;x<G[a].length;x++)for(let y=-1;y<G[b].length;y++){const A=G[a].filter((_,i)=>i!==x),B=G[b].filter((_,i)=>i!==y);B.push(G[a][x]);if(y>=0)A.push(G[b][y]);if(cost(A,a)+cost(B,b)<c0-1e-6){G[a]=A;G[b]=B;up=true;break out}}}}
  const c=G.reduce((q,g,k)=>q+cost(g,k),0);if(c<bc){bc=c;best=G.map(g=>g.flat())}}
 av.forEach((c,k)=>c.list=order(best[k]).l);act=av[0].i}
function assign(i,c){C.forEach(k=>k.list=k.list.filter(x=>x!==i));if(c>=0){stt[i]=0;const k=C[c];k.on=true;k.list=k.list.length<7?order([...k.list,i]).l:[...k.list,i]}paint()}
function load(id,k){const p=dist[id+'/'+k],q=p||(k&&dist[id+'/0']?{...dist[id+'/0'],cars:{}}:null);day=id;kind=k;trip=q?q.t:week().find(x=>x.id===id).trip;base();if(q&&q.st)[...q.st].forEach((x,i)=>{if(i<stt.length)stt[i]=+x});
 C=D.v.map((v,i)=>({i,n:v.n,c:v.c,res:v.r,on:q?!q.off.includes(i):!v.r,list:q&&q.cars[i]?[...q.cars[i]]:[]}));C.forEach(c=>{if(c.list.length)c.on=true;c.list.forEach(i=>stt[i]=0)});act=(C.find(c=>c.on)||C[0]).i}
function store(){if(!can())return;dist[slot()]={t:trip,off:C.filter(c=>!c.on).map(c=>c.i),st:stt.join(''),cars:Object.fromEntries(C.filter(c=>c.list.length).map(c=>[c.i,[...c.list]]))};keep();planUp()}
function wholeWeek(){const on=C.map(c=>c.on),ds=week().filter(d=>d.id>=today());for(const d of ds){load(d.id,0);C.forEach((c,i)=>{c.on=on[i];c.list=[]});auto();store()}load(ds[0].id,0);paint();toast('توزع الأسبوع كامل. راجع كل يوم من الأزرار.')}

// ---------- الواجهة ----------
function planView(){V='plan';P=null;lines([]);const t=today(),ds=week();if(!day||!ds.some(d=>d.id===day)){const d=ds.find(d=>d.id>=t&&has(dist[d.id+'/0']))||ds.find(d=>d.id>=t)||ds[0];load(d.id,0)}else load(day,kind);
 frame();$('#sheet').classList.add('big');paint();$('#sheet').scrollTop=0;setSheet();requestAnimationFrame(()=>fitAll(D.s.map(x=>[x.lng,x.lat])))}
const seg=(o,v,f,label)=>{const d=el('div','seg');d.setAttribute('role','group');d.setAttribute('aria-label',label);o.forEach((t,i)=>{const b=el('button',i===v?'on':'',t);b.setAttribute('aria-pressed',i===v);b.onclick=()=>f(i);d.append(b)});return d};
function paint(){if(V!=='plan')return;const ok=can(),B=$('#body'),S=D.s;if(ok&&(has(dist[slot()])||C.some(c=>c.list.length)))store();
 const y=$('#sheet').scrollTop,on=C.filter(c=>c.on),busy=on.filter(c=>c.list.length),left=S.map((_,i)=>i).filter(i=>stt[i]===0&&!carOf(i)),nm=l=>l.map(i=>S[i].n).join('، '),w=[];
 const rep=on.flatMap(c=>c.list.filter(i=>rpt(c,i))),over=on.filter(c=>c.list.length>MAX),split=bros().some(b=>{const q=b.map(carOf);return q.every(Boolean)&&new Set(q).size>1});
 if(busy.length){if(left.length)w.push(nm(left)+': بدون سيارة.');if(over.length)w.push(over.map(c=>c.n).join('، ')+': فوق 4 طلاب.');if(rep.length)w.push(nm(rep)+': نفس مشرف آخر توزيع.');if(split)w.push('الإخوان مو مع بعض.')}
 const li=leadI(),note=!ok?(busy.length?'':li>=0?`${D.v[li].n} ما أرسل التوزيع للحين.`:'ما وصلك توزيع هالأسبوع للحين. افتح رابط رسالة القروب.'):!busy.length?'حدد المشرفين المتاحين ثم «وزّع تلقائي»، أو اختر سيارة واضغط على البيوت.':w.length?w.join(' '):'التوزيع سليم.';
 const h=head('توزيع المرور',(li>=0?'مشرف الأسبوع: '+D.v[li].n:D.boss?'ما عيّنت مشرف هالأسبوع':'')||' ',()=>home()),out=[h];
 if(D.boss){const s=el('select');s.setAttribute('aria-label','مشرف الأسبوع');s.append(new Option('اختر مشرف الأسبوع',''),...D.v.map((v,i)=>new Option(v.n,i)));s.value=li>=0?li:'';s.onchange=async()=>{if(s.value==='')return paint();const i=+s.value,w=wid(),ts=Date.now();ld={w,i,ts,sig:await sign(`lead.${w}.${i}.${ts}`)};ls.set('lead',ld);paint();toast(`تعيّن ${D.v[i].n}. أرسل له الرابط.`)};
  const r=el('div','lead');r.append(s);if(li>=0)r.append(ab('go','أرسل له',()=>send(`${D.v[li].n}، أنت مشرف هالأسبوع. افتح الرابط برمزك واضغط «وزّع»:\n${URL0}#d=${leadPart()}`),'pri'));out.push(r)}
 const ds=el('div','days');week().forEach(d=>{const b=el('button',(d.id===day?'on ':'')+(has(dist[d.id+'/0'])?'has':''));b.append(el('span','',d.n),el('b','',d.num));b.setAttribute('aria-pressed',d.id===day);b.onclick=()=>{load(d.id,0);paint()};ds.append(b)});out.push(ds);
 out.push(seg(['المرور','الترجيع'],kind,k=>{load(day,k);paint()},'مرور أو ترجيع'));
 if(ok)out.push(seg(['حلقة','طلعة'],trip,t=>{trip=t;S.forEach((s,i)=>{if(s.f===1&&(stt[i]===0||stt[i]===4))stt[i]=t?0:4;if(s.f===2&&stt[i]<2)stt[i]=t?0:1});C.forEach(c=>c.list=c.list.filter(i=>!stt[i]));paint()},'حلقة أو طلعة'),row(ab('play','وزّع تلقائي',()=>{auto();paint();$('#sheet').scrollTop=0},'pri'),ab('route','الأسبوع كامل',wholeWeek)));
 if(note){const p=el('p',busy.length&&w.length?'bad':'',note);p.setAttribute('role','status');out.push(p)}
 for(const c of C){if(!ok&&!c.list.length)continue;const d=el('div','sup'+(c.on?'':' off')+(ok&&c.i===act&&c.on?' act':''));d.style.setProperty('--c',c.c);const n=el('button','nm');n.append(el('i'),el('span','',c.n),el('small','',c.on&&c.list.length?`${c.list.length===1?'طالب':c.list.length===2?'طالبين':c.list.length+' طلاب'}، ${order(c.list).km.toFixed(1)} كم`:c.res?'احتياط':''));n.onclick=()=>{act=c.i;if(ok)c.on=true;paint()};const t=el('div','t');t.append(n);
  if(ok){const s=el('button','sw',c.on?'متاح':'غايب');s.setAttribute('role','switch');s.setAttribute('aria-checked',c.on);s.setAttribute('aria-label',c.n+' متاح');s.onclick=()=>{c.on=!c.on;if(!c.on){c.list=[];if(act===c.i)act=(C.find(k=>k.on)||c).i}paint()};t.append(s)}
  d.append(t);if(c.on&&c.list.length){const q=el('div','chips');c.list.forEach((i,k)=>{const b=el('button',rpt(c,i)?'rp':'',`${k+1}. ${S[i].n}${ok?' ×':''}`);if(ok)b.setAttribute('aria-label','شيل '+S[i].n);b.onclick=()=>ok?assign(i,-1):show(i);q.append(b)});q.append(ab('dir','الاتجاهات',()=>{free=true;stops=[...c.list];if(hq&&!kind)stops.push('hq');preview()},'pri'));d.append(q)}
  if(ok&&c.i===act&&c.on&&left.length){const q=el('div','chips add');left.forEach(i=>{const b=el('button','','+ '+S[i].n);b.onclick=()=>assign(i,c.i);q.append(b)});d.append(q)}out.push(d)}
 if(ok){const d=el('details');d.open=paint.open;d.ontoggle=()=>paint.open=d.open;d.append(el('summary','','حالة الطلاب'));S.forEach((s,i)=>{const r=el('div','stu'),l=el('label','',s.n),q=el('select');q.id='st'+i;l.htmlFor=q.id;q.append(...ST.map((t,k)=>new Option(t,k)));q.value=stt[i];q.onchange=()=>{stt[i]=+q.value;if(stt[i])C.forEach(c=>c.list=c.list.filter(x=>x!==i));paint()};r.append(l,q);d.append(r)});out.push(d);
  if(busy.length){const f=el('div','row foot');f.append(ab('wa','للقروب',()=>send(msg),'pri'),ab('add','انسخ',()=>copy(msg)),ab('x','فضّها',()=>{C.forEach(c=>c.list=[]);store();paint()}));out.push(f)}}
 B.replaceChildren(...out);$('#sheet').scrollTop=y;pinsUp();setSheet();
 if(map&&map.getSource('cars'))map.getSource('cars').setData({type:'FeatureCollection',features:busy.filter(c=>c.list.length>1).map(c=>({type:'Feature',properties:{c:c.c},geometry:{type:'LineString',coordinates:c.list.map(i=>[S[i].lng,S[i].lat])}}))});
 // الرسالة تتجهز أول بأول، عشان النسخ يشتغل على طول
 if(ok&&busy.length){const run=++planRun,txt=text();planPart().then(p=>{if(run!==planRun)return;seen={[wid()]:p.ts};ls.set('seen',seen);msg=`${txt}\n\n🧭 الملاحة:\n${URL0}#d=${leadPart()}~${p.s}`})}}
function text(){const n=D.s.map((s,i)=>stt[i]===1?s.n+' يجي بنفسه':'').filter(Boolean),o=D.s.map((s,i)=>stt[i]===2?s.n+' عن بعد':'').filter(Boolean);
 return[`*توزيع ${trip?(kind?'ترجيع الطلعة':'مرور الطلعة'):kind?'الترجيع':'المرور'}*🛵🛵`,...C.filter(c=>c.on&&c.list.length).map(c=>`*${c.n}*\n`+c.list.map(i=>D.s[i].n).join('\n')),[...n,...o].join('\n')].filter(Boolean).join('\n\n')}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('انتسخت الرسالة. الصقها بالواتساب.')}catch(e){const a=el('textarea');a.value=t;document.body.append(a);a.select();const k=document.execCommand('copy');a.remove();toast(k?'انتسخت الرسالة.':'ما قدرت أنسخ من هالمتصفح.')}}
async function send(t){if(!navigator.share)return copy(t);try{await navigator.share({text:t})}catch(e){if(e.name!=='AbortError')copy(t)}}
function planPins(){D.s.forEach((x,i)=>{const c=carOf(i),k=c?c.list.indexOf(i):-1;if(!c&&stt[i]===4)return;const e=el('div','pin'+(c?' n':''));e.innerHTML=PIN(c?c.c:stt[i]?'#8a929b':'#d8392b')+(c?`<text x="14" y="18.500" text-anchor="middle" font-size="14" font-weight="800" fill="#14202c" font-family="Almarai">${k+1}</text>`:'<circle cx="14" cy="13.500" r="4.500" fill="#fff"/>')+'</svg>';e.append(el('span','',x.n));
 e.onclick=ev=>{ev.stopPropagation();if(!can())return show(i);c&&c.i===act?assign(i,-1):assign(i,act)};pins.push(new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat([x.lng,x.lat]).addTo(map))})}
