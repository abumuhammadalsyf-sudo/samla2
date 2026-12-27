'use strict';
// التوزيع: نفس خيارات غرفة المرور. المدير يعيّن مشرف الأسبوع، وهو (أو المدير) يوزع ويعتمد، وصفحات المشرفين تتحدث من نفسها
const MAX=4,ST=['يحتاج سيارة','يجي بنفسه','عن بعد','غايب','خارج التوزيع'],WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'];
let dist=ls.get('dist')||{},ld=ls.get('lead'),seen=ls.get('seen')||{},C=[],stt=[],day='',kind=0,trip=0,act=0;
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
async function takeLead(a){if(!a)return false;const[w,i,ts,sig]=a.split('.');if((ld&&+ts<=ld.ts)||!await good('m',`lead.${w}.${i}.${ts}`,sig))return false;ld={w,i:+i,ts:+ts,sig};ls.set('lead',ld);if(w===wid()&&+i===mineI())toast('أنت مشرف هالأسبوع. اضغط «وزّع».',6000);return true}
async function takePlan(b){const[w,ts,e,r,sig]=(b||'').split('.'),n=D.s.length;if(!sig||+ts<=(seen.w===w?seen.ts:0))return false;if(r!=='m'&&!(ld&&ld.w===w&&ld.i===+r))return false;if(!await good(r,`plan.${w}.${ts}.${e}`,sig))return false;
 for(const k of Object.keys(dist))if(k.slice(0,10)>=w)delete dist[k];
 for(const x of e.split('_').filter(Boolean)){const[h,st,...cs]=x.split('-'),d=new Date(w+'T12:00');d.setDate(d.getDate()+ +h[0]);dist[iso(d)+'/'+h[1]]={t:+h[2],off:[...h.slice(3)].map(Number),st,cars:Object.fromEntries(cs.map(c=>[+c[0],[...c.slice(1)].map(q=>q.charCodeAt(0)-97).filter(q=>q>=0&&q<n)]))}}
 seen={w,ts:+ts,r};ls.set('seen',seen);mark(false);keep();return true}

// ---------- الاعتماد: خانة وحدة مشفّرة في GitHub. يكتبها المدير ومشرف الأسبوع، والباقين يقرون ----------
// مفتاح الكتابة يوصل للمشرفين بموافقة المدير، مشفّر لكل واحد بمفتاحه. والتوزيع ما ينقبل إلا بتوقيع المدير أو مشرف الأسبوع
const ISS='https://api.github.com/repos/abumuhammadalsyf-sudo/samla2/issues/1';let tok=ls.get('tok'),dirty=ls.get('dirty'),busyS=false,newer=0,lastPull=0;
const mark=v=>{dirty=v;ls.set('dirty',v||null)},skey=()=>crypto.subtle.importKey('raw',b64(D.sync),'AES-GCM',false,['encrypt','decrypt']);
async function gh(o={},t=tok,u=ISS){const r=await fetch(u,{cache:'no-store',...o,headers:{Accept:'application/vnd.github+json',...(t?{Authorization:'Bearer '+t}:{})}});if(!r.ok)throw Object.assign(Error('gh'),{code:r.status});return r.status===204?null:r.json()}
async function pull(t){const m=((await gh({},t)).body||'').match(/^\{.*\}/),o=m?JSON.parse(m[0]):{};return o.data?JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},await skey(),b64(o.data)))):{}}
async function box(peer){const J=k=>({kty:'EC',crv:'P-256',x:k.x,y:k.y}),me1=pubOf(myR()),A={name:'ECDH',namedCurve:'P-256'},prv=await crypto.subtle.importKey('jwk',{...J(me1),d:D.sk},A,false,['deriveKey']),pub=await crypto.subtle.importKey('jwk',J(peer),A,false,[]);return crypto.subtle.deriveKey({name:'ECDH',public:pub},prv,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const raw=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
// SHARE: بموافقة المدير (كرت قرار 2026-12-28) يوصل المفتاح لكل المشرفين، عشان ترسل حالة الركوب لحالها. كل نسخة مشفّرة لصاحبها
const SHARE=true,seal=async(t,i)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return{i,iv:raw(iv),data:raw(await crypto.subtle.encrypt({name:'AES-GCM',iv},await box(D.pub.v[i]),new TextEncoder().encode(t)))}};
async function forLead(t){const i=leadI();return{lead:leadPart(),k:i<0?null:await seal(t,i),ks:SHARE?await Promise.all(D.v.map((_,i)=>seal(t,i))):null}}
async function myKey(k,ks){if(D.boss)return;let t=null;k=k&&can()&&k.i===mineI()?k:SHARE&&ks&&ks[mineI()];if(k)try{t=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(k.iv)},await box(D.pub.m),b64(k.data)))}catch(e){}if(t!==tok){tok=t;ls.set('tok',t);if(V==='plan')paint()}}
async function put(ch,t=tok){const n={...await pull(t),...ch},iv=crypto.getRandomValues(new Uint8Array(12));
 await gh({method:'PATCH',body:JSON.stringify({body:JSON.stringify({iv:raw(iv),data:raw(await crypto.subtle.encrypt({name:'AES-GCM',iv},await skey(),new TextEncoder().encode(JSON.stringify(n))))})})},t)}
