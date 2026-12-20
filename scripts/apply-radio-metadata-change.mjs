// Apply a specifically reviewed metadata patch in a release candidate, never in the live site.
// Usage: node scripts/apply-radio-metadata-change.mjs <patch.json>
// Existing media, identity, publication status and publication dates remain immutable.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
const path='data/tracks.json',file=process.argv[2];
if(!file||process.argv.length!==3)throw Error('Pass exactly one reviewed metadata JSON file');
const patch=JSON.parse(await readFile(file,'utf8')),doc=JSON.parse(await readFile(path,'utf8'));
const keys=['title','artist','album','lyrics'];
const only=(value,allowed)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>allowed.includes(k));
if(!only(patch,['format','track_id','approved','expected','changes'])||patch.format!=='astral-radio-metadata-change-v1'||patch.approved!==true||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(patch.track_id))throw Error('Invalid approved metadata change');
if(!only(patch.changes,keys)||!Object.keys(patch.changes).length)throw Error('Only public title, artist, album and lyrics may change');
for(const [k,v] of Object.entries(patch.changes)){
 if(typeof v!=='string'||(k==='lyrics'?Buffer.byteLength(v)>1048576:v.length>200||v!==v.trim())||(['title','artist'].includes(k)&&!v))throw Error('Invalid metadata value '+k);
}
if(doc.schema_version!==1||!Array.isArray(doc.tracks)||new Set(doc.tracks.map(t=>t.track_id)).size!==doc.tracks.length)throw Error('Invalid catalog');
const track=doc.tracks.find(t=>t.track_id===patch.track_id&&t.published===true);
if(!track)throw Error('Published track not found');
const expected={updated_at:track.updated_at,...Object.fromEntries(keys.map(k=>[k,String(track[k]??'')])),audio_sha256:track.audio.sha256,cover_sha256:track.cover.sha256};
if(!isDeepStrictEqual(patch.expected,expected))throw Error('Stale or changed source metadata; export a fresh reviewed patch');
if(Object.entries(patch.changes).every(([k,v])=>v===expected[k]))throw Error('No effective change');
Object.assign(track,patch.changes,{updated_at:new Date().toISOString()});
doc.generated_at=track.updated_at;
await writeFile(path+'.tmp',JSON.stringify(doc,null,2)+'\n');await rename(path+'.tmp',path);
console.log('REVIEWED METADATA CHANGE PASS: '+track.track_id+'; '+Object.keys(patch.changes).join(', '));
