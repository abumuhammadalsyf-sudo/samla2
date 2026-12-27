'use strict';
// قناة الرسائل بين المشرفين والطلاب. كل رسالة مشفّرة قبل ما توصل هنا.
// تنرسل من أكثر من طريق (وسيطين MQTT، وntfy)، ويكفي واحد يوصل. المستقبل يتجاهل المكرر.
const Net=(()=>{
 const WS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],NT='https://ntfy.sh/',subs=new Set(),te=new TextEncoder(),td=new TextDecoder();
 const len=n=>{const o=[];do{let b=n&127;n>>=7;o.push(n?b|128:b)}while(n);return o},str=s=>{const b=te.encode(s);return[b.length>>8,b.length&255,...b]},pkt=(h,b)=>new Uint8Array([h,...len(b.length),...b]);
 class Link{
  constructor(u){Object.assign(this,{u,ws:null,ok:false,id:0,ack:new Map(),wait:[],back:0,buf:new Uint8Array(0)})}
  open(){if(this.ws)return;clearTimeout(this.rt);let w;try{w=this.ws=new WebSocket(this.u,'mqtt')}catch(e){return this.drop(w)}w.binaryType='arraybuffer';const t=setTimeout(()=>this.drop(w),12000);
   w.onopen=()=>w.send(pkt(16,[...str('MQTT'),4,2,0,50,...str('at'+[...crypto.getRandomValues(new Uint8Array(10))].map(x=>x.toString(16).padStart(2,'0')).join(''))]));
   w.onmessage=e=>{const n=new Uint8Array(e.data),b=new Uint8Array(this.buf.length+n.length);b.set(this.buf);b.set(n,this.buf.length);this.buf=b;this.seen=Date.now();if(this.read(w))clearTimeout(t)};w.onclose=w.onerror=()=>{clearTimeout(t);this.drop(w)}}
  drop(w){if(w!==this.ws)return;this.ws=null;this.ok=false;this.buf=new Uint8Array(0);clearInterval(this.ping);if(w)try{w.close()}catch(e){}for(const f of this.ack.values())f(false);this.ack.clear();this.wait.splice(0).forEach(f=>f(false));if(!document.hidden)this.rt=setTimeout(()=>this.open(),Math.min(60000,2000*2**this.back++))}
  // يقرأ الحزم الكاملة، ويرجع true إذا تم الاتصال
  read(w){for(;;){const b=this.buf;let i=1,n=0,m=1,x;do{if(i>=b.length)return this.ok;if(i>4){this.drop(w);return false}x=b[i++];n+=(x&127)*m;m*=128}while(x&128);if(n>65536){this.drop(w);return false}if(b.length<i+n)return this.ok;const p=b.subarray(i,i+n),h=b[0];this.buf=b.slice(i+n);
    if(h>>4===2){if(p[1]){this.drop(w);return false}this.ok=true;this.back=0;for(const s of subs)this.sub(s.t);this.wait.splice(0).forEach(f=>f(true));this.ping=setInterval(()=>{if(Date.now()-this.seen>70000)this.drop(w);else w.send(pkt(192,[]))},25000)}
    else if(h>>4===4){const id=p[0]<<8|p[1],f=this.ack.get(id);if(f){this.ack.delete(id);f(true)}}
    else if(h>>4===3){const l=p[0]<<8|p[1],t=td.decode(p.subarray(2,2+l)),q=h>>1&3,o=2+l;if(q)w.send(pkt(64,[p[o],p[o+1]]));const s=td.decode(p.subarray(o+(q?2:0)));if(s)hit(t,s)}}}
  next(){return this.id=this.id%65535+1}
  sub(t){if(this.ok){const i=this.next();this.ws.send(pkt(130,[i>>8,i&255,...str(t),1]))}}
  un(t){if(this.ok){const i=this.next();this.ws.send(pkt(162,[i>>8,i&255,...str(t)]))}}
  async pub(t,s,keep){this.open();if(!this.ok&&!await new Promise(f=>{this.wait.push(f);setTimeout(()=>f(false),9000)}))throw 0;const i=this.next(),r=await new Promise(f=>{this.ack.set(i,f);setTimeout(()=>f(false),9000);try{this.ws.send(pkt(50|+!!keep,[...str(t),i>>8,i&255,...te.encode(s)]))}catch(e){f(false)}});this.ack.delete(i);if(!r)throw 0}
 }
 const links=WS.map(u=>new Link(u)),match=(f,t)=>f===t||(f.endsWith('/+')&&t.startsWith(f.slice(0,-1)));
 const hit=(t,s)=>{for(const x of subs)if(match(x.t,t))x.f(s)};
 const es1=s=>{if(s.es)s.es.close();s.es=null;if(!document.hidden){s.es=new EventSource(NT+s.t.replace('/+','')+'/sse'+(s.old?'?since=12h':''));s.es.onmessage=e=>{try{s.f(JSON.parse(e.data).message)}catch(x){}}}};
 const ntfy=async(t,s,keep)=>{const c=new AbortController(),k=setTimeout(()=>c.abort(),9000);try{const r=await fetch(NT+t.split('/')[0]+(keep?'':'?cache=no'),{method:'POST',body:s,signal:c.signal});if(!r.ok)throw r.status}catch(e){throw typeof e==='number'?e:0}finally{clearTimeout(k)}};
 // إذا رجع المستخدم للصفحة، نشبك من جديد على طول
 document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(subs.size)links.forEach(l=>{if(l.ws&&Date.now()-l.seen>60000)l.drop(l.ws);l.back=0;l.open()});subs.forEach(es1)});
 addEventListener('online',()=>links.forEach(l=>{l.back=0;if(subs.size)l.open()}));
 return{
  // keep: آخر رسالة تنتظر اللي ما كان فاتح. بدونها (الموقع) ما ينحفظ شي
  async pub(t,s,keep){const l=links.map(x=>x.pub(t,s,keep));if(!keep){try{return await Promise.any(l)}catch(e){return ntfy(t,s,keep)}}l.push(ntfy(t,s,keep));try{await Promise.any(l)}catch(e){throw Object.assign(Error('net'),{why:e.errors?e.errors.join('-'):''})}},
  sub(t,f,old){const s={t,f,old};subs.add(s);links.forEach(l=>l.ok?l.sub(t):l.open());es1(s);return{t,close(){subs.delete(s);if(s.es)s.es.close();if(![...subs].some(x=>x.t===t))links.forEach(l=>l.un(t))}}}
 };
})();