async function syncUp(){if(!D||busyS||document.hidden||Date.now()-lastPull<20000)return;lastPull=Date.now();try{let o;try{o=await pull(tok)}catch(e){if(!tok||e.code!==401)throw e;o=await pull(null)}if(o.tt&&o.tt!==tt){tt=o.tt;ls.set('tt',tt);trafUp()}const a=await takeLead(o.lead);await myKey(o.k,o.ks);if(SHARE&&D.boss&&tok&&!o.ks)await put(await forLead(tok));pushR();pullR();const b=dirty!==true&&await takePlan(o.plan);if(a||b)fresh(b)}catch(e){}}
function fresh(p){planUp();if(N){if(p)toast('تحدّث التوزيع. بتلقاه بعد ما تخلص الرحلة.');return}if(p){day='';if(!(free&&stops.length))choose()}if(V==='home')home();else if(V==='plan')planView();if(p)toast(`وصل التوزيع، اعتمده ${who(seen.r)}.`)}
setInterval(syncUp,240000);document.addEventListener('visibilitychange',syncUp);addEventListener('online',syncUp);
const who=r=>r==='m'?'المدير':D.v[+r].n,why=e=>[401,403,404].includes(e.code)?!D.boss?'ما انحفظ. بلّغ المدير يجدد مفتاح الاعتماد.':'المفتاح ما له صلاحية. تأكد إنك اخترت المستودع samla2 وأنت تطلّعه.':'ما انحفظ. تأكد من النت وجرّب مرة ثانية.';
async function approve(){if(!tok){if(D.boss)$('#av').onclick();else{lastPull=0;await syncUp();if(!tok)toast('المدير ما فعّل مفتاح الاعتماد للحين.',6000)}return}busyS=true;paint();try{const r=((await pull(tok)).plan||'').split('.');
  if(r[0]===wid()&&+r[1]>(seen.w===r[0]?seen.ts:0)&&newer!==+r[1]){newer=+r[1];toast(`فيه توزيع أحدث اعتمده ${who(r[3])}. اضغط «اعتماد» مرة ثانية إذا تبي توزيعك يحل مكانه.`,8000)}
  else{const p=await planPart();await put({plan:p.s,...(D.boss?await forLead(tok):{})});seen={w:wid(),ts:p.ts,r:myR()};ls.set('seen',seen);mark(false);toast('تم الاعتماد، وكل مشرف بيطلع له توزيعه.')}}catch(e){toast(why(e),7000)}busyS=false;paint()}
