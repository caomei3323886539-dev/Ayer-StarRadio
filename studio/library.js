// Local catalog inspection and explicit metadata-change export. No remote writes.
const $=id=>document.getElementById(id);
const fields={title:'editTitle',artist:'editArtist',album:'editAlbum',lyrics:'editLyrics'};
const labels={title:'曲名',artist:'创作者',album:'专辑',lyrics:'歌词'};
const enc=new TextEncoder();
const album=t=>t.album||'未归类单曲',artist=t=>t.artist||'未知创作者';
const normalize=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().trim();
const size=n=>(n/1048576).toFixed(2)+' MiB';
const total=t=>t.audio.bytes+t.cover.bytes;
const date=s=>new Date(s).toLocaleString('zh-CN',{hour12:false});
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let tracks=[],selected=null;
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function media(t,k){const m=t[k],pattern=k==='audio'?/\.(mp3|wav)$/i:/\.(png|webp|jpg)$/i;const prefix=(k==='audio'?'music/':'covers/')+t.track_id+'.';if(!validId.test(t.track_id)||!m||typeof m.path!=='string'||!m.path.startsWith(prefix)||!pattern.test(m.path)||m.path.slice(prefix.length).includes('/')||!Number.isSafeInteger(m.bytes)||m.bytes<=0||! /^[a-f0-9]{64}$/.test(m.sha256))throw Error('资源目录无效');return new URL('../'+m.path,location.href).href}
function groups(key){const map=new Map();for(const t of tracks){const k=key(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],'zh-CN'))}
function fillSelect(id,entries){const node=$(id);for(const [name] of entries){const option=el('option',name);option.value=name;node.append(option)}}
function renderAlbums(){
 const entries=groups(album);$('albumGrid').replaceChildren(...entries.map(([name,arr])=>{
  const b=el('button',undefined,'album-card');b.type='button';const im=el('img');im.alt='';im.loading='lazy';im.src=media(arr[0],'cover');
  const content=el('span',undefined,'album-label');content.append(el('strong',name),el('small',arr.length+' 首 · '+size(arr.reduce((n,t)=>n+total(t),0))));
  b.append(im,content);b.addEventListener('click',()=>{$('albumFilter').value=name;renderTracks()});return b
 }));
}
function renderTracks(){
 const q=normalize($('search').value),af=$('albumFilter').value,ar=$('artistFilter').value,sort=$('sort').value;
 const filtered=tracks.filter(t=>(!af||album(t)===af)&&(!ar||artist(t)===ar)&&(!q||[t.title,t.artist,t.album,t.track_id].some(v=>normalize(v).includes(q))));
 filtered.sort((a,b)=>sort==='oldest'?Date.parse(a.published_at)-Date.parse(b.published_at):sort==='title'?a.title.localeCompare(b.title,'zh-CN'):sort==='size'?total(b)-total(a):Date.parse(b.published_at)-Date.parse(a.published_at));
 $('catalogStatus').textContent='显示 '+filtered.length+' / '+tracks.length+' 首公开曲目';
 $('tracks').replaceChildren(...filtered.map(t=>{
  const li=el('li'),b=el('button',undefined,'manage-row');b.type='button';b.dataset.trackId=t.track_id;b.setAttribute('aria-pressed',String(selected?.track_id===t.track_id));
  const img=el('img');img.alt='';img.loading='lazy';img.src=media(t,'cover');const content=el('span',undefined,'track-label');content.append(el('strong',t.title),el('small',artist(t)+' · '+album(t)),el('small',size(total(t))));
  b.append(img,content,el('span','›','row-arrow'));b.addEventListener('click',()=>choose(t));li.append(b);return li
 }));
 if(!filtered.length)$('tracks').append(el('li','没有符合条件的曲目。','muted'));
}
function original(t,k){return String(t[k]??'')}
function changed(){if(!selected)return {};const result={};for(const [k,field] of Object.entries(fields)){const value=k==='lyrics'?$(field).value:$(field).value.trim();if(value!==original(selected,k))result[k]=value}return result}
function review(){const changes=changed(),keys=Object.keys(changes);$('changes').replaceChildren(el('strong',keys.length?'待审核变更 · '+keys.length+' 项':'尚未修改资料'));for(const k of keys){$('changes').append(el('p',k==='lyrics'?'歌词内容已修改（'+enc.encode(changes[k]).length+' 字节）':labels[k]+'：'+(original(selected,k)||'未填写')+' → '+(changes[k]||'未填写')))}$('approved').checked=false;$('exportChange').disabled=!keys.length}
function reset(){if(!selected)return;for(const [k,field] of Object.entries(fields))$(field).value=original(selected,k);review();$('status').textContent='已恢复原始资料。'}
function choose(t){
 if(selected?.track_id===t.track_id)return;
 if(Object.keys(changed()).length&&!confirm('切换曲目将放弃当前未导出的修改，继续吗？'))return;
 selected=t;$('emptyDetail').hidden=true;$('selectedDetail').hidden=false;
 $('art').src=media(t,'cover');$('selectedTitle').textContent=t.title;$('selectedArtist').textContent=artist(t)+' · '+album(t);
 $('player').pause();$('player').src=media(t,'audio');$('selectedId').textContent=t.track_id;$('selectedDate').textContent=date(t.published_at);$('selectedSize').textContent=size(total(t));$('selectedHash').textContent=t.audio.sha256;reset();$('status').textContent='';renderTracks();
}
for(const field of Object.values(fields))$(field).addEventListener('input',review);
for(const field of ['search','albumFilter','artistFilter','sort'])$(field).addEventListener(field==='search'?'input':'change',renderTracks);
$('restore').addEventListener('click',reset);
$('edit').addEventListener('submit',e=>{
 e.preventDefault();if(!selected)return;const changes=changed();
 try{
  if(!$('approved').checked||!Object.keys(changes).length)throw Error('请确认待审核变更');
  if(('title'in changes&&!changes.title)||('artist'in changes&&!changes.artist)||['title','artist','album'].some(k=>changes[k]?.length>200)||enc.encode(changes.lyrics??'').length>1048576)throw Error('曲目资料或歌词长度无效');
  const patch={format:'astral-radio-metadata-change-v1',track_id:selected.track_id,approved:true,expected:{updated_at:selected.updated_at,title:original(selected,'title'),artist:original(selected,'artist'),album:original(selected,'album'),lyrics:original(selected,'lyrics'),audio_sha256:selected.audio.sha256,cover_sha256:selected.cover.sha256},changes};
  const blob=new Blob([JSON.stringify(patch,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='radio-metadata-'+selected.track_id+'-'+crypto.randomUUID().replaceAll('-','').slice(0,12)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);$('status').textContent='审核变更包已导出。尚未修改公开曲库。';
 }catch(err){$('status').textContent=err.message}
});
async function start(){try{
 const r=await fetch('../data/tracks.json',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(data.schema_version!==1||!Array.isArray(data.tracks))throw Error();
 tracks=data.tracks.filter(t=>t.published===true);for(const t of tracks){media(t,'audio');media(t,'cover')}
 if(new Set(tracks.map(t=>t.track_id)).size!==tracks.length)throw Error();
 const albums=groups(album),artists=groups(artist);$('trackCount').textContent=tracks.length;$('albumCount').textContent=albums.length;$('artistCount').textContent=artists.length;$('mediaSize').textContent=size(tracks.reduce((n,t)=>n+total(t),0));
 fillSelect('albumFilter',albums);fillSelect('artistFilter',artists);for(const [name] of albums){const option=el('option');option.value=name;$('albumSuggestions').append(option)}
 renderAlbums();renderTracks();
 }catch{$('catalogStatus').textContent='公开目录读取失败，请联网后重试。';$('tracks').replaceChildren()}}
void start();
