// Build an isolated Studio candidate on top of the verified radio runtime.
import {mkdir,copyFile,readFile,writeFile,stat} from 'node:fs/promises';
process.env.RADIO_VERSION='2.1.0';
await import('./build-radio-release.mjs');
const dir='dist-radio-pages/studio';await mkdir(dir,{recursive:true});
for(const file of ['index.html','studio.css','studio.js','library.html','library.js','publish.html','publish.js']){
 const src='studio/'+file,content=await readFile(src,'utf8');
 if(/supabase\.co|supabase-js|api\.github\.com|ghp_|github_pat_/.test(content))throw Error('Unexpected backend or credential in Studio');
 const output=file.endsWith('.html')?content.replaceAll('V2.1.0 Beta 3','V2.1.0 正式版').replaceAll('210b3','210'):(file==='studio.js'?content.replace('解压后按目录提交至 GitHub，尚未上传。','无需解压，通过提交与发布页面提交完整 ZIP，尚未上传。'):content);
 await writeFile(dir+'/'+file,output);
}
const path='dist-radio-pages/music.html',html=await readFile(path,'utf8');
if(!html.includes('<div class="side-links">'))throw Error('Missing Studio navigation slot');
await writeFile(path,html.replace('<div class="side-links">','<div class="side-links">\n      <a href="./studio/index.html">音乐发布工作台 <span aria-hidden="true">↗</span></a>'));
const sizes=await Promise.all(['index.html','studio.css','studio.js','library.html','library.js','publish.html','publish.js'].map(f=>stat(dir+'/'+f)));
console.log('STUDIO PACKAGE PASS: '+sizes.reduce((n,s)=>n+s.size,0)+' bytes; existing player preserved');
