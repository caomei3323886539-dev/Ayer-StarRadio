import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const doc=JSON.parse(await readFile('data/tracks.json','utf8'));
const expected=process.env.EXPECTED_TRACKS===undefined?doc.tracks?.length:Number(process.env.EXPECTED_TRACKS);
if(!Number.isInteger(expected)||expected<1||doc.schema_version!==1||!Array.isArray(doc.tracks)||doc.tracks.length!==expected||new Set(doc.tracks.map(x=>x.track_id)).size!==expected)throw Error('Invalid catalog count or IDs');
let size=0;
for(const t of doc.tracks){
 if(t.published!==true||typeof t.title!=='string'||!t.title.trim()||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t.track_id)||!t.audio||!t.cover)throw Error('Invalid track');
 for(const kind of ['audio','cover']){
  const m=t[kind],prefix=kind==='audio'?'music':'covers';
  if(!m.path.startsWith(prefix+'/'+t.track_id+'.')||! /^(?:music|covers)\/[0-9a-f-]+\.(?:mp3|wav|png|webp|jpg)$/i.test(m.path))throw Error('Unsafe media path');
  const bytes=await readFile(m.path);if(bytes.length!==m.bytes||createHash('sha256').update(bytes).digest('hex')!==m.sha256)throw Error('Media integrity error');
  size+=bytes.length;
 }
}
const js=await readFile('player.js','utf8');
if(/\bsb\b|supabase\.co|supabase-js|jsdelivr|gcore|gh-proxy|fastly/i.test(js))throw Error('Runtime still contains old backend or CDN references');
if(process.env.EXPECTED_TOTAL_BYTES&&size!==Number(process.env.EXPECTED_TOTAL_BYTES))throw Error('Unexpected asset total');
console.log('PASS: '+expected+' public songs, '+expected+' covers, '+size+' bytes; checksums and static runtime verified');
