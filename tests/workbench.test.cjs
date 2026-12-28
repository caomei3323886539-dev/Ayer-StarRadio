const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');

test('web player LRC parser keeps bilingual lines',()=>{
 const src=readFileSync('player.js','utf8');
 const start=src.indexOf('function parseLrc(src)');
 const end=src.indexOf('async function fetchJson');
 assert.ok(start>=0&&end>start,'parseLrc');
 const context={};
 vm.runInNewContext(src.slice(start,end)+'; result=parseLrc("[00:02.20]歌う\\n[00:02.20][tr]歌唱\\n[00:08.00]間奏");',context);
 assert.equal(context.result[0].text,'歌う');
 assert.equal(context.result[0].trText,'歌唱');
 assert.equal(context.result[1].text,'間奏');
});
