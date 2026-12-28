import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startStaticServer} from './range-static-server.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const count=JSON.parse(await readFile('data/tracks.json','utf8')).tracks.length;
const server=await startStaticServer(),root=server.root;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({serviceWorkers:'allow',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root);
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:30000});
 await page.waitForFunction(n=>document.querySelector('#syncLabel')?.textContent.includes(n+' 首'),count);
 const result=await page.evaluate(async()=>({scope:(await navigator.serviceWorker.ready).scope,keys:await caches.keys(),catalog:!!await caches.match(new URL('./data/tracks.json',location.href).href)}));
 assert.equal(result.scope,root);assert.ok(result.keys.some(k=>k.includes('v2-web1')||k.includes('v2-')));
 await context.setOffline(true);await page.reload();
 await page.waitForFunction(n=>document.querySelectorAll('#viewHome .track-row').length===n,count);
 await context.setOffline(false);
 await page.locator('#viewHome .track-row').first().click();
 await page.waitForFunction(()=>{const a=document.querySelector('#audio');return a.readyState>=2&&!a.paused},{},{timeout:30000});
 assert.deepEqual(errors,[]);
 console.log('PWA PASS: active worker, catalog reload, playback recovery');
 await context.close();
}finally{if(browser)await browser.close();await server.close()}
