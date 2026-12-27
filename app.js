'use strict';
// ملاحة أثر. ما فيه أي اسم أو رقم هنا: البيانات في data.enc.json مشفّرة وتنفتح بالرمز.
const $=q=>document.querySelector(q),VALHALLA='https://valhalla1.openstreetmap.de/route',STYLE='https://tiles.openfreemap.org/styles/liberty';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const ls={get(k){try{return JSON.parse(localStorage.getItem('nav-'+k))}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem('nav-'+k):localStorage.setItem('nav-'+k,JSON.stringify(v))}catch(e){}}};
let D=null,map,plans=ls.get('plans')||[],sel=0,me=ls.get('me'),stops=[],free=false,hq=ls.get('hq'),pins=[],here=null,muted=!!ls.get('mute'),toastT;
const toast=(m,ms=4500)=>{const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms)};

// ---------- القفل ----------
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// لكل شخص رمزه: كل رمز يفتح نسخة من مفتاح البيانات، والبيانات نفسها مشفّرة مرة وحدة
const unlock=async(key,x)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(x.iv)},key,b64(x.data)));
async function open(code){const f=await(await fetch('data.enc.json',{cache:'no-cache'})).json(),te=new TextEncoder(),td=new TextDecoder();
 const k=await crypto.subtle.importKey('raw',te.encode(code.toUpperCase().replace(/[^A-Z0-9]/g,'')),'PBKDF2',false,['deriveKey']);
 const kek=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(f.salt),iterations:f.iter},k,{name:'AES-GCM',length:256},false,['decrypt']);
 let o;for(const x of f.keys)try{o=JSON.parse(td.decode(await unlock(kek,x)));break}catch(e){}
 if(!o)throw Object.assign(Error('code'),{name:'OperationError'});
 const d=JSON.parse(td.decode(await unlock(await crypto.subtle.importKey('raw',b64(o.k),'AES-GCM',false,['decrypt']),f)));d.me=o.me;return d}
$('#lock').onsubmit=async e=>{e.preventDefault();const b=$('#lock button'),c=$('#code').value;b.disabled=true;b.textContent='لحظة...';$('#lockmsg').textContent='';
 try{D=await open(c);ls.set('code',c);enter()}catch(x){$('#lockmsg').textContent=x.name==='OperationError'?'الرمز غلط. تأكد منه وجرّب مرة ثانية.':'ما قدرت أحمّل البيانات. تأكد من النت.'}b.disabled=false;b.textContent='ادخل'};

// ---------- الحساب الجغرافي ----------
const R=6371000,rad=Math.PI/180;
const gap=(a,b)=>{const x=(b[0]-a[0])*rad*Math.cos((a[1]+b[1])/2*rad),y=(b[1]-a[1])*rad;return Math.hypot(x,y)*R};
const bear=(a,b)=>(Math.atan2((b[0]-a[0])*Math.cos(a[1]*rad),b[1]-a[1])/rad+360)%360;
function decode(s){const o=[];let i=0,la=0,lo=0;while(i<s.length){for(let k=0;k<2;k++){let r=0,h=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<h;h+=5}while(b>=32);const d=r&1?~(r>>1):r>>1;k?lo+=d:la+=d}o.push([lo/1e6,la/1e6])}return o}
const far=m=>m<950?Math.max(10,Math.round(m/(m<100?10:50))*(m<100?10:50))+' متر':(m/1000).toFixed(m<9950?1:0)+' كم';
const mins=s=>{const m=Math.max(1,Math.round(s/60));return m===1?'دقيقة':m===2?'دقيقتين':m<11?m+' دقايق':m<60?m+' دقيقة':Math.floor(m/60)+' ساعة و'+m%60+' دقيقة'};

// ---------- الطريق ----------
let lastAsk=0;
async function ask(pts,head){const w=lastAsk+1100-Date.now();lastAsk=Date.now()+Math.max(0,w);if(w>0)await new Promise(f=>setTimeout(f,w));
 const q={locations:pts.map((p,i)=>({lon:+p[0].toFixed(6),lat:+p[1].toFixed(6),type:'break',...(i===0&&head!=null?{heading:Math.round(head),heading_tolerance:60}:{})})),costing:'auto',units:'kilometers',directions_options:{language:'en-US'}};
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);
 try{const r=await fetch(VALHALLA+'?json='+encodeURIComponent(JSON.stringify(q)),{signal:ac.signal});if(!r.ok)throw Error('route '+r.status);const j=await r.json();
  return j.trip.legs.map(l=>{const p=decode(l.shape),c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+gap(p[i-1],p[i]));
   return{p,c,len:c[c.length-1],time:l.summary.time,m:l.maneuvers.map(m=>({t:m.type,at:c[Math.min(m.begin_shape_index,c.length-1)],name:(m.street_names||[])[0]||'',out:m.roundabout_exit_count||0}))}})}
 finally{clearTimeout(t)}}
