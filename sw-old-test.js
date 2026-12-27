/* TEMPORARY test worker: behaves like an old cache-first shell worker. */
const CACHE="ab-old-test-1";
const OLD_HTML="<!doctype html><html dir=\"rtl\"><head><meta charset=utf-8><title>AB Academy</title></head><body style=\"font-family:system-ui;padding:40px;text-align:center\"><h2>شاشة قديمة من الكاش</h2><p>old cached shell</p></body></html>";
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.put("./old-shell.html", new Response(OLD_HTML,{headers:{"content-type":"text/html; charset=utf-8"}}))));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(self.clients.claim());});
self.addEventListener("fetch",e=>{const u=new URL(e.request.url); if(e.request.mode==="navigate"&&u.origin===self.location.origin){ e.respondWith(caches.match("./old-shell.html").then(hit=>hit||fetch(e.request))); }});
