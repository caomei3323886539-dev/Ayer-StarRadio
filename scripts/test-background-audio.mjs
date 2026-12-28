import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startStaticServer} from './range-static-server.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=await startStaticServer();
const b=await chromium.launch({executablePath:process.env.RADIO_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try {
 const context=await b.newContext({viewport:{width:420,height:860},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const page=await context.newPage();
 await page.addInitScript(()=>{
  window.mediaActions={};
  if(navigator.mediaSession){
   const setHandler=navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
   navigator.mediaSession.setActionHandler=(action,handler)=>{window.mediaActions[action]=handler;return setHandler(action,handler)};
  }
 });
 const mistakes=[];
 page.on('pageerror',e=>mistakes.push(e.message));
 let audioRequests=0;
 await context.route('**/music/*.mp3',async route=>{audioRequests++;await route.continue()});
 await page.goto(server.root+'music.html');
 await page.getByRole('button',{name:'立即播放'}).tap();
 await page.waitForFunction(()=>document.querySelector('audio').currentTime>.2);
 const src=await page.locator('audio').evaluate(a=>a.currentSrc);
 await page.locator('audio').evaluate(a=>{a.currentTime=38});
 await page.waitForFunction(()=>document.querySelector('audio').currentTime>=38&&!document.querySelector('audio').seeking);
 const hidden=await context.newPage();
 await hidden.goto('about:blank');await hidden.bringToFront();
 const playingFrom=await page.locator('audio').evaluate(a=>a.currentTime);
 await page.waitForFunction(previous=>document.querySelector('audio').currentTime>previous+.15,playingFrom);
 assert.equal(await page.locator('audio').evaluate(a=>a.currentSrc),src);
 // Simulate the HTMLMediaElement condition Chrome presents when its media
 // stream has stopped delivering bytes: don't actually restart the OS tab.
 await page.evaluate(()=>{
  const a=document.querySelector('audio'),play=a.play.bind(a),position=a.currentTime;
  window.audioFault={position,reloads:0};
  Object.defineProperty(a,'readyState',{configurable:true,get:()=>HTMLMediaElement.HAVE_CURRENT_DATA});
  Object.defineProperty(a,'currentTime',{configurable:true,get:()=>position});
  a.play=()=>{
   window.audioFault.reloads++;
   delete a.readyState;delete a.currentTime;a.play=play;
   return play();
  };
  a.dispatchEvent(new Event('waiting'));
 });
 await page.waitForFunction(()=>window.audioFault.reloads===1&&document.querySelector('audio').currentTime>=window.audioFault.position-.15&&document.querySelector('audio').readyState>=2,{},{timeout:15000});
 assert.equal(await page.locator('audio').evaluate(a=>a.currentSrc),src);
 assert.equal(await page.locator('audio').evaluate(a=>a.paused),false);
 await page.bringToFront();
 await page.evaluate(()=>window.mediaActions.pause());
 await page.waitForFunction(()=>document.querySelector('audio').paused);
 const before=audioRequests;
 await page.evaluate(()=>{
  window.dispatchEvent(new Event('online'));window.dispatchEvent(new Event('pageshow'));
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await page.waitForTimeout(850);
 assert.equal(await page.locator('audio').evaluate(a=>a.paused),true);
 assert.equal(audioRequests,before);
 await page.evaluate(()=>window.mediaActions.play());
 await page.waitForFunction(()=>!document.querySelector('audio').paused);
 await page.locator('audio').evaluate(a=>a.pause()); // browser/native pause, no MediaSession action
 await page.waitForTimeout(100);
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await page.waitForTimeout(850);
 assert.equal(await page.locator('audio').evaluate(a=>a.paused),true);
 await page.locator('#playBtn').tap();
 await page.waitForFunction(()=>!document.querySelector('audio').paused);
 // Cancel a confirmed stream stall from the mini-player before its retry.
 await page.evaluate(()=>{
  const a=document.querySelector('audio'),position=a.currentTime;
  Object.defineProperty(a,'readyState',{configurable:true,get:()=>HTMLMediaElement.HAVE_CURRENT_DATA});
  Object.defineProperty(a,'currentTime',{configurable:true,get:()=>position,set:()=>{}});
  a.dispatchEvent(new Event('waiting'));
 });
 await page.locator('#playBtn').tap();
 const pausedRequests=audioRequests;
 await page.waitForTimeout(6200);
 assert.equal(audioRequests,pausedRequests);
 assert.equal(await page.locator('audio').evaluate(a=>a.paused),true);
 await page.locator('audio').evaluate(a=>{delete a.readyState;delete a.currentTime});
 await page.locator('#playBtn').tap();
 await page.waitForFunction(()=>!document.querySelector('audio').paused);
 // Simulate a retry replacement with no metadata yet, then press system Stop.
 await page.evaluate(()=>{
  const a=document.querySelector('audio'),play=a.play.bind(a),position=a.currentTime;
  window.stopDuringRetry={position,started:false};
  Object.defineProperty(a,'readyState',{configurable:true,get:()=>HTMLMediaElement.HAVE_CURRENT_DATA});
  Object.defineProperty(a,'currentTime',{configurable:true,get:()=>position,set:()=>{}});
  a.play=()=>{
   window.stopDuringRetry.started=true;a.play=play;
   Object.defineProperty(a,'readyState',{configurable:true,get:()=>0});
   Object.defineProperty(a,'currentTime',{configurable:true,get:()=>0,set:()=>{}});
   window.mediaActions.stop();return Promise.reject(new DOMException('Media stopped','AbortError'));
  };
  a.dispatchEvent(new Event('waiting'));
 });
 await page.waitForFunction(()=>window.stopDuringRetry.started,{},{timeout:10000});
 const resumedAt=await page.evaluate(()=>[JSON.parse(localStorage.getItem('ayer-music-queue-v086')).position,window.stopDuringRetry.position]);
 assert(Math.abs(resumedAt[0]-resumedAt[1])<.15,'checkpoint survives Stop before the new source loads');
 await page.locator('audio').evaluate(a=>{delete a.readyState;delete a.currentTime});
 await page.locator('#playBtn').tap();
 await page.waitForFunction(()=>!document.querySelector('audio').paused);
 await page.locator('audio').evaluate(a=>{a.currentTime=Math.max(0,a.duration-.15)});
 await page.waitForFunction(old=>{const a=document.querySelector('audio');return a.currentSrc&&a.currentSrc!==old&&!a.paused&&a.currentTime>0},src,{timeout:12000});
 assert.deepEqual(mistakes,[]);
 console.log('PASS media continues when switching tabs; confirmed buffered stall recovers original position; lock-screen and native pause are respected; natural end advances');
 await context.close();
} finally {await b.close();await server.close()}
