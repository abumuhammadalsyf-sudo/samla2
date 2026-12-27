'use strict';
// صفحة الطالب. ما فيها إلا بيانات صاحب الرمز: مين يمره، ووين سيارته وقت المشوار
const $=q=>document.querySelector(q),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const ls={get(k){try{return JSON.parse(localStorage.getItem('stu-'+k))}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem('stu-'+k):localStorage.setItem('stu-'+k,JSON.stringify(v))}catch(e){}}};
const NT='https://ntfy.sh/',ISS='https://api.github.com/repos/abumuhammadalsyf-sudo/samla2/issues/1';
let D=null,map=null,car=null,plan=ls.get('plan'),run=ls.get('run'),loc=null,es=null,ls2=null,toastT,anim=0,moved=false,lastPlan=0;
const toast=(m,ms=5000)=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms)};
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),raw=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un=s=>b64(s.replace(/-/g,'+').replace(/_/g,'/')),te=x=>new TextEncoder().encode(x),td=x=>new TextDecoder().decode(x);
const aes=(k,u)=>crypto.subtle.importKey('raw',b64(k),'AES-GCM',false,u);
const pack=async(k,o)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return raw(iv)+'.'+raw(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aes(k,['encrypt']),te(JSON.stringify(o))))};
const unpack=async(k,s)=>{const[a,b]=s.split('.');return JSON.parse(td(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(a)},await aes(k,['decrypt']),b64(b))))};
const day=(n=0)=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],mins=s=>{const m=Math.max(1,Math.round(s/60));return m===1?'دقيقة':m===2?'دقيقتين':m<11?m+' دقايق':m+' دقيقة'};

// ---------- الدخول ----------
async function open(code){const f=await(await fetch('stu.enc.json',{cache:'no-cache'})).json(),k=await crypto.subtle.importKey('raw',te(code.toUpperCase().replace(/[^A-Z0-9]/g,'')),'PBKDF2',false,['deriveKey']),key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(f.salt),iterations:f.iter},k,{name:'AES-GCM',length:256},false,['decrypt']);
 for(const x of f.keys)try{return JSON.parse(td(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(x.iv)},key,b64(x.data))))}catch(e){}throw Object.assign(Error('code'),{bad:1})}
$('#lock').onsubmit=async e=>{e.preventDefault();const b=$('#lock button'),c=$('#code').value;b.disabled=true;b.textContent='لحظة...';$('#lockmsg').textContent='';try{D=await open(c);ls.set('code',c);enter()}catch(x){$('#lockmsg').textContent=x.bad?'الرمز غلط. تأكد منه وجرّب مرة ثانية.':'ما قدرت أفتح الصفحة. تأكد من النت.'}b.disabled=false;b.textContent='ادخل'};
const wipe=()=>{for(const k of['code','plan','run','abs','sub'])ls.set(k,null)};
$('#out').onclick=async()=>{try{const s=await(await navigator.serviceWorker.getRegistration('./')).pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}wipe();location.reload()};
function enter(){$('#lock').hidden=true;$('#app').hidden=false;$('#hi').textContent='هلا '+D.n.split(' ')[0];paint();getPlan();listen();mapUp().catch(()=>{});keepSub()}

// ---------- الجدول ----------
async function getPlan(){if(!D||Date.now()-lastPlan<240000)return;lastPlan=Date.now();try{const r=await fetch(ISS,{cache:'no-store',headers:{Accept:'application/vnd.github+json'}});if(!r.ok)return;const m=((await r.json()).body||'').match(/^\{.*\}/),o=m?JSON.parse(m[0]):{};if(o.stu&&o.stu[D.i]){plan=await unpack(D.k,o.stu[D.i]);ls.set('plan',plan)}paint()}catch(e){}}
const today=()=>plan?plan.d.filter(x=>x[0]===day()):[],absent=()=>ls.get('abs')===day();

// ---------- المباشر ----------
function listen(){if(es)es.close();es=new EventSource(NT+D.t+'/sse?since=12h');es.onmessage=async e=>{try{take(await unpack(D.k,JSON.parse(e.data).message))}catch(x){}}}
function take(x){if(x.d!==day()||(run&&x.ts<=run.ts))return;if(x.e==='go')run={...x,s:'go'};else if(run&&run.k===x.k&&x.e!=='off')run={...run,s:x.e,ts:x.ts};else if(x.e==='off'){if(run&&run.k===x.k)run=null}else run={...x,s:x.e};ls.set('run',run);follow();paint()}
const live=()=>run&&run.d===day()&&run.tp&&(run.k?['go','soon','here'].includes(run.s):['go','soon','here'].includes(run.s))&&Date.now()-run.ts<3*36e5;
function follow(){const t=live()?run.tp:null;if(ls2&&ls2.t===t)return;if(ls2)ls2.close();ls2=null;if(!t){loc=null;carUp();return}ls2=new EventSource(NT+t+'/sse');ls2.t=t;ls2.onmessage=async e=>{try{const x=await unpack(run.T,JSON.parse(e.data).message);if(loc&&x.ts<=loc.ts)return;const f=!loc;loc=x;carUp();if(f)fit();paint()}catch(q){}}}

