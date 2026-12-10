// One-time public catalog export; no private tables, credentials or signed URLs are saved.
import {mkdir,writeFile,rename,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
const expected=Number(process.env.EXPECTED_TRACKS||12);
let source='';
try{source=execFileSync('git',['show','main:music.js'],{encoding:'utf8'})}catch{try{source=execFileSync('git',['show','origin/main:music.js'],{encoding:'utf8'})}catch{}}
const api=process.env.RADIO_SOURCE_URL||source.match(/const API='([^']+)'/)?.[1];
const key=process.env.RADIO_PUBLISHABLE_KEY||source.match(/const PUBLISHABLE='([^']+)'/)?.[1];
if(!api||!key||!key.startsWith('sb_publishable_'))throw new Error('Source configuration missing; use only the public publishable key.');
const root=new URL(api);if(root.protocol!=='https:')throw new Error('HTTPS required');
const headers={apikey:key};
async function request(url,options={}){const response=await fetch(url,{...options,signal:AbortSignal.timeout(120000)});if(!response.ok)throw new Error('Request failed: '+response.status);return response}
const fields='track_id,title,artist,album,lyrics,published,published_at,updated_at';
const url=new URL('/rest/v1/radio_publications',root);url.searchParams.set('select',fields);url.searchParams.set('published','eq.true');url.searchParams.set('order','published_at.desc');
const list=await (await request(url,{headers})).json();
if(!Array.isArray(list)||list.length!==expected||new Set(list.map(t=>t.track_id)).size!==expected)throw new Error('Unexpected publication count; no catalog written.');
const ext={'audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/wave':'wav','image/png':'png','image/webp':'webp','image/jpeg':'jpg'};
async function media(t,kind){
 const signed=await (await request(new URL('/functions/v1/ayer-public-media',root),{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({track_id:t.track_id,kind})})).json();
 const link=new URL(signed.url,root);if(link.origin!==root.origin||link.protocol!=='https:')throw new Error('Unexpected media origin');
 const response=await request(link);const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 const suffix=ext[type];if(!suffix||!(kind==='audio'?type.startsWith('audio/'):type.startsWith('image/')))throw new Error('Unexpected media type: '+type);
 const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length||bytes.length>=100*1024*1024)throw new Error('Invalid file size');
 const name=(kind==='audio'?'music':'covers')+'/'+t.track_id+'.'+suffix;
 await mkdir(path.dirname(name),{recursive:true});await writeFile(name+'.part',bytes);await rename(name+'.part',name);
 return {path:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),mime:type};
}
const tracks=[];
for(const t of list){
 if(t.published!==true||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t.track_id))throw new Error('Invalid publication');
 const audio=await media(t,'audio'),cover=await media(t,'cover');
 tracks.push({track_id:t.track_id,title:String(t.title),artist:String(t.artist||''),album:String(t.album||''),lyrics:String(t.lyrics||''),published:true,published_at:t.published_at,updated_at:t.updated_at,audio,cover});
 console.log('Verified transfer '+tracks.length+'/'+expected);
}
const total=tracks.reduce((n,t)=>n+t.audio.bytes+t.cover.bytes,0);
if(process.env.EXPECTED_TOTAL_BYTES&&total!==Number(process.env.EXPECTED_TOTAL_BYTES))throw new Error('Source asset bytes changed; do not publish until inventory is rechecked.');
await mkdir('data',{recursive:true});await writeFile('data/tracks.json.part',JSON.stringify({schema_version:1,generated_at:new Date().toISOString(),tracks},null,2)+'\n');await rename('data/tracks.json.part','data/tracks.json');
console.log('Catalog complete: '+tracks.length+' tracks, '+tracks.reduce((n,t)=>n+t.audio.bytes+t.cover.bytes,0)+' bytes.');