// مفتاح الزحمة للقراءة بس، ويوصل للمشرفين مشفّر مع التوزيع
$('#ttb').onclick=async()=>{const k=$('#ttk').value.trim(),b=$('#ttb'),old=tt;if(!/^[\w-]{20,}$/.test(k))return toast('هذا مو مفتاح TomTom. انسخه كامل.');if(!tok){ls.set('ttk',k);return toast('حفظت مفتاح الزحمة. الحين الصق «مفتاح الاعتماد» فوق، وتشتغل الزحمة من نفسها.',8000)}b.disabled=true;try{tt=k;await askTT([[46.68,24.59],[46.69,24.60]],null,false)}catch(e){tt=old;b.disabled=false;return toast(e.code===403||e.code===401?'المفتاح ما اشتغل. تأكد إنك نسخته كامل.':'خدمة الزحمة ما ردت. جرّب بعد شوي.',7000)}
 try{await put({tt:k});ls.set('tt',k);ls.set('ttk',null);$('#ttk').value='';trafUp();$('#shut').onclick();toast('اشتغلت الزحمة عندك وعند كل المشرفين.')}catch(e){tt=old;toast(why(e),7000)}b.disabled=false;syUi()};
function syUi(){$('#tts').textContent=tt?'شغالة. الصق مفتاح جديد إذا بتغيّره.':'مجاني وبدون بطاقة، مرة وحدة بس.';$('#sys').textContent=tok?'مفعّل على هالجوال.':'مرة وحدة بس. يوصل مشفّر للمشرفين، عشان يعتمد مشرف الأسبوع وتوصله حالة الركوب.';for(const q of['#mk','#tkl','#tok','#tkp','#tks'])$(q).hidden=!!tok}
$('#tks').onclick=async()=>{const t=$('#tok').value.trim(),b=$('#tks');if(!/^(github_pat_|ghp_)\w{20,}$/.test(t))return toast('هذا مو المفتاح، لازم يبدأ بـ github_pat_');b.disabled=true;try{await put(await forLead(t),t);tok=t;ls.set('tok',t);$('#tok').value='';$('#shut').onclick();toast('اشتغل الاعتماد.')}catch(e){toast(why(e),8000)}b.disabled=false;syUi();if(V==='plan')paint();const w=ls.get('ttk');if(tok&&w){$('#ttk').value=w;$('#ttb').onclick()}};
// زر اللصق: يعرف نوع المفتاح ويحطه في خانته
$('#tkp').onclick=$('#ttp').onclick=async()=>{let t='';try{t=(await navigator.clipboard.readText()).trim()}catch(e){return toast('ما قدرت ألصقه. اضغط الخانة مرتين واختر «لصق».',7000)}if(!t)return toast('ما فيه شي منسوخ. انسخ المفتاح أول.');const g=/^(github_pat_|ghp_)/.test(t);if(g&&tok)return toast('مفتاح الاعتماد مفعّل عندك. انسخ مفتاح TomTom.',6000);$(g?'#tok':'#ttk').value=t;$(g?'#tks':'#ttb').onclick()};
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
function store(){if(!can())return;const was=JSON.stringify(dist[slot()]);dist[slot()]={t:trip,off:C.filter(c=>!c.on).map(c=>c.i),st:stt.join(''),cars:Object.fromEntries(C.filter(c=>c.list.length).map(c=>[c.i,[...c.list]]))};if(JSON.stringify(dist[slot()])!==was)mark(true);keep();planUp()}
function wholeWeek(){const on=C.map(c=>c.on),ds=week().filter(d=>d.id>=today());for(const d of ds){load(d.id,0);C.forEach((c,i)=>{c.on=on[i];c.list=[]});auto();store()}load(ds[0].id,0);paint();toast('توزع الأسبوع كامل. راجع كل يوم من الأزرار.')}

// ---------- الواجهة ----------
function planView(){V='plan';P=null;lines([]);const t=today(),ds=week();if(!day||!ds.some(d=>d.id===day)){const d=ds.find(d=>d.id>=t&&has(dist[d.id+'/0']))||ds.find(d=>d.id>=t)||ds[0];load(d.id,0)}else load(day,kind);
 frame();$('#sheet').classList.add('big');paint();$('#sheet').scrollTop=0;setSheet();requestAnimationFrame(()=>fitAll(D.s.map(x=>[x.lng,x.lat])))}
