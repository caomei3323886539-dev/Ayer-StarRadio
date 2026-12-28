import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startStaticServer} from './range-static-server.mjs';

const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=await startStaticServer();
const browser=await chromium.launch({executablePath:process.env.RADIO_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [width,height,mobile] of [[360,640,true],[420,910,true],[1280,800,false]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile});
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(server.root+'music.html');
  const play=p.getByRole('button',{name:'立即播放',exact:true});
  const cards=p.locator('.orbit-feature img');
  await play.waitFor();
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.orbit-feature img')).every(e=>e.complete&&e.naturalWidth>0));
  assert.equal(await cards.count(),2);
  assert.notEqual(await cards.nth(0).getAttribute('src'),await cards.nth(1).getAttribute('src'));
  const heading=await p.locator('.orbit-hero h1').textContent();
  assert.equal(heading,'Everblue');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  const pressed=async (loc,type,opts={})=>loc.dispatchEvent(type,{pointerId:11,pointerType:'touch',isPrimary:true,button:0,bubbles:true,clientX:85,clientY:85,...opts});
  await pressed(play,'pointerdown');
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.orbit-hero-play')).scale)<.97);
  assert.equal(await play.evaluate(e=>getComputedStyle(e).webkitTapHighlightColor),'rgba(0, 0, 0, 0)');
  await pressed(play,'pointermove',{clientY:120});
  assert(!((await play.getAttribute('class')).includes('radio-pressing')));
  // Keep synthetic press state separate from the playback assertion.
  await pressed(play,'pointerdown');await pressed(play,'pointercancel');
  assert(!((await play.getAttribute('class')).includes('radio-pressing')));
  // Keep synthetic press state separate from the playback assertion.
  await play[mobile?'tap':'click']();
  await p.waitForFunction(()=>document.querySelector('#nowTitle').textContent==='Everblue'&&document.querySelector('audio').readyState>=2&&document.querySelector('audio').currentTime>0);
  if(width===420&&process.env.RADIO_SCREENSHOT){await p.waitForFunction(()=>document.querySelector(".orbit-recommend .track-cover img")?.naturalWidth>0);await p.screenshot({path:process.env.RADIO_SCREENSHOT});}
  assert(!((await play.getAttribute('class')).includes('radio-pressing')));
  // Keep synthetic press state separate from the playback assertion.
  await p.locator('#openPlayer').click();
  const detail=p.locator('#detailPlay');
  await detail.waitFor();
  await pressed(detail,'pointerdown');
  assert((await detail.getAttribute('class')).includes('radio-pressing'));
  await pressed(detail,'pointerup');
  await detail.click();
  assert.equal(await detail.getAttribute('data-paused'),'true');
  await p.locator('#showLyrics').click();
  assert(await p.locator('#lyricLines').isVisible());
  await p.locator('#closeLyrics').click();
  await p.getByRole('button',{name:'本机音乐',exact:true}).click();
  assert(await p.locator('.unified-local').isVisible());
  const nav=p.locator(mobile?'.mobile-nav':'.side-nav');
  await nav.locator('[data-view="home"]').first().click();
  assert(await p.locator('.orbit-hero').isVisible());
  if(mobile){
   const box=await p.evaluate(()=>[document.querySelector('.player').getBoundingClientRect().bottom,document.querySelector('.mobile-nav').getBoundingClientRect().top]);
   assert(box[0]<=box[1],'mini player must sit above nav');
   await p.locator('#mobileSearchToggle').click();
   await p.locator('#searchInput').fill('Everblue');
   assert(await p.getByRole('button',{name:'播放 Everblue',exact:true}).first().isVisible());
   await p.locator('#accountBtn').click();
   assert(await p.locator('.profile-v2').isVisible());
  }
  await p.evaluate(()=>navigator.serviceWorker.ready);
  assert(await p.evaluate(async()=>Boolean(await caches.match(new URL('./assets/orbit-home-hero.webp',location.href).href))));
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log('ORBIT HOME PASS',width+'x'+height);
 }
 const ctx=await browser.newContext({reducedMotion:'reduce'}),p=await ctx.newPage();
 await p.goto(server.root+'music.html');
 const play=p.locator('.orbit-hero-play');
 await play.dispatchEvent('pointerdown',{pointerId:1,isPrimary:true,button:0});
 assert.deepEqual(await play.evaluate(e=>[getComputedStyle(e).scale,getComputedStyle(e).filter]),['1','brightness(0.86)']);
 await ctx.close();
}finally{await browser.close();await server.close()}
