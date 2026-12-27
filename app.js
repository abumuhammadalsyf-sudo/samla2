'use strict';
// ملاحة أثر. ما فيه أي اسم أو رقم هنا: البيانات في data.enc.json مشفّرة وتنفتح بالرمز.
const $=q=>document.querySelector(q),VALHALLA='https://valhalla1.openstreetmap.de/route',STYLE='https://tiles.openfreemap.org/styles/liberty';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const ls={get(k){try{return JSON.parse(localStorage.getItem('nav-'+k))}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem('nav-'+k):localStorage.setItem('nav-'+k,JSON.stringify(v))}catch(e){}}};
let D=null,map,plans=[],sel=0,me=ls.get('me'),stops=[],free=false,hq=ls.get('hq'),pins=[],here=null,muted=!!ls.get('mute'),toastT;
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
 const d=JSON.parse(td.decode(await unlock(await crypto.subtle.importKey('raw',b64(o.k),'AES-GCM',false,['decrypt']),f)));d.me=o.me;d.boss=!!o.m;d.sk=o.d;return d}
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
// مع مفتاح الزحمة: TomTom بالزحمة المباشرة. بدونه أو إذا ما رد: Valhalla بدون زحمة
let tt=ls.get('tt'),lastAsk=0;
const TC={DEPART:1,FOLLOW:8,STRAIGHT:8,SWITCH_MAIN_ROAD:8,SWITCH_PARALLEL_ROAD:8,KEEP_RIGHT:23,BEAR_RIGHT:9,TURN_RIGHT:10,SHARP_RIGHT:11,KEEP_LEFT:24,BEAR_LEFT:16,TURN_LEFT:15,SHARP_LEFT:14,MAKE_UTURN:13,TRY_MAKE_UTURN:13,ENTER_MOTORWAY:25,ENTER_FREEWAY:25,ENTER_HIGHWAY:25,ENTRANCE_RAMP:17,TAKE_EXIT:20,MOTORWAY_EXIT_RIGHT:20,MOTORWAY_EXIT_LEFT:21,ROUNDABOUT_CROSS:26,ROUNDABOUT_RIGHT:26,ROUNDABOUT_LEFT:26,ROUNDABOUT_BACK:26,ARRIVE:4,WAYPOINT_REACHED:4,ARRIVE_RIGHT:5,WAYPOINT_RIGHT:5,ARRIVE_LEFT:6,WAYPOINT_LEFT:6};
async function askTT(pts,head,alt){const u=new URLSearchParams({key:tt,traffic:'true',travelMode:'car',routeType:'fastest',instructionsType:'coded',language:'ar',sectionType:'traffic',maxAlternatives:alt?2:0,...(head!=null?{vehicleHeading:Math.round(head)%360}:{})});
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),12000);try{const r=await fetch(`https://api.tomtom.com/routing/1/calculateRoute/${pts.map(p=>p[1].toFixed(6)+','+p[0].toFixed(6)).join(':')}/json?${u}`,{signal:ac.signal});if(!r.ok)throw Object.assign(Error('tt'),{code:r.status});
  const all=(await r.json()).routes.map(q=>{const ins=(q.guidance&&q.guidance.instructions)||[];let off=0,sec=0;return q.legs.map(l=>{const p=l.points.map(x=>[x.longitude,x.latitude]),n=p.length,c=[0];for(let i=1;i<n;i++)c.push(c[i-1]+gap(p[i-1],p[i]));const at=i=>c[Math.min(Math.max(i-off,0),n-1)],T=l.summary.travelTimeInSeconds;
   const last=q.legs.indexOf(l)===q.legs.length-1,mine=ins.filter(m=>m.pointIndex>=off&&m.pointIndex<off+n&&!(m.pointIndex===off&&off&&TC[m.maneuver]>=4&&TC[m.maneuver]<=6));
   const m=mine.map(m=>({t:TC[m.maneuver]||8,at:at(m.pointIndex),name:m.street||(m.roadNumbers||[])[0]||'',out:m.roundaboutExitNumber||0}));if(!m.length||m[0].t>3)m.unshift({t:1,at:0,name:m[0]&&m[0].at<1?m[0].name:'',out:0});if(![4,5,6].includes(m[m.length-1].t))m.push({t:4,at:c[n-1],name:'',out:0});
   const w=[[0,0],...mine.map(x=>[at(x.pointIndex),x.travelTimeInSeconds-sec]),[c[n-1],T]].filter(x=>x[1]>=0&&x[1]<=T).sort((a,b)=>a[0]-b[0]);
   const jam=(q.sections||[]).filter(x=>x.sectionType==='TRAFFIC'&&x.endPointIndex>off&&x.startPointIndex<off+n-1).map(x=>({p:p.slice(Math.max(0,x.startPointIndex-off),Math.min(n,x.endPointIndex-off+1)),k:x.simpleCategory==='ROAD_CLOSURE'?'#7a1710':x.magnitudeOfDelay>=3?'#b3261e':x.magnitudeOfDelay===2?'#e5533d':'#f29b38'})).filter(x=>x.p.length>1);
   off+=n;sec+=T;return{p,c,len:c[n-1],time:T,m,w,jam,live:true,delay:l.summary.trafficDelayInSeconds||0}})});return alt?all:all[0]}finally{clearTimeout(t)}}