const seg=(o,v,f,label)=>{const d=el('div','seg');d.setAttribute('role','group');d.setAttribute('aria-label',label);o.forEach((t,i)=>{const b=el('button',i===v?'on':'',t);b.setAttribute('aria-pressed',i===v);b.onclick=()=>f(i);d.append(b)});return d};
function paint(){if(V!=='plan')return;const ok=can(),B=$('#body'),S=D.s;if(ok&&(has(dist[slot()])||C.some(c=>c.list.length)))store();
 const y=$('#sheet').scrollTop,on=C.filter(c=>c.on),busy=on.filter(c=>c.list.length),left=S.map((_,i)=>i).filter(i=>stt[i]===0&&!carOf(i)),nm=l=>l.map(i=>S[i].n).join('، '),w=[];
 const rep=on.flatMap(c=>c.list.filter(i=>rpt(c,i))),over=on.filter(c=>c.list.length>MAX),split=bros().some(b=>{const q=b.map(carOf);return q.every(Boolean)&&new Set(q).size>1});
 if(busy.length){if(left.length)w.push(nm(left)+': بدون سيارة.');if(over.length)w.push(over.map(c=>c.n).join('، ')+': فوق 4 طلاب.');if(rep.length)w.push(nm(rep)+': نفس مشرف آخر توزيع.');if(split)w.push('الإخوان مو مع بعض.')}
 const li=leadI(),note=!ok?(busy.length?'':li>=0?`${D.v[li].n} ما اعتمد التوزيع للحين.`:'ما فيه توزيع معتمد لهالأسبوع للحين.'):!busy.length?'حدد المشرفين المتاحين ثم «وزّع تلقائي»، أو اختر سيارة واضغط على البيوت.':w.length?w.join(' '):'التوزيع سليم.';
 const h=head('توزيع المرور',(li>=0?'مشرف الأسبوع: '+D.v[li].n:D.boss?'ما عيّنت مشرف هالأسبوع':'')+(ok&&dirty?'، مسودة ما اعتمدت':seen.w===wid()?`، معتمد من ${who(seen.r)}`:'')||' ',()=>home()),out=[h];
 if(D.boss){const s=el('select');s.setAttribute('aria-label','مشرف الأسبوع');s.append(new Option('اختر مشرف الأسبوع',''),...D.v.map((v,i)=>new Option(v.n,i)));s.value=li>=0?li:'';s.onchange=async()=>{if(s.value==='')return paint();const i=+s.value,w=wid(),ts=Date.now();ld={w,i,ts,sig:await sign(`lead.${w}.${i}.${ts}`)};ls.set('lead',ld);paint();if(!tok)return $('#av').onclick();try{const p=!dirty&&seen.w===w&&seen.r!=='m'?await planPart():null;await put({...await forLead(tok),...(p?{plan:p.s}:{})});if(p){seen={w,ts:p.ts,r:'m'};ls.set('seen',seen)}toast(`تعيّن ${D.v[i].n}، وبيطلع عنده «وزّع».`)}catch(e){toast(why(e),7000)}};
  const r=el('div','lead');r.append(s);out.push(r)}
 const ds=el('div','days');week().forEach(d=>{const b=el('button',(d.id===day?'on ':'')+(has(dist[d.id+'/0'])?'has':''));b.append(el('span','',d.n),el('b','',d.num));b.setAttribute('aria-pressed',d.id===day);b.onclick=()=>{load(d.id,0);paint()};ds.append(b)});out.push(ds);
 out.push(seg(['المرور','الترجيع'],kind,k=>{load(day,k);paint()},'مرور أو ترجيع'));
 if(ok)out.push(seg(['حلقة','طلعة'],trip,t=>{trip=t;S.forEach((s,i)=>{if(s.f===1&&(stt[i]===0||stt[i]===4))stt[i]=t?0:4;if(s.f===2&&stt[i]<2)stt[i]=t?0:1});C.forEach(c=>c.list=c.list.filter(i=>!stt[i]));paint()},'حلقة أو طلعة'),row(ab('play','وزّع تلقائي',()=>{auto();paint();$('#sheet').scrollTop=0},'pri'),ab('route','الأسبوع كامل',wholeWeek)));
 if(note){const p=el('p',busy.length&&w.length?'bad':'',note);p.setAttribute('role','status');out.push(p)}
 for(const c of C){if(!ok&&!c.list.length)continue;const d=el('div','sup'+(c.on?'':' off')+(ok&&c.i===act&&c.on?' act':''));d.style.setProperty('--c',c.c);const n=el('button','nm');n.append(el('i'),el('span','',c.n),el('small','',c.on&&c.list.length?`${c.list.length===1?'طالب':c.list.length===2?'طالبين':c.list.length+' طلاب'}، ${order(c.list).km.toFixed(1)} كم`:c.res?'احتياط':''));n.onclick=()=>{act=c.i;if(ok)c.on=true;paint()};const t=el('div','t');t.append(n);
  if(ok){const s=el('button','sw',c.on?'متاح':'غايب');s.setAttribute('role','switch');s.setAttribute('aria-checked',c.on);s.setAttribute('aria-label',c.n+' متاح');s.onclick=()=>{c.on=!c.on;if(!c.on){c.list=[];if(act===c.i)act=(C.find(k=>k.on)||c).i}paint()};t.append(s)}
  d.append(t);if(c.on&&c.list.length){const q=el('div','chips');c.list.forEach((i,k)=>{const b=el('button',rpt(c,i)?'rp':'',`${k+1}. ${S[i].n}${ok?' ×':''}`);if(ok)b.setAttribute('aria-label','شيل '+S[i].n);b.onclick=()=>ok?assign(i,-1):show(i);q.append(b)});q.append(ab('dir','الاتجاهات',()=>{free=true;tripK=day===today()?kind:null;stops=[...c.list];if(hq&&!kind)stops.push('hq');preview()},'pri'));d.append(q)}
  if(ok&&c.i===act&&c.on&&left.length){const q=el('div','chips add');left.forEach(i=>{const b=el('button','','+ '+S[i].n);b.onclick=()=>assign(i,c.i);q.append(b)});d.append(q)}out.push(d)}
 if(ok){const d=el('details');d.open=paint.open;d.ontoggle=()=>paint.open=d.open;d.append(el('summary','','حالة الطلاب'));S.forEach((s,i)=>{const r=el('div','stu'),l=el('label','',s.n),q=el('select');q.id='st'+i;l.htmlFor=q.id;q.append(...ST.map((t,k)=>new Option(t,k)));q.value=stt[i];q.onchange=()=>{stt[i]=+q.value;if(stt[i])C.forEach(c=>c.list=c.list.filter(x=>x!==i));paint()};r.append(l,q);d.append(r)});out.push(d);
  if(busy.length||dirty){const f=el('div','row foot'),x=ab('ok',busyS?'لحظة...':dirty?'اعتماد':'معتمد',approve,'pri');x.disabled=!dirty||busyS;f.append(x);if(busy.length)f.append(ab('add','انسخ',()=>copy(text())),ab('x','فضّها',()=>{C.forEach(c=>c.list=[]);store();paint()}));out.push(f)}}
 B.replaceChildren(...out);$('#sheet').scrollTop=y;pinsUp();setSheet();
 if(map&&map.getSource('cars'))map.getSource('cars').setData({type:'FeatureCollection',features:busy.filter(c=>c.list.length>1).map(c=>({type:'Feature',properties:{c:c.c},geometry:{type:'LineString',coordinates:c.list.map(i=>[S[i].lng,S[i].lat])}}))});
}
function text(){const n=D.s.map((s,i)=>stt[i]===1?s.n+' يجي بنفسه':'').filter(Boolean),o=D.s.map((s,i)=>stt[i]===2?s.n+' عن بعد':'').filter(Boolean);
 return[`*توزيع ${trip?(kind?'ترجيع الطلعة':'مرور الطلعة'):kind?'الترجيع':'المرور'}*🛵🛵`,...C.filter(c=>c.on&&c.list.length).map(c=>`*${c.n}*\n`+c.list.map(i=>D.s[i].n).join('\n')),[...n,...o].join('\n')].filter(Boolean).join('\n\n')}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('انتسخت الرسالة. الصقها بالواتساب.')}catch(e){const a=el('textarea');a.value=t;document.body.append(a);a.select();const k=document.execCommand('copy');a.remove();toast(k?'انتسخت الرسالة.':'ما قدرت أنسخ من هالمتصفح.')}}
