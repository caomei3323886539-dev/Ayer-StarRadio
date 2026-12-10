// Build an isolated Studio candidate on top of the verified radio runtime.
import {mkdir,copyFile,readFile,writeFile,stat} from 'node:fs/promises';
process.env.RADIO_VERSION='2.1.0-beta.3.1';
await import('./build-radio-release.mjs');
const dir='dist-radio-pages/studio';await mkdir(dir,{recursive:true});
for(const file of ['index.html','studio.css','studio.js','library.html','library.js','publish.html','publish.js']){
 const src='studio/'+file,content=await readFile(src,'utf8');
 if(/supabase\.co|supabase-js|api\.github\.com|ghp_|github_pat_/.test(content))throw Error('Unexpected backend or credential in Studio');
 await copyFile(src,dir+'/'+file);
}
const path='dist-radio-pages/music.html',html=await readFile(path,'utf8');
if(!html.includes('<div class="side-links">'))throw Error('Missing Studio navigation slot');
await writeFile(path,html.replace('<div class="side-links">','<div class="side-links">\n      <a href="./studio/index.html">音乐发布工作台 <span aria-hidden="true">↗</span></a>'));
const sizes=await Promise.all(['index.html','studio.css','studio.js','library.html','library.js','publish.html','publish.js'].map(f=>stat(dir+'/'+f)));
console.log('STUDIO PACKAGE PASS: '+sizes.reduce((n,s)=>n+s.size,0)+' bytes; existing player preserved');
