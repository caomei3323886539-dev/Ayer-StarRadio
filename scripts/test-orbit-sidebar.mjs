import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startStaticServer} from './range-static-server.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const server=await startStaticServer();
const browser=await chromium.launch({executablePath:process.env.RADIO_CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const [width,height,mobile] of [[360,640,true],[420,910,true],[1280,800,false]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(server.root+'music.html');
  await p.getByRole('button',{name:'立即播放',exact:true}).waitFor();
  const panel=p.locator('#radioSidebar'),toggle=p.locator('#mobileMenu'),close=p.locator('#closeMobileMenu'),shade=p.locator('#backdrop');
  assert.equal(await panel.locator('.nav-caption').allTextContents().then(t=>t.join('/')),'音乐馆/我的音乐/工具');
  assert.equal(await panel.locator('.side-nav button').count(),9);
  assert(await panel.locator('a[href="./index.html?legacy=1"]').count());
  if(process.env.RADIO_STUDIO_LIVE==='1')assert.equal(await panel.locator('a[href="./studio/index.html"]').count(),1);
  if(mobile){
   assert(await panel.isHidden());
   assert.equal(await panel.evaluate(e=>e.inert),true);
   await toggle.tap();await p.waitForFunction(()=>document.activeElement?.id==='closeMobileMenu');
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert(await shade.isVisible());
   assert.equal(await panel.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(244, 249, 255)');
   const b=await p.evaluate(()=>[document.querySelector('#radioSidebar').getBoundingClientRect().bottom,document.querySelector('#player').getBoundingClientRect().top,document.documentElement.scrollWidth]);
   assert(b[0]<=b[1]+1,JSON.stringify(b));assert.equal(b[2],width);
   assert.equal(await panel.locator('[data-view=home]').getAttribute('aria-current'),'page');
   await p.keyboard.press('Escape');
   await p.waitForFunction(()=>document.activeElement?.id==='mobileMenu');
   assert(await shade.isHidden());
   await toggle.tap();
   const outside=await shade.boundingBox();await p.touchscreen.tap(outside.x+outside.width-12,outside.y+40);
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await toggle.tap();await close.tap();
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   await p.getByRole('button',{name:'立即播放',exact:true}).tap();
   await p.waitForFunction(()=>document.querySelector('audio').currentTime>.25);
   await toggle.tap();
   const audioTime=await p.locator('#audio').evaluate(a=>a.currentTime);
   await p.waitForFunction(t=>document.querySelector('audio').currentTime>t+.3,audioTime);
   if(width===420&&process.env.RADIO_SCREENSHOT)await p.screenshot({path:process.env.RADIO_SCREENSHOT});
   await p.locator('#playBtn').tap();
   assert.equal(await p.locator('#audio').evaluate(a=>a.paused),true);
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   await panel.getByRole('button',{name:'最近播放',exact:true}).tap();
   assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert(await p.locator('#viewRoot').getByText('Everblue',{exact:true}).isVisible());
   await toggle.tap();
   assert.equal(await panel.locator('[data-view=recent]').getAttribute('aria-current'),'page');
   await panel.getByRole('button',{name:'本机音乐与离线歌单',exact:true}).tap();
   assert(await p.locator('.unified-local').isVisible());
  }else{
   assert(await panel.isVisible());
   assert(await close.isHidden());
   await panel.getByRole('button',{name:'专辑合集',exact:true}).click();
   assert.equal(await panel.locator('[data-view=albums]').getAttribute('aria-current'),'page');
   assert(await p.locator('#viewRoot h1').isVisible());
  }
  await p.evaluate(()=>navigator.serviceWorker.ready);
  assert(await p.evaluate(async()=>Boolean(await caches.match(document.querySelector('link[href^="./music.css?"]').href))));
  assert.deepEqual(errors,[]);
  await ctx.close();console.log('ORBIT SIDEBAR PASS',width+'x'+height);
 }
}finally{await browser.close();await server.close()}