function planPins(){D.s.forEach((x,i)=>{const c=carOf(i),k=c?c.list.indexOf(i):-1;if(!c&&stt[i]===4)return;const e=el('div','pin'+(c?' n':''));e.innerHTML=PIN(c?c.c:stt[i]?'#8a929b':'#d8392b')+(c?`<text x="14" y="18.500" text-anchor="middle" font-size="14" font-weight="800" fill="#14202c" font-family="Almarai">${k+1}</text>`:'<circle cx="14" cy="13.500" r="4.500" fill="#fff"/>')+'</svg>';tag(e,x);
 e.onclick=ev=>{ev.stopPropagation();if(!can())return show(i);c&&c.i===act?assign(i,-1):assign(i,act)};pins.push(new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat([x.lng,x.lat]).addTo(map))});labels()}

// ---------- الركوب: كل مشرف يسجل من ركب ومن ما ركب، ويوصل مشرف الأسبوع والمدير ----------
// rd: اللي سجلته أنا. rs: اللي وصل من الباقين. كل مشرف له تعليق واحد مشفّر وموقّع لكل مشوار
let tripK=null,rideK=null,rd=ls.get('rd')||{},rc=ls.get('rc')||{},rq=ls.get('rq')||{},rs={},busyR=false,lastR=0,first=true;
const meI=()=>D.v.findIndex(v=>v.n===me),keepR=()=>{ls.set('rd',rd);ls.set('rc',rc);ls.set('rq',rq)};
function tripSlot(){const p=!free&&plans[sel];if(p)return p[0]===today()?p[0]+'/'+p[1]:'';return today()+'/'+(tripK||0)}
// go: بدأ المشوار. end: خلص. وباقي المفاتيح أرقام الطلاب
const went=sl=>!!(rd[sl]&&rd[sl].go&&rd[sl].go[0]),mark1=(sl,k,v)=>rec(sl,k,v),inPlan=sl=>{const p=dist[sl],l=p&&p.cars[meI()];return!!l&&stops.some(x=>l.includes(x))};
function rec(sl,i,ok){for(const k of Object.keys(rd))if(k.slice(0,10)<today()){delete rd[k];delete rq[k]}(rd[sl]=rd[sl]||{})[i]=[+ok,Date.now()];rq[sl]=1;keepR();pushR()}
async function pushR(){if(busyR||!tok||!D)return;busyR=true;try{for(const sl of Object.keys(rq)){if(!rd[sl]){delete rq[sl];continue}const s=JSON.stringify(rd[sl]),r=meI(),ts=Date.now(),t=`${sl}.${r}.${ts}.${s}`,iv=crypto.getRandomValues(new Uint8Array(12)),data=raw(await crypto.subtle.encrypt({name:'AES-GCM',iv},await skey(),new TextEncoder().encode(JSON.stringify({t,by:myR(),sig:await sign('ride.'+t)})))),o={body:JSON.stringify({body:JSON.stringify({iv:raw(iv),data})})};let id=rc[sl];
   if(id)try{await gh({method:'PATCH',...o},tok,ISS.replace(/1$/,'comments/'+id))}catch(e){if(e.code!==404)throw e;id=0}if(!id)rc[sl]=(await gh({method:'POST',...o},tok,ISS+'/comments')).id;if(JSON.stringify(rd[sl])===s)delete rq[sl]}
  for(const k of Object.keys(rc))if(k.slice(0,10)<today()){await gh({method:'DELETE'},tok,ISS.replace(/1$/,'comments/'+rc[k])).catch(e=>{if(e.code!==404)throw e});delete rc[k]}}catch(e){}busyR=false;keepR();if(V==='ride')rideView(rideK)}
