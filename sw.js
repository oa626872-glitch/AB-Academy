const CACHE="ab-academy-62" // Refreshes the revised secretary dashboard and note-expiry behavior; // Adds daily BLASY QUEST competition
const CORE=["./","./index.html","./ab-talentova-theme.css?v=6","./mobile-polish.css","./lab3d.js","./library-articles.js","./blasy-quest.js","./manifest.webmanifest","./aqool-app-icon.png?v=1","./assets/ab-academy-logo-transparent.svg","./5A97E1A8-BD89-4A1F-AE44-E9EB3F38B43B.png","./assets/academy-hero.jpg","./assets/teacher-profile.jpg","./assets/secretary-avatars.jpg"];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)));
  self.skipWaiting();
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("ab-academy-")&&k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch",e=>{
  const req=e.request;
  const u=new URL(req.url);
  if(req.method!=="GET"||u.origin!==self.location.origin)return;
  const isPage=req.mode==="navigate"||u.pathname.endsWith("/index.html")||u.pathname.endsWith("/");
  if(isPage){
    e.respondWith(fetch(req).then(res=>{
      if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
      return res;
    }).catch(()=>caches.match(req).then(hit=>hit||caches.match("./index.html"))));
    return;
  }
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy));}
    return res;
  })));
});
self.addEventListener("push",event=>{
  let data={};
  try{data=event.data?event.data.json():{}}catch(_){data={body:event.data?.text?.()||""}}
  const title=String(data.title||"عُقُول");
  const options={
    body:String(data.body||"لديك إشعار جديد من الأكاديمية"),
    icon:"./aqool-app-icon.png?v=1",
    badge:"./aqool-app-icon.png?v=1",
    tag:String(data.tag||"ab-academy-notification"),
    data:{url:String(data.url||"./")}
  };
  event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||"./",self.location.origin).href;
  event.waitUntil((async()=>{
    const clientsList=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of clientsList){
      if(client.url.startsWith(self.location.origin)){
        await client.focus();
        if("navigate" in client)await client.navigate(target);
        return;
      }
    }
    if(self.clients.openWindow)await self.clients.openWindow(target);
  })());
});
