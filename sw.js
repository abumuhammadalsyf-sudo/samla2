// الشبكة أول، والمحفوظ إذا انقطع النت. ما يلمس طلبات الخرائط.
const C='athar-nav-3',F=['./','index.html','app.css','app.js','style.js','plan.js','data.enc.json','manifest.webmanifest','vendor/maplibre-gl.js','vendor/maplibre-gl.css','vendor/mapbox-gl-rtl-text.min.js','vendor/Almarai-Regular.ttf','vendor/Almarai-Bold.ttf','vendor/Almarai-ExtraBold.ttf','icons/192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('athar-nav')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request.url,{cache:'no-cache'}).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