async function pullR(){if(!D||!can()||!tok||document.hidden||Date.now()-lastR<15000)return;lastR=Date.now();try{const d=new Date();d.setHours(0,0,0,0);const l=await gh({},tok,ISS+'/comments?per_page=100&since='+d.toISOString().slice(0,19)+'Z'),k=await skey(),news=[];let ch=false;
  for(const c of l)try{const o=JSON.parse(c.body),x=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(o.iv)},k,b64(o.data)))),[,sl,r,ts,s]=x.t.match(/^(\d{4}-\d\d-\d\d\/[01])\.(-?\d+)\.(\d+)\.(.*)$/);if(sl.slice(0,10)!==today()||+r===meI()||(x.by!=='m'&&x.by!==r))continue;const a=(rs[sl]=rs[sl]||{}),old=a[r];if(old&&old.ts>=+ts)continue;if(!await good(x.by,'ride.'+x.t,x.sig))continue;
   const st=JSON.parse(s),nw=q=>st[q]&&st[q][0]&&!(old&&old.s[q]&&old.s[q][0]),kn=sl.slice(-1)==='1'?'الترجيع':'المرور',wn=+r<0?'المدير':D.v[+r].n;if(nw('go'))news.push(`${wn} بدأ ${kn}`);if(nw('end'))news.push(`${wn} خلص ${kn}`);for(const i of Object.keys(st))if(D.s[i]&&(!old||!old.s[i]||old.s[i][0]!==st[i][0]))news.push(`${D.s[i].n} ${word(st[i][0],+sl.slice(-1))}`);a[r]={ts:+ts,s:st};ch=true}catch(e){}
  if(ch){if(!first&&news.length&&!N)toast(news.join('، '),6000);if(V==='ride')rideView(rideK)}first=false}catch(e){}}
