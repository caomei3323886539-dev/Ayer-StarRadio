// Build only the public runtime; never ship migration scripts, private backups or repository metadata.
import {mkdir,readFile,writeFile,copyFile,stat,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
const out=path.resolve('dist-radio-pages');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const required=['index.html','music.html','music.js','music.css','local-library.js','sw.js','manifest.webmanifest','icon.svg','cloud.html','public.html','data/tracks.json','assets/ayer-home-sky.svg','assets/ayer-harpist.svg','assets/nav-frame.svg','assets/nav-home.svg','assets/nav-discover.svg','assets/nav-playlists.svg','assets/nav-favorites.svg','assets/nav-profile.svg','assets/orbit-home-hero.webp','assets/orbit-home-latest.webp','assets/orbit-home-valley.webp','assets/orbit-home-profile.webp'];
const catalog=JSON.parse(await readFile('data/tracks.json','utf8'));
if(catalog.schema_version!==1||catalog.tracks.length<1)throw Error('Unexpected public catalog');
for(const t of catalog.tracks)for(const k of ['audio','cover']){
 const m=t[k];if(!m.path.startsWith((k==='audio'?'music/':'covers/')+t.track_id+'.')||! /^(music|covers)\/[0-9a-f-]+\.(mp3|wav|png|webp|jpg)$/i.test(m.path))throw Error('Unsafe media path');
 const bytes=await readFile(m.path);if(bytes.length!==m.bytes||createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('Media integrity mismatch');required.push(m.path);
}
try{if((await stat('assets/ayer_home_harpist.webp')).isFile())required.push('assets/ayer_home_harpist.webp')}catch(e){if(e.code!=='ENOENT')throw e;console.warn('Optional original artwork missing; existing fallback remains.')}
let bytes=0;for(const file of new Set(required)){
 const data=await readFile(file);if(/\.(html|js|webmanifest)$/.test(file)&&/supabase\.co|supabase-js/.test(data.toString('utf8')))throw Error('Legacy runtime dependency: '+file);
 const dest=path.join(out,file);await mkdir(path.dirname(dest),{recursive:true});await copyFile(file,dest);bytes+=data.length;
}
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const workerPath=path.join(out,'sw.js');
const worker=await readFile(workerPath,'utf8');
const revision='v2-'+commit.slice(0,12);
if(!worker.includes("const CACHE=PREFIX+'v2-beta3';"))throw Error('Unknown cache version marker');
await writeFile(workerPath,worker.replace("const CACHE=PREFIX+'v2-beta3';","const CACHE=PREFIX+'"+revision+"';").replace("'./data/tracks.json',","'./data/tracks.json','./version.json',"));
await writeFile(path.join(out,'.nojekyll'),'');
await writeFile(path.join(out,'version.json'),JSON.stringify({version:process.env.RADIO_VERSION||'2.0.0-rc.1',source_commit:commit,tracks:catalog.tracks.length,media_bytes:catalog.tracks.reduce((n,t)=>n+t.audio.bytes+t.cover.bytes,0)},null,2)+'\n');
if(bytes>=1_000_000_000)throw Error('GitHub Pages size limit exceeded');
console.log('PAGES PACKAGE PASS '+required.length+' files, '+bytes+' bytes, source '+commit);
