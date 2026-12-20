// Build an isolated Studio candidate on top of the verified radio runtime.
import {mkdir,copyFile,readFile,writeFile,stat,readdir} from 'node:fs/promises';
import path from 'node:path';
process.env.RADIO_VERSION=process.env.RADIO_VERSION||'2.1.0';
await import('./build-radio-release.mjs');
const out=path.resolve(process.env.RADIO_DIST||'dist-radio-pages');
const dir=path.join(out,'studio');await mkdir(dir,{recursive:true});
async function walk(srcDir,destDir){
 await mkdir(destDir,{recursive:true});
 const entries=await readdir(srcDir,{withFileTypes:true});
 const files=[];
 for(const entry of entries){
  const src=path.join(srcDir,entry.name),dest=path.join(destDir,entry.name);
  if(entry.isDirectory())files.push(...await walk(src,dest));
  else if(entry.isFile())files.push([src,dest,entry.name]);
 }
 return files;
}
const studioFiles=await walk('studio',dir);
for(const [src,dest,name] of studioFiles){
 if(/\.(html|js|css|webmanifest)$/.test(name)){
  const content=await readFile(src,'utf8');
  if(/supabase\.co|supabase-js|api\.github\.com|ghp_|github_pat_|ayer-starradio-studio-inspect|data-tracks\.json|\/workspace\//.test(content))throw Error('Unexpected backend, credential or prototype path in Studio: '+src);
  const output=name.endsWith('.html')?content.replaceAll('V2.1.0 Beta 3','V2.1.0 正式版').replaceAll('210b3','210'):content;
  await writeFile(dest,output);
 }else await copyFile(src,dest);
}
const musicPath=path.join(out,'music.html'),html=await readFile(musicPath,'utf8');
if(!html.includes('<div class="side-links">'))throw Error('Missing Studio navigation slot');
if(!html.includes('./studio/index.html'))await writeFile(musicPath,html.replace('<div class="side-links">','<div class="side-links">\n      <a href="./studio/index.html">星音 Studio <span aria-hidden="true">↗</span></a>'));
const sizes=await Promise.all(studioFiles.map(([,dest])=>stat(dest)));
console.log('STUDIO PACKAGE PASS: '+sizes.reduce((n,s)=>n+s.size,0)+' bytes; existing player preserved');