const ORD=['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع'];
function say(m){const on=m.name?' على '+m.name:'';switch(m.t){
 case 9:return'خلك يمين شوي'+on;case 10:return'لف يمين'+on;case 11:return'لف يمين بقوة'+on;case 12:case 13:return'خذ يوتيرن'+on;case 14:return'لف يسار بقوة'+on;case 15:return'لف يسار'+on;case 16:return'خلك يسار شوي'+on;
 case 17:return'ادخل المخرج سيده'+on;case 18:case 20:return'خذ المخرج اللي يمين'+on;case 19:case 21:return'خذ المخرج اللي يسار'+on;case 22:return'خلك سيده'+on;case 23:return'خلك يمين'+on;case 24:return'خلك يسار'+on;
 case 25:case 37:case 38:return'ادخل على الطريق'+(m.name?' '+m.name:'');case 26:return ORD[m.out]?'ادخل الدوار واطلع من المخرج '+ORD[m.out]:'ادخل الدوار';case 27:return'اطلع من الدوار'+on;
 case 4:case 5:case 6:return'توصل'+(m.t===5?'، والبيت على يمينك':m.t===6?'، والبيت على يسارك':'');default:return'كمّل سيده'+on}}
function icon(t){const P=d=>`<svg viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
 const L=d=>P(`<g transform="translate(48 0) scale(-1 1)">${d}</g>`),right='<path d="M14 42V24a6 6 0 0 1 6-6h18"/><path d="M30 9l9 9-9 9"/>',slight='<path d="M16 42V30l16-17"/><path d="M20 11h13v13"/>',sharp='<path d="M14 42V12l18 18"/><path d="M33 17v14H19"/>',ut='<path d="M34 42V18a10 10 0 0 0-20 0v14"/><path d="M6 25l8 8 8-8"/>';
 if([10].includes(t))return P(right);if(t===15)return L(right);if([9,18,20,23,37].includes(t))return P(slight);if([16,19,21,24,38].includes(t))return L(slight);if(t===11)return P(sharp);if(t===14)return L(sharp);if(t===13)return P(ut);if(t===12)return L(ut);
 if(t===26||t===27)return P('<circle cx="24" cy="20" r="9"/><path d="M24 43V29M32 14l8-8M30 5h11v11"/>');if([4,5,6].includes(t))return P('<path d="M24 44s14-14 14-25a14 14 0 0 0-28 0c0 11 14 25 14 25z"/><circle cx="24" cy="19" r="3"/>');return P('<path d="M24 43V7M12 19L24 7l12 12"/>')}

// ---------- الصوت ----------
let voice=null;const pickVoice=()=>{const v=speechSynthesis.getVoices();voice=v.find(x=>/^ar[-_]SA/i.test(x.lang))||v.find(x=>/^ar/i.test(x.lang))||null};
if('speechSynthesis'in window){pickVoice();speechSynthesis.onvoiceschanged=pickVoice}
function speak(t,cut){if(muted||!('speechSynthesis'in window))return;if(cut)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='ar-SA';if(voice)u.voice=voice;u.rate=1;speechSynthesis.speak(u)}

// ---------- الخريطة ----------
async function mapUp(){maplibregl.setRTLTextPlugin(new URL('vendor/mapbox-gl-rtl-text.min.js',location.href).href,true);
 let style;try{style=await(await fetch(STYLE)).json();for(const l of style.layers)if(l.type==='symbol'&&JSON.stringify((l.layout||{})['text-field']||'').includes('name'))l.layout['text-field']=['coalesce',['get','name:ar'],['get','name']]}
 catch(e){style={version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#e9e3d6'}}]};toast('ما قدرت أحمّل الخريطة. تأكد من النت.')}
 map=new maplibregl.Map({container:'map',style,center:[46.645,24.57],zoom:11.3,pitch:45,attributionControl:{compact:true,customAttribution:'<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">صحّح الخريطة</a>'},maxPitch:70});
 await new Promise(f=>map.on('load',f));
 const line=(id,color,w,o=1)=>{map.addSource(id,{type:'geojson',data:geo([])});map.addLayer({id:id+'b',type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#0E2338','line-width':w+5,'line-opacity':o}});map.addLayer({id,type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':w,'line-opacity':o}})};
 line('later','#B8975A',5,.55);line('leg','#2f8fe0',8);
 map.on('dragstart',()=>{if(N){N.follow=false;$('#re').hidden=false}})}
const geo=p=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:p}});
const draw=(id,p)=>map&&map.getSource(id)&&map.getSource(id).setData(geo(p));
const lines=legs=>{draw('leg',legs[0]?legs[0].p:[]);draw('later',legs.slice(1).flatMap(l=>l.p))};
function fitAll(p){if(!p.length||!map)return;const b=new maplibregl.LngLatBounds(p[0],p[0]);p.forEach(q=>b.extend(q));map.fitBounds(b,{padding:{top:110,bottom:Math.min(innerHeight*.5,N?240:380),left:60,right:60},pitch:0,bearing:0,maxZoom:15.5,duration:900})}

// ---------- الرئيسية ----------
const at=i=>i==='hq'?{n:'الحلقة',ll:hq,tel:[]}:{...D.s[i],ll:[D.s[i].lng,D.s[i].lat]};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
// الرابط: #p=[[تاريخ,نوع,طلعة,[[مشرف,[طلاب]]]]] أرقام ترتيب بس، بدون أسماء
function fromLink(){const m=location.hash.match(/^#p=([\w-]+)/);if(!m)return;try{const j=JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')));
  const ok=Array.isArray(j)&&j.every(p=>/^\d{4}-\d\d-\d\d$/.test(p[0])&&Array.isArray(p[3])&&p[3].every(c=>Number.isInteger(c[0])&&Array.isArray(c[1])&&c[1].every(Number.isInteger)));if(ok){plans=j;ls.set('plans',plans)}}catch(e){}history.replaceState(null,'',location.pathname+location.search)}
function choose(){const t=today();sel=plans.findIndex(p=>p[0]>=t);if(sel<0)sel=Math.max(0,plans.length-1);free=!plans.length}
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function mine(){const p=plans[sel],i=D.v.findIndex(v=>v.n===me),c=p&&p[3].find(c=>c[0]===i);const l=c?c[1].filter(i=>D.s[i]):[];if(l.length&&hq&&!p[1])l.push('hq');return l}
function home(){$('#home').hidden=false;$('#nav').hidden=true;document.body.classList.remove('nv');
 $('#tabs').replaceChildren(...plans.map((p,i)=>{const d=new Date(p[0]+'T12:00'),b=el('button',!free&&i===sel?'on':'',DAYS[d.getDay()]+' '+d.getDate()+(p[1]?' ترجيع':''));b.onclick=()=>{sel=i;free=false;home()};return b}),(()=>{const b=el('button',free?'on':'','مشوار حر');b.onclick=()=>{free=true;stops=[];home()};return b})());
 const s=$('#me');s.replaceChildren(new Option('اختر اسمك',''),...D.v.map(v=>new Option(v.n,v.n)));s.value=me||'';$('.who').hidden=free;if(!free)stops=mine();
 $('#stops').replaceChildren(...stops.map((x,k)=>{const d=el('div','st'),r=el('button','','شيله');r.onclick=()=>{free=true;stops=stops.filter((_,j)=>j!==k);home()};d.append(el('i','',k+1),el('span','',at(x).n),r);return d}));
 $('#sum').textContent=stops.length?`${stops.length===1?'محطة وحدة':stops.length===2?'محطتين':stops.length+' محطات'}، بالترتيب.`:free?'ابحث فوق عن الطالب، أو اضغط على اسمه في الخريطة.':!me?'اختر اسمك عشان تطلع محطاتك.':'ما عندك طلاب بهالتوزيع.';
 $('#go').disabled=$('#demo').disabled=!stops.length;$('#hq').textContent=hq?'موقع الحلقة محفوظ. اضغط لتغييره لموقعي الحالي':'احفظ موقعي الحالي كموقع الحلقة';
 pins.forEach(p=>p.remove());pins=D.s.map((x,i)=>{const k=stops.indexOf(i),e=el('div','pin'+(k>=0?' n':''),k>=0?`${k+1}. ${x.n}`:x.n);e.onclick=ev=>{ev.stopPropagation();add(i)};return map?new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat([x.lng,x.lat]).addTo(map):{remove(){}}});
 lines([]);fitAll((stops.length?stops.map(x=>at(x).ll):D.s.map(x=>[x.lng,x.lat])))}
function add(i){if(N)return;if(!free&&!stops.includes(i))free=true;if(!stops.includes(i))stops=[...stops,i];$('#q').value='';$('#hits').hidden=true;home()}
$('#q').oninput=e=>{const n=x=>x.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s/g,''),q=n(e.target.value),h=$('#hits');h.hidden=!q;h.replaceChildren(...D.s.map((s,i)=>[s,i]).filter(([s])=>n(s.n).includes(q)).map(([s,i])=>{const b=el('button');b.append(el('b','',s.n),el('span','',s.a));b.onclick=()=>add(i);return b}));if(q&&!h.children.length)h.append(el('button','','ما لقيت أحد بهالاسم'))};
$('#me').onchange=e=>{me=e.target.value;ls.set('me',me);home()};
$('#out').onclick=()=>{for(const k of['code','me','plans','hq'])ls.set(k,null);location.reload()};
const fix=()=>new Promise((f,x)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>f([p.coords.longitude,p.coords.latitude]),x,{enableHighAccuracy:true,timeout:15000,maximumAge:5000}):x({code:2}));
const geoErr=e=>toast(e&&e.code===1?'الموقع مقفل على هالصفحة. افتح إعدادات الجوال، ثم خدمات الموقع، ثم المتصفح، واختر «أثناء الاستخدام».':'ما قدرت أحدد موقعك. اطلع لمكان مفتوح وجرّب.',8000);
$('#hq').onclick=async()=>{try{hq=await fix();ls.set('hq',hq);toast('انحفظ موقع الحلقة على جوالك.');home()}catch(e){geoErr(e)}};

// ---------- الملاحة ----------
let N=null,car,watch=null,wake=null;
const carEl=c=>{const e=el('div','car');e.innerHTML='<svg viewBox="0 0 46 62"><rect x="6" y="3" width="34" height="56" rx="11" fill="#0E2338"/><rect x="8" y="5" width="30" height="52" rx="9" fill="currentColor"/><path d="M12 20q11-7 22 0l-2 8H14z" fill="#13263a"/><path d="M14 46h18l2 6q-11 4-22 0z" fill="#13263a"/><rect x="14" y="30" width="18" height="14" rx="3" fill="#fff" opacity=".35"/><path d="M10 8h7M29 8h7" stroke="#fff8d8" stroke-width="3" stroke-linecap="round"/></svg>';e.style.color=c;return e};
async function lockScreen(){try{wake=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(N&&!document.hidden)lockScreen()});
async function start(demo){speak('بسم الله');let from;$('#go').disabled=$('#demo').disabled=true;$('#sum').textContent='أحسب الطريق...';
 try{from=demo?[at(stops[0]).ll[0]+.012,at(stops[0]).ll[1]+.006]:await fix()}catch(e){geoErr(e);home();return}
 let legs;try{legs=await ask([from,...stops.map(x=>at(x).ll)])}catch(e){toast('خدمة الطريق ما ردت. جرّب بعد شوي، أو افتح الطالب في قوقل.');home();return}
 const v=D.v.find(v=>v.n===me);N={list:[...stops],k:0,legs,i:0,along:0,off:0,said:{},follow:true,demo,pos:from,head:0,speed:0,done:[],asking:0,arrived:false};
 $('#home').hidden=true;$('#nav').hidden=false;document.body.classList.add('nv');pins.forEach(p=>p.remove());
 pins=N.list.map((x,k)=>new maplibregl.Marker({element:el('div','pin n',`${k+1}. ${at(x).n}`),anchor:'bottom'}).setLngLat(at(x).ll).addTo(map));
 car=new maplibregl.Marker({element:carEl(v?v.c:'#f2b632'),rotationAlignment:'map',pitchAlignment:'map'}).setLngLat(from).addTo(map);
 $('#xtra').hidden=true;$('#more').setAttribute('aria-expanded',false);lines(legs);card();speak(`طريقك إلى ${at(N.list[0]).n}`);lockScreen();
 if(demo)N.tick=setInterval(simulate,1000);else watch=navigator.geolocation.watchPosition(p=>{const c=p.coords;move([c.longitude,c.latitude],c.speed,c.heading,c.accuracy)},e=>{if(e.code===1){geoErr(e);finish()}},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 move(from,0,null,10)}
function simulate(){const l=N.legs[0];if(!l||N.arrived)return;const v=Math.min(16,Math.max(5,(l.len-N.along)/6)),a=Math.min(l.len,N.along+v);let i=N.i;while(i<l.c.length-2&&l.c[i+1]<a)i++;const s=l.c[i+1]-l.c[i]||1,f=(a-l.c[i])/s,p=l.p[i],q=l.p[i+1];move([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],v,bear(p,q),5)}
// أقرب نقطة على الطريق من الموقع الحالي
function snap(l,pos,from){let best={d:1e9};const scan=(a,b)=>{for(let i=a;i<b;i++){const p=l.p[i],q=l.p[i+1],kx=Math.cos(pos[1]*rad),dx=(q[0]-p[0])*kx,dy=q[1]-p[1],n=dx*dx+dy*dy,f=n?Math.min(1,Math.max(0,((pos[0]-p[0])*kx*dx+(pos[1]-p[1])*dy)/n)):0,s=[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],d=gap(s,pos);if(d<best.d)best={d,i,s,along:l.c[i]+(l.c[i+1]-l.c[i])*f}}};
 const n=l.p.length-1;scan(Math.max(0,from-4),Math.min(n,from+80));if(best.d>40)scan(0,n);return best}
function move(pos,speed,heading,acc){if(!N)return;const prev=N.pos;here=pos;N.pos=pos;N.speed=speed>0?speed:0;const l=N.legs[0];if(!l)return;const s=snap(l,pos,N.i),lim=Math.max(40,Math.min(100,(acc||0)*1.5));
 if(s.d<=lim){N.off=0;N.i=s.i;N.along=s.along}else if((acc||0)<80)N.off++;
 if(N.off>=3&&!N.asking&&Date.now()-(N.last||0)>8000)again();
 const onIt=s.d<25,p=onIt?s.s:pos;if(onIt&&l.p[s.i+1])N.head=bear(l.p[s.i],l.p[s.i+1]);else if(heading!=null&&!isNaN(heading)&&N.speed>1.5)N.head=heading;else if(gap(prev,pos)>6)N.head=bear(prev,pos);
 car.setLngLat(p).setRotation(N.head);
 if(N.follow)map.easeTo({center:p,bearing:N.head,pitch:60,zoom:N.speed>22?15.6:N.speed>12?16.4:17.2,padding:{top:Math.min(260,innerHeight*.35),bottom:150,left:0,right:0},duration:950,easing:t=>t,essential:true});
 guide(l)}
async function again(){N.asking=1;N.last=Date.now();$('#dist').textContent='';$('#txt').textContent='أعيد حساب الطريق...';const mineN=N;try{const legs=await ask([N.pos,...N.list.slice(N.k).map(x=>at(x).ll)],N.speed>3?N.head:null);if(N!==mineN)return;N.legs=legs;N.i=0;N.along=0;N.off=0;N.said={};lines(legs);speak('عدّلت لك الطريق',true)}catch(e){if(N===mineN)toast('ما قدرت أعيد حساب الطريق. بحاول مرة ثانية.')}if(N===mineN)N.asking=0}
function guide(l){const left=Math.max(0,l.len-N.along),t=l.time*(l.len?left/l.len:0),who=at(N.list[N.k]);
 $('#spd b').textContent=Math.round(N.speed*3.6);const e=new Date(Date.now()+t*1000);$('#eta b').textContent=mins(t);$('#eta span').textContent=`${far(left)}، توصل ${e.toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit'})}`;
 if(!N.arrived&&(left<35||gap(N.pos,who.ll)<45)){N.arrived=true;$('#turn').className='at';$('#ico').innerHTML=icon(4);$('#dist').textContent='وصلت';$('#txt').textContent=who.n;$('#next').hidden=true;speak(`وصلت بيت ${who.n}`.replace('بيت الحلقة','الحلقة'),true);return}
 if(N.arrived||N.asking)return;$('#turn').className='';
 const j=l.m.findIndex(m=>m.at>N.along+8&&m.t>3),m=j<0?l.m[l.m.length-1]:l.m[j],d=Math.max(0,m.at-N.along),x=l.m[j+1],txt=say(m);
 $('#ico').innerHTML=icon(m.t);$('#dist').textContent=far(d);$('#txt').textContent=txt;
 const soon=x&&x.at-m.at<160&&![4,5,6].includes(m.t);$('#next').hidden=!soon;if(soon)$('#next').textContent='وبعدها: '+say(x);
 const v=Math.max(N.speed,6),k=j+':';if(d<Math.max(35,v*4)){if(!N.said[k+2]){N.said[k+2]=N.said[k+1]=1;speak(txt+(soon?'، وبعدها '+say(x):''),true)}}else if(d<Math.max(250,v*20)&&!N.said[k+1]){N.said[k+1]=1;speak(`بعد ${far(d)}، ${txt}`)}else if(d>1200&&!N.said[k+0]){N.said[k+0]=1;speak(`كمّل سيده ${far(d)}`)}}
function card(){const i=N.list[N.k],w=at(i),h=i==='hq',t=(w.tel||[])[0],back=plans[sel]&&plans[sel][1]&&!free;$('#stop b').textContent=w.n;$('#stop span').textContent=`المحطة ${N.k+1} من ${N.list.length}`;
 $('#ok').textContent=h?'وصلت الحلقة':back?'نزل':'ركب';$('#no').hidden=h;$('#no').textContent=back?'تجاوزه':'ما ركب';$('#call').hidden=$('#wa').hidden=!t;
 if(t){const n='966'+t[1].slice(1);$('#call').href='tel:+'+n;$('#call').textContent='اتصال على '+(t[0]==='الطالب'?'الطالب':t[0]);$('#wa').href=`https://wa.me/${n}?text=${encodeURIComponent('السلام عليكم، أنا عند الباب')}`}
 $('#gm').href=`https://www.google.com/maps/dir/?api=1&destination=${w.ll[1]},${w.ll[0]}&travelmode=driving&dir_action=navigate`}
async function step(ok){if(ok)N.done.push(N.list[N.k]);N.k++;if(N.k>=N.list.length){const n=N.done.filter(x=>x!=='hq').length;speak('خلصت المشوار، الله يعطيك العافية',true);toast(`خلصت المشوار. ${n} من ${N.list.filter(x=>x!=='hq').length} تم.`,6000);finish();return}
 N.legs=N.legs.slice(1);N.i=0;N.along=0;N.off=0;N.said={};N.arrived=false;$('#turn').className='';lines(N.legs);card();speak(`المحطة الجاية ${at(N.list[N.k]).n}`,true);if(!N.demo&&gap(N.pos,N.legs[0].p[0])>60)again();else move(N.pos,N.speed,null,10)}
function finish(){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;if(N&&N.tick)clearInterval(N.tick);if(car)car.remove();car=null;if(wake){wake.release().catch(()=>{});wake=null}N=null;$('#re').hidden=true;$('#next').hidden=true;map.easeTo({padding:{top:0,bottom:0,left:0,right:0},duration:0});home()}
$('#go').onclick=()=>start(false);$('#demo').onclick=()=>start(true);$('#ok').onclick=()=>step(true);$('#no').onclick=()=>step(false);$('#end').onclick=finish;
$('#more').onclick=()=>{const x=$('#xtra');x.hidden=!x.hidden;$('#more').setAttribute('aria-expanded',!x.hidden)};
$('#re').onclick=()=>{N.follow=true;$('#re').hidden=true;move(N.pos,N.speed,null,10)};
$('#view').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="#FAF7F0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/></svg>';
$('#view').onclick=()=>{N.follow=false;$('#re').hidden=false;fitAll(N.legs.flatMap(l=>l.p))};
const muteUi=()=>{$('#mute').setAttribute('aria-pressed',muted);$('#mute').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="#FAF7F0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#FAF7F0"/>${muted?'<path d="M17 9l5 6M22 9l-5 6"/>':'<path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'}</svg>`};
$('#mute').onclick=()=>{muted=!muted;ls.set('mute',muted||null);if(muted)speechSynthesis.cancel();muteUi()};muteUi();

async function enter(){$('#lock').hidden=true;if(!me&&D.me){me=D.me;ls.set('me',me)}fromLink();choose();home();if(!map)try{await mapUp();if(!N)home()}catch(e){toast('المتصفح ما قدر يشغّل الخريطة: '+e.message,8000)}}
addEventListener('hashchange',()=>{if(D&&!N&&/^#p=/.test(location.hash)){fromLink();choose();home()}});
(async()=>{const c=ls.get('code');if(c)try{D=await open(c);return enter()}catch(e){if(e.name==='OperationError'){ls.set('code',null);ls.set('me',null);me=null;$('#lockmsg').textContent='رمزك توقف. اطلب رمز جديد من المدير.'}else $('#lockmsg').textContent='ما قدرت أحمّل البيانات. تأكد من النت.'}$('#lock').hidden=false})();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
