const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

const read = path => fs.readFileSync(path,'utf8');
const html = read('index.html');
const script = read('player.js');
const css = read('player.css');
const serviceWorker = read('sw.js');
const manifest = JSON.parse(read('manifest.webmanifest'));

test('web player shell uses relative same-origin assets',()=>{
 assert.match(html,/href="\.\/player\.css\?v=web3"/);
 assert.match(html,/src="\.\/player\.js\?v=web3"/);
 assert.match(html,/href="\.\/studio\/"/);
 assert.equal(manifest.start_url,'./');
 assert.equal(manifest.scope,'./');
 assert.ok(serviceWorker.includes("'./player.js?v=web3'"));
 assert.ok(serviceWorker.includes("'./studio/index.html'"));
});

test('catalog and version are fetched with cache busting and no-store',()=>{
 assert.match(script,/cache:\s*'no-store'/);
 assert.match(script,/\?_t=/);
 assert.match(script,/data\/tracks\.json/);
 assert.match(script,/version\.json/);
 assert.doesNotMatch(script,/jsdelivr|gcore|gh-proxy|fastly|cdn\./i);
 assert.doesNotMatch(script,/supabase\.co|supabase-js|service_role|sb_secret_/i);
});

test('player.js has valid syntax',()=>{
 const checked=spawnSync(process.execPath,['--check','player.js'],{encoding:'utf8'});
 assert.equal(checked.status,0,checked.stderr);
});

test('service worker never treats audio ranges as cached shell files',()=>{
 assert.doesNotThrow(()=>new vm.Script(serviceWorker,{filename:'sw.js'}));
 assert.match(serviceWorker,/req\.headers\.has\('range'\)/);
 assert.match(serviceWorker,/data\/tracks\.json/);
 assert.match(serviceWorker,/catalogNetwork/);
 assert.doesNotMatch(serviceWorker,/SHELL=\[[^\]]*data\/tracks\.json/);
});

test('legacy bookmarks redirect to the web player root',()=>{
 for(const file of ['music.html','cloud.html','public.html']){
  const src=read(file);
  assert.match(src,/url=\.\//);
  assert.match(src,/href="\.\/"/);
 }
});

test('dual themes and core player controls exist',()=>{
 assert.match(script,/data-theme-set="orbit"/);
 assert.match(script,/data-theme-set="sretia"/);
 assert.match(html,/id="fullPlayer"/);
 assert.match(html,/id="showVinyl"/);
 assert.match(html,/id="lyricsScroll"/);
 assert.match(css,/body\[data-theme="sretia"\]/);
 assert.match(script,/mediaSession/);
 assert.match(script,/ayer-radio-personal-v1/);
});