setInterval(()=>{if(!D)return;pushR();pullR()},30000);
const word=(ok,k)=>k?(ok?'نزل':'ما نزل'):ok?'ركب':'ما ركب',hm=t=>new Date(t).toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit'});
// كل سيارة وطلابها وحالاتهم: التوزيع المعتمد، ومعه أي طالب انسجل برا توزيعه
function rideOf(k){const sl=today()+'/'+k,all={...(rs[sl]||{})},m=meI(),by={},cars={},run={};if(rd[sl])all[m]={s:rd[sl]};for(const r in all)for(const i in all[r].s){if(!D.s[i]){if(all[r].s[i][0])(run[r]=run[r]||{})[i]=all[r].s[i][1];continue}const[ok,ts]=all[r].s[i];if(!by[i]||by[i].ts<ts)by[i]={ok,ts,r:+r}}
 const p=dist[sl];if(p)for(const c in p.cars)if(p.cars[c].length)cars[c]=[...p.cars[c]];for(const i in by)if(!Object.values(cars).some(l=>l.includes(+i)))(cars[by[i].r]=cars[by[i].r]||[]).push(+i);
 for(const r in run)if(!cars[r])cars[r]=[];return{sl,by,run,cars:Object.entries(cars).map(([c,l])=>[+c,l]).filter(([c])=>can()||c===m)}}
