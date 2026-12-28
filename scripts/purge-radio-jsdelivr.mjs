#!/usr/bin/env node
// Purge jsDelivr branch caches for the live Astral Radio catalog indexes.
// Safe to rerun. Publish workflows should treat a failed purge as a warning.
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const repo=process.env.GITHUB_REPOSITORY||'caomei3323886539-dev/Ayer-StarRadio';
const branch=process.env.RADIO_PAGES_BRANCH||'pages/radio-static-v2';
const files=(process.env.RADIO_PURGE_FILES||'data/tracks.json,version.json').split(',').map(s=>s.trim()).filter(Boolean);
const strict=process.argv.includes('--strict');
const attempts=Number(process.env.RADIO_PURGE_ATTEMPTS||5);
const cdnHosts=['cdn.jsdelivr.net','fastly.jsdelivr.net','gcore.jsdelivr.net'];

function fail(message){
  if(strict){
    console.error(message);
    process.exit(1);
  }
  console.warn('::warning::'+message);
}

function purgeUrl(file){
  return `https://purge.jsdelivr.net/gh/${repo}@${branch}/${file}`;
}

function cdnUrl(host,file){
  return `https://${host}/gh/${repo}@${branch}/${file}?purgecheck=${Date.now()}`;
}

function githubRawUrl(file){
  return `https://raw.githubusercontent.com/${repo}/${branch}/${file}?purgecheck=${Date.now()}`;
}

async function fetchText(url,timeoutMs=20000){
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(timeoutMs),headers:{'user-agent':'Ayer-StarRadio-jsdelivr-purge'}});
  const text=await response.text();
  return {ok:response.ok,status:response.status,text};
}

function parsePurge(text){
  let body;
  try{body=JSON.parse(text)}catch{
    throw Error('Purge response is not JSON: '+text.slice(0,300));
  }
  if(!body||typeof body!=='object')throw Error('Purge response is not an object');
  if(body.status && body.status!=='finished' && body.status!=='pending'){
    throw Error('Purge status '+body.status);
  }
  const paths=body.paths&&typeof body.paths==='object'?body.paths:{};
  for(const [path,info] of Object.entries(paths)){
    if(info&&info.throttled)throw Error('Purge throttled for '+path);
    const providers=info&&info.providers&&typeof info.providers==='object'?info.providers:{};
    const values=Object.values(providers);
    if(values.length&&values.every(v=>v===false))throw Error('All CDN providers failed for '+path);
  }
  return body;
}

async function purgeFile(file){
  const url=purgeUrl(file);
  let lastError;
  for(let attempt=1;attempt<=attempts;attempt++){
    try{
      const result=await fetchText(url,25000);
      console.log(`PURGE HTTP ${result.status} ${file} attempt ${attempt}/${attempts}`);
      console.log(result.text);
      if(!result.ok)throw Error('HTTP '+result.status);
      const body=parsePurge(result.text);
      if(body.status==='pending'){
        console.log('Purge still pending for '+file);
        await delay(4000*attempt);
        continue;
      }
      console.log('PURGE OK '+file+' id='+(body.id||'unknown')+' status='+(body.status||'unknown'));
      return body;
    }catch(error){
      lastError=error;
      console.warn(`PURGE RETRY ${file} attempt ${attempt}/${attempts}: ${error.message}`);
      if(attempt<attempts)await delay(4000*attempt);
    }
  }
  throw lastError||Error('Purge failed for '+file);
}

async function readExpected(file){
  const raw=await fetchText(githubRawUrl(file),20000);
  if(!raw.ok)throw Error('GitHub raw '+file+' HTTP '+raw.status);
  return raw.text;
}

function digest(text){
  return createHash('sha256').update(text).digest('hex');
}

async function verifyCdn(file,expected){
  const expectedHash=digest(expected);
  const stale=[];
  for(const host of cdnHosts){
    try{
      const result=await fetchText(cdnUrl(host,file),20000);
      if(!result.ok){
        stale.push(host+' HTTP '+result.status);
        continue;
      }
      const hash=digest(result.text);
      if(hash!==expectedHash)stale.push(host+' stale '+hash.slice(0,12));
      else console.log('CDN MATCH '+host+' '+file);
    }catch(error){
      stale.push(host+' '+error.message);
    }
  }
  return stale;
}

if(process.argv.includes('--self-test')){
  const sample=parsePurge(JSON.stringify({
    id:'test',
    status:'finished',
    paths:{'/gh/user/repo@pages/radio-static-v2/data/tracks.json':{throttled:false,providers:{CF:true,FY:true}}}
  }));
  if(sample.status!=='finished')throw Error('self-test parse failed');
  let threw=false;
  try{parsePurge('not-json')}catch{threw=true}
  if(!threw)throw Error('self-test expected invalid JSON rejection');
  threw=false;
  try{parsePurge(JSON.stringify({status:'failed'}))}catch{threw=true}
  if(!threw)throw Error('self-test expected failed status rejection');
  console.log('PURGE SELF-TEST PASS');
  process.exit(0);
}

console.log(`Purging jsDelivr ${repo}@${branch}: ${files.join(', ')}`);
await delay(Number(process.env.RADIO_PURGE_WARMUP_MS||8000));

let failed=false;
for(const file of files){
  try{
    await purgeFile(file);
    let expected;
    try{expected=await readExpected(file)}catch(error){
      console.warn('Could not read GitHub raw '+file+': '+error.message);
      continue;
    }
    for(let attempt=1;attempt<=3;attempt++){
      const stale=await verifyCdn(file,expected);
      if(!stale.length)break;
      console.warn(`CDN still stale for ${file} (${stale.join('; ')}); retry ${attempt}/3`);
      if(attempt<3){
        await delay(8000*attempt);
        try{await purgeFile(file)}catch(error){console.warn(error.message)}
      }else{
        failed=true;
        fail(`jsDelivr still serving stale ${file} after purge: ${stale.join('; ')}`);
      }
    }
  }catch(error){
    failed=true;
    fail(`jsDelivr purge failed for ${file}: ${error.message}`);
  }
}

if(failed){
  console.warn('jsDelivr purge completed with warnings; live Pages publication was not rolled back.');
  if(strict)process.exit(1);
}else{
  console.log('JSdelivr PURGE PASS');
}