// ---------- الخريطة ----------
const PIN='<svg viewBox="0 0 28 37"><path d="M14 36S27 22 27 13.500a13 13 0 0 0-26 0C1 22 14 36 14 36z" fill="#1a73e8" stroke="#fff" stroke-width="1.500"/><path d="M14 6.200 6.800 12.500h2V19h3.700v-4h3v4h3.700v-6.500h2z" fill="#fff"/></svg>';
const CAR='<svg viewBox="0 0 46 62"><rect x="6" y="3" width="34" height="56" rx="11" fill="#0E2338"/><rect x="8" y="5" width="30" height="52" rx="9" fill="currentColor"/><path d="M12 20q11-7 22 0l-2 8H14z" fill="#13263a"/><path d="M14 46h18l2 6q-11 4-22 0z" fill="#13263a"/><rect x="14" y="30" width="18" height="14" rx="3" fill="#fff" opacity=".35"/><path d="M10 8h7M29 8h7" stroke="#fff8d8" stroke-width="3" stroke-linecap="round"/></svg>';
async function mapUp(){maplibregl.setRTLTextPlugin(new URL('../vendor/mapbox-gl-rtl-text.min.js',location.href).href,true);const style=mapStyle(await(await fetch('https://tiles.openfreemap.org/styles/liberty')).json());map=new maplibregl.Map({container:'map',style,center:D.ll,zoom:15,attributionControl:{compact:true}});map.on('styleimagemissing',e=>e.id==='shield'&&!map.hasImage('shield')&&shield(map));map.on('dragstart',()=>{moved=true});await new Promise(f=>map.on('load',f));setSat(map,true);const h=el('div','home');h.innerHTML=PIN;h.setAttribute('aria-label','بيتي');new maplibregl.Marker({element:h,anchor:'bottom'}).setLngLat(D.ll).addTo(map);new ResizeObserver(()=>map.resize()).observe($('#map'));carUp();fit();setTimeout(()=>{const c=$('.maplibregl-ctrl-attrib');if(c)c.classList.remove('maplibregl-compact-show')},6000)}
function carUp(){$('#fit').hidden=!loc;if(!map)return;if(!loc){if(car)car.remove();car=null;return}if(!car){const e=el('div','car');e.innerHTML=CAR;e.setAttribute('aria-label','سيارة المشرف');car=new maplibregl.Marker({element:e,rotationAlignment:'map',pitchAlignment:'map'}).setLngLat(loc.p).setRotation(loc.h).addTo(map);return}
 const a=car.getLngLat().toArray(),b=loc.p,t0=performance.now(),id=++anim;car.setRotation(loc.h);const go=t=>{if(id!==anim||!car)return;const f=Math.min(1,(t-t0)/3000);car.setLngLat([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);if(f<1)requestAnimationFrame(go);else if(!moved)fit()};requestAnimationFrame(go)}
function fit(){if(!map)return;if(!loc)return map.easeTo({center:D.ll,zoom:15});map.fitBounds(new maplibregl.LngLatBounds(D.ll,D.ll).extend(loc.p),{padding:70,maxZoom:16.5,duration:900})}
$('#fit').onclick=()=>{moved=false;fit()};

// ---------- الشاشة ----------
function paint(){if(!D)return;const st=$('#st'),t=today(),r=run&&run.d===day()?run:null,age=loc?(Date.now()-loc.ts)/1000:0;let h=[''],s='',now=false,old='';const E=x=>el('em','',x);
 if(absent()&&!(r&&live())){h=['معتذر اليوم'];s='انرسل للمشرفين. إذا بتجي، اضغط «رجعت، بحضر».'}
 else if(r&&!r.k&&r.s==='here'){h=['اطلع، '+r.by+' عند الباب'];s='ينتظرك الحين.';now=true}
 else if(r&&live()){const e=loc&&loc.e&&loc.e[D.i]!=null?Math.max(0,loc.e[D.i]-age):null,b=loc&&loc.e?Object.values(loc.e).filter(x=>x<loc.e[D.i]).length:0;
  if(r.k){h=e!=null?['توصل البيت بعد ',E(mins(e))]:[r.by+' بدأ الترجيع'];s='مع '+r.by+'.'}
  else{h=e!=null?[r.by+' يوصلك بعد ',E(mins(e))]:r.s==='soon'?[r.by+' قرّب، خلك جاهز']:[r.by+' بدأ المرور'];s=e==null?'أول ما يتحرك يطلع لك مكانه على الخريطة.':b?`قبلك ${b===1?'طالب واحد':b===2?'طالبين':b+' طلاب'}. جهّز نفسك.`:'أنت الجاي، خلك جاهز.'}
  if(loc&&age>90)old=`آخر تحديث لمكانه قبل ${mins(age)}.`}
 else if(r&&r.s==='in'){h=[r.k?'وصلت البيت':'ركبت مع '+r.by];s=r.k?'الله يحفظك.':'الله يحييك.'}
 else if(r&&r.s==='no'){h=[r.k?'انتهى الترجيع':'انسجل إنك ما ركبت اليوم'];s=r.k?'':'إذا فيه خطأ، كلّم المشرف.'}
 else if(t.length){const x=t.find(x=>!x[1])||t[0];if(x[4]===1){h=['اليوم تجي بنفسك'];s='نشوفك على خير.'}else if(x[4]===2){h=['اليوم عن بعد'];s=''}else{h=[E(x[3]),x[1]?' يرجّعك اليوم':' بيمرك اليوم'];s='أول ما يبدأ المرور تشوف مكانه هنا.'}}
 else{h=['ما فيه مرور لك اليوم'];s=plan?'':'أول ما ينزل التوزيع يطلع لك هنا.'}
 st.replaceChildren(...h);$('#sub').textContent=s;$('#old').textContent=old;$('#old').hidden=!old;$('#card').classList.toggle('now',now);
 const can=t.some(x=>!x[1])||absent();$('#abs').hidden=!can||!!(r&&['in','here'].includes(r.s));$('#abs').textContent=absent()?'رجعت، بحضر':'معتذر اليوم';$('#bell').hidden=on();$('#btn').hidden=$('#abs').hidden&&$('#bell').hidden;
 const nx=plan?plan.d.filter(x=>x[0]>day()||(x[0]===day()&&x[1])):[];$('#days').replaceChildren(...nx.map(x=>{const d=el('div','day');d.append(el('b','',(x[0]===day()?'اليوم':DAYS[new Date(x[0]+'T12:00').getDay()])+(x[2]?'، طلعة':'')),el('span','',x[4]===1?'تجي بنفسك':x[4]===2?'عن بعد':(x[1]?'يرجّعك ':'يمرك ')+x[3]));return d}))}
setInterval(()=>{paint();if(!document.hidden)getPlan()},10000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&D){listen();if(ls2){ls2.close();ls2=null}follow();getPlan();paint()}});

