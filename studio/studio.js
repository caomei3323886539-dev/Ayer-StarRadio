// Local-only authoring. No credentials, API writes or third-party code.
const $=id=>document.getElementById(id);
const enc=new TextEncoder(),limit=100*1024*1024,lyricLimit=1024*1024;
const fields=['title','artist','album','publishedAt','lyrics'];
const formatBytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(2)+' MiB';
const formats={mp3:'audio/mpeg',wav:'audio/wav',png:'image/png',webp:'image/webp',jpg:'image/jpeg'};
let id=crypto.randomUUID(),audio=null,cover=null,audioUrl='',coverUrl='',busy=false,audioReady=false,coverReady=false;
function status(message,error=false){$('status').textContent=message;$('status').dataset.error=String(error)}
function localDate(){const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function update(){
 $('trackId').textContent=id;$('previewTitle').textContent=$('title').value.trim()||'未命名曲目';
 $('previewArtist').textContent=$('artist').value.trim()||'未设置创作者';$('previewAlbum').textContent=$('album').value.trim()||'未设置专辑';
 $('lyricInfo').textContent=formatBytes(enc.encode($('lyrics').value).length);
 $('size').textContent=formatBytes((audio?.size||0)+(cover?.size||0));
 $('duration').textContent=audioReady?formatDuration($('audioPreview').duration):'—';
}
function formatDuration(n){if(!Number.isFinite(n)||n<0)return '—';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function extension(file){const ext=file.name.split('.').pop().toLowerCase();return ext==='jpeg'?'jpg':ext}
function clearMedia(kind){
 if(kind==='audio'){audioReady=false;audio=null;$('audioPreview').pause();$('audioPreview').removeAttribute('src');$('audioPreview').load();if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl='';$('audioInfo').textContent='未选择音频'}
 else{coverReady=false;cover=null;$('coverPreview').hidden=true;$('coverPreview').removeAttribute('src');$('placeholder').hidden=false;if(coverUrl)URL.revokeObjectURL(coverUrl);coverUrl='';$('coverInfo').textContent='未选择封面'}
}
function selectMedia(kind,file){
 clearMedia(kind);if(!file){update();return}
 const ext=extension(file),allowed=kind==='audio'?['mp3','wav']:['png','webp','jpg'];
 if(!allowed.includes(ext)||file.size<1||file.size>=limit){$(kind+'File').value='';status('媒体格式不支持，或文件超出大小限制。',true);update();return}
 if(kind==='audio'){audio=file;audioUrl=URL.createObjectURL(file);$('audioPreview').src=audioUrl;$('audioInfo').textContent=file.name+' · '+formatBytes(file.size);if(!$('title').value.trim())$('title').value=file.name.replace(/\.[^.]+$/,'').slice(0,200)}
 else{cover=file;coverUrl=URL.createObjectURL(file);$('coverPreview').src=coverUrl;$('coverInfo').textContent=file.name+' · '+formatBytes(file.size)}
 $('approved').checked=false;status('已选择资源，等待本机预览检查。');update();
}
$('audioPreview').addEventListener('loadedmetadata',()=>{if(!audio||$('audioPreview').currentSrc!==audioUrl)return;audioReady=Number.isFinite($('audioPreview').duration)&&$('audioPreview').duration>0;update()});
$('audioPreview').addEventListener('error',()=>{if(audio){audioReady=false;status('浏览器无法读取音频，请检查文件。',true);update()}});
$('coverPreview').addEventListener('load',()=>{if(!cover||$('coverPreview').src!==coverUrl)return;coverReady=$('coverPreview').naturalWidth>0;$('coverPreview').hidden=!coverReady;$('placeholder').hidden=coverReady;update()});
$('coverPreview').addEventListener('error',()=>{if(cover){coverReady=false;status('浏览器无法读取封面，请检查文件。',true)}});
$('audioFile').addEventListener('change',e=>selectMedia('audio',e.target.files[0]));
$('coverFile').addEventListener('change',e=>selectMedia('cover',e.target.files[0]));
for(const name of fields)$(name).addEventListener('input',()=>{$('approved').checked=false;update()});
$('lyricsFile').addEventListener('change',async e=>{const f=e.target.files[0];try{if(!f)return;if(f.size>lyricLimit)throw Error('歌词文件超过 1 MiB');$('lyrics').value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());$('approved').checked=false;update();status('歌词已导入。')}catch(err){status(err.message,true)}finally{e.target.value=''}});
$('insertTime').addEventListener('click',()=>{const n=$('audioPreview').currentTime||0,m=String(Math.floor(n/60)).padStart(2,'0'),s=String(Math.floor(n%60)).padStart(2,'0'),c=String(Math.floor(n*100)%100).padStart(2,'0');const t=$('lyrics');t.setRangeText('['+m+':'+s+'.'+c+']',t.selectionStart,t.selectionEnd,'end');t.focus();$('approved').checked=false;update()});
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function draft(){return {format:'astral-radio-studio-draft-v1',track_id:id,fields:Object.fromEntries(fields.map(k=>[k,$(k).value]))}}
$('draftBtn').addEventListener('click',()=>{download(new Blob([JSON.stringify(draft(),null,2)+'\n'],{type:'application/json'}),'radio-draft-'+id+'.json');status('已导出资料草稿（不包含媒体文件）。')});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
$('draftImport').addEventListener('change',async e=>{const f=e.target.files[0];try{if(!f)return;if(f.size>2*lyricLimit)throw Error('草稿文件过大');const d=JSON.parse(await f.text());if(d.format!=='astral-radio-studio-draft-v1'||!uuid.test(d.track_id)||!d.fields||fields.some(k=>typeof d.fields[k]!=='string')||['title','artist','album'].some(k=>d.fields[k].length>200)||enc.encode(d.fields.lyrics).length>lyricLimit||!Number.isFinite(new Date(d.fields.publishedAt).getTime()))throw Error('草稿格式无效');if(!confirm('导入会替换当前编辑资料，并清除已选择的媒体文件，继续吗？'))return;clearMedia('audio');clearMedia('cover');$('audioFile').value='';$('coverFile').value='';id=d.track_id;for(const k of fields)$(k).value=d.fields[k];$('approved').checked=false;update();status('资料草稿已恢复，请重新选择媒体。')}catch(err){status(err.message,true)}finally{e.target.value=''}});
$('resetBtn').addEventListener('click',()=>{if(!confirm('新建曲目会清空当前编辑内容，继续吗？'))return;$('editor').reset();clearMedia('audio');clearMedia('cover');id=crypto.randomUUID();$('publishedAt').value=localDate();update();status('已创建新曲目。')});
function manifest(){
 if(!$('approved').checked)throw Error('必须确认公开授权');
 const title=$('title').value.trim(),artist=$('artist').value.trim(),album=$('album').value.trim(),lyrics=$('lyrics').value,d=new Date($('publishedAt').value);
 if(!title||!artist||[title,artist,album].some(t=>t.length>200)||!Number.isFinite(d.getTime())||enc.encode(lyrics).length>lyricLimit)throw Error('曲目资料或歌词无效');
 if(!audio||!cover||!audioReady||!coverReady)throw Error('请等待音频及封面预览验证通过');
 return {track_id:id,title,artist,album,lyrics,published:true,published_at:d.toISOString(),audio_ext:extension(audio),cover_ext:extension(cover)};
}
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function header(n){const a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u16:(o,x)=>v.setUint16(o,x,true),u32:(o,x)=>v.setUint32(o,x,true)}}
async function zip(entries){
 const local=[],central=[];let offset=0,centralSize=0;
 for(const [path,blob] of entries){
  const name=enc.encode(path),bytes=new Uint8Array(await blob.arrayBuffer()),sum=crc(bytes),h=header(30);
  h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,0x21);h.u32(14,sum);h.u32(18,bytes.length);h.u32(22,bytes.length);h.u16(26,name.length);
  local.push(h.a,name,blob);
  const c=header(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x800);c.u16(14,0x21);c.u32(16,sum);c.u32(20,bytes.length);c.u32(24,bytes.length);c.u16(28,name.length);c.u32(42,offset);
  central.push(c.a,name);centralSize+=46+name.length;offset+=30+name.length+bytes.length;
 }
 const e=header(22);e.u32(0,0x06054b50);e.u16(8,entries.length);e.u16(10,entries.length);e.u32(12,centralSize);e.u32(16,offset);
 return new Blob([...local,...central,e.a],{type:'application/zip'});
}
$('editor').addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;
 const controls=[...$('editor').querySelectorAll('input,button,textarea')];for(const c of controls)c.disabled=true;
 try{
  const m=manifest(),a=audio,c=cover;status('正在生成发布包，请勿关闭页面…');
  const result=await zip([['music/'+m.track_id+'.'+m.audio_ext,a],['covers/'+m.track_id+'.'+m.cover_ext,c],['releases/pending/'+m.track_id+'.json',new Blob([JSON.stringify(m,null,2)+'\n'])]]);
  download(result,'radio-release-'+m.track_id+'.zip');status('发布包已生成 · '+formatBytes(result.size)+'。无需解压，通过提交与发布页面提交完整 ZIP，尚未上传。');
 }catch(err){status(err.message,true)}finally{busy=false;for(const c of controls)c.disabled=false}
});
async function catalog(){try{const r=await fetch('../data/tracks.json',{cache:'no-store'});if(!r.ok)throw Error();const d=await r.json();if(d.schema_version!==1||!Array.isArray(d.tracks))throw Error();const tracks=d.tracks.filter(t=>t.published===true);$('catalogStatus').textContent=tracks.length+' 首正式公开曲目';$('catalog').replaceChildren(...tracks.map(t=>{const li=document.createElement('li');li.textContent=t.title;return li}))}catch{$('catalogStatus').textContent='目录暂不可用，本机编辑仍可使用。'}}
$('publishedAt').value=localDate();update();void catalog();
