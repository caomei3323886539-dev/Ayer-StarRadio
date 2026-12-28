import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {startStaticServer} from './range-static-server.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const {tracks}=JSON.parse(await readFile('data/tracks.json','utf8'));
const server=await startStaticServer(),root=server.root;
let browser,page,context;
const errors=[],external=[];
async function attach(c,p){
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(root))external.push(r.url())});
 await c.route(url=>/^https?:/.test(url.href)&&!url.href.startsWith(root),r=>r.abort());
}
async function waitReady(p){
 await p.waitForFunction(n=>document.querySelector('#syncLabel')?.textContent.includes(n+' 首')&&document.querySelectorAll('#viewHome .track-row').length===n,tracks.length);
}
try{
 for(const t of tracks){
  const response=await fetch(root+t.audio.path,{headers:{Range:'bytes=0-63'}});
  assert.equal(response.status,206);
 }
 browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
 page=await context.newPage();await attach(context,page);
 await page.goto(root);
 await waitReady(page);
 const first=tracks.slice().sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at))[0];
 await page.locator('#viewHome .hero [data-play]').click();
 await page.waitForFunction(({title,path})=>{
  const a=document.querySelector('#audio');
  return document.querySelector('#barTitle')?.textContent===title&&a.currentSrc.endsWith(path)&&a.readyState>=2&&!a.paused&&a.duration>0;
 },{title:first.title,path:first.audio.path},{timeout:30000});
 await page.locator('#playBtn').click();
 await page.waitForFunction(()=>document.querySelector('#audio').paused);
 await page.locator('#openPlayer').click();
 await page.waitForFunction(()=>!document.querySelector('#fullPlayer').hidden);
 await page.locator('#showVinyl').click();
 assert.equal(await page.locator('#vinylDisc').isHidden(),false);
 await page.locator('#closePlayer').click();
 await page.locator('.tabbar button[data-view=library]').click();
 await page.waitForFunction(n=>document.querySelectorAll('#viewLibrary .track-row').length===n,tracks.length);
 await page.locator('.tabbar button[data-view=library]').click();
 await page.locator('[data-filter=playlists]').click();
 await page.locator('#createPlaylist').waitFor();
 await page.goto(root+'cloud.html');await page.waitForURL(url=>url.pathname.endsWith('/Ayer-StarRadio/')||url.pathname.endsWith('/Ayer-StarRadio/index.html')||url.href.replace(/\/$/,'')===root.replace(/\/$/,''));
 await page.goto(root+'public.html');await waitReady(page);
 await page.goto(root+'music.html');await waitReady(page);
 await page.waitForFunction(()=>[...document.images].filter(img=>img.offsetParent!==null).every(img=>img.complete&&img.naturalWidth>0),{},{timeout:30000});
 const broken=await page.evaluate(()=>[...document.images].filter(img=>img.offsetParent!==null&&(!img.complete||img.naturalWidth===0)).map(img=>img.src));
 assert.deepEqual(broken,[]);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('WEB PLAYER DESKTOP PASS');
 await context.close();
 context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page=await context.newPage();await attach(context,page);
 await page.goto(root);await waitReady(page);
 await page.locator('#viewHome .featured-mobile .play-fab').click();
 await page.waitForFunction(()=>{const a=document.querySelector('#audio');return a.readyState>=2&&!a.paused&&a.currentTime>0.1},{},{timeout:30000});
 await page.locator('#openPlayer').click();
 await page.waitForFunction(()=>!document.querySelector('#fullPlayer').hidden);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('WEB PLAYER MOBILE PASS');
}finally{if(browser)await browser.close();await server.close()}