// ---------- الاعتذار والإشعارات: توصل للمشرفين مشفّرة ----------
async function send(o){const r=await fetch(NT+D.inb,{method:'POST',body:JSON.stringify({i:D.i,c:await pack(D.k,{...o,ts:Date.now()})})});if(!r.ok)throw Error('send')}
let sure=0;$('#abs').onclick=async()=>{const b=$('#abs'),v=!absent();if(v&&Date.now()-sure>6000){sure=Date.now();b.textContent='متأكد؟ اضغط مرة ثانية';return}sure=0;b.disabled=true;try{await send({e:'abs',d:day(),v:+v});ls.set('abs',v?day():null);toast(v?'انرسل اعتذارك للمشرفين.':'تمام، بلّغنا المشرفين إنك بتحضر.')}catch(e){toast('ما انرسل. تأكد من النت وجرّب مرة ثانية.')}b.disabled=false;paint()};
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window,ios=/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone,on=()=>canPush&&Notification.permission==='granted'&&!!ls.get('sub');
const VK=()=>new Uint8Array([4,...un(D.vapid.x),...un(D.vapid.y)]),reg=()=>navigator.serviceWorker.register('sw.js',{scope:'./'}).then(async r=>{if(!r.active)await new Promise(f=>{const w=r.installing||r.waiting;if(!w)return f();w.addEventListener('statechange',()=>w.state==='activated'&&f());setTimeout(f,5000)});return r});
async function saveSub(){const r=await reg(),s=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:VK()}),j=s.toJSON();await send({e:'sub',u:j.endpoint,p:j.keys.p256dh,a:j.keys.auth});ls.set('sub',Date.now())}
async function keepSub(){if(on()&&Date.now()-ls.get('sub')>11*36e5)saveSub().catch(()=>{})}
$('#bell').onclick=async()=>{if(!canPush)return toast(ios?'اضغط زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية»، وافتح الصفحة من الأيقونة.':'هالمتصفح ما يدعم الإشعارات.',9000);if(await Notification.requestPermission()!=='granted')return toast('الإشعارات مقفلة. افتحها من إعدادات الجوال.',7000);try{await saveSub();toast('تمام. بيوصلك إشعار إذا بدأ المرور وإذا قرّب المشرف.')}catch(e){toast('ما اشتغلت. تأكد من النت وجرّب.')}paint()};
addEventListener('load',async()=>{const c=ls.get('code');if(c)try{D=await open(c);enter();follow();return}catch(e){if(e.bad){wipe();$('#lockmsg').textContent='رمزك توقف. اطلب رمز جديد من المشرف.'}else $('#lockmsg').textContent='ما قدرت أفتح الصفحة. تأكد من النت.'}$('#lock').hidden=false});
