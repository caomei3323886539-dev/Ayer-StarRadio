/* Astral Radio Engine V2.0 Beta 3: scoped shell + catalog; audio streams bypass cache. */
const BASE=new URL(self.registration.scope);
const PREFIX='ayer-star-radio-static-'+encodeURIComponent(BASE.pathname)+'-';
const CACHE=PREFIX+'v2-orbit-sections1-studio-v2';
const SHELL=['./index.html','./music.html','./music.css?v=sections1','./music.js?v=sections1','./local-library.js?v=0994','./assets/orbit-home-hero.webp','./assets/orbit-home-latest.webp','./assets/orbit-home-valley.webp','./assets/orbit-home-profile.webp','./assets/ayer-home-sky.svg','./assets/ayer-harpist.svg','./assets/nav-frame.svg','./assets/nav-home.svg','./assets/nav-discover.svg','./assets/nav-playlists.svg','./assets/nav-favorites.svg','./assets/nav-profile.svg','./manifest.webmanifest','./favicon.ico','./favicon-16x16.png','./favicon-32x32.png','./apple-touch-icon.png','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./data/tracks.json','./version.json','./cloud.html','./public.html','./studio/index.html','./studio/studio-app.css','./studio/studio-app.js','./studio/library.html','./studio/publish.html','./studio/assets/icons/overview.webp','./studio/assets/icons/catalog.webp','./studio/assets/icons/albums.webp','./studio/assets/icons/release.webp','./studio/assets/icons/pipeline.webp','./studio/assets/icons/listener.webp','./studio/assets/icons/draft.webp','./studio/assets/icons/lyrics.webp','./studio/assets/icons/shield.webp','./studio/assets/icons/brand-mark.webp','./studio/assets/icons/overview-256.webp','./studio/assets/icons/catalog-256.webp','./studio/assets/icons/albums-256.webp','./studio/assets/icons/release-256.webp','./studio/assets/icons/pipeline-256.webp','./studio/assets/icons/listener-256.webp','./studio/assets/icons/draft-256.webp','./studio/assets/icons/lyrics-256.webp','./studio/assets/icons/shield-256.webp','./studio/assets/icons/brand-mark-256.webp'];
const absolute=p=>new URL(p,BASE).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(absolute))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>(k.startsWith(PREFIX)&&k!==CACHE)||['ayer-star-radio-v0999-art-nav-20261127','ayer-star-radio-static-v2','ayer-star-radio-static-v2-beta2'].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
function offline(){return new Response('当前离线，且该资源尚未缓存。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
async function networkFirst(event,key){
 const cache=await caches.open(CACHE);
 try{const response=await fetch(event.request);if(response.ok&&response.status===200){await cache.put(key,response.clone()).catch(()=>{})}return response}catch{return await cache.match(key)||offline()}
}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||req.headers.has('range'))return;
 const rel=url.pathname.slice(BASE.pathname.length);
 if(/^(music|covers)\//.test(rel)||/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(rel))return;
 if(req.mode==='navigate'){
  if(!['','index.html','music.html','cloud.html','public.html','studio/','studio/index.html','studio/library.html','studio/publish.html'].includes(rel))return;
  // The root entry redirects to studio/ unless ?legacy=1; keep the legacy query on the network path.
  const key=absolute(rel==='studio/'?'studio/index.html':(rel||'index.html'));
  event.respondWith(networkFirst(event,key));return;
 }
 if(rel==='assets/ayer_home_harpist.webp'||/^assets\/orbit-home-[a-z]+\.webp$/.test(rel)||/^studio\/assets\/icons\/[^/]+\.webp$/.test(rel)){
  event.respondWith(networkFirst(event,req));return;
 }
 if(rel==='data/tracks.json'||rel==='version.json'||/\.(js|css|svg|webmanifest)$/i.test(rel))event.respondWith(networkFirst(event,req));
});
