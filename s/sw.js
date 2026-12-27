// صفحة الطالب: إشعارات بس، والصفحة دايم من النت
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(d.title||'مروري',{body:d.body||'افتح الصفحة وشوف مرورك.',icon:'../icons/192.png',badge:'../icons/192.png',lang:'ar',dir:'rtl'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{const c=l.find(x=>x.url.startsWith(self.registration.scope));return c?c.focus():self.clients.openWindow('./')}))});
