// Public release queue: append explicitly approved tracks without changing existing IDs.
import {readFile,writeFile,readdir,stat,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const catalogPath='data/tracks.json',doc=JSON.parse(await readFile(catalogPath,'utf8'));
if(doc.schema_version!==1||!Array.isArray(doc.tracks)||doc.tracks.length<1)throw Error('Invalid existing catalog');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const types={mp3:'audio/mpeg',wav:'audio/wav',png:'image/png',webp:'image/webp',jpg:'image/jpeg'};
const allowed=new Set(['track_id','title','artist','album','lyrics','published','published_at','audio_ext','cover_ext']);
let files=[];try{files=(await readdir('releases/pending',{withFileTypes:true})).filter(x=>x.isFile()&&x.name.endsWith('.json')).map(x=>x.name).sort()}catch(e){if(e.code!=='ENOENT')throw e}
const ids=new Set(doc.tracks.map(x=>x.track_id));if(ids.size!==doc.tracks.length)throw Error('Duplicate catalog IDs');
const previous=new Map(doc.tracks.map(t=>[t.track_id,t]));
const additions=[];
async function media(id,kind,ext){
 const name=(kind==='audio'?'music':'covers')+'/'+id+'.'+ext;
 const info=await stat(name);if(!info.isFile()||info.size<1||info.size>=100*1024*1024)throw Error('Invalid media size '+name);
 const data=await readFile(name);
 return {path:name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),mime:types[ext]};
}
for(const file of files){
 const t=JSON.parse(await readFile(path.join('releases/pending',file),'utf8'));
 if(!t||Object.keys(t).some(k=>!allowed.has(k))||t.published!==true||!uuid.test(t.track_id)||file!==t.track_id+'.json')throw Error('Explicit publication and valid ID required: '+file);
 if(typeof t.title!=='string'||!t.title.trim()||t.title.length>200||typeof t.artist!=='string'||!t.artist.trim()||t.artist.length>200||typeof t.album!=='string'||t.album.length>200||typeof t.lyrics!=='string'||Buffer.byteLength(t.lyrics)>1024*1024||!Number.isFinite(Date.parse(t.published_at)))throw Error('Invalid metadata '+file);
 if(!['mp3','wav'].includes(t.audio_ext)||!['png','webp','jpg'].includes(t.cover_ext))throw Error('Invalid format '+file);
 const audio=await media(t.track_id,'audio',t.audio_ext),cover=await media(t.track_id,'cover',t.cover_ext);
 const entry={track_id:t.track_id,title:t.title,artist:t.artist,album:t.album,lyrics:t.lyrics,published:true,published_at:t.published_at,updated_at:t.published_at,audio,cover};
 if(previous.has(t.track_id)){
  const old=previous.get(t.track_id);
  if(!Object.keys(entry).every(k=>JSON.stringify(entry[k])===JSON.stringify(old[k])))throw Error('Existing track changed; use a separately reviewed catalog change: '+file);
  continue;
 }
 if(ids.has(t.track_id))throw Error('Duplicate incoming ID '+file);
 ids.add(t.track_id);additions.push(entry);
}
if(additions.length){
 doc.tracks=[...doc.tracks,...additions].sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));
 doc.generated_at=new Date().toISOString();
 await writeFile(catalogPath+'.tmp',JSON.stringify(doc,null,2)+'\n');await rename(catalogPath+'.tmp',catalogPath);
}
console.log('RELEASE QUEUE PASS: '+additions.length+' new songs; '+doc.tracks.length+' total public songs');