// الوقت الباقي من مكانك، حسب سرعة كل جزء من الطريق
function leftT(l,a){if(!l.w)return l.time*(l.len?Math.max(0,1-a/l.len):0);let i=0;while(i<l.w.length-2&&l.w[i+1][0]<=a)i++;const[x,y]=[l.w[i],l.w[i+1]],f=y[0]>x[0]?Math.min(1,Math.max(0,(a-x[0])/(y[0]-x[0]))):1;return Math.max(0,l.time-(x[1]+(y[1]-x[1])*f))}
async function ask(pts,head,alt){if(tt)try{return await askTT(pts,head,alt)}catch(e){console.info('traffic',e.code||e.name)}return askV(pts,head,alt)}
async function askV(pts,head,alt){const w=lastAsk+1100-Date.now();lastAsk=Date.now()+Math.max(0,w);if(w>0)await new Promise(f=>setTimeout(f,w));
 const q={locations:pts.map((p,i)=>({lon:+p[0].toFixed(6),lat:+p[1].toFixed(6),type:'break',...(i===0&&head!=null?{heading:Math.round(head),heading_tolerance:60}:{})})),costing:'auto',...(alt?{alternates:2}:{}),units:'kilometers',directions_options:{language:'en-US'}};
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),15000);
 try{const r=await fetch(VALHALLA+'?json='+encodeURIComponent(JSON.stringify(q)),{signal:ac.signal});if(!r.ok)throw Error('route '+r.status);const j=await r.json();
  const legs=t=>t.legs.map(l=>{const p=decode(l.shape),c=[0];for(let i=1;i<p.length;i++)c.push(c[i-1]+gap(p[i-1],p[i]));
   return{p,c,len:c[c.length-1],time:l.summary.time,m:l.maneuvers.map(m=>({t:m.type,at:c[Math.min(m.begin_shape_index,c.length-1)],name:(m.street_names||[])[0]||'',out:m.roundabout_exit_count||0}))}});
  const all=[legs(j.trip),...(j.alternates||[]).map(a=>legs(a.trip))];return alt?all:all[0]}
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
// طبقة الزحمة: أخضر وبرتقالي وأحمر على الشوارع
let trf=ls.get('trf')!==false;function trafUp(){$('#trf').hidden=!tt;$('#trf').setAttribute('aria-pressed',trf);if(!map||!map.getSource('leg'))return;if(tt&&!map.getSource('flow')){map.addSource('flow',{type:'vector',tiles:['https://api.tomtom.com/traffic/map/4/tile/flow/relative/{z}/{x}/{y}.pbf?roadTypes=[0,1,2,3,4,5,6]&key='+encodeURIComponent(tt)],minzoom:5,maxzoom:16,attribution:'Traffic &copy; TomTom'});FLOW.forEach(l=>map.addLayer(l,'alt1b'))}for(const l of FLOW)if(map.getLayer(l.id))map.setLayoutProperty(l.id,'visibility',tt&&trf?'visible':'none')}
setInterval(()=>{if(map&&tt&&trf&&!document.hidden&&map.getSource('flow'))map.refreshTiles('flow')},180000);
async function mapUp(){maplibregl.setRTLTextPlugin(new URL('vendor/mapbox-gl-rtl-text.min.js',location.href).href,true);
 let style;try{style=mapStyle(await(await fetch(STYLE)).json())}
 catch(e){style={version:8,sources:{sat:SAT},layers:[{id:'bg',type:'background',paint:{'background-color':'#f4f3f0'}},SATL]};toast('ما قدرت أحمّل الخريطة. تأكد من النت.')}
 map=new maplibregl.Map({container:'map',style,center:[46.645,24.57],zoom:11.3,attributionControl:{compact:true,customAttribution:'<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Fix the map</a>'},maxPitch:70});
 map.on('styleimagemissing',e=>e.id==='shield'&&!map.hasImage('shield')&&shield(map));await new Promise(f=>map.on('load',f));
 const top=map.getLayer('route-slot')?'route-slot':undefined,line=(id,color,edge,w)=>{map.addSource(id,{type:'geojson',data:geo([])});for(const[n,c,x]of[['b',edge,4],['',color,0]])map.addLayer({id:id+n,type:'line',source:id,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':w+x}},top)};
 map.addSource('cars',{type:'geojson',data:geo([])});map.addLayer({id:'cars',type:'line',source:'cars',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':4,'line-dasharray':[1,1.8]}});setSat(map,sat);line('alt1','#b4c6dc','#8198b3',5);line('alt2','#b4c6dc','#8198b3',5);line('later','#8fb4f2','#5c85c9',6);line('leg','#1f78ee','#0f4fae',8);map.addSource('jam',{type:'geojson',data:geo([])});map.addLayer({id:'jam',type:'line',source:'jam',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','c'],'line-width':8}},top);trafUp();
 const zoomed=()=>{const z=map.getZoom();document.body.classList.toggle('far',z<12.3);document.body.classList.toggle('near',z>=13.6)};let lt=0;map.on('zoom',zoomed);map.on('move',()=>{if(Date.now()-lt>140){lt=Date.now();labels()}});map.on('moveend',labels);zoomed();setTimeout(()=>{const c=$('.maplibregl-ctrl-attrib');if(c)c.classList.remove('maplibregl-compact-show')},6000);
 map.on('dragstart',()=>{$('#loc').classList.remove('on');if(N){N.follow=false;$('#re').hidden=false;$('#road').hidden=true}});
 map.on('click',()=>{if(N)return;$('#hits').hidden=true;$('#q').blur();if(V==='place'||V==='list'||V==='ride'){V='home';home()}});
 // ضغطة مطولة على أي مكان = دبوس
 let hold;const drop=e=>{clearTimeout(hold);if(N||(e.points&&e.points.length>1))return;const l=e.lngLat;hold=setTimeout(()=>show({n:'دبوس على الخريطة',a:'',ll:[l.lng,l.lat]}),600)};
 map.on('touchstart',drop);for(const k of['touchmove','touchend','touchcancel','movestart'])map.on(k,()=>clearTimeout(hold));
 map.on('contextmenu',e=>{if(!N)show({n:'دبوس على الخريطة',a:'',ll:[e.lngLat.lng,e.lngLat.lat]})})}
const geo=p=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:p}});
const draw=(id,p)=>map&&map.getSource(id)&&map.getSource(id).setData(geo(p));
const jams=legs=>{const s=map&&map.getSource('jam');if(s)s.setData({type:'FeatureCollection',features:legs.flatMap(l=>l.jam||[]).map(j=>({type:'Feature',properties:{c:j.k},geometry:{type:'LineString',coordinates:j.p}}))})};
const lines=legs=>{jams(legs);draw('leg',legs[0]?legs[0].p:[]);draw('later',legs.slice(1).flatMap(l=>l.p))};
function fitAll(p){if(!p.length||!map)return;const b=new maplibregl.LngLatBounds(p[0],p[0]);p.forEach(q=>b.extend(q));map.setPadding({top:0,bottom:0,left:0,right:0});map.fitBounds(b,{padding:{top:N?150:V==='plan'?120:170,bottom:(N?$('#card').offsetHeight:shH())+50,left:50,right:N?50:78},pitch:0,bearing:0,maxZoom:15.5,duration:900})}

// ---------- الرئيسية ----------
const at=i=>typeof i==='object'?{tel:[],...i}:i==='hq'?{n:'الحلقة',a:'',ll:hq,tel:[],hq:1}:{...D.s[i],ll:[D.s[i].lng,D.s[i].lat]};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function choose(){const t=today();sel=plans.findIndex(p=>p[0]>=t);if(sel<0)sel=Math.max(0,plans.length-1);free=!plans.length}
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
function mine(){const p=plans[sel],i=D.v.findIndex(v=>v.n===me),c=p&&p[3].find(c=>c[0]===i);const l=c?c[1].filter(i=>D.s[i]&&!(p[0]===today()&&away(i))):[];if(l.length&&hq&&!p[1]&&!p[2])l.push('hq');return l}
const I=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC={trf:I('<rect x="7.500" y="2.500" width="9" height="19" rx="4.500"/><path d="M12 7h.01M12 12h.01M12 17h.01" stroke-width="3.400"/>'),ok:I('<path d="M4.500 12.500l5 5L19.500 7"/>'),lay:I('<path d="M12 3 21.500 8.500 12 14 2.500 8.500z"/><path d="M3.500 13 12 18l8.500-5"/>'),dir:I('<path d="M12 2.500 21.500 12 12 21.500 2.500 12z"/><path d="M9 15v-3a1 1 0 0 1 1-1h5M13 8.500l2.500 2.500-2.500 2.500"/>'),go:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.500 20 21l-8-3.700L4 21z"/></svg>',call:I('<path d="M5 3h4l1.500 5L8 9.500a12 12 0 0 0 6.500 6.500l1.500-2.500 5 1.500v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),wa:I('<path d="M4 20l1.200-4A8.500 8.500 0 1 1 8.300 19z"/>'),add:I('<path d="M12 5v14M5 12h14"/>'),x:I('<path d="M6 6l12 12M18 6 6 18"/>'),back:I('<path d="M5 12h14M13 6l6 6-6 6"/>'),loc:I('<circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2.500" fill="currentColor"/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22"/>'),food:I('<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.500 1-3.500 4-3.500 7.500H17"/>'),cafe:I('<path d="M5 5h12v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 7h1.500a2.500 2.500 0 0 1 0 5H17M4 20.500h14"/>'),fuel:I('<path d="M4 21V4.500A1.500 1.500 0 0 1 5.500 3h7A1.500 1.500 0 0 1 14 4.500V21M3 21h12M7 7h4v4H7zM14 12h2.500v5a1.700 1.700 0 0 0 3.500 0V8.500L17 5.500"/>'),cart:I('<path d="M3 4h2.500l2.300 11h10l2-8H6.500"/><circle cx="9" cy="19" r="1.300"/><circle cx="17" cy="19" r="1.300"/>'),ppl:I('<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500a6.500 6.500 0 0 1 3.500 5.500"/>'),car:I('<path d="M4 16v-4l2-5.500A2 2 0 0 1 8 5h8a2 2 0 0 1 2 1.500l2 5.500v4zM4 12h16M6 16v3M18 16v3"/>'),bell:I('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15zM10 21h4"/>'),play:I('<path d="M7 4.500v15l12-7.500z"/>'),pin:I('<path d="M12 21.500s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="9.500" r="2.300"/>'),find:I('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M20.500 20.500l-5-5"/>'),route:I('<circle cx="6" cy="18.500" r="2.500"/><circle cx="18" cy="5.500" r="2.500"/><path d="M8.500 18.500H15a3 3 0 0 0 0-6.500H9a3 3 0 0 1 0-6.500h6.500"/>')};
for(const[q,k]of[['#back','back'],['#loc','loc'],['#end','x'],['#view','route'],['#lay','lay'],['#trf','trf'],['#gob','dir']])$(q).innerHTML=IC[k];
for(const[q,k,t,f]of[['#n1','pin','استكشاف',()=>home(V==='home')],['#n2','car','التوزيع',()=>planView()],['#n3','ppl','الطلاب',()=>list()],['#n4','ok','الركوب',()=>rideView()]]){$(q).innerHTML=IC[k];$(q).append(t);$(q).onclick=f}
$('#gob').onclick=()=>{if(V==='place'){free=true;stops=[spot];preview()}else if(stops.length)preview();else{$('#q').focus();toast('اكتب وين رايح، أو اضغط على بيت طالب.',3000)}};
let sat=ls.get('sat')!==false,V='home',spot=null,P=null,dot=null; // V: home | place | dir
const ab=(icon,t,f,c='')=>{const b=el('button',c);b.innerHTML=IC[icon];b.append(t);b.onclick=f;return b};
const lk=(icon,t,h)=>{const a=el('a','');a.innerHTML=IC[icon];a.append(t);a.href=h;if(!h.startsWith('tel'))a.target='_blank',a.rel='noopener';return a};
const intl=t=>'966'+t.replace(/\D/g,'').replace(/^(966|0)/,'');
const row=(...x)=>{const r=el('div','row');r.append(...x.filter(Boolean));return r},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const head=(t,p,close)=>{const d=el('div','hd'),x=el('div'),h=el('h2');h.append(...[].concat(t));x.append(h,el('p','',p));d.append(x);if(close){const b=ab('x','',close,'ib');b.setAttribute('aria-label','إغلاق');d.append(b)}return d};
const PIN=c=>`<svg viewBox="0 0 28 37" aria-hidden="true"><path d="M14 36S27 22 27 13.500a13 13 0 0 0-26 0C1 22 14 36 14 36z" fill="${c}" stroke="#fff" stroke-width="1.500"/>`;
const pinEl=(x,k,on)=>{const e=el('div','pin'+(k>=0?' n':'')+(on?' sel':''));e.innerHTML=PIN(on||k>=0?'#d8392b':x.poi?'#c2570c':x.hq?'#8a6a2f':'#1a73e8')+(k>=0?`<text x="14" y="18.500" text-anchor="middle" font-size="14" font-weight="800" fill="#fff" font-family="Almarai">${k+1}</text>`:x.poi||x.hq||on?'<circle cx="14" cy="13.500" r="4.500" fill="#fff"/>':'<path d="M14 6.200 6.800 12.500h2V19h3.700v-4h3v4h3.700v-6.500h2z" fill="#fff"/>')+'</svg>';return tag(e,x)};
const shH=()=>$('#sheet').offsetHeight+(document.body.classList.contains('nb')?$('#nb').offsetHeight:0);
const setSheet=()=>requestAnimationFrame(()=>{document.documentElement.style.setProperty('--sheet',(innerWidth<800?shH():0)+'px');document.documentElement.style.setProperty('--card',$('#card').offsetHeight+'px')});
function big(v){$('#sheet').classList.toggle('big',v);$('#grab').setAttribute('aria-expanded',v);$('#sheet').scrollTop=0;setSheet()}
{let y=null,mv=0;const g=$('#grab');g.onpointerdown=e=>{y=e.clientY;mv=0;g.setPointerCapture(e.pointerId)};g.onpointermove=e=>{if(y!=null)mv=e.clientY-y};g.onpointerup=()=>{y=null;if(Math.abs(mv)>24)big(mv<0)};g.onclick=()=>{if(Math.abs(mv)<=24)big(!$('#sheet').classList.contains('big'));mv=0}}
// الأسماء: كل اسم يدوّر له مكان فاضي حول بيته، وإذا ابتعد يطلع له خط يوصله
function labels(){if(!map||N)return;const W=innerWidth,H=innerHeight,box=[],rect=(x,y,w,h)=>[x-w/2,y-h/2,x+w/2,y+h/2],over=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
 const l=pins.map(m=>({m,e:m.getElement()})).filter(o=>o.e.classList.contains('pin')).map(o=>{const p=map.project(o.m.getLngLat()),v=o.e.querySelector('svg').getBoundingClientRect(),t=o.e.querySelector('span');return{...o,p,t,h:v.height||30,vw:v.width||24,w:t.offsetWidth+4,th:t.offsetHeight||16}}).filter(o=>o.p.x>-60&&o.p.x<W+60&&o.p.y>-60&&o.p.y<H+60);
 for(const o of l)box.push(rect(o.p.x,o.p.y-o.h/2,o.vw*.8,o.h));l.sort((a,b)=>b.p.y-a.p.y);const done=[];
 for(const o of l){let best=null,bc=1e9;const side=o.w/2+o.vw/2+1;for(const[dx,dy]of[[0,o.th/2+1],[side,-o.h*.6],[-side,-o.h*.6],[side,2],[-side,2],[0,-o.h-o.th/2],...[1.7,2.7,3.7,4.7,5.7].flatMap(k=>[[0,o.th*k],[side,o.th*(k-.5)],[-side,o.th*(k-.5)],[side*.6,-o.h-o.th*k],[-side*.6,-o.h-o.th*k]])]){const r=rect(o.p.x+dx,o.p.y+dy,o.w,o.th);
   let c=Math.hypot(dx,dy+o.h/3)*.6;for(const b of box)c+=over(r,b)*.6;for(const b of done)c+=over(r,b)*6;c+=(Math.max(0,4-r[0])+Math.max(0,r[2]-W+4))*40;if(c<bc){bc=c;best=[dx,dy,r]}}
  done.push(best[2]);const[dx,dy]=best,g=o.e.querySelector('u'),cx=o.e.offsetWidth/2,away=dy>o.th*1.5||dy<-o.h-o.th*1.2;o.t.style.left=cx+dx+'px';o.t.style.top=o.h+dy+'px';g.hidden=!away;
  if(away){const y0=dy>0?0:-o.h,ey=dy-(dy>0?o.th/2:-o.th/2);g.style.cssText=`left:${cx}px;top:${o.h+y0}px;width:${Math.hypot(dx,ey-y0)}px;transform:rotate(${Math.atan2(ey-y0,dx)}rad)`}}}
const GR={'الأول المتوسط':'أول متوسط','الثاني المتوسط':'ثاني متوسط','الثالث المتوسط':'ثالث متوسط'};
function tag(e,x){const u=el('u'),t=el('span','',x.n),q=(x.tel||[])[0];u.hidden=true;if(x.g||q)t.append(el('small','',GR[x.g]||x.g||''),q?el('small','',q[1]):'');e.append(u,t);return e}
function pinsUp(){pins.forEach(p=>p.remove());pins=[];if(!map)return;if(V==='plan')return planPins();const all=[...(V==='res'?res:[...D.s.map((_,i)=>i),...(hq&&!stops.includes('hq')?['hq']:[])]),...stops.filter(x=>typeof x!=='number')];if(V==='place'&&typeof spot!=='number'&&!all.some(x=>same(x,spot)))all.push(spot);
 for(const i of all){const k=stops.findIndex(x=>same(x,i)),on=V==='place'&&same(spot,i);if(V==='dir'&&k<0)continue;const x=at(i),e=pinEl(x,k,on);e.onclick=ev=>{ev.stopPropagation();if(V!=='dir')show(i)};pins.push(new maplibregl.Marker({element:e,anchor:'bottom'}).setLngLat(x.ll).addTo(map));if(on)e.style.zIndex=3}labels()}
function home(keep){V='home';P=null;tripK=null;draw('cars',[]);$('#home').hidden=false;$('#nav').hidden=true;document.body.classList.remove('nv');frame();if(!free)stops=mine();
 const n=stops.length,B=$('#body'),t=!n?(free?'وين رايح؟':!me&&plans.length?'مين أنت؟':'ما عندك طلاب بهالتوزيع'):free?'مشوارك':'مشوار اليوم';
 const p=!n?(free?'ابحث فوق، أو اضغط على بيت أي طالب.':!me?'اختر اسمك وتطلع لك محطاتك.':'اختر يوم ثاني من فوق، أو مشوار حر.'):`${n===1?'محطة وحدة':n===2?'محطتين':n+(n<11?' محطات':' محطة')}: ${stops.map(x=>at(x).n.split(' ')[0]).join('، ')}`;
 B.replaceChildren(head(t,p));if(!me&&!free&&plans.length)B.append(pickMe());
 if(n){const sl=free?'':tripSlot(),bk=sl.slice(-1)==='1',nm=bk?'الترجيع':'المرور',g=went(sl);B.append(row(sl?ab('go',g?'كمّل '+nm:'ابدأ '+nm,()=>{if(!g)mark1(sl,'go',1);preview()},'pri'):ab('dir','الاتجاهات',preview,'pri'),free&&ab('x','فضّه',()=>{stops=[];home()})));const m=el('div','more');stops.forEach((x,k)=>{const d=el('div','st'),r=el('button','','شيله');r.onclick=()=>{free=true;stops=stops.filter((_,j)=>j!==k);home(true);big(true)};d.append(el('i','',k+1),el('span','',at(x).n),r);m.append(d)});B.append(m)}
 if(!pushOn()&&(canPush||iosWeb)){const b=ab('bell','شغّل الإشعارات',pushAsk,'bel');B.append(b)}
 big(false);pinsUp();lines([]);if(!keep)requestAnimationFrame(()=>fitAll(n?stops.map(x=>at(x).ll):D.s.map(x=>[x.lng,x.lat])))}
function frame(){const h=V==='home';document.body.classList.toggle('pv',V==='plan');document.body.classList.toggle('dr',V==='dir');document.body.classList.toggle('nb',h||V==='plan'||V==='list'||V==='ride');[['#n1',h],['#n2',V==='plan'],['#n3',V==='list'],['#n4',V==='ride']].forEach(([q,v])=>$(q).setAttribute('aria-current',v));$('#back').hidden=h;$('#lg').hidden=!h;$('#tabs').hidden=!h;$('#q').value=V==='place'?at(spot).n:V==='res'?resT:'';$('#q').placeholder=V==='dir'?'إلى '+at(stops[stops.length-1]).n:'ابحث هنا';$('#av').textContent=me?me.replace('أبو ','')[0]:'؟';
 $('#tabs').replaceChildren((()=>{const b=el('button','pl',can()?'وزّع':'التوزيع');b.onclick=()=>planView();return b})(),...plans.map((p,i)=>{const d=new Date(p[0]+'T12:00'),b=el('button',!free&&i===sel?'on':'',(p[0]===today()?'اليوم':DAYS[d.getDay()]+' '+d.getDate())+(p[1]?' ترجيع':''));b.onclick=()=>{sel=i;free=false;home()};return b}),(()=>{const b=el('button',free?'on':'','مشوار حر');b.onclick=()=>{free=true;stops=[];home()};return b})(),...CATS.map(([ic,t,q])=>ab(ic,t,()=>cat(t,q))))}
// أماكن قريبة من وسط الخريطة: مطاعم ومقاهي وغيرها
const CATS=[['food','مطاعم','restaurant'],['cafe','مقاهي','cafe'],['fuel','محطات','petrol station'],['cart','بقالات','supermarket']];let res=[],resT='';
async function cat(t,q){const c=map?map.getCenter().toArray():here||[46.68,24.65],o=here||c;V='res';res=[];resT=t;frame();const B=$('#body');B.replaceChildren(head(t,'أبحث حولك...',()=>home(true)));big(false);pinsUp();
 try{let l=[];if(tt)try{const u=new URLSearchParams({key:tt,lat:c[1].toFixed(4),lon:c[0].toFixed(4),radius:8000,limit:20,language:'ar'}),r=await fetch(`https://api.tomtom.com/search/2/categorySearch/${encodeURIComponent(q)}.json?${u}`);if(!r.ok)throw 0;l=(await r.json()).results.map(x=>({n:x.poi.name,a:[x.address.streetName,x.address.municipalitySubdivision].filter(Boolean).join('، '),ll:[x.position.lon,x.position.lat]}))}catch(e){}
  if(!l.length){const r=await fetch(`https://photon.komoot.io/api/?limit=20&bbox=46.2,24.2,47.3,25.2&lon=${c[0].toFixed(2)}&lat=${c[1].toFixed(2)}&q=${encodeURIComponent(t)}`);if(!r.ok)throw 0;l=(await r.json()).features.filter(x=>x.properties.name).map(x=>({n:x.properties.name,a:[x.properties.street,x.properties.district].filter(Boolean).join('، '),ll:x.geometry.coordinates}))}
  if(V!=='res'||resT!==t)return;res=l.map(x=>({...x,poi:1,d:gap(o,x.ll)})).sort((a,b)=>a.d-b.d);const m=res.map(x=>{const d=el('div','st'),b=el('button','nm',x.n);b.append(el('small','',[x.a,far(x.d)].filter(Boolean).join('، ')));b.onclick=()=>show(x);d.append(b);return d});
  B.replaceChildren(head(t,res.length?`${res.length===1?'نتيجة وحدة':res.length===2?'نتيجتين':res.length+(res.length<11?' نتايج':' نتيجة')}، الأقرب أول`:'ما لقيت شي هنا. حرّك الخريطة وجرّب.',()=>home(true)),...m);pinsUp();setSheet();if(res.length)requestAnimationFrame(()=>fitAll(res.slice(0,10).map(x=>x.ll)))}
 catch(e){if(V==='res'&&resT===t)B.replaceChildren(head(t,'البحث ما رد. تأكد من النت وجرّب.',()=>home(true)))}}
// كل الطلاب بقائمة وحدة
function list(){V='list';frame();lines([]);const l=D.s.map((s,i)=>({i,x:at(i)}));if(here)l.sort((a,b)=>gap(here,a.x.ll)-gap(here,b.x.ll));$('#body').replaceChildren(head('الطلاب','اضغط على الاسم ويطلع لك بيته.'),...l.map(({i,x})=>{const d=el('div','st'),b=el('button','nm',x.n),t=(x.tel||[])[0];b.append(el('small','',[GR[x.g]||x.g,x.a,here&&far(gap(here,x.ll))].filter(Boolean).join('، ')));b.onclick=()=>show(i);d.append(b);if(t)[['call','اتصال ','tel:+'],['wa','واتساب ','https://wa.me/']].forEach(([c,n,h])=>{const a=lk(c,'',h+intl(t[1]));a.className='ic';a.setAttribute('aria-label',n+x.n);d.append(a)});return d}));$('#sheet').scrollTop=0;pinsUp();setSheet();requestAnimationFrame(()=>fitAll(D.s.map(x=>[x.lng,x.lat])))}
const names=()=>[new Option('اختر اسمك',''),...D.v.map(v=>new Option(v.n,v.n))],setMe=v=>{me=v;ls.set('me',me)};
function pickMe(){const s=el('select');s.setAttribute('aria-label','اختر اسمك');s.append(...names());s.onchange=()=>{setMe(s.value);home()};return s}
// بطاقة المكان
function show(i){spot=i;V='place';frame();const x=at(i),B=$('#body'),t=(x.tel||[])[0],inn=stops.some(s=>same(s,i)),far1=here?`، يبعد ${far(gap(here,x.ll)*1.3)} تقريباً`:'';
 B.replaceChildren(head(x.n,(typeof i==='number'?(x.g?(GR[x.g]||x.g)+'، ':'')+x.a:x.a||'مكان على الخريطة')+far1,()=>home(true)),row(ab('dir','الاتجاهات',()=>{free=true;tripK=null;stops=[i];preview()},'pri'),ab('add',inn?'شيله من المشوار':'أضفه للمشوار',()=>{const l=inn?stops.filter(s=>!same(s,i)):[...stops,i];free=true;stops=l;home(true)}),t&&lk('call','اتصال','tel:+'+intl(t[1])),t&&lk('wa','واتساب','https://wa.me/'+intl(t[1]))));
 if(typeof i!=='number'&&i!=='hq'){const r=row(ab('pin','خله موقع الحلقة',()=>{hq=x.ll;ls.set('hq',hq);toast('انحفظ موقع الحلقة على جوالك.')}));r.style.marginTop='8px';B.append(r)}
 const m=el('div','more');(x.tel||[]).forEach(q=>{const d=el('div','st'),s=el('span','',q[0]);d.append(s,lk('call','','tel:+'+intl(q[1])),lk('wa','','https://wa.me/'+intl(q[1])));d.querySelectorAll('a').forEach((a,k)=>{a.setAttribute('aria-label',(k?'واتساب ':'اتصال ')+q[0]);a.style.cssText='width:46px;height:46px;display:grid;place-items:center;color:#0b4fb3'});m.append(d)});if(m.children.length)B.append(m);
 big(false);pinsUp();if(map)map.easeTo({center:x.ll,zoom:Math.max(map.getZoom(),14.5),padding:{top:120,bottom:shH(),left:0,right:0},duration:700})}
// الاتجاهات: الوقت والمسافة والخطوات قبل ما يبدأ
const sum=(r,k)=>r.reduce((a,l)=>a+l[k],0),via=r=>{const o={};r.forEach(l=>l.m.forEach((m,i)=>{if(m.name)o[m.name]=(o[m.name]||0)+((l.m[i+1]||{at:l.len}).at-m.at)}));return Object.keys(o).sort((a,b)=>o[b]-o[a])[0]};
async function preview(){if(!stops.length)return;V='dir';frame();big(false);const tag=P={};$('#body').replaceChildren(head('أحسب الطريق...','ثواني بس',()=>home()));lines([]);pinsUp();
 let from,sim=false;try{from=await fix();me1(from)}catch(e){if(P!==tag)return;sim=true;from=[at(stops[0]).ll[0]+.02,at(stops[0]).ll[1]+.012];geoErr(e)}if(P!==tag)return;
 try{const all=await ask([from,...stops.map(x=>at(x).ll)],null,stops.length===1);if(P!==tag)return;P={from,sim,all:stops.length===1?all:[all],i:0};if(stops.length>1)P.all=[all[0].p?all:all[0]];pickRoute(0,true)}
 catch(e){if(P!==tag)return;$('#body').replaceChildren(head('خدمة الطريق ما ردت','جرّب مرة ثانية، أو افتح الوجهة في قوقل.',()=>home()),row(ab('dir','جرّب مرة ثانية',preview,'pri'),lk('go','افتح في قوقل',google(at(stops[0])))));setSheet()}}
const jamNote=d=>{const p=el('p',d>=120?'slow':'',d>=60?`الزحمة تزيده ${mins(d)}.`:'الطريق سالك، ما فيه زحمة تذكر.');p.style.marginTop='-8px';return p};
const google=w=>`https://www.google.com/maps/dir/?api=1&destination=${w.ll[1]},${w.ll[0]}&travelmode=driving&dir_action=navigate`;
function pickRoute(i,fit){P.i=i;const r=P.all[i],t=sum(r,'time'),v=via(r),e=el('em','',mins(t)),B=$('#body');lines(r);const o=P.all.filter((_,j)=>j!==i);['alt1','alt2'].forEach((id,k)=>draw(id,o[k]?o[k][0].p:[]));
 pinsUp();if(P.all.length>1)P.all.forEach((x,j)=>{const b=el('div','tm'+(j===i?' on':''),mins(sum(x,'time'))),p=x[0].p;b.onclick=ev=>{ev.stopPropagation();pickRoute(j)};pins.push(new maplibregl.Marker({element:b}).setLngLat(p[Math.floor(p.length*(.4+.12*j))]).addTo(map))});
 const m=el('div','more');r.forEach((l,k)=>{l.m.forEach((q,j)=>{if(q.t<4&&j)return;const d=el('div','st');d.innerHTML=icon(q.t).replace(/#fff/g,'currentColor');const end=[4,5,6].includes(q.t);d.append(el('span','',end?'توصل '+at(stops[k]).n:say(q)));if(!end)d.append(el('small','',far((l.m[j+1]||{at:l.len}).at-q.at)));m.append(d)})});
 B.replaceChildren(head([e,` (${far(sum(r,'len'))})`],(v?'عن طريق '+v+'. ':'')+`توصل ${clock(t)}${r[0].live?'.':'، بدون حساب الزحمة.'}`,()=>home()),...(r[0].live?[jamNote(sum(r,'delay'))]:[]),row(!P.sim&&ab('go','ابدأ',()=>start(false),'pri'),ab('play','معاينة',()=>start(true),P.sim?'pri':''),ab('route','الخطوات',()=>big(!$('#sheet').classList.contains('big')))),m);setSheet();
 if(fit)requestAnimationFrame(()=>P&&P.all&&fitAll([P.from,...P.all.flatMap(x=>x.flatMap(l=>l.p))]))}
const clock=s=>new Date(Date.now()+s*1000).toLocaleTimeString('ar-SA-u-nu-latn',{hour:'numeric',minute:'2-digit'});
function me1(ll){here=ll;ls.set('geo',1);if(!map)return;if(!dot)dot=new maplibregl.Marker({element:el('div','dot')}).setLngLat(ll).addTo(map);else dot.setLngLat(ll).addTo(map)}
// وين وجهك: مخروط أزرق قدام نقطة موقعك
let cmp=false;function compass(){if(cmp||!window.DeviceOrientationEvent)return;cmp=true;const go=()=>{for(const k of['deviceorientationabsolute','deviceorientation'])addEventListener(k,e=>{const h=e.webkitCompassHeading!=null?e.webkitCompassHeading:e.absolute&&e.alpha!=null?360-e.alpha:null;if(h==null||!dot||!map)return;const d=dot.getElement();d.classList.add('hd2');d.style.setProperty('--h',h-map.getBearing()+'deg')})};const q=DeviceOrientationEvent.requestPermission;q?q.call(DeviceOrientationEvent).then(s=>s==='granted'?go():0).catch(()=>{cmp=false}):go()}
$('#back').onclick=()=>home(V==='place'||V==='res');$('#loc').onclick=async()=>{try{compass();me1(await fix());$('#loc').classList.add('on');map.easeTo({center:here,zoom:15.5,padding:{top:0,bottom:shH(),left:0,right:0}})}catch(e){geoErr(e)}};
const layUi=()=>{$('#lay').setAttribute('aria-pressed',sat);document.body.classList.toggle('sat',sat)};layUi();$('#lay').onclick=()=>{sat=!sat;ls.set('sat',sat);layUi();setSat(map,sat);toast(sat?'قمر صناعي':'خريطة عادية',1500)};
$('#trf').onclick=()=>{trf=!trf;ls.set('trf',trf);trafUp();toast(trf?'الزحمة ظاهرة':'الزحمة مخفية',1500)};
$('#tilt').onclick=()=>{const on=map.getPitch()<20;map.easeTo({pitch:on?58:0,bearing:on?-15:0,zoom:on?Math.max(map.getZoom(),15.3):map.getZoom()});$('#tilt').setAttribute('aria-pressed',on)};
$('#av').onclick=()=>{$('#mew').hidden=$('#syw').hidden=$('#ttw').hidden=!D.boss;syUi();pnUi();$('#me').replaceChildren(...names());$('#me').value=me||'';$('#hq').textContent=hq?'موقع الحلقة محفوظ. غيّره لموقعي الحالي':'احفظ موقعي الحالي كموقع الحلقة';$('#menu').hidden=false;$('#av').setAttribute('aria-expanded',true);$('#shut').focus()};
$('#shut').onclick=()=>{$('#menu').hidden=true;$('#av').setAttribute('aria-expanded',false)};$('#menu').onclick=e=>{if(e.target===$('#menu'))$('#shut').onclick()};addEventListener('keydown',e=>{if(e.key==='Escape')$('#shut').onclick()});
// البحث: الطلاب على الجهاز. والأماكن ما تنرسل للخدمة إلا إذا ضغط «ابحث في الخريطة»
const hit=(ic,t,sub,f)=>{const b=ab(ic,'',f),d=el('div','',t);if(sub)d.append(el('span','',sub));b.append(d);return b};
$('#q').onfocus=e=>e.target.select();
$('#q').oninput=e=>{const n=x=>x.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s/g,''),raw=e.target.value.trim(),q=n(raw),h=$('#hits');h.hidden=!q;if(!q)return;
 h.replaceChildren(...D.s.map((s,i)=>[s,i]).filter(([s])=>n(s.n).includes(q)).map(([s,i])=>hit('pin',s.n,s.a,()=>{h.hidden=true;show(i)})),hit('find',`ابحث في الخريطة عن «${raw}»`,'مطعم، حديقة، مسجد، شارع',()=>places(raw)))};
$('#q').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const b=$('#hits button');if(b)b.click();e.target.blur()}};
async function places(q){const h=$('#hits');h.hidden=false;h.replaceChildren(el('button','','أبحث...'));const c=here||[46.68,24.65];
 try{const r=await fetch(`https://photon.komoot.io/api/?limit=8&bbox=46.2,24.2,47.3,25.2&lon=${c[0].toFixed(2)}&lat=${c[1].toFixed(2)}&q=${encodeURIComponent(q)}`);if(!r.ok)throw 0;const f=(await r.json()).features.filter(x=>x.properties.name||x.properties.street);
  h.replaceChildren(...f.map(x=>{const p=x.properties,t=p.name||p.street,a=[p.name&&p.street,p.district||p.locality,p.city].filter(Boolean).join('، ');return hit('pin',t,a,()=>{h.hidden=true;show({n:t,a,ll:x.geometry.coordinates})})}));if(!f.length)h.replaceChildren(el('button','','ما لقيت شي بهالاسم'))}
 catch(e){h.replaceChildren(el('button','','البحث ما رد. تأكد من النت وجرّب.'))}}
$('#me').onchange=e=>{setMe(e.target.value);home()};
$('#out').onclick=async()=>{if(sc&&tok)await gh({method:'DELETE'},tok,COMM+sc.id).catch(()=>{});if(canPush)try{const s=await(await navigator.serviceWorker.ready).pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}for(const k of['code','me','plans','dist','lead','seen','dirty','tok','tt','hq','rd','rc','rq','rn','sc','tr','abs','inb'])ls.set(k,null);location.reload()};
const fix=()=>new Promise((f,x)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>f([p.coords.longitude,p.coords.latitude]),x,{enableHighAccuracy:true,timeout:15000,maximumAge:5000}):x({code:2}));
const geoErr=e=>toast(e&&e.code===1?'الموقع مقفل على هالصفحة. افتح إعدادات الجوال، ثم خدمات الموقع، ثم المتصفح، واختر «أثناء الاستخدام».':'ما قدرت أحدد موقعك. اطلع لمكان مفتوح وجرّب.',6000);
$('#hq').onclick=async()=>{try{hq=await fix();ls.set('hq',hq);toast('انحفظ موقع الحلقة على جوالك.');$('#menu').hidden=true;home()}catch(e){geoErr(e)}};

// ---------- الملاحة ----------
let N=null,car,watch=null,wake=null;
const carEl=c=>{const e=el('div','car');e.innerHTML='<svg viewBox="0 0 46 62"><rect x="6" y="3" width="34" height="56" rx="11" fill="#0E2338"/><rect x="8" y="5" width="30" height="52" rx="9" fill="currentColor"/><path d="M12 20q11-7 22 0l-2 8H14z" fill="#13263a"/><path d="M14 46h18l2 6q-11 4-22 0z" fill="#13263a"/><rect x="14" y="30" width="18" height="14" rx="3" fill="#fff" opacity=".35"/><path d="M10 8h7M29 8h7" stroke="#fff8d8" stroke-width="3" stroke-linecap="round"/></svg>';e.style.color=c;return e};
async function lockScreen(){try{wake=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(N&&!document.hidden)lockScreen()});
function start(demo){const from=P.from,legs=P.all[P.i];speak('بسم الله');['alt1','alt2'].forEach(i=>draw(i,[]));if(dot)dot.remove();
 const v=D.v.find(v=>v.n===me);N={list:[...stops],slot:demo?'':tripSlot(),k:0,legs,i:0,along:0,off:0,said:{},follow:true,demo,pos:from,head:0,speed:0,done:[],asking:0,arrived:false};
 if(N.slot&&!went(N.slot)&&inPlan(N.slot))mark1(N.slot,'go',1);else if(N.slot&&went(N.slot))tripOpen(N.slot,stops.filter(x=>typeof x==='number'));$('#home').hidden=true;$('#nav').hidden=false;document.body.classList.add('nv');pins.forEach(p=>p.remove());
 pins=N.list.map((x,k)=>new maplibregl.Marker({element:pinEl(at(x),k),anchor:'bottom'}).setLngLat(at(x).ll).addTo(map));
 car=new maplibregl.Marker({element:carEl(v?v.c:'#f2b632'),rotationAlignment:'map',pitchAlignment:'map'}).setLngLat(from).addTo(map);
 $('#spd').hidden=demo;$('#xtra').hidden=true;$('#more').setAttribute('aria-expanded',false);lines(legs);card();speak(`طريقك إلى ${at(N.list[0]).n}`);lockScreen();
 if(demo)N.tick=setInterval(simulate,1000);else watch=navigator.geolocation.watchPosition(p=>{const c=p.coords;move([c.longitude,c.latitude],c.speed,c.heading,c.accuracy)},e=>{if(e.code===1){geoErr(e);finish()}},{enableHighAccuracy:true,maximumAge:0,timeout:20000});
 move(from,0,null,10)}
function simulate(){const l=N.legs[0];if(!l||N.arrived)return;const v=Math.max(8,l.len/45),a=Math.min(l.len,N.along+v);let i=N.i;while(i<l.c.length-2&&l.c[i+1]<a)i++;const s=l.c[i+1]-l.c[i]||1,f=(a-l.c[i])/s,p=l.p[i],q=l.p[i+1];move([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],12,bear(p,q),5)}
// أقرب نقطة على الطريق من الموقع الحالي
function snap(l,pos,from){let best={d:1e9};const scan=(a,b)=>{for(let i=a;i<b;i++){const p=l.p[i],q=l.p[i+1],kx=Math.cos(pos[1]*rad),dx=(q[0]-p[0])*kx,dy=q[1]-p[1],n=dx*dx+dy*dy,f=n?Math.min(1,Math.max(0,((pos[0]-p[0])*kx*dx+(pos[1]-p[1])*dy)/n)):0,s=[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f],d=gap(s,pos);if(d<best.d)best={d,i,s,along:l.c[i]+(l.c[i+1]-l.c[i])*f}}};
 const n=l.p.length-1;scan(Math.max(0,from-4),Math.min(n,from+80));if(best.d>40)scan(0,n);return best}
function move(pos,speed,heading,acc){if(!N)return;const prev=N.pos;here=pos;N.pos=pos;N.speed=speed>0?speed:0;const l=N.legs[0];if(!l)return;const s=snap(l,pos,N.i),lim=Math.max(40,Math.min(100,(acc||0)*1.5));
 if(s.d<=lim){N.off=0;N.i=s.i;N.along=s.along}else if((acc||0)<80)N.off++;
 if(N.off>=3&&!N.asking&&Date.now()-(N.last||0)>8000)again();else if(tt&&!N.demo&&!N.off&&!N.arrived&&!N.asking&&leftT(l,N.along)>120&&Date.now()-(N.last||(N.last=Date.now()))>180000)again(true);
 const onIt=s.d<25,p=onIt?s.s:pos;if(onIt&&l.p[s.i+1])N.head=bear(l.p[s.i],l.p[s.i+1]);else if(heading!=null&&!isNaN(heading)&&N.speed>1.5)N.head=heading;else if(gap(prev,pos)>6)N.head=bear(prev,pos);
 car.setLngLat(p).setRotation(N.head);
 if(N.follow)map.easeTo({center:p,bearing:N.head,pitch:60,zoom:N.speed>22?15.6:N.speed>12?16.4:17.2,padding:{top:Math.min(260,innerHeight*.35),bottom:$('#card').offsetHeight-30,left:0,right:0},duration:950,easing:t=>t,essential:true});
 guide(l);sendLoc()}
async function again(quiet){N.asking=1;N.last=Date.now();if(!quiet){$('#dist').textContent='';$('#txt').textContent='أعيد حساب الطريق...'}const oldV=via([N.legs[0]]),oldT=leftT(N.legs[0],N.along);const mineN=N;try{const legs=await ask([N.pos,...N.list.slice(N.k).map(x=>at(x).ll)],N.speed>3?N.head:null);if(N!==mineN)return;if(quiet&&(N.arrived||N.off||!legs[0].live)){N.asking=0;return}N.legs=legs;N.i=0;N.along=0;N.off=0;N.said={};lines(legs);if(!quiet)speak('عدّلت لك الطريق',true);else if(via([legs[0]])!==oldV)speak(`غيّرت لك الطريق عشان الزحمة. باقي ${mins(legs[0].time)}`,true);else if(legs[0].time-oldT>180)speak(`زادت الزحمة قدامك. باقي ${mins(legs[0].time)}`)}catch(e){if(N===mineN&&!quiet)toast('ما قدرت أعيد حساب الطريق. بحاول مرة ثانية.')}if(N===mineN)N.asking=0}
function guide(l){const left=Math.max(0,l.len-N.along),t=leftT(l,N.along),who=at(N.list[N.k]);
 $('#spd b').textContent=Math.round(N.speed*3.6);$('#eta b').textContent=mins(t);$('#eta span').textContent=`${far(left)} · توصل ${clock(t)}`;const cur=l.m.filter(m=>m.at<=N.along+5).pop();$('#road').hidden=!(cur&&cur.name)||!N.follow||N.arrived;if(cur)$('#road').textContent=cur.name;
 if(!N.arrived&&(left<35||gap(N.pos,who.ll)<45)){N.arrived=true;tellNear('here',N.list[N.k]);$('#rem').hidden=true;$('#card').className='at';$('#road').hidden=true;$('#xtra').hidden=false;setSheet();$('#turn').className='at';$('#ico').innerHTML=icon(4);$('#dist').textContent='وصلت';$('#txt').textContent=who.n;$('#next').hidden=true;speak(`وصلت بيت ${who.n}`.replace('بيت الحلقة','الحلقة'),true);return}
 if(N.arrived||N.asking)return;if(t<=300)tellNear('soon',N.list[N.k],mins(t));remind(t,who);$('#turn').className='';
 const j=l.m.findIndex(m=>m.at>N.along+8&&m.t>3),m=j<0?l.m[l.m.length-1]:l.m[j],d=Math.max(0,m.at-N.along),x=l.m[j+1],txt=say(m);
 $('#ico').innerHTML=icon(m.t);$('#dist').textContent=far(d);$('#txt').textContent=txt;
 const soon=x&&x.at-m.at<160&&![4,5,6].includes(m.t);$('#next').hidden=!soon;if(soon){$('#next').textContent='وبعدها '+say(x);$('#next').style.top=$('#turn').getBoundingClientRect().bottom-10+'px'}
 const v=Math.max(N.speed,6),k=j+':';if(d<Math.max(35,v*4)){if(!N.said[k+2]){N.said[k+2]=N.said[k+1]=1;speak(txt+(soon?'، وبعدها '+say(x):''),true)}}else if(d<Math.max(250,v*20)&&!N.said[k+1]){N.said[k+1]=1;speak(`بعد ${far(d)}، ${txt}`)}else if(d>1200&&!N.said[k+0]){N.said[k+0]=1;speak(`كمّل سيده ${far(d)}`)}}
// تذكير لكل طالب: قبل ٥ دقايق رسالة، وقبل دقيقة اتصال
function remind(t,w){const q=(w.tel||[])[0];if(!q||t>300)return;const k=N.k+(t<=60?'c':'m');N.rem=N.rem||{};if(N.rem[k])return;N.rem[k]=N.rem[N.k+'m']=1;const n=intl(q[1]),m=mins(t),a=$('#ract'),call=t<=60,to=q[0]==='الطالب'?w.n:`${q[0]} (${w.n})`;
 $('#rem b').textContent=call?`باقي دقيقة على ${w.n}`:`باقي ${m} على ${w.n}`;$('#rem span').textContent=call?'اتصل عليه وقل له: اخرج.':'أرسل له إنك قريب.';
 a.innerHTML=IC[call?'call':'wa'];a.append(call?'اتصل':'أرسل');a.setAttribute('aria-label',(call?'اتصل على ':'أرسل إلى ')+to);if(call){a.href='tel:+'+n;a.removeAttribute('target')}else{a.href=`https://wa.me/${n}?text=${encodeURIComponent(`السلام عليكم، باقي ${m} وأوصل، خلك جاهز`)}`;a.target='_blank';a.rel='noopener'}
 $('#rem').hidden=false;$('#rem').style.top=$('#turn').getBoundingClientRect().bottom+(($('#next').hidden)?10:44)+'px';if(navigator.vibrate)navigator.vibrate([300,150,300]);speak(call?`باقي دقيقة على ${w.n}. اتصل عليه يطلع`:`باقي ${m} على ${w.n}. أرسل له رسالة`)}
$('#rx').innerHTML=IC.x;$('#rx').onclick=()=>$('#rem').hidden=true;$('#ract').addEventListener('click',()=>setTimeout(()=>$('#rem').hidden=true,400));
function card(){$('#rem').hidden=true;$('#card').className='';$('#xtra').hidden=true;setSheet();const i=N.list[N.k],w=at(i),h=i==='hq',t=(w.tel||[])[0],back=plans[sel]&&plans[sel][1]&&!free;$('#stop b').textContent=w.n;$('#stop span').textContent=`المحطة ${N.k+1} من ${N.list.length}`;
 $('#ok').textContent=h?'وصلت الحلقة':back?'نزل':'ركب';$('#no').hidden=h;$('#no').textContent=back?'تجاوزه':'ما ركب';$('#call').hidden=$('#wa').hidden=!t;
 if(t){const n=intl(t[1]);$('#call').href='tel:+'+n;$('#call').textContent='اتصال على '+(t[0]==='الطالب'?'الطالب':t[0]);$('#wa').href=`https://wa.me/${n}?text=${encodeURIComponent('السلام عليكم، أنا عند الباب')}`}
 $('#gm').href=google(w)}
async function step(ok){const q=N.list[N.k],sl=N.slot;if(ok)N.done.push(q);if(sl&&typeof q==='number')rec(sl,q,ok);N.k++;if(N.k>=N.list.length){const n=N.done.filter(x=>x!=='hq').length;speak('خلصت المشوار، الله يعطيك العافية',true);toast(`خلصت المشوار. ${n} من ${N.list.filter(x=>x!=='hq').length} تم.`,6000);if(sl&&went(sl))mark1(sl,'end',1);finish();if(sl&&rd[sl])rideView(+sl.slice(-1));return}
 N.legs=N.legs.slice(1);N.i=0;N.along=0;N.off=0;N.said={};N.arrived=false;$('#turn').className='';lines(N.legs);card();speak(`المحطة الجاية ${at(N.list[N.k]).n}`,true);if(!N.demo&&gap(N.pos,N.legs[0].p[0])>60)again();else move(N.pos,N.speed,null,10)}
function finish(){$('#rem').hidden=true;if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;if(N&&N.tick)clearInterval(N.tick);if(car)car.remove();car=null;if(wake){wake.release().catch(()=>{});wake=null}N=null;$('#re').hidden=true;$('#next').hidden=true;map.easeTo({padding:{top:0,bottom:0,left:0,right:0},duration:0});home()}
$('#ok').onclick=()=>step(true);$('#no').onclick=()=>step(false);$('#end').onclick=finish;
$('#more').onclick=()=>{const x=$('#xtra');x.hidden=!x.hidden;$('#more').setAttribute('aria-expanded',!x.hidden);setSheet()};
$('#re').onclick=()=>{N.follow=true;$('#re').hidden=true;move(N.pos,N.speed,null,10)};
$('#view').onclick=()=>{N.follow=false;$('#road').hidden=true;$('#re').hidden=false;fitAll(N.legs.flatMap(l=>l.p))};
const muteUi=()=>{$('#mute').setAttribute('aria-pressed',muted);$('#mute').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${muted?'<path d="M17 9l5 6M22 9l-5 6"/>':'<path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>'}</svg>`};
$('#mute').onclick=()=>{muted=!muted;ls.set('mute',muted||null);if(muted)speechSynthesis.cancel();muteUi()};muteUi();

async function enter(){$('#lock').hidden=true;hq=ls.get('hq')||D.hq||null;if(D.me)setMe(D.me);planUp();choose();home();syncUp();if(location.hash==='#ride'){history.replaceState(null,'','./');setTimeout(()=>{if(!N)rideView()},1500)}if(!map)try{await mapUp();if(!N&&V==='home')home();ls.get('geo')?fix().then(l=>{if(!N)me1(l)}).catch(()=>{}):navigator.permissions&&navigator.permissions.query({name:'geolocation'}).then(p=>p.state==='granted'&&fix().then(l=>{if(!N)me1(l)})).catch(()=>{})}catch(e){toast('المتصفح ما قدر يشغّل الخريطة: '+e.message,8000)}}
addEventListener('resize',setSheet);addEventListener('load',async()=>{const c=ls.get('code');if(c)try{D=await open(c);return enter()}catch(e){if(e.name==='OperationError'){for(const k of['code','me','dist','lead','seen','dirty','tok','tt','rd','rc','rq','rn','sc','tr','abs','inb'])ls.set(k,null);me=null;$('#lockmsg').textContent='رمزك توقف. اطلب رمز جديد من المدير.'}else $('#lockmsg').textContent='ما قدرت أحمّل البيانات. تأكد من النت.'}$('#lock').hidden=false});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
