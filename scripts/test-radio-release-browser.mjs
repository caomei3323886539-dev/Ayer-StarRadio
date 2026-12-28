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
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(root))external.push(new URL(r.url()).hostname)});
 await c.route(url=>/^https?:/.test(url.href)&&!url.href.startsWith(root),r=>r.abort());
}
async function waitReady(p){
 await p.waitForFunction(n=>document.querySelector('#syncLabel')?.textContent.includes(String(n)+' 首'),tracks.length);
}
try{
 for(const t of tracks){
  const response=await fetch(root+t.audio.path,{headers:{Range:'bytes=0-63'}});
  assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 0-63/'+t.audio.bytes);
 }
 browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
 page=await context.newPage();await attach(context,page);
 await page.goto(root);await waitReady(page);
 const ordered=[...tracks].sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));
 for(const t of ordered.slice(0,Math.min(3,ordered.length))){
  await page.locator('#viewHome .track-row[data-play="'+t.track_id+'"]').click();
  await page.waitForFunction(({title,path})=>{
   const a=document.querySelector('#audio');
   return document.querySelector('#barTitle')?.textContent===title&&a.currentSrc.endsWith(path)&&!a.paused&&a.duration>0;
  },{title:t.title,path:t.audio.path},{timeout:30000});
 }
 await page.locator('#viewHome [data-fav]').first().click();
 await page.locator('.tabbar button[data-view=library]').click();
 await page.locator('[data-filter=playlists]').click();
 await page.locator('#createPlaylist').click();
 await page.locator('#modalInput').fill('Beta2 test');
 await page.locator('#modalConfirm').click();
 await page.waitForFunction(()=>document.querySelector('#viewPlaylists')?.textContent.includes('Beta2 test'));
 const personal=await page.evaluate(()=>JSON.parse(localStorage.getItem('ayer-radio-static-personal-v1')));
 assert.equal(personal.favorites.length,1);
 await page.goto(root+'cloud.html');await waitReady(page);
 await page.goto(root+'public.html');await waitReady(page);
 await page.goto(root+'music.html');await waitReady(page);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('RELEASE BROWSER PASS');
 await context.close();
 context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page=await context.newPage();await attach(context,page);
 await page.goto(root);await waitReady(page);
 await page.locator('#viewHome .track-row').first().click();
 await page.waitForFunction(()=>{const a=document.querySelector('#audio');return a.readyState>=2&&!a.paused},{},{timeout:30000});
 console.log('MOBILE PLAYBACK PASS');
}finally{if(browser)await browser.close();await server.close()}