const runT=(g,k)=>g&&g.end?`خلص ${hm(g.end)}`:g&&g.go?`بدأ ${hm(g.go)}`:'ما بدأ';
function rideText({by,cars,run},k){return[`*${k?'كشف الترجيع':'كشف الركوب'}* ${DAYS[new Date().getDay()]}`,...cars.map(([c,l])=>{const g=f=>l.filter(f).map(i=>D.s[i].n).join('، '),a=g(i=>by[i]&&by[i].ok),b=g(i=>by[i]&&!by[i].ok),n=g(i=>!by[i]);return`*${c<0?'المدير':D.v[c].n}* (${runT(run[c],k)})`+(a?`\n${k?'نزلوا':'ركبوا'}: ${a}`:'')+(b?`\n${k?'ما نزلوا':'ما ركبوا'}: ${b}`:'')+(n?`\nما تسجلوا للحين: ${n}`:'')})].join('\n\n')}
function rideView(k){if(k==null){const h=x=>Object.keys(rideOf(x).by).length;k=rideK!=null&&V==='ride'?rideK:h(1)?1:0}const same=V==='ride',y=$('#sheet').scrollTop;rideK=k;V='ride';if(!same){frame();lines([])}const x=rideOf(k),{by,cars,run}=x,off1=cars.filter(([c])=>!run[c]).length,ids=cars.flatMap(c=>c[1]),yes=ids.filter(i=>by[i]&&by[i].ok).length,no=ids.filter(i=>by[i]&&!by[i].ok).length,B=$('#body'),wait=rq[x.sl],li=leadI(),lead=li>=0?D.v[li].n:'مشرف الأسبوع';
 const out=[head(can()?(k?'من نزل؟':'من ركب؟'):'كشف سيارتي',ids.length?`${k?'نزل':'ركب'} ${yes} من ${ids.length}${no?`، و${no} ${k?'ما نزلوا':'ما ركبوا'}`:''}.`:'ما فيه توزيع معتمد لليوم.'),seg(['المرور','الترجيع'],k,q=>rideView(q),'مرور أو ترجيع')];
 if(can()&&cars.length)out.push(el('p',off1?'slow':'',off1?`ما بدأوا للحين: ${cars.filter(([c])=>!run[c]).map(([c])=>c<0?'المدير':D.v[c].n).join('، ')}.`:'كل المشرفين بدأوا.'));
 if(!can()&&rd[x.sl])out.push(el('p',wait?'slow':'',wait?(tok?'أرسله الحين...':`ما وصل ${lead} للحين. أرسله له بالواتساب.`):`وصل ${lead}.`));
 for(const[c,l]of cars){const d=el('div','sup'),t=el('div','t'),n=el('div','nm');d.style.setProperty('--c',c<0?'#8a929b':D.v[c].c);n.style.cssText='display:flex;align-items:center;gap:8px;font-weight:700;min-height:46px';n.append(el('i'),el('span','',c<0?'المدير':D.v[c].n),el('small','',`${l.filter(i=>by[i]&&by[i].ok).length} من ${l.length}`));t.append(n);{const g=run[c],mk=c===meI()&&dist[x.sl]&&!(g&&g.end),b=el(mk?'button':'b','run '+(g?'yes':''),mk&&!g?(k?'ابدأ الترجيع':'ابدأ المرور'):runT(g,k));if(mk)b.onclick=()=>{mark1(x.sl,'go',!g);rideView(k)};t.append(b)}d.append(t);
  for(const i of l){const b=by[i],q=el('div','st rl');q.append(el('span','',D.s[i].n));const s=b?word(b.ok,k)+' '+hm(b.ts):'لسا',mineR=rd[x.sl]&&rd[x.sl][i]&&b.r===meI();if(mineR){const e=el('button',b.ok?'yes':'not',s);e.setAttribute('aria-label',`${D.s[i].n}: ${s}. اضغط لتغييرها`);e.onclick=()=>{rec(x.sl,i,!b.ok);rideView(k)};q.append(e)}else q.append(el('b',b?(b.ok?'yes':'not'):'',s));d.append(q)}out.push(d)}
 if(rd[x.sl])out.push(el('p','','إذا غلطت في طالب، اضغط على حالته وتتغير.'));
 if(Object.keys(by).length)out.push(row(lk('wa','أرسل الكشف بالواتساب','https://wa.me/?text='+encodeURIComponent(rideText(x,k))),ab('add','انسخ',()=>copy(rideText(x,k)))));
 B.replaceChildren(...out);$('#sheet').scrollTop=same?y:0;if(!same){pinsUp();lastR=0;pullR()}setSheet()}
