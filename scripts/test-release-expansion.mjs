// The simulated 13th track exists only in a temporary directory, never in Git.
import {mkdtemp,mkdir,copyFile,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=process.cwd(),script=resolve('scripts/prepare-radio-release.mjs');
const original=JSON.parse(await readFile('data/tracks.json','utf8'));
const folder=await mkdtemp(join(tmpdir(),'radio-release-fixture-'));
const id='00000000-0000-4000-8000-000000000013';
const a=original.tracks[0],audioExt=a.audio.path.split('.').pop(),coverExt=a.cover.path.split('.').pop();
const audio='music/'+id+'.'+audioExt,cover='covers/'+id+'.'+coverExt;
const manifest='releases/pending/'+id+'.json';
const info={track_id:id,title:'ISOLATED RELEASE TEST — DO NOT PUBLISH',artist:'Test fixture',album:'Test fixture',lyrics:'[00:00.00]test',published:true,published_at:'2026-12-10T00:00:00Z',audio_ext:audioExt,cover_ext:coverExt};
const run=()=>execFileSync(process.execPath,[script],{cwd:folder,encoding:'utf8'});
const reject=()=>assert.notEqual(spawnSync(process.execPath,[script],{cwd:folder,encoding:'utf8'}).status,0);
const catalog=()=>readFile(join(folder,'data/tracks.json'),'utf8');
try{
 for(const dir of ['data','music','covers','releases/pending'])await mkdir(join(folder,dir),{recursive:true});
 await copyFile('data/tracks.json',join(folder,'data/tracks.json'));
 await copyFile(a.audio.path,join(folder,audio));await copyFile(a.cover.path,join(folder,cover));
 await writeFile(join(folder,manifest),JSON.stringify({...info,published:false}));
 const before=await catalog();reject();assert.equal(await catalog(),before);
 await writeFile(join(folder,manifest),JSON.stringify({...info,private_note:'must not leak'}));reject();assert.equal(await catalog(),before);
 await writeFile(join(folder,manifest),JSON.stringify(info));
 await rm(join(folder,cover));reject();assert.equal(await catalog(),before);
 await copyFile(a.cover.path,join(folder,cover));
 console.log(run().trim());const after=await catalog(),doc=JSON.parse(after);
 assert.equal(doc.tracks.length,original.tracks.length+1);
 const byId=new Map(doc.tracks.map(t=>[t.track_id,t]));
 for(const t of original.tracks)assert.deepEqual(byId.get(t.track_id),t);
 const added=byId.get(id);assert.equal(added.published,true);assert.equal(added.audio.sha256,createHash('sha256').update(await readFile(join(folder,audio))).digest('hex'));assert.equal(added.cover.sha256,createHash('sha256').update(await readFile(join(folder,cover))).digest('hex'));
 console.log(run().trim());assert.equal(await catalog(),after);
 await writeFile(join(folder,manifest),JSON.stringify({...info,title:'Modified without review'}));reject();assert.equal(await catalog(),after);
 await writeFile(join(folder,manifest),JSON.stringify(info));
 await writeFile(join(folder,audio),Buffer.from('tampered'));reject();assert.equal(await catalog(),after);
 console.log('RELEASE EXPANSION PASS: append one track, preserve all IDs, repeat safely, reject private/missing/tampered/changed input');
}finally{await rm(folder,{recursive:true,force:true})}
