import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {startStaticServer} from './range-static-server.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {tracks}=JSON.parse(await readFile('data/tracks.json','utf8'));
const server=await startStaticServer(),root=server.root;
let browser,page,context;
const errors=[],external=[];
async function waitCatalog(p){await p.waitForFunction(()=>document.querySelector('#connection')?.textContent==='GitHub 音乐馆');}
async function discover(p,mobile=false){
 await p.locator((mobile?'.mobile-nav':'.sidebar')+' button[data-view=discover]').click();
 await p.waitForFunction(n=>document.querySelectorAll('#viewRoot .track-row').length===n,tracks.length);
}
async function testSeek(p,t){
 await p.locator('#viewRoot .track-row').getByRole('button',{name:t.title,exact:true}).click();
 await p.waitForFunction(({title,path})=>{
  const a=document.querySelector('#audio');
  return document.querySelector('#nowTitle')?.textContent===title&&a.currentSrc.endsWith(path)&&a.readyState>=2&&!a.paused&&Number.isFinite(a.duration)&&a.duration>0;
 },{title:t.title,path:t.audio.path},{timeout:30000});
 await p.waitForFunction(()=>document.querySelector('#audio').currentTime>0.15,{},{timeout:12000});
 await p.locator('#playBtn').click();
 await p.waitForFunction(()=>document.querySelector('#audio').paused);
 const target=await p.locator('#audio').evaluate(a=>Math.min(a.duration*.55,a.duration-1));
 await p.waitForFunction(t=>{const a=document.querySelector('#audio');for(let i=0;i<a.seekable.length;i++)if(a.seekable.start(i)<=t&&a.seekable.end(i)>=t)return true;return false},target,{timeout:15000});
 await p.locator('#seekBar').evaluate((input,t)=>{
  const a=document.querySelector('#audio');input.value=String(100*t/a.duration);
  input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
 },target);
 await p.waitForFunction(t=>{const a=document.querySelector('#audio');return !a.seeking&&Math.abs(a.currentTime-t)<0.8},target,{timeout:15000});
 const result=await p.locator('#audio').evaluate(a=>({duration:a.duration,time:a.currentTime,src:a.currentSrc}));
 assert.ok(result.src.endsWith(t.audio.path));assert.ok(Math.abs(result.time-target)<0.8,JSON.stringify({target,...result}));
 await p.locator('#playBtn').click();
 await p.waitForFunction(t=>{const a=document.querySelector('#audio');return !a.paused&&a.currentTime>t+0.15},result.time,{timeout:12000});
 await p.locator('#playBtn').click();
 console.log('PLAY/SEEK/RESUME PASS '+t.title+' target='+target.toFixed(2)+' actual='+result.time.toFixed(2));
}
async function attachIsolation(c,p){
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(root))external.push(new URL(r.url()).hostname)});
 await c.route(url=>/^https?:/.test(url.href)&&!url.href.startsWith(root),r=>r.abort());
}
try{
 for(const t of tracks){
  const response=await fetch(root+t.audio.path,{headers:{Range:'bytes=0-63'}});
  assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 0-63/'+t.audio.bytes);
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.deepEqual(bytes,(await readFile(t.audio.path)).subarray(0,64));
  const tail=await fetch(root+t.audio.path,{headers:{Range:'bytes=-32'}});
  assert.equal(tail.status,206);assert.equal((await tail.arrayBuffer()).byteLength,32);
 }
 console.log('RANGE PREFLIGHT PASS: all catalog audio files, HTTP 206, exact bytes and suffix ranges');
 browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 context=await browser.newContext({viewport:{width:1366,height:768},serviceWorkers:'block'});
 page=await context.newPage();await attachIsolation(context,page);
 await page.goto(root+'music.html');await waitCatalog(page);await discover(page);
 for(const t of tracks)await testSeek(page,t);
 const first=page.locator('#viewRoot .track-row').first();
 await first.locator('button[aria-label^="收藏"]').click();
 await page.locator('.sidebar button[data-view=favorites]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#viewRoot .track-row').length===1);
 await page.locator('.sidebar button[data-view=playlists]').click();
 await page.getByRole('button',{name:'＋ 新建歌单',exact:true}).click();
 await page.locator('#playlistName').fill('Beta2 test');
 await page.locator('#playlistForm button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#viewRoot')?.textContent.includes('Beta2 test'));
 await discover(page);
 await page.locator('#viewRoot .track-row').first().locator('button[aria-label^="添加 "]').click();
 await page.locator('#addDialog').getByRole('button',{name:'加入',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ayer-radio-static-personal-v1')).items.length===1);
 await page.reload();await waitCatalog(page);
 await page.locator('.sidebar button[data-view=favorites]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#viewRoot .track-row').length===1);
 await page.locator('.sidebar button[data-view=playlists]').click();
 await page.waitForFunction(()=>document.querySelector('#viewRoot')?.textContent.includes('Beta2 test'));
 const personal=await page.evaluate(()=>JSON.parse(localStorage.getItem('ayer-radio-static-personal-v1')));
 assert.equal(personal.favorites.length,1);assert.equal(personal.playlists.length,1);assert.equal(personal.items.length,1);assert.ok(personal.history.length>=Math.min(tracks.length,100));
 console.log('PERSISTENCE PASS: favorite, playlist, playlist item, history after reload');
 await page.goto(root+'cloud.html');await page.waitForURL('**/music.html');
 await page.goto(root+'public.html');await page.waitForURL('**/music.html');
 await page.goto(root+'index.html?legacy=1');await page.waitForFunction(()=>document.querySelector('#bootNotice')?.style.display==='none');
 assert.equal(new URL(page.url()).searchParams.get('legacy'),'1');
 console.log('REDIRECT AND LEGACY PASS');
 await context.close();
 context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 page=await context.newPage();await attachIsolation(context,page);
 await page.goto(root+'music.html');await waitCatalog(page);await discover(page,true);
 await page.locator('#viewRoot .track-row .tile-title').first().click();
 await page.waitForFunction(()=>{const a=document.querySelector('#audio');return a.readyState>=2&&!a.paused&&a.currentTime>0.15},{},{timeout:30000});
 console.log('MOBILE PLAYBACK PASS');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('PASS: all catalog playback/seek/resume tests, persistence, legacy, mobile, zero external requests');
}catch(e){
 console.error('BROWSER VERIFICATION FAILED:',e);
 if(page){try{console.error('MEDIA STATE:',await page.locator('#audio').evaluate(a=>({src:a.currentSrc,time:a.currentTime,duration:a.duration,paused:a.paused,seeking:a.seeking,readyState:a.readyState,error:a.error?.message,seekable:Array.from({length:a.seekable.length},(_,i)=>[a.seekable.start(i),a.seekable.end(i)])})));}catch{}
 try{await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/browser-failure.png',fullPage:true})}catch{}
 }
 console.error('PAGE ERRORS:',errors,'EXTERNAL REQUESTS:',external);throw e;
}finally{if(browser)await browser.close();await server.close()}
