// Build only the public runtime; never ship migration scripts, private backups or repository metadata.
import {mkdir,readFile,writeFile,copyFile,stat,rm,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
const out=path.resolve('dist-radio-pages');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const required=['index.html','player.css','player.js','music.html','music.js','music.css','local-library.js','sw.js','manifest.webmanifest','icon.svg','cloud.html','public.html','data/tracks.json','version.json','favicon.ico','favicon-16x16.png','favicon-32x32.png','apple-touch-icon.png','icon-192.png','icon-512.png','icon-maskable-512.png','assets/theme-preview-default.png','assets/theme-preview-sletia.png'];
async function walk(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 const files=[];
 for(const entry of entries){
  const rel=path.posix.join(dir,entry.name);
  if(entry.isDirectory())files.push(...await walk(rel));
  else if(entry.isFile())files.push(rel);
 }
 return files;
}
required.push(...await walk('studio'));
const catalog=JSON.parse(await readFile('data/tracks.json','utf8'));
if(catalog.schema_version!==1||catalog.tracks.length<1)throw Error('Unexpected public catalog');
for(const t of catalog.tracks)for(const k of ['audio','cover']){
 const m=t[k];if(!m.path.startsWith((k==='audio'?'music/':'covers/')+t.track_id+'.')||! /^(music|covers)\/[0-9a-f-]+\.(mp3|wav|png|webp|jpg)$/i.test(m.path))throw Error('Unsafe media path');
 const bytes=await readFile(m.path);if(bytes.length!==m.bytes||createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('Media integrity mismatch');required.push(m.path);
}
let bytes=0;for(const file of new Set(required)){
 const data=await readFile(file);if(/\.(html|js|webmanifest)$/.test(file)&&/supabase\.co|supabase-js/.test(data.toString('utf8')))throw Error('Legacy runtime dependency: '+file);
 const dest=path.join(out,file);await mkdir(path.dirname(dest),{recursive:true});await copyFile(file,dest);bytes+=data.length;
}
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
await writeFile(path.join(out,'.nojekyll'),'');
await writeFile(path.join(out,'version.json'),JSON.stringify({version:'2.2.0-web',source_commit:commit,tracks:catalog.tracks.length,media_bytes:catalog.tracks.reduce((n,t)=>n+t.audio.bytes+t.cover.bytes,0)},null,2)+'\n');
if(bytes>=1_000_000_000)throw Error('GitHub Pages size limit exceeded');
console.log('PAGES PACKAGE PASS '+required.length+' files, '+bytes+' bytes, source '+commit);
