import {readLocalLibrary,saveLocalSong,saveLocalPlaylist,importLocalSongs} from './local-library.js?v=0994';

// Static edition: public catalog + device-local profile, no remote account.
const PERSONAL_KEY='ayer-radio-static-personal-v1';
function readPersonal(){try{const x=JSON.parse(localStorage.getItem(PERSONAL_KEY)||'{}');return x&&typeof x==='object'?x:{}}catch{return {}}}
function persistPersonal(){localStorage.setItem(PERSONAL_KEY,JSON.stringify({version:1,name:state.user?.user_metadata?.display_name||'星音旅人',favorites:[...state.favorites],history:state.history.slice(0,100),playlists:state.playlists,items:state.items}))}
function hydratePersonal(){const p=readPersonal();state.user={id:'local-device',user_metadata:{display_name:typeof p.name==='string'?p.name:'星音旅人'}};state.favorites=new Set(Array.isArray(p.favorites)?p.favorites:[]);state.history=Array.isArray(p.history)?p.history:[];state.playlists=Array.isArray(p.playlists)?p.playlists:[];state.items=Array.isArray(p.items)?p.items:[];state.private=[]}

const $=id=>document.getElementById(id);
const audio=$('audio');
const state={
 user:null,public:[],private:[],favorites:new Set(),history:[],playlists:[],items:[],
 local:[],localPlaylists:[],localFilter:'all',localPlaylistId:null,localStatus:'',localLoaded:false,localAudioUrl:null,localAudioId:null,
 view:'home',search:'',album:null,artist:null,selectedPlaylist:null,discoverFilter:'all',discoverSort:'newest',
 queue:[],current:null,index:-1,shuffle:false,repeat:false,
 covers:new Map(),coverObjects:[],lyrics:[],lyricIndex:-1,channel:null,
 pendingAdd:null,playToken:0,recordedKey:null,loadToken:0,cloudUser:null,cloudStamp:null,cloudRestoring:false,pendingResume:0,lastSyncAt:0
};
const PUBLIC_COLS='track_id,title,artist,album,lyrics,published,published_at,updated_at';
const PRIVATE_COLS='id,title,artist,album,lyrics,audio_path,cover_path,is_favorite,last_played_at,duration_seconds,created_at';
const accountRequired=['favorites','recent','playlists','private'];
function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!==undefined)n.textContent=String(text);
 return n;
}
function button(txt,cls,fn,title){
 const b=el('button',cls,txt);b.type='button';if(title)b.title=title;
 if(fn)b.addEventListener('click',fn);return b;
}
function say(msg){const node=$('notice');node.textContent=msg;node.classList.add('visible')}
function silent(){ $('notice').classList.remove('visible') }
function safeError(response,action){if(response.error)throw Error(action+'：'+response.error.message);return response.data}
function displayName(t){return t.artist||'艾耶尔大陆'}
function albumName(t){return t.album||'未分类专辑'}
function key(t){return t.kind+':'+t.id}
function formatTime(sec){if(!Number.isFinite(sec)||sec<0)return '0:00';return Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0')}
function availablePublic(){return state.public.map(t=>({...t,kind:'public',id:t.track_id}))}
function availablePrivate(){return state.private.map(t=>({...t,kind:'private'}))}
function availableLocal(){
 return state.local.filter(t=>t.blob instanceof Blob).map(t=>({
  kind:'local',id:String(t.id),title:t.title||'本地音乐',artist:t.artist||'艾耶尔大陆 · 本地音乐',
  album:t.album||'本地音乐',fav:!!t.fav,cover:t.cover||null,lyrics:t.lyrics||'',
  lastPlayed:t.lastPlayed||0,addedAt:t.addedAt||0
 }));
}
function findLocal(id){return availableLocal().find(t=>t.id===String(id))||null}
async function loadLocalLibrary(){
 try{
  const data=await readLocalLibrary();
  state.local=data.songs||[];state.localPlaylists=data.playlists||[];
  state.localStatus='';state.localLoaded=true;
  if(!state.current)restoreLocalQueue();
  if(['local','profile','home'].includes(state.view))render();
 }catch(error){
  state.localLoaded=true;state.localStatus=error.message;
  if(state.view==='local')render();
  console.warn('本地音乐库载入失败',error);
 }
}
function localTrackData(id){return state.local.find(t=>String(t.id)===String(id))||null}

function findPublic(id){const t=state.public.find(t=>t.track_id===id);return t?{...t,kind:'public',id:t.track_id}:null}
function findPrivate(id){const t=state.private.find(t=>t.id===id);return t?{...t,kind:'private'}:null}
function isLiked(t){if(t?.kind==='local')return !!localTrackData(t.id)?.fav;return t?.kind==='public'?state.favorites.has(t.id):!!state.private.find(x=>x.id===t?.id)?.is_favorite}
function requireUser(){if(!state.user)hydratePersonal();return true}
function setActiveNav(){
 document.querySelectorAll('[data-view]').forEach(b=>{
  const active=b.dataset.view===state.view&&!state.search;
  b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
}
const sidebarViewport=matchMedia('(max-width:900px)');
function setSidebarOpen(next,focus=true){
 const panel=$('radioSidebar'),toggle=$('mobileMenu'),mobile=sidebarViewport.matches;
 const wasOpen=panel.classList.contains('open'),open=mobile&&next;
 panel.classList.toggle('open',open);
 panel.inert=mobile&&!open;
 document.querySelector('.workspace').inert=open;
 toggle.setAttribute('aria-expanded',String(open));
 $('backdrop').hidden=!open;
 if(focus&&open)$('closeMobileMenu').focus({preventScroll:true});
 else if(focus&&wasOpen&&mobile)toggle.focus({preventScroll:true});
 return wasOpen;
}
function goto(view){
 state.view=view;state.search='';$('searchInput').value='';
 setMobileSearchOpen(false);
 state.album=null;state.artist=null;state.selectedPlaylist=null;
 if(view==='discover')state.discoverFilter='all';
 if(view==='local')state.localPlaylistId=null;
 const drawerWasOpen=setSidebarOpen(false,false);
 render();$('mainContent').scrollIntoView({block:'start',behavior:'instant'});
 if(drawerWasOpen)$('mainContent').focus({preventScroll:true});
}
async function mediaUrl(id,kind){
 const media=state.public.find(t=>t.track_id===id)?.[kind];
 if(!media||typeof media.path!=='string'||! /^(?:music|covers)\/[0-9a-f-]+\.(?:mp3|wav|png|webp|jpg)$/i.test(media.path))throw Error('歌曲资源尚未迁移');
 return new URL('./'+media.path,location.href).href;
}
async function sourceFor(t){
 if(t.kind==='local'){
  const song=localTrackData(t.id);
  if(!(song?.blob instanceof Blob))throw Error('本机歌曲音频不可用，请检查原始存档');
  if(!state.localAudioUrl||state.localAudioId!==t.id){
   if(state.localAudioUrl)URL.revokeObjectURL(state.localAudioUrl);
   state.localAudioUrl=URL.createObjectURL(song.blob);state.localAudioId=t.id;
  }
  return state.localAudioUrl;
 }
 if(t.kind==='public')return mediaUrl(t.id,'audio');
 throw Error('本机曲库已停用，请通过本机音乐导入。');
}
// Cover cache: public images only, versioned by publication timestamp.
const COVER_CACHE='ayer-public-cover-v1';
const coverPending=new Map(),coverRetry=new Map();
let coverEpoch=0;
function coverIdentity(t){
 return t.kind==='public'?key(t)+':'+(t.updated_at||t.published_at||'0'):
 t.kind==='private'?key(t)+':'+(state.user?.id||'guest')+':'+(t.cover_path||''):key(t);
}
function coverRequest(t){
 return new Request(new URL('./__cover_cache__/'+encodeURIComponent(t.id)+'/'+encodeURIComponent(t.updated_at||t.published_at||'0'),location.href));
}
async function publicCoverBlob(t){
 let cache=null;
 try{if('caches' in window)cache=await caches.open(COVER_CACHE)}catch(_e){}
 const request=coverRequest(t);
 if(cache){try{const hit=await cache.match(request);if(hit)return await hit.blob()}catch(_e){}}
 const url=await mediaUrl(t.id,'cover');
 const response=await fetch(url,{credentials:'omit'});
 if(!response.ok)throw Error('封面请求失败');
 const blob=await response.blob();
 if(!blob.type.startsWith('image/')||blob.size>8*1024*1024)throw Error('封面格式无效');
 if(cache){try{
  await cache.put(request,new Response(blob,{headers:{'Content-Type':blob.type}}));
  const keys=await cache.keys();
  for(const old of keys.filter(k=>k.url.includes('/__cover_cache__/'+encodeURIComponent(t.id)+'/')&&k.url!==request.url))await cache.delete(old);
  for(const old of (await cache.keys()).slice(0,-80))await cache.delete(old);
 }catch(_e){}}
 return blob;
}
async function artwork(t){
 const k=coverIdentity(t),epoch=coverEpoch;
 if(state.covers.has(k))return state.covers.get(k);
 if(coverPending.has(k))return coverPending.get(k);
 if((coverRetry.get(k)||0)>Date.now())return null;
 const task=(async()=>{
  let url=null,blob=null;
  try{
   if(t.kind==='local'){
    const cover=localTrackData(t.id)?.cover;
    if(cover instanceof Blob)blob=cover;
    else if(typeof cover==='string'&&/^data:image\/(?:png|jpeg|webp);base64,/i.test(cover))url=cover;
   }else if(t.kind==='public'){
    try{blob=await publicCoverBlob(t)}catch(_e){url=await mediaUrl(t.id,'cover')}
   }
   if(epoch!==coverEpoch)return null;
   if(blob){url=URL.createObjectURL(blob);state.coverObjects.push(url)}
   if(url){state.covers.set(k,url);coverRetry.delete(k)}
   return url;
  }catch(_e){coverRetry.set(k,Date.now()+10000);return null}
 })();
 coverPending.set(k,task);
 try{return await task}finally{if(coverPending.get(k)===task)coverPending.delete(k)}
}
function setArt(t,holder){
 if(!t||!holder)return;
 const identity=coverIdentity(t);
 holder.dataset.coverIdentity=identity;
 holder.replaceChildren();holder.textContent='✦';
 const apply=url=>{
  if(!url||holder.dataset.coverIdentity!==identity)return;
  const img=el('img');img.alt=t.title+' 的封面';img.decoding='async';
  img.loading='eager';
  if(holder.classList.contains('ayer-feature-art')||holder.id==='playerArt')img.fetchPriority='high';
  img.onerror=()=>{if(holder.dataset.coverIdentity!==identity)return;state.covers.delete(identity);img.remove();if(!holder.textContent)holder.textContent='✦'};
  holder.replaceChildren(img);img.src=url;
 };
 if(state.covers.has(identity))apply(state.covers.get(identity));
 else artwork(t).then(apply);
}
function clearArtObjects(){
 coverEpoch++;coverPending.clear();coverRetry.clear();
 for(const url of state.coverObjects)URL.revokeObjectURL(url);
 state.coverObjects=[];state.covers.clear();
}
function heading(title,subtitle,actionText,action){
 const section=el('div','section-heading'),left=el('div');
 left.append(el('h2','',title));
 if(subtitle)left.append(el('p','',subtitle));
 section.append(left);
 if(actionText)section.append(button(actionText,'',action));
 return section;
}
function empty(title,description,actionText,fn){
 const box=el('div','empty'),wrap=el('div');wrap.append(el('span','','✦'),el('h3','',title),el('p','',description));
 if(actionText)wrap.append(button(actionText,'primary-btn',fn));box.append(wrap);return box;
}
function loggedOut(){
 return empty('本机音乐空间','公开音乐无需登录。收藏、歌单和历史保存在此浏览器。','我的音乐',openAuth);
}
function collectionTile(title,subtitle,first,onClick,tag){
 const item=el('div','music-tile album-tile'),cover=button('✦','tile-cover',onClick,title);
 if(first)setArt(first,cover);
 item.append(cover,button(title,'tile-title',onClick),el('div','tile-sub',subtitle));
 if(tag)item.append(el('span','tile-tag',tag));
 return item;
}
function tile(t){
 const item=el('div','music-tile'),cover=button('✦','tile-cover',()=>start(t), '播放 '+t.title),p=el('span','tile-play','▶');p.setAttribute('aria-hidden','true');
 cover.append(p);setArt(t,cover);
 const fav=button(isLiked(t)?'♥':'♡','mini-action'+(isLiked(t)?' active':''),()=>toggleFavorite(t),'收藏');
 fav.setAttribute('aria-label',isLiked(t)?'取消收藏':'收藏');
 const bottom=el('div','tile-bottom'),sub=el('div','tile-sub',displayName(t));
 bottom.append(sub,fav);
 item.append(cover,button(t.title,'tile-title',()=>start(t)),bottom);
 if(t.kind==='private')item.append(el('span','tile-tag','私人曲库'));
 return item;
}
function row(t,idx,scope){
 const root=el('div','track-row'+(state.current&&key(state.current)===key(t)?' playing-row':''));
 const n=el('span','track-number',idx+1),art=el('div','track-cover','✦');
 setArt(t,art);
 const desc=el('div','track-desc'),playName=button(t.title,'tile-title',()=>start(t,scope));playName.style.margin='0';
 desc.append(playName,el('small','',displayName(t)+' · '+albumName(t)));
 const actions=el('div','track-actions');
 const like=button(isLiked(t)?'♥':'♡','mini-action'+(isLiked(t)?' active':''),()=>toggleFavorite(t),'喜欢/取消喜欢');
 like.setAttribute('aria-label','收藏 '+t.title);
 const play=button('▶','mini-action',()=>start(t,scope),'播放');
 play.setAttribute('aria-label','播放 '+t.title);
 actions.append(like,play);
 if(t.kind==='local'){
  const add=button('＋','mini-action',()=>addLocalToPlaylist(t),'加入本地歌单');
  add.setAttribute('aria-label','将 '+t.title+' 加入本地歌单');actions.append(add);
 }
 if(t.kind==='public'){
  const add=button('＋','mini-action',()=>addPrompt(t),'加入歌单');
  add.setAttribute('aria-label','添加 '+t.title+' 到歌单');actions.append(add);
 }
 if(state.selectedPlaylist&&t.kind==='public'&&state.view==='playlists'){
  const del=button('×','mini-action',()=>removePlaylistTrack(t.id),'从歌单中移除');
  del.setAttribute('aria-label','从歌单移除 '+t.title);actions.append(del);
 }
 root.append(n,art,desc,actions);return root;
}
function rowList(arr){
 const root=el('div','list');arr.forEach((t,i)=>root.append(row(t,i,arr)));return root;
}
function tiles(arr){const root=el('div','tiles');for(const t of arr)root.append(tile(t));return root}
const HOME_ICONS={
 play:'<path fill="currentColor" stroke="none" d="M8 4.5v15l12-7.5Z"/>',
 headphones:'<path d="M3 14v-2a9 9 0 0 1 18 0v2M3 14h3v6H4a1 1 0 0 1-1-1Zm18 0h-3v6h2a1 1 0 0 0 1-1Z"/>',
 folder:'<path d="M3 6h7l2 3h9v11H3Zm0 7h18"/>',
 arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>'
};
function homeIcon(name){
 const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
 for(const [attr,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))icon.setAttribute(attr,value);
 icon.innerHTML=HOME_ICONS[name];return icon;
}
function renderHome(root){
 const songs=sortPublicTracks(availablePublic(),'newest');
 const albums=groupBy(songs,albumName);
 const creators=groupBy(songs,displayName);
 const localSongs=availableLocal();
 const page=el('div','ayer-home orbit-home');
 const featured=songs.find(t=>/^Everblue$/i.test(t.title.trim()))||songs[0];
 const hero=el('section','orbit-hero'),heroContent=el('div','orbit-hero-copy');
 heroContent.append(el('span','orbit-kicker','今日主打'),el('h1','',featured?.title||'星音电台'),
  el('p','',featured&&/^Everblue$/i.test(featured.title.trim())?'星界档案 OST':featured?albumName(featured):'艾耶尔大陆原创音乐'));
 const heroPlay=button(featured?'立即播放':'探索音乐馆','orbit-hero-play',()=>featured?start(featured,songs):goto('discover'));
 heroPlay.prepend(homeIcon(featured?'play':'headphones'));
 heroContent.append(heroPlay);hero.append(heroContent);page.append(hero);
 const shortcuts=el('nav','orbit-shortcuts');shortcuts.setAttribute('aria-label','音乐快捷入口');
 for(const [view,label,icon] of [['discover','探索音乐馆','headphones'],['local','本机音乐','folder']]){
  const link=button(label,'',()=>goto(view));link.prepend(homeIcon(icon));shortcuts.append(link);
 }
 page.append(shortcuts);
 const carousel=el('section','orbit-discover');
 carousel.append(heading('探索今日星音',''));
 const rail=el('div','orbit-feature-grid');
 const cards=[
  {title:'最新星音',kind:'latest',track:songs[0],view:'discover'},
  {title:'神之谷 · 云端漫游',kind:'valley',track:songs.find(t=>/神之谷|神女|天空|星|sky/i.test(t.title+' '+albumName(t)))||songs[1],view:'albums'}
 ];
 for(const {title,kind,track,view} of cards){
  const item=button('','orbit-feature',()=>track?start(track,songs):goto(view));
  item.setAttribute('aria-label',title+(track?'，播放 '+track.title:'，浏览音乐馆'));
  const art=el('img');art.src='./assets/orbit-home-'+kind+'.webp';art.alt='';art.width=392;art.height=250;art.decoding='async';
  const caption=el('span','orbit-feature-caption');caption.append(el('strong','',title),homeIcon('arrow'));
  item.append(art,caption);rail.append(item);
 }
 carousel.append(rail);page.append(carousel);
 const rec=el('section','ayer-recommend orbit-recommend section');
 rec.append(heading('为你推荐','', '查看全部',()=>goto('discover')));
 const liked=state.user?songs.filter(t=>state.favorites.has(t.id)):[];
 const preferred=[...liked,...(featured?[featured]:[]),...songs];
 const recTracks=Array.from(new Map(preferred.map(t=>[key(t),t])).values()).slice(0,6);
 rec.append(recTracks.length?rowList(recTracks):empty('期待第一首公开旋律','正式发布的歌曲会出现在这里。'));page.append(rec);
 const categories=el('nav','orbit-categories');categories.setAttribute('aria-label','更多音乐分类');
 for(const [view,label] of [['albums','专辑'],['artists','创作者'],['favorites','心动'],['recent','最近播放']]){
  categories.append(button(label,'',()=>goto(view)));
 }
 page.append(categories);
 const newSection=el('section','ayer-recommend section');
 newSection.append(heading('最近来到音乐馆',songs.length+' 首已正式发布的歌曲','全部音乐',()=>goto('discover')));
 newSection.append(songs.length?rowList(songs.slice(0,5)):empty('音乐馆正在准备中','私人曲目不会出现在公开主页。'));page.append(newSection);
 const albumsSection=el('section','ayer-home-albums section');
 albumsSection.append(heading('沿着旋律旅行','探索艾耶尔大陆的故事与专辑','全部专辑',()=>goto('albums')));
 if(albums.size){
  const grid=el('div','ayer-album-rail');
  for(const [name,tracks] of Array.from(albums).slice(0,8))grid.append(collectionTile(name,tracks.length+' 首歌曲',tracks[0],()=>{state.view='albums';state.album=name;render()},'专辑'));
  albumsSection.append(grid);
 }else albumsSection.append(empty('尚无公开专辑','正式发布歌曲后，将自动整理专辑。'));
 page.append(albumsSection);
 if(localSongs.length){
  const offline=el('section','ayer-recommend section');
  offline.append(heading('收藏在此设备的旋律','原有本地音乐和离线歌曲 · 无须登录','本地音乐馆',()=>goto('local')));
  offline.append(rowList(localSongs.slice().sort((a,b)=>b.addedAt-a.addedAt).slice(0,4)));
  page.append(offline);
 }

 if(creators.size){
  const section=el('section','section');
  section.append(heading('音乐旅途的创作者','每一段旋律都有自己的故事','全部创作者',()=>goto('artists')));
  const grid=el('div','ayer-album-rail');
  for(const [name,tracks] of Array.from(creators).slice(0,6))grid.append(collectionTile(name,tracks.length+' 首公开作品',tracks[0],()=>{state.view='artists';state.artist=name;render()},'创作者'));
  section.append(grid);page.append(section);
 }
 root.append(page);
}
function groupBy(arr,fn){const map=new Map();for(const t of arr){const k=fn(t);if(!map.has(k))map.set(k,[]);map.get(k).push(t)}return map}
function pageHead(root,title,description,right,fn){
 const bar=el('div','summary-top'),left=el('div');left.append(el('h1','',title),el('p','',description));bar.append(left);
 if(right)bar.append(button(right,'primary-btn',fn));root.append(bar);
}
function sortPublicTracks(songs,sort){
 const arr=[...songs];
 if(sort==='title')return arr.sort((a,b)=>a.title.localeCompare(b.title,'zh-CN'));
 if(sort==='artist')return arr.sort((a,b)=>displayName(a).localeCompare(displayName(b),'zh-CN'));
 return arr.sort((a,b)=>new Date(b.published_at||0)-new Date(a.published_at||0));
}
const ORBIT_PANE_ICONS={
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="m5 16 11-11 3 3L8 19l-4 1Zm9-9 3 3"/>',
 heart:'<path d="M12 20 4.4 12.7a4.5 4.5 0 0 1 6.4-6.3L12 7.5l1.2-1.1a4.5 4.5 0 0 1 6.4 6.3Z"/>',
 list:'<path d="M4 6h13M4 11h13M4 16h9m4-4 4 3-4 3Z"/>',
 time:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5l3 1.8"/>',
 save:'<path d="M5 4h12l3 3v13H4V4Zm3 0v6h8V4m-8 16v-6h8v6"/>',
 more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 next:'<path d="m9 6 6 6-6 6"/>',shield:'<path d="M12 21s7-3 7-10V6l-7-3-7 3v5c0 7 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/>'
};
function paneIcon(name){
 if(!Object.hasOwn(ORBIT_PANE_ICONS,name))return homeIcon(name);
 const svg=homeIcon('arrow');svg.innerHTML=ORBIT_PANE_ICONS[name];return svg;
}
function paneButton(label,icon,fn,style='',iconOnly=false){
 const b=button(iconOnly?'':label,'orbit-ui-button '+style,fn);
 b.prepend(paneIcon(icon));if(iconOnly||label.startsWith('＋ '))b.setAttribute('aria-label',label);if(label.startsWith('＋ '))b.lastChild.textContent=label.slice(2);
 return b;
}
function pane(root,type,title,en,action){
 const page=el('div','orbit-pane orbit-'+type+'-pane'),head=el('header','orbit-pane-head'),copy=el('div');
 copy.append(el('small','','✦  '+en),el('h1','',title));head.append(copy);if(action)head.append(action);page.append(head);root.append(page);return page;
}
function paneHero(kind,badge,title,description,action){
 const hero=el('section','orbit-pane-hero orbit-hero-'+kind),copy=el('div','orbit-pane-hero-copy');
 copy.append(el('small','',badge),el('h2','',title),el('p','',description));if(action)copy.append(action);hero.append(copy);return hero;
}
function paneHeading(title,right){
 const h=el('div','orbit-pane-heading'),label=el('h2','',title);
 label.prepend(el('i','','✦'));h.append(label);if(right)h.append(right);return h;
}
function paneSelect(name,choices,value,changed){
 const select=el('select','orbit-pane-select');select.setAttribute('aria-label',name);
 for(const [id,label] of choices){const o=el('option','',label);o.value=id;select.append(o)}
 select.value=value;select.onchange=()=>changed(select.value);return select;
}
function paneRows(arr){
 const list=rowList(arr);list.classList.add('orbit-pane-rows');
 for(const row of list.children){
  const [fav,play,add]=row.querySelectorAll('.track-actions button');
  fav?.replaceChildren(paneIcon('heart'));play?.replaceChildren(paneIcon('play'));add?.replaceChildren(paneIcon('plus'));
 }
 return list;
}
function focusCatalogSearch(){
 if(matchMedia('(max-width:900px)').matches)setMobileSearchOpen(true);else $('searchInput').focus();
}
function renderDiscover(root){
 const songs=availablePublic(),albums=groupBy(songs,albumName),newest=sortPublicTracks(songs,'newest');
 const featured=newest.find(t=>/^Everblue$/i.test(t.title.trim()))||newest[0];
 const page=pane(root,'library','音乐馆','MUSIC LIBRARY',paneButton('搜索音乐','search',focusCatalogSearch,'orbit-ui-icon',true));
 page.append(paneHero('library','今日推荐','发现音乐','从艾耶尔大陆的原声开始',featured?paneButton('播放推荐','play',()=>start(featured,newest),'orbit-ui-primary'):null));
 const tabs=el('nav','orbit-pane-tabs music-filter-tabs');tabs.setAttribute('aria-label','音乐馆分类');
 const all=button('全部音乐','active',()=>{state.discoverFilter='all';render()});all.setAttribute('aria-current','page');
 tabs.append(all,button('专辑','',()=>goto('albums')),button('创作者','',()=>goto('artists')));page.append(tabs);
 if(!songs.length){page.append(empty('尚无已发布歌曲','正式发布的音乐会出现在这里。'));return}
 let filtered=state.discoverFilter.startsWith('album:')?songs.filter(t=>albumName(t)===state.discoverFilter.slice(6)):songs;
 if(!filtered.length){state.discoverFilter='all';filtered=songs}
 const sorter=paneSelect('歌曲排序',[['newest','最新发布'],['title','歌曲名称'],['artist','创作者名称']],state.discoverSort,value=>{state.discoverSort=value;render()});
 page.append(paneHeading('全部曲目',sorter));
 const meta=el('div','orbit-pane-meta');meta.append(el('span','',filtered.length+' 首公开曲目'));
 if(albums.size>1)meta.append(paneSelect('按专辑筛选',[['all','全部专辑'],...Array.from(albums.keys()).map(name=>['album:'+name,name])],state.discoverFilter,value=>{state.discoverFilter=value;render()}));
 page.append(meta,paneRows(sortPublicTracks(filtered,state.discoverSort)));
}
function renderAlbums(root){
 const songs=availablePublic(),albums=groupBy(songs,albumName);
 if(state.album){
  const selected=albums.get(state.album)||[];
  const header=el('div','category-header');header.append(button('← 返回专辑','',()=>{state.album=null;render()}),el('h1','',state.album));
  root.append(header);root.append(selected.length?rowList(selected):empty('专辑暂无曲目','已发布的歌曲可能已撤回。'));return;
 }
 pageHead(root,'专辑合集','按照 OST 专辑、音乐作品集浏览已公开歌曲');
 if(!albums.size){root.append(empty('暂无公开专辑','正式发布曲目后会自动创建专辑分类。'));return}
 const grid=el('div','tiles');
 for(const [name,arr] of albums)grid.append(collectionTile(name,arr.length+' 首歌曲',arr[0],()=>{state.album=name;render()},'音乐专辑'));
 root.append(grid);
}
function renderArtists(root){
 const songs=availablePublic(),artists=groupBy(songs,displayName);
 if(state.artist){
  const arr=artists.get(state.artist)||[],head=el('div','category-header');
  head.append(button('← 返回创作者','',()=>{state.artist=null;render()}),el('h1','',state.artist));
  root.append(head);root.append(arr.length?rowList(arr):empty('暂无曲目','该创作者的歌曲可能已被撤回。'));return;
 }
 pageHead(root,'歌手与创作者','用音乐记录每一段旅程');
 if(!artists.size){root.append(empty('暂无公开歌手','正式发布曲目后，创作者会自动出现在这里。'));return}
 const grid=el('div','tiles');
 for(const [name,arr] of artists)grid.append(collectionTile(name,arr.length+' 首歌曲',arr[0],()=>{state.artist=name;render()},'创作者'));
 root.append(grid);
}
/* v0.9.8.2: personal music hub. Everything here is account-scoped or explicitly public. */
function profileAction(icon,title,description,onClick,variant=''){
 const item=button('','profile-v2-action '+variant,onClick,title);
 item.append(el('span','profile-v2-action-icon',icon));
 const copy=el('span','profile-v2-action-text');
 copy.append(el('strong','',title),el('small','',description));
 item.append(copy,el('span','profile-v2-arrow','›'));
 return item;
}
function renderLocal(root){
 const panel=el('div','unified-local');
 pageHead(panel,'本机音乐馆','当前设备的音乐与离线歌单 · 不会自动上传到云端','＋ 导入音乐',()=>$('localImport').click());
 const summary=el('div','local-summary');
 summary.append(el('span','','✦ 本机已保存 '+state.local.length+' 首音乐'),el('span','','本地歌单 '+state.localPlaylists.length+' 个'));
 panel.append(summary);
 const actions=el('div','local-action-bar');
 const filters=[['all','全部音乐'],['fav','本地收藏'],['recent','最近播放'],['playlists','本地歌单']];
 for(const [value,label] of filters){
  const filter=button(label,'local-filter'+(state.localFilter===value?' active':''),()=>{state.localFilter=value;state.localPlaylistId=null;render()});
  filter.setAttribute('aria-pressed',String(state.localFilter===value));actions.append(filter);
 }
 panel.append(actions);
 if(state.localStatus)panel.append(el('p','local-warning','无法读取本机歌曲：'+state.localStatus));
 if(!state.localLoaded){panel.append(el('p','local-help','正在读取旧版音乐存档…'));root.append(panel);return}
 if(state.localFilter==='playlists'){
  const playlistBar=el('div','local-playlist-bar');
  playlistBar.append(button('＋ 创建本地歌单','soft-btn',createLocalPlaylist));
  if(state.localPlaylistId)playlistBar.append(button('← 全部本地歌单','soft-btn',()=>{state.localPlaylistId=null;render()}));
  panel.append(playlistBar);
  const selected=state.localPlaylists.find(p=>String(p.id)===String(state.localPlaylistId));
  if(selected){
   panel.append(heading(selected.name,(selected.songIds||[]).length+' 首歌曲'));
   const songs=(selected.songIds||[]).map(findLocal).filter(Boolean);
   panel.append(songs.length?rowList(songs):empty('歌单还是空的','在本地音乐列表点击 ＋，即可添加歌曲。'));
   if(songs.length){
    const controls=el('div','local-playlist-bar');
    controls.append(button('▶ 播放全部','primary-btn',()=>start(songs[0],songs)));
    controls.append(button('移除歌曲','soft-btn',()=>removeLocalFromPlaylist(selected)));
    panel.append(controls);
   }
  }else if(state.localPlaylists.length){
   const cards=el('div','local-playlist-grid');
   for(const p of state.localPlaylists){
    const count=(p.songIds||[]).length;
    const card=button('','local-playlist-card',()=>{state.localPlaylistId=String(p.id);render()});
    card.append(el('span','local-playlist-cover','♫'));
    const text=el('span','local-playlist-title');text.append(el('strong','',p.name),el('small','',count+' 首音乐'));
    card.append(text);cards.append(card);
   }
   panel.append(cards);
  }else panel.append(empty('还没有本地歌单','可直接创建歌单，旧版本地歌单也会自动显示。'));
 }else{
  let songs=availableLocal();
  if(state.localFilter==='fav')songs=songs.filter(t=>isLiked(t));
  if(state.localFilter==='recent')songs=songs.filter(t=>t.lastPlayed).sort((a,b)=>b.lastPlayed-a.lastPlayed);
  if(state.localFilter==='all')songs=songs.sort((a,b)=>b.addedAt-a.addedAt);
  panel.append(songs.length?rowList(songs):empty('这里还没有本地歌曲','可从手机或电脑选择 MP3、WAV、FLAC 等文件导入；旧版 IndexedDB 存档无需迁移。','＋ 导入音乐',()=>$('localImport').click()));
 }
 const foot=el('div','local-bottom-tools');
 foot.append(el('p','local-help','歌曲和本地歌单保存在此浏览器的 IndexedDB 中。删除浏览器站点数据会丢失本地存档；换设备不会自动同步。'));
 foot.append(button('打开旧版高级离线工具','soft-btn',()=>location.assign('./index.html?legacy=1')));
 foot.append(button('刷新本机曲库','soft-btn',()=>void loadLocalLibrary()));
 panel.append(foot);root.append(panel);
}
async function createLocalPlaylist(){
 const value=prompt('为本机导入音乐歌单命名');
 if(value===null)return;
 const name=value.trim();
 if(!name||name.length>80){say('本地歌单名称须为 1～80 字符');return}
 const playlist={id:crypto.randomUUID(),name,description:'',songIds:[]};
 try{await saveLocalPlaylist(playlist);await loadLocalLibrary();state.localFilter='playlists';state.localPlaylistId=String(playlist.id);render();say('本地歌单已创建')}
 catch(error){say('创建本地歌单失败：'+error.message)}
}
async function addLocalToPlaylist(t){
 if(!state.localPlaylists.length){if(confirm('还没有本地歌单。现在创建吗？'))await createLocalPlaylist();return}
 const options=state.localPlaylists.map((p,i)=>(i+1)+'. '+p.name).join('\n');
 const answer=prompt('将「'+t.title+'」加入哪张本地歌单？输入序号：\n'+options);
 if(answer===null)return;
 const idx=Number(answer)-1,playlist=state.localPlaylists[idx];
 if(!Number.isInteger(idx)||!playlist){say('歌单序号无效');return}
 const ids=(playlist.songIds||[]).map(String);
 if(ids.includes(String(t.id))){say('歌曲已在该歌单中');return}
 try{
  const next={...playlist,songIds:[...(playlist.songIds||[]),localTrackData(t.id)?.id??t.id]};
  await saveLocalPlaylist(next);await loadLocalLibrary();say('已加入本地歌单：'+playlist.name);
 }catch(error){say('添加失败：'+error.message)}
}
async function removeLocalFromPlaylist(playlist){
 const songs=(playlist.songIds||[]).map(findLocal).filter(Boolean);
 if(!songs.length)return;
 const answer=prompt('输入要移除的歌曲序号（不会删除歌曲文件）：\n'+songs.map((t,i)=>(i+1)+'. '+t.title).join('\n'));
 if(answer===null)return;
 const index=Number(answer)-1;
 if(!Number.isInteger(index)||!songs[index]){say('歌曲序号无效');return}
 const target=songs[index];
 try{
  const next={...playlist,songIds:(playlist.songIds||[]).filter(id=>String(id)!==String(target.id))};
  await saveLocalPlaylist(next);await loadLocalLibrary();say('已从本地歌单移除：'+target.title);
 }catch(error){say('移除失败：'+error.message)}
}
async function importLocalFiles(files){
 if(!files?.length)return;
 say('正在保存 '+files.length+' 个本机音频文件…');
 try{
  const report=await importLocalSongs(files,state.local);
  await loadLocalLibrary();
  const detail=report.skipped.concat(report.failed).slice(0,2).join('；');
  say('本机导入 '+report.saved+' 首成功'+(detail?'；'+detail:'')+'。');
 }catch(error){say('本机导入失败：'+error.message)}
}
function paneEntry(icon,title,subtitle,fn){
 const b=button('','orbit-pane-entry',fn),mark=el('span','orbit-entry-icon'),copy=el('span','orbit-entry-copy');
 mark.append(paneIcon(icon));copy.append(el('strong','',title),el('small','',subtitle));b.append(mark,copy,paneIcon('next'));return b;
}
function renderProfile(root){
 requireUser();
 const user=state.user,page=pane(root,'profile','我的','MY RADIO');
 page.classList.add('profile-v2');
 const hero=el('section','orbit-profile-card'),identity=el('div','orbit-profile-identity');
 const photo=el('img');photo.src='./assets/orbit-home-profile.webp';photo.alt='';photo.width=64;photo.height=64;
 const title=el('div','orbit-profile-name'),currentName=String(user.user_metadata?.display_name||'星音旅人');
 title.append(el('small','','本机音乐空间'),el('h2','',currentName));
 const editor=el('form','orbit-profile-editor profile-v2-editor');editor.hidden=true;
 const edit=paneButton('编辑昵称','edit',()=>{editor.hidden=!editor.hidden;edit.setAttribute('aria-expanded',String(!editor.hidden));if(!editor.hidden)field.focus()},'orbit-ui-icon',true);
 edit.setAttribute('aria-expanded','false');
 const label=el('label','','旅人昵称'),field=el('input');field.id='profileDisplayName';field.type='text';field.maxLength=28;field.required=true;field.autocomplete='nickname';field.value=currentName;label.append(field);
 const save=button('保存昵称','orbit-ui-button orbit-ui-primary');save.type='submit';
 const cancel=button('取消','orbit-ui-button',()=>{editor.hidden=true;edit.setAttribute('aria-expanded','false');edit.focus()});
 editor.append(label,save,cancel);
 editor.onsubmit=event=>{
  event.preventDefault();const name=field.value.trim();
  if(!name||name.length>28){say('昵称需要填写，且不能超过 28 个字符。');return}
  try{state.user.user_metadata.display_name=name;persistPersonal();render();say('旅人昵称已更新。')}catch(e){say('昵称修改失败：'+e.message)}
 };
 identity.append(photo,title,edit);hero.append(identity,editor);
 const pubs=availablePublic(),privates=availablePrivate();
 const likes=pubs.filter(t=>state.favorites.has(t.id)).concat(privates.filter(t=>t.is_favorite));
 const recent=state.history.map(h=>findPublic(h.track_id)).filter(Boolean);
 const stats=el('div','orbit-profile-stats');stats.setAttribute('aria-label','个人音乐概览');
 for(const [icon,label,count,view] of [['heart','收藏',likes.length,'favorites'],['list','歌单',state.playlists.length,'playlists'],['time','最近播放',recent.length,'recent']]){
  const b=button('','',()=>goto(view));b.append(paneIcon(icon),el('b','',String(count)),el('span','',label));stats.append(b);
 }
 hero.append(stats);page.append(hero,paneHeading('继续聆听'));
 const playing=state.current,featured=playing||recent[0]||likes[0]||availableLocal()[0]||pubs[0];
 if(featured){
  const row=el('div','orbit-pane-continue'),art=el('span','orbit-pane-cover','✦'),copy=el('div');
  setArt(featured,art);copy.append(el('strong','',featured.title),el('small','',displayName(featured)));
  const play=paneButton('继续播放','play',()=>{if(state.current&&key(state.current)===key(featured))void requestPlayback();else void start(featured,[featured,...recent.filter(t=>key(t)!==key(featured))])},'orbit-ui-icon',true);
  row.append(art,copy,play);page.append(row);
 }else page.append(empty('从一段旋律开始','在音乐馆选一首歌，或者导入本机音乐。','去发现音乐',()=>goto('discover')));
 page.append(paneHeading('本机与数据'));
 const box=el('div','orbit-pane-entries'),backup=el('details','orbit-backup'),summary=el('summary','orbit-pane-entry'),mark=el('span','orbit-entry-icon'),copy=el('span','orbit-entry-copy');
 mark.append(paneIcon('save'));copy.append(el('strong','','数据备份'),el('small','','导入或导出个人数据'));summary.append(mark,copy,paneIcon('next'));
 const actions=el('div','orbit-backup-actions');actions.append(button('导出个人数据','orbit-ui-button orbit-ui-primary',exportPersonal),button('导入个人数据','orbit-ui-button',importPersonal));
 backup.append(summary,actions);
 box.append(paneEntry('folder','本机音乐与离线歌单','本机导入的音乐不会自动公开',()=>goto('local')),backup);
 const note=el('p','orbit-pane-private','收藏与歌单数据仅保存在此浏览器');note.prepend(paneIcon('shield'));page.append(box,note);
}
function renderFavorites(root){
 const list=Array.from(state.favorites).reverse().map(findPublic).filter(Boolean).concat(availablePrivate().filter(t=>t.is_favorite));
 let searchOpen=Boolean(state.favoriteSearchOpen),query=state.favoriteQuery||'',sort=state.favoriteSort||'recent';
 const search=paneButton('搜索收藏','search',()=>{
  searchOpen=!searchOpen;state.favoriteSearchOpen=searchOpen;input.hidden=!searchOpen;
  search.setAttribute('aria-expanded',String(searchOpen));
  if(searchOpen)input.focus();else{input.value='';state.favoriteQuery='';query='';draw()}
 },'orbit-ui-icon',true);
 search.setAttribute('aria-expanded',String(searchOpen));search.setAttribute('aria-controls','orbitFavoriteSearch');
 const page=pane(root,'favorites','收藏','FAVORITES',search);
 const ordered=()=>sort==='title'?sortPublicTracks(list,'title'):list;
 page.append(paneHero('favorites','私人收藏','我喜欢的音乐',list.length+' 首收藏',list.length?paneButton('播放全部','play',()=>{const all=ordered();void start(all[0],all)},'orbit-ui-white'):null));
 const field=el('input','orbit-pane-search');field.type='search';field.id='orbitFavoriteSearch';field.placeholder='在收藏中查找歌曲';field.setAttribute('aria-label','搜索收藏歌曲');field.value=query;
 const input=el('div','orbit-pane-filter');input.hidden=!searchOpen;input.append(field);
 const choose=paneSelect('收藏排序',[['recent','最近收藏'],['title','歌曲名称']],sort,value=>{sort=value;state.favoriteSort=value;draw()});
 page.append(paneHeading('收藏歌曲',choose),input);
 const results=el('div');page.append(results);
 function draw(){
  const rows=searchCatalog(query,ordered()).tracks;
  const matches=query.trim()?rows:ordered();
  results.replaceChildren(matches.length?paneRows(matches):query.trim()?empty('没有匹配的收藏','试试其他歌名或创作者。'):empty('还没有收藏音乐','在音乐馆点亮歌曲旁的爱心。','发现音乐',()=>goto('discover')));
 }
 field.oninput=()=>{query=field.value;state.favoriteQuery=query;draw()};draw();
}
function renderRecent(root){
 const arr=state.history.map(h=>findPublic(h.track_id)).filter(Boolean);
 const mine=availablePrivate().filter(t=>t.last_played_at).map(t=>({...t,played_at:t.last_played_at}));
 const fromHistory=arr.map(t=>({...t,played_at:state.history.find(h=>h.track_id===t.id)?.played_at||''}));
 const combined=fromHistory.concat(mine).sort((a,b)=>new Date(b.played_at)-new Date(a.played_at)).slice(0,100);
 pageHead(root,'最近播放','当前设备的最近收听记录');
 root.append(combined.length?rowList(combined):empty('还没有播放记录','开始播放一首歌曲，记录会显示在这里。','发现音乐',()=>goto('discover')));
}
function playlistTracks(id){
 const ids=state.items.filter(i=>i.playlist_id===id).sort((a,b)=>a.sort_order-b.sort_order);
 return ids.map(i=>findPublic(i.track_id)).filter(Boolean);
}
function renderPlaylists(root){
 if(state.selectedPlaylist){
  const p=state.playlists.find(p=>p.id===state.selectedPlaylist);
  if(!p){state.selectedPlaylist=null;return renderPlaylists(root)}
  const head=el('div','category-header');head.append(button('← 我的歌单','',()=>{state.selectedPlaylist=null;render()}),el('h1','',p.name));
  root.append(head);
  const songs=playlistTracks(p.id);
  if(songs.length){
  root.append(button('▶ 播放全部','primary-btn',()=>start(songs[0],songs)));
  const list=el('div','playlist-edit-list');
  songs.forEach((track,index)=>{
   const row=el('div','playlist-edit-row');
   const title=el('div','playlist-edit-title');title.append(el('strong','',track.title),el('small','',displayName(track)));
   const actions=el('div','playlist-edit-actions');
   const up=button('↑','',()=>movePlaylistTrack(p.id,track.id,-1));up.disabled=index===0;up.setAttribute('aria-label','上移 '+track.title);
   const down=button('↓','',()=>movePlaylistTrack(p.id,track.id,1));down.disabled=index===songs.length-1;down.setAttribute('aria-label','下移 '+track.title);
   actions.append(button('▶','',()=>start(track,songs)),up,down,button('移除','',()=>removePlaylistTrack(track.id)));
   row.append(title,actions);list.append(row);
  });root.append(list);
 }
  else root.append(empty('歌单还是空的','在发现音乐中，点击歌曲旁的 ＋ 即可加入这张歌单。','去添加歌曲',()=>goto('discover')));
  return;
 }
 const create=()=>$('playlistDialog').showModal();
 const page=pane(root,'lists','我的歌单','PLAYLISTS',paneButton('＋ 新建歌单','plus',create,'orbit-ui-primary orbit-pane-create'));
 const featured=state.playlists.find(p=>playlistTracks(p.id).length)||state.playlists[0];
 const open=id=>{state.selectedPlaylist=id;render()};
 if(featured){
  const tracks=playlistTracks(featured.id);
  page.append(paneHero('lists','我的歌单',featured.name,tracks.length+' 首曲目',tracks.length?paneButton('播放全部','play',()=>start(tracks[0],tracks),'orbit-ui-white'):paneButton('打开歌单','next',()=>open(featured.id),'orbit-ui-white')));
 }else page.append(paneHero('lists','我的歌单','为旅程建一张歌单','把想一起听的旋律收进同一张歌单。',paneButton('创建歌单','plus',create,'orbit-ui-white')));
 page.append(paneHeading('歌单库',el('span','orbit-pane-muted',state.playlists.length+' 个歌单')));
 if(!state.playlists.length){page.append(empty('这里还没有歌单','创建后，可从音乐馆把歌曲加入歌单。'));return}
 const list=el('div','orbit-listcards');
 for(const p of state.playlists){
  const card=el('div','orbit-playlist-card'),tracks=playlistTracks(p.id),tile=button('','orbit-playlist-open',()=>open(p.id));
  tile.setAttribute('aria-label','打开歌单 '+p.name);
  const mosaic=el('span','orbit-playlist-mosaic');mosaic.setAttribute('aria-hidden','true');
  for(let i=0;i<4;i++){
   const block=el('span','','✦');if(tracks.length)setArt(tracks[i%tracks.length],block);mosaic.append(block);
  }
  const copy=el('span','orbit-playlist-copy');copy.append(el('strong','',p.name),el('small','',tracks.length+' 首曲目'));
  tile.append(mosaic,copy,paneIcon('next'));
  const menus=el('details','orbit-playlist-menu'),toggle=el('summary');toggle.setAttribute('aria-label','管理歌单 '+p.name);toggle.append(paneIcon('more'));
  const actions=el('div','orbit-playlist-tools');actions.append(button('重命名','',()=>renamePlaylist(p.id,p.name)),button('删除','',()=>deletePlaylist(p.id,p.name)));
  menus.append(toggle,actions);card.append(tile,menus);list.append(card);
 }
 page.append(list,button('＋ 新建空白歌单','orbit-pane-new',create));
}
function renderPrivate(root){renderLocal(root)}
function normalizedSearch(text){return String(text||'').normalize('NFKC').toLocaleLowerCase().trim()}
function searchCatalog(query,tracks){
 const term=normalizedSearch(query);
 if(!term)return {tracks:[],albums:[],artists:[]};
 const matching=tracks.filter(t=>[t.title,t.artist,t.album,...(Array.isArray(t.tags)?t.tags:[])].some(value=>normalizedSearch(value).includes(term)));
 const albumMatches=[...groupBy(tracks.filter(t=>t.kind==='public'),albumName)].filter(([name])=>normalizedSearch(name).includes(term));
 const artistMatches=[...groupBy(tracks.filter(t=>t.kind==='public'),displayName)].filter(([name])=>normalizedSearch(name).includes(term));
 return {tracks:matching,albums:albumMatches,artists:artistMatches};
}
function renderSearch(root){
 const term=state.search.trim(),publicTracks=availablePublic(),privateTracks=state.user?availablePrivate():[];
 const all=publicTracks.concat(privateTracks,availableLocal()),results=searchCatalog(term,all);
 pageHead(root,'搜索结果','“'+term+'” · 找到 '+results.tracks.length+' 首歌曲');
 if(results.albums.length){
  const section=el('section','section');section.append(heading('匹配专辑','按专辑继续浏览'));
  const grid=el('div','tiles');
  for(const [name,tracks] of results.albums.slice(0,8)){
   grid.append(collectionTile(name,tracks.length+' 首歌曲',tracks[0],()=>{
    state.search='';$('searchInput').value='';state.view='albums';state.album=name;render();
   },'公开专辑'));
  }
  section.append(grid);root.append(section);
 }
 if(results.artists.length){
  const section=el('section','section');section.append(heading('匹配创作者','查看创作者作品'));
  const grid=el('div','tiles');
  for(const [name,tracks] of results.artists.slice(0,8)){
   grid.append(collectionTile(name,tracks.length+' 首歌曲',tracks[0],()=>{
    state.search='';$('searchInput').value='';state.view='artists';state.artist=name;render();
   },'创作者'));
  }
  section.append(grid);root.append(section);
 }
 const section=el('section','section');
 section.append(heading('匹配歌曲',results.tracks.length+' 首'));
 section.append(results.tracks.length?rowList(results.tracks):empty('没有找到匹配的歌曲','可以尝试歌曲名、专辑名称或创作者名称。'));
 root.append(section);
}
function render(){
 setActiveNav();
 const root=$('viewRoot');root.replaceChildren();
 if(state.search.trim()){renderSearch(root);return}
 if(!state.user&&accountRequired.includes(state.view)){
  pageHead(root,({favorites:'我喜欢的音乐',recent:'最近播放',playlists:'我的歌单',private:'本机音乐馆',profile:'个人音乐中心'})[state.view],'请登录账号后继续');
  root.append(loggedOut());return;
 }
 const pages={local:renderLocal,home:renderHome,discover:renderDiscover,albums:renderAlbums,artists:renderArtists,favorites:renderFavorites,recent:renderRecent,playlists:renderPlaylists,private:renderPrivate,profile:renderProfile};
 (pages[state.view]||renderHome)(root);
}
let personalHydrated=false;
async function loadAll(){
 const token=++state.loadToken;
 if(!personalHydrated){hydratePersonal();personalHydrated=true}
 $('connection').textContent='GitHub 音乐馆';
 try{
  const response=await fetch('./data/tracks.json',{cache:'no-cache'});
  if(!response.ok)throw Error('音乐目录尚未就绪');
  const catalog=await response.json();
  if(catalog.schema_version!==1||!Array.isArray(catalog.tracks)||catalog.tracks.some(t=>!t.track_id||!t.audio?.path||!t.cover?.path))throw Error('音乐目录格式无效');
  if(token!==state.loadToken)return;
  const oldPublic=new Map(state.public.map(t=>[t.track_id,t.updated_at]));
  state.public=catalog.tracks.filter(t=>t.published===true);
  for(const t of state.public)if(oldPublic.get(t.track_id)!==t.updated_at){for(const k of state.covers.keys())if(k.startsWith('public:'+t.track_id+':'))state.covers.delete(k)}
  if(state.current?.kind==='public'&&!findPublic(state.current.id)){pausePlayback();audio.removeAttribute('src');audio.load();state.current=null;state.queue=[];state.index=-1}
  if(state.current?.kind==='public')state.current=findPublic(state.current.id)||state.current;
  restoreLocalQueue();render();updatePlayer();renderQueue();silent();
 }catch(e){if(token!==state.loadToken)return;render();say('音乐目录读取失败：'+e.message+'。本机曲库仍可使用。')}
}
const favoriteBusy=new Set();
async function toggleFavorite(t){
 if(t?.kind==='local'){
  const original=localTrackData(t.id);if(!original)return;
  try{await saveLocalSong({...original,fav:!original.fav});await loadLocalLibrary();render();updatePlayer()}catch(e){say('本地收藏更新失败：'+e.message)}return;
 }
 if(t?.kind!=='public'||!requireUser())return;
 const was=state.favorites.has(t.id);
 if(was)state.favorites.delete(t.id);else state.favorites.add(t.id);
 try{persistPersonal();render();updatePlayer()}catch(e){if(was)state.favorites.add(t.id);else state.favorites.delete(t.id);say('本机存储失败：'+e.message)}
}
async function addPrompt(t){
 if(!requireUser())return;
 state.pendingAdd=t;
 const list=$('addTarget');list.replaceChildren();
 if(!state.playlists.length){list.append(empty('暂无歌单','先创建一张歌单，然后再添加歌曲。','创建歌单',()=>{$('addDialog').close();$('playlistDialog').showModal()}))}
 else for(const p of state.playlists){
  const exists=state.items.some(i=>i.track_id===t.id&&i.playlist_id===p.id);
  const row=el('div','playlist-item'),label=el('strong','',p.name);
  row.append(label,button(exists?'已添加':'加入','',()=>addPlaylistTrack(p.id,t.id),exists?'已添加':'添加 '+t.title));
  list.append(row);
 }
 $('addDialog').showModal();
}
async function addPlaylistTrack(playlistId,trackId){
 if(state.items.some(i=>i.playlist_id===playlistId&&i.track_id===trackId)){say('歌曲已经在这张歌单中。');return}
 try{
  const next=Math.max(-1,...state.items.filter(i=>i.playlist_id===playlistId).map(i=>Number(i.sort_order)||0))+1;
  if(!state.playlists.some(p=>p.id===playlistId)||!findPublic(trackId))throw Error('歌单或歌曲无效');
  state.items.push({playlist_id:playlistId,track_id:trackId,sort_order:next});
  persistPersonal();$('addDialog').close();say('歌曲已添加到本机歌单。');render();
 }catch(e){say(e.message)}
}
async function removePlaylistTrack(trackId){
 if(!state.selectedPlaylist)return;
 try{
  // Local playlist mutation.
  state.items=state.items.filter(i=>!(i.playlist_id===state.selectedPlaylist&&i.track_id===trackId));persistPersonal();render();
 }catch(e){say(e.message)}
}
const playlistMoveBusy=new Set();
async function movePlaylistTrack(playlistId,trackId,direction){
 if(!state.user||![-1,1].includes(direction)||playlistMoveBusy.has(playlistId))return;
 const entries=state.items.filter(i=>i.playlist_id===playlistId).sort((a,b)=>a.sort_order-b.sort_order);
 const index=entries.findIndex(i=>i.track_id===trackId),other=index+direction;
 if(index<0||other<0||other>=entries.length)return;
 playlistMoveBusy.add(playlistId);
 try{
  [entries[index],entries[other]]=[entries[other],entries[index]];
   entries.forEach((item,i)=>{item.sort_order=i});persistPersonal();render();say('歌单顺序已保存至本机。');
  }catch(e){say('本机歌单保存失败：'+e.message);
}finally{playlistMoveBusy.delete(playlistId)}
}
async function renamePlaylist(id,oldName){
 if(!state.user)return;
 const next=prompt('输入新的歌单名称',oldName);
 if(next===null)return;
 const name=next.trim();
 if(!name||name.length>80){say('歌单名称须为 1 至 80 个字符。');return}
 if(name===oldName)return;
 try{
  // Local playlist mutation.
  const playlist=state.playlists.find(p=>p.id===id);if(playlist)playlist.name=name;
  persistPersonal();render();say('歌单已重命名。');
 }catch(e){say(e.message)}
}
async function deletePlaylist(id,name){
 if(!confirm('确认删除歌单「'+name+'」？仅删除歌单，不会删除原始音乐。'))return;
 try{
  // Local playlist mutation.
  state.playlists=state.playlists.filter(p=>p.id!==id);state.items=state.items.filter(i=>i.playlist_id!==id);
  persistPersonal();render();say('歌单已删除，歌曲文件保持不变。');
 }catch(e){say(e.message)}
}
/* v0.8.4.1: account-scoped cloud playback checkpoint, never sync protected media URLs. */
/* v0.8.6: local queue fallback + short-lived next-track URL preparation. */
const ENGINE_QUEUE_KEY='ayer-music-queue-v086';
let nextSource=null,networkRetry=null;
function persistLocalQueue(){
 try{localStorage.setItem(ENGINE_QUEUE_KEY,JSON.stringify({queue:state.queue.filter(t=>t&&['public','private','local'].includes(t.kind)).slice(0,200).map(t=>({kind:t.kind,id:t.id})),current:state.current?{kind:state.current.kind,id:state.current.id}:null,position:audio.readyState>=HTMLMediaElement.HAVE_METADATA&&!audio.error&&!audio.seeking?audio.currentTime:state.pendingResume||recoveryPosition||0,shuffle:state.shuffle,repeat:state.repeat,updated:Date.now()}))}catch(_e){}
}
function restoreLocalQueue(){
 if(state.current)return;
 try{
  const data=JSON.parse(localStorage.getItem(ENGINE_QUEUE_KEY)||'null');
  if(!data||!Array.isArray(data.queue))return;
  const resolve=ref=>ref?.kind==='local'?findLocal(ref.id):cloudTrack(ref);
  const q=data.queue.slice(0,200).map(resolve).filter(Boolean);
  const current=resolve(data.current);
  if(!current)return;
  state.current=current;state.queue=q.some(t=>key(t)===key(current))?q:[current,...q];
  state.index=state.queue.findIndex(t=>key(t)===key(current));
  state.pendingResume=Math.max(0,Number(data.position)||0);
  state.shuffle=!!data.shuffle;state.repeat=!!data.repeat;
  updatePlayer();renderQueue();renderLyric();
 }catch(e){console.warn('本地播放队列恢复失败',e)}
}
async function prepareNextSource(){
 const next=state.queue[state.index+1]||state.queue[0];
 if(!next||next.kind==='local'||!navigator.onLine){nextSource=null;return}
 const signature=key(next),token=state.playToken;
 try{
  const url=await sourceFor(next);
  if(token===state.playToken&&state.queue.some(t=>key(t)===signature))nextSource={signature,url,expires:Date.now()+180000};
 }catch(_e){nextSource=null}
}
// Only resume media faults, not an OS/headset/native pause. This remains a web
// player: a frozen page cannot run timers, so lifecycle events recheck pending work.
let wantsPlayback=false,recoveryBusy=false,recoveryAttempts=0,recoveryPosition=0,lastLocalSave=0;
let recoveryNeeded=false,stallProbe=null,mediaAttempt=0;
const STREAM_STALL_MS=5500;
function clearStallProbe(){if(stallProbe)clearTimeout(stallProbe.timer);stallProbe=null}
function cancelRecovery(){
 clearTimeout(networkRetry);networkRetry=null;clearStallProbe();recoveryAttempts=0;recoveryNeeded=false;
}
function canRecover(){return !!state.current&&(state.current.kind==='local'||navigator.onLine)}
function scheduleNetworkRecovery(){
 if(networkRetry||recoveryBusy||!wantsPlayback||!recoveryNeeded||!canRecover()||recoveryAttempts>=3)return;
 const token=state.playToken;
 networkRetry=setTimeout(()=>{
  networkRetry=null;if(token===state.playToken)void retryCurrentSource();
 },[350,1600,4000][recoveryAttempts]);
}
function checkStall(){
 const p=stallProbe;if(!p)return;
 if(p.token!==state.playToken||!wantsPlayback||audio.paused||audio.ended||audio.seeking
    ||audio.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA||Math.abs(audio.currentTime-p.position)>.15){
  clearStallProbe();return;
 }
 if(Date.now()-p.since<STREAM_STALL_MS)return;
 recoveryPosition=audio.currentTime;clearStallProbe();
 recoveryNeeded=true;scheduleNetworkRecovery();
}
function watchStall(){
 if(stallProbe||networkRetry||recoveryBusy||recoveryNeeded||!wantsPlayback||!state.current
    ||audio.paused||audio.ended||audio.seeking||audio.error||audio.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA)return;
 stallProbe={token:state.playToken,position:audio.currentTime,since:Date.now(),timer:setTimeout(checkStall,STREAM_STALL_MS)};
}
function recoverOnWake(){
 if(!wantsPlayback||!state.current)return;
 if(stallProbe)checkStall();
 if(audio.error&&audio.error.code!==MediaError.MEDIA_ERR_ABORTED)recoveryNeeded=true;
 if(recoveryNeeded)scheduleNetworkRecovery();else watchStall();
}
function armPlaybackPosition(token,attempt,position){
 if(position<=0)return;
 audio.addEventListener('loadedmetadata',()=>{
  if(token===state.playToken&&attempt===mediaAttempt&&Number.isFinite(audio.duration))
   audio.currentTime=Math.min(position,Math.max(0,audio.duration-.1));
 },{once:true});
}
function stopPlaybackIntent(){
 wantsPlayback=false;cancelRecovery();persistLocalQueue();
}
function playbackRejected(e,token,attempt){
 if(token!==state.playToken||attempt!==mediaAttempt||!wantsPlayback)return;
 if(e.name==='NotAllowedError'||e.name==='AbortError'){
  stopPlaybackIntent();
  if(e.name==='NotAllowedError')say('浏览器已暂停播放，点播放键可继续。');
 }else if(audio.error&&audio.error.code!==MediaError.MEDIA_ERR_ABORTED){
  recoveryNeeded=true;scheduleNetworkRecovery();
 }else{
  stopPlaybackIntent();say('无法继续播放，请点播放键重试。');
 }
}
async function retryCurrentSource(){
 const t=state.current,token=state.playToken;
 if(!t||!wantsPlayback||!recoveryNeeded||recoveryBusy||!canRecover()||recoveryAttempts>=3)return;
 // A stalled stream may recover by itself before the scheduled reload.
 if(!audio.error&&!audio.paused&&audio.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA){cancelRecovery();return}
 recoveryBusy=true;recoveryAttempts++;
 let attempt=0,deadline=null;
 const position=recoveryPosition;
 recoveryPosition=position;
 try{
  const url=await sourceFor(t);
  if(token!==state.playToken||!wantsPlayback)return;
  attempt=++mediaAttempt;armPlaybackPosition(token,attempt,position);
  audio.src=url;
  await Promise.race([audio.play(),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(new Error('Retry timeout')),10000)})]);
 }catch(e){
  if(token===state.playToken&&(!attempt||attempt===mediaAttempt)&&wantsPlayback){
   if(e.name==='NotAllowedError'||e.name==='AbortError')playbackRejected(e,token,attempt);
   else if(recoveryAttempts>=3){pausePlayback();say('播放连接未恢复，可点播放键从原进度重试。')}
  }
 }finally{
  clearTimeout(deadline);recoveryBusy=false;
  if(wantsPlayback&&recoveryNeeded)scheduleNetworkRecovery();
 }
}
function pausePlayback(){stopPlaybackIntent();audio.pause()}
async function requestPlayback(){
 wantsPlayback=true;
 if(audio.src){
  if(!audio.paused&&!audio.error)return;
  if(audio.error){
   cancelRecovery();recoveryNeeded=true;await retryCurrentSource();return;
  }
  const token=state.playToken,attempt=mediaAttempt;
  try{await audio.play()}catch(e){playbackRejected(e,token,attempt)}
  return;
 }
 const t=state.current||availablePublic()[0]||availablePrivate()[0];if(t)await start(t,state.queue);else wantsPlayback=false;
}
function cloudTrack(ref){
 if(!ref||!['public','private'].includes(ref.kind))return null;
 return ref.kind==='public'?findPublic(ref.id):findPrivate(ref.id);
}
function cloudQueueRefs(){
 return state.queue.filter(t=>t&&['public','private'].includes(t.kind)).slice(0,200).map(t=>({kind:t.kind,id:t.id}));
}
async function saveCloudCheckpoint(force=false){if(force)persistLocalQueue()}
async function restoreCloudCheckpoint(){restoreLocalQueue()}
let lastMediaPositionSecond=-1,lastMediaMetadata='';
function updateMediaPosition(){
 if(!('mediaSession' in navigator)||typeof navigator.mediaSession.setPositionState!=='function')return;
 if(!state.current||!Number.isFinite(audio.duration)||audio.duration<=0)return;
 const second=Math.floor(audio.currentTime);
 if(second===lastMediaPositionSecond)return;
 lastMediaPositionSecond=second;
 try{navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate||1,position:Math.max(0,Math.min(audio.duration,audio.currentTime))})}catch(_e){}
}
function seekBy(seconds){
 if(!Number.isFinite(audio.duration)||audio.duration<=0)return;
 audio.currentTime=Math.max(0,Math.min(audio.duration, audio.currentTime+seconds));
 updateMediaPosition();
}
function updateMiniProgress(){
 const duration=audio.duration;
 const progress=Number.isFinite(duration)&&duration>0?Math.max(0,Math.min(1,audio.currentTime/duration)):0;
 $('miniProgressFill').style.transform='scaleX('+progress+')';
}
function setMobileSearchOpen(open,clearOnClose=false){
 const bar=document.querySelector('.topbar');
 bar.classList.toggle('search-open',open);
 $('mobileSearchToggle').setAttribute('aria-expanded',String(open));
 $('mobileSearchToggle').setAttribute('aria-label',open?'关闭搜索':'展开搜索');
 if(open)$('searchInput').focus();
 else if(clearOnClose&&state.search){state.search='';$('searchInput').value='';render()}
}
function syncDetailTimeline(){
 const seek=$('detailSeek'),v=Number.isFinite(audio.duration)&&audio.duration>0?Math.max(0,Math.min(100,100*audio.currentTime/audio.duration)):0;
 seek.value=String(v);seek.style.setProperty('--filled',v+'%');
}
function updatePlayer(){
 updateMiniProgress();
 const t=state.current;
 $('nowTitle').textContent=t?t.title:'等待播放';
 $('nowArtist').textContent=t?displayName(t):'在音乐馆选择一首歌曲';
 $('playBtn').textContent=audio.paused?'▶':'Ⅱ';
 $('detailPlay').dataset.paused=String(audio.paused);
 $('detailPlay').setAttribute('aria-label',audio.paused?'播放':'暂停');
 $('playBtn').setAttribute('aria-label',audio.paused?'播放':'暂停');
 $('likeNow').textContent=t&&isLiked(t)?'♥':'♡';
 $('likeNow').classList.toggle('active',!!(t&&isLiked(t)));
 $('shuffleBtn').classList.toggle('active',state.shuffle);
 $('repeatBtn').classList.toggle('active',state.repeat);
 $('repeatBtn').textContent=state.repeat?'↻¹':'↻';
 $('detailShuffle').classList.toggle('active',state.shuffle);
 $('detailRepeat').classList.toggle('active',state.repeat);
 $('detailRepeat').setAttribute('aria-pressed',String(state.repeat));
 $('detailShuffle').setAttribute('aria-pressed',String(state.shuffle));
 $('vinyl').classList.toggle('is-playing',!!t&&!audio.paused&&!audio.ended&&audio.readyState>=2);
 $('lyricDisc').classList.toggle('is-playing',!!t&&!audio.paused&&!audio.ended&&audio.readyState>=2);
 $('tonearm').classList.toggle('is-playing',!!t&&!audio.paused&&!audio.ended&&audio.readyState>=2);
 $('lyricHeading').textContent=t?t.title:'实时歌词';
 $('lyricArtist').textContent=t?displayName(t):'星音电台';
 const album=typeof t?.album==='string'?t.album.trim():'';
 $('detailAlbum').textContent=album;$('detailAlbum').hidden=!album;
 const edition=album.match(/\bvol\.?\s*(\d+)\b/i);
 $('detailVolumeTag').textContent=edition?'VOL. '+edition[1].padStart(2,'0'):'';
 $('detailVolumeTag').hidden=!edition;
 $('timeNow').textContent=formatTime(audio.currentTime);
 $('timeTotal').textContent=formatTime(audio.duration);
 $('detailTimeNow').textContent=formatTime(audio.currentTime);
 $('detailTimeTotal').textContent=formatTime(audio.duration);
 syncDetailTimeline();
 if(t){
  const signature=key(t);
  if($('playerArt').dataset.song!==signature){
   $('playerArt').dataset.song=signature;$('lyricArt').dataset.song=signature;
   setArt(t,$('playerArt'));setArt(t,$('lyricArt'));
   artwork(t).then(url=>{if(state.current&&key(state.current)===signature)$('detailBackdrop').style.backgroundImage=url?'url("'+url.replace(/"/g,'%22')+'")':'none'});
  }
 }else{
  $('playerArt').dataset.song='';$('lyricArt').dataset.song='';
  $('playerArt').textContent='✦';$('lyricArt').textContent='✦';$('detailBackdrop').style.backgroundImage='none';
 }
 if('mediaSession' in navigator){
  const metadataKey=t?coverIdentity(t):'';
  if(metadataKey!==lastMediaMetadata){
   lastMediaMetadata=metadataKey;lastMediaPositionSecond=-1;
   if(t&&typeof MediaMetadata==='function'){
    const cover=t.kind==='public'?t.cover?.path:null;
    const artwork=typeof cover==='string'&&/^covers\/[0-9a-f-]+\.(png|webp|jpg)$/i.test(cover)?[{src:new URL('./'+cover,location.href).href}]:[];
    navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:displayName(t),album:albumName(t),artwork});
   }else navigator.mediaSession.metadata=null;
  }
  navigator.mediaSession.playbackState=!t?'none':audio.paused?'paused':'playing';
  if(t)updateMediaPosition();
 }
}
function parseLyrics(raw){
 const entries=[],map=new Map();
 for(const line of String(raw||'').split(/\r?\n/)){
  const m=line.trim().match(/^\[(\d{1,3}):(\d\d)[.:](\d{1,3})\](.*)$/);
  if(!m)continue;
  const sec=Number(m[1])*60+Number(m[2])+Number(m[3])/Math.pow(10,m[3].length),k=sec.toFixed(2);
  const s=m[4].trim(),translated=/^(?:\[tr\]|\[译\]|译[:：])/.test(s),txt=s.replace(/^(?:\[tr\]|\[译\]|译[:：])\s*/,'');
  if(!map.has(k)){const obj={sec,main:'',translation:''};entries.push(obj);map.set(k,obj)}
  if(translated)map.get(k).translation=txt;else if(!map.get(k).main)map.get(k).main=txt;
 }
 if(!entries.length&&String(raw||'').trim())return String(raw).split(/\r?\n/).filter(Boolean).map((s,i)=>({sec:i*7,main:s,translation:''}));
 return entries.sort((a,b)=>a.sec-b.sec);
}
function renderLyric(){
 const root=$('lyricLines');root.replaceChildren();
 state.lyricIndex=-1;state.lyrics=parseLyrics(state.current?.lyrics||'');
 if(!state.lyrics.length){root.append(empty('暂无歌词','可以在云音乐管理中为歌曲填写 LRC 时间轴歌词。'));return}
 for(let i=0;i<state.lyrics.length;i++){
  const l=state.lyrics[i],n=button(l.main||'♪','lyric-line',()=>{audio.currentTime=l.sec});
  n.dataset.index=i;if(l.translation)n.append(el('span','lyric-translation',l.translation));
  root.append(n);
 }
 updateLyric();
}
let lyricScrollFrame=0;
function updateLyric(){
 let index=-1;for(let i=0;i<state.lyrics.length;i++){if(audio.currentTime+0.09>=state.lyrics[i].sec)index=i;else break}
 if(index===state.lyricIndex)return;state.lyricIndex=index;
 const children=$('lyricLines').querySelectorAll('.lyric-line');
 children.forEach((node,i)=>node.classList.toggle('active',i===index));
 if(index>=0&&detailIsOpen()&&$('lyricsDialog').classList.contains('mode-lyrics')){
  cancelAnimationFrame(lyricScrollFrame);
  lyricScrollFrame=requestAnimationFrame(()=>children[index]?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'}));
 }
}
async function start(t,scope){
 if(!t)return;
 wantsPlayback=true;cancelRecovery();recoveryPosition=0;lastLocalSave=0;
 const list=Array.isArray(scope)&&scope.length?scope:state.search?availablePublic().concat(state.user?availablePrivate():[],availableLocal()):(state.view==='local'?availableLocal():state.view==='private'?availablePrivate():availablePublic());
 state.queue=list.filter(x=>x&&x.id);
 if(!state.queue.some(x=>key(x)===key(t)))state.queue.unshift(t);
 state.index=state.queue.findIndex(x=>key(x)===key(t));
 state.current=t;state.recordedKey=null;
 const resumePosition=state.pendingResume;state.pendingResume=0;
 const token=++state.playToken,attempt=++mediaAttempt;
 recoveryPosition=resumePosition;
 $('seekBar').value=0;$('timeNow').textContent='0:00';updatePlayer();renderLyric();renderQueue();
 try{
  const cached=nextSource&&nextSource.signature===key(t)&&nextSource.expires>Date.now()?nextSource.url:null;
  nextSource=null;
  const source=cached||await sourceFor(t);if(token!==state.playToken||!wantsPlayback)return;
  armPlaybackPosition(token,attempt,resumePosition);
  audio.src=source;
  if(t.kind!=='local'&&state.localAudioUrl){
   URL.revokeObjectURL(state.localAudioUrl);state.localAudioUrl=null;state.localAudioId=null;
  }
  persistLocalQueue();void prepareNextSource();
  try{await audio.play();void saveCloudCheckpoint(true)}catch(e){playbackRejected(e,token,attempt)}
 }catch(e){if(token===state.playToken){pausePlayback();say('无法播放「'+t.title+'」：'+e.message)}}
}
async function togglePlay(){if(wantsPlayback&&!audio.paused)pausePlayback();else await requestPlayback()}
function advance(back=false,fromEnded=false){
 const arr=state.queue;if(!arr.length)return;
 if(back&&audio.currentTime>3){audio.currentTime=0;return}
 if(fromEnded&&!wantsPlayback)return;
 if(fromEnded&&state.repeat){audio.currentTime=0;void requestPlayback();return}
 let ix=state.index;
 if(!back&&state.shuffle&&arr.length>1){const options=arr.map((_,i)=>i).filter(i=>i!==ix);ix=options[Math.floor(Math.random()*options.length)]}
 else ix=back?(ix<=0?arr.length-1:ix-1):(ix+1);
 if(ix>=arr.length){if(fromEnded){pausePlayback();updatePlayer();return}ix=0}
 if(ix<0)ix=arr.length-1;
 start(arr[ix],arr);
}
function renderQueue(){
 const box=$('queueItems');box.replaceChildren();$('queueCount').textContent=state.queue.length;
 if(!state.queue.length){box.append(empty('播放列表为空','点击任何歌曲开始播放。'));return}
 for(let i=0;i<state.queue.length;i++)box.append(row(state.queue[i],i,state.queue));
}
async function recordPlay(){
 const t=state.current;if(!t||state.recordedKey===key(t))return;state.recordedKey=key(t);
 if(t.kind==='local'){
  const original=localTrackData(t.id);if(!original)return;
  try{await saveLocalSong({...original,lastPlayed:Date.now()});original.lastPlayed=Date.now()}catch(e){console.warn('本地播放历史更新失败',e)}
  return;
 }
 if(t.kind!=='public')return;
 const found=state.history.find(h=>h.track_id===t.id);
 state.history=[{track_id:t.id,played_at:new Date().toISOString(),play_count:Math.min((found?.play_count||0)+1,100000000)},...state.history.filter(h=>h.track_id!==t.id)].slice(0,100);
 try{persistPersonal()}catch(e){say('本机播放历史保存失败：'+e.message)}
}
function openAuth(){goto('profile')}
function exportPersonal(){
 try{const payload=JSON.stringify({format:'ayer-radio-personal-v1',personal:readPersonal()},null,2);const u=URL.createObjectURL(new Blob([payload],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='ayer-radio-personal.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}catch(e){say('导出失败：'+e.message)}
}
function importPersonal(){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=async()=>{try{
  const file=input.files?.[0];if(!file)return;if(file.size>2*1024*1024)throw Error('备份文件过大');
  const data=JSON.parse(await file.text()),p=data.personal;
  if(data.format!=='ayer-radio-personal-v1'||!p||p.version!==1||typeof p.name!=='string'||p.name.length>28||!Array.isArray(p.favorites)||!Array.isArray(p.history)||!Array.isArray(p.playlists)||!Array.isArray(p.items))throw Error('备份格式无效');
  const validId=x=>typeof x==='string'&&x.length<=100&&x.length>0;
  const favorites=[...new Set(p.favorites.filter(validId))].slice(0,10000);
  const history=p.history.filter(h=>h&&validId(h.track_id)&&typeof h.played_at==='string'&&Number.isFinite(Date.parse(h.played_at))).slice(0,100).map(h=>({track_id:h.track_id,played_at:h.played_at,play_count:Math.max(1,Math.min(100000000,Number(h.play_count)||1))}));
  const playlists=p.playlists.filter(x=>x&&validId(x.id)&&typeof x.name==='string'&&x.name.trim()&&x.name.length<=80).slice(0,500).map(x=>({id:x.id,name:x.name,description:'',created_at:String(x.created_at||'')}));
  const ids=new Set(playlists.map(x=>x.id));
  const items=p.items.filter(x=>x&&ids.has(x.playlist_id)&&validId(x.track_id)&&Number.isFinite(Number(x.sort_order))).slice(0,10000).map(x=>({playlist_id:x.playlist_id,track_id:x.track_id,sort_order:Number(x.sort_order)}));
  if(!confirm('导入备份将替换此浏览器现有收藏、公开音乐歌单及历史，不会删除本机音频。继续？'))return;
  localStorage.setItem(PERSONAL_KEY,JSON.stringify({version:1,name:p.name,favorites,history,playlists,items}));hydratePersonal();render();updatePlayer();say('个人数据已导入。');
 }catch(e){say('导入失败：'+e.message)}};
 input.click();
}
function syncVisualViewport(){
 const vv=window.visualViewport;
 if(!vv)return;
 const bottom=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop));
 document.documentElement.style.setProperty('--visual-bottom',bottom+'px');
}
let detailCloseTimer=0;
let detailLastFocus=null;
function detailIsOpen(){return !$('lyricsDialog').hidden}
function setDetailMode(mode){
 const lyrics=mode==='lyrics';
 $('lyricsDialog').classList.toggle('mode-lyrics',lyrics);
 $('showDisc').classList.toggle('active',!lyrics);
 $('showLyrics').classList.toggle('active',lyrics);
 $('showDisc').setAttribute('aria-pressed',String(!lyrics));
 $('showLyrics').setAttribute('aria-pressed',String(lyrics));
 if(lyrics){state.lyricIndex=-1;updateLyric();}
}
function openPlayerDetail(){
 setSidebarOpen(false,false);
 const d=$('lyricsDialog');if(detailIsOpen())return;
 clearTimeout(detailCloseTimer);detailLastFocus=document.activeElement;
 d.hidden=false;d.setAttribute('aria-hidden','false');
 setDetailMode('disc');
 const origin=$('vinyl').getBoundingClientRect();
 const disc=$('lyricDisc');
 disc.style.setProperty('--disc-from-x',Math.round(origin.left+origin.width/2-window.innerWidth/2)+'px');
 disc.style.setProperty('--disc-from-y',Math.round(origin.top+origin.height/2-window.innerHeight/2)+'px');
 document.body.classList.add('detail-open');renderLyric();updatePlayer();
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!d.hidden)d.classList.add('detail-visible')}));
 $('closeLyrics').focus({preventScroll:true});
}
function closePlayerDetail(){
 const d=$('lyricsDialog');if(d.hidden)return;
 d.classList.remove('detail-visible');document.body.classList.remove('detail-open');
 cancelAnimationFrame(lyricScrollFrame);
 d.setAttribute('aria-hidden','true');clearTimeout(detailCloseTimer);
 const finish=()=>{if(d.classList.contains('detail-visible'))return;d.hidden=true;if(detailLastFocus?.isConnected)detailLastFocus.focus({preventScroll:true})};
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
 detailCloseTimer=setTimeout(finish,420);
}
// Follow the physical gesture without preventing native scroll, click or keyboard behavior.
function attachPressFeedback(){
 const selector='button, a[href], [role="button"], summary';
 let press=null;
 const clear=event=>{
  if(!press||(event?.pointerId!=null&&event.pointerId!==press.id))return;
  press.target.classList.remove('radio-pressing');press=null;
 };
 document.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  clear();
  const target=event.target.closest?.(selector);
  if(!target||target.matches(':disabled,[aria-disabled="true"]')||event.target.closest('input,textarea,select'))return;
  press={id:event.pointerId,x:event.clientX,y:event.clientY,target};
  target.classList.add('radio-pressing');
 },{passive:true,capture:true});
 document.addEventListener('pointermove',event=>{
  if(press&&event.pointerId===press.id&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>10)clear(event);
 },{passive:true,capture:true});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,clear,{passive:true,capture:true});
 window.addEventListener('blur',()=>clear());window.addEventListener('pagehide',()=>clear());
}
function attach(){
 attachPressFeedback();
 syncVisualViewport();
 if(window.visualViewport){
  window.visualViewport.addEventListener('resize',syncVisualViewport,{passive:true});
  window.visualViewport.addEventListener('scroll',syncVisualViewport,{passive:true});
 }
 window.addEventListener('resize',syncVisualViewport,{passive:true});
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>goto(b.dataset.view)));
 $('searchInput').addEventListener('input',e=>{state.search=e.target.value;render()});
 $('localImport').addEventListener('change',event=>{const files=Array.from(event.target.files||[]);event.target.value='';void importLocalFiles(files)});
 $('mobileSearchToggle').onclick=()=>setMobileSearchOpen(!document.querySelector('.topbar').classList.contains('search-open'),true);
 $('searchInput').addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.topbar').classList.contains('search-open')){e.stopPropagation();setMobileSearchOpen(false,true);$('mobileSearchToggle').focus()}});
 $('accountBtn').onclick=openAuth;

 $('closePlaylist').onclick=()=>$('playlistDialog').close();
 $('closeAdd').onclick=()=>{$('addDialog').close();state.pendingAdd=null};
 $('closeLyrics').onclick=closePlayerDetail;
 $('showDisc').onclick=()=>setDetailMode('disc');
 $('showLyrics').onclick=()=>setDetailMode('lyrics');
 let detailTouchStart=null;
 $('lyricsDialog').addEventListener('touchstart',e=>{if(e.touches.length!==1||e.target.closest('button,input,.lyric-lines,.detail-controls'))return;detailTouchStart={x:e.touches[0].clientX,y:e.touches[0].clientY}},{passive:true});
 $('lyricsDialog').addEventListener('touchcancel',()=>{detailTouchStart=null},{passive:true});
 $('lyricsDialog').addEventListener('touchend',e=>{if(!detailTouchStart||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-detailTouchStart.x,dy=e.changedTouches[0].clientY-detailTouchStart.y;detailTouchStart=null;if(dy>100&&Math.abs(dy)>Math.abs(dx)*1.3)closePlayerDetail();else if(Math.abs(dx)>95&&Math.abs(dx)>Math.abs(dy)*1.3)advance(dx>0)},{passive:true});
 $('openPlayer').addEventListener('click',e=>{if(e.target.closest('#likeNow'))return;openPlayerDetail()});
 $('openPlayer').addEventListener('keydown',e=>{if(e.target!==$('openPlayer'))return;if(e.key==='Enter'||e.key===' '){e.preventDefault();openPlayerDetail()}});
 $('likeNow').addEventListener('click',e=>e.stopPropagation());
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&detailIsOpen()){e.preventDefault();closePlayerDetail()}});
 $('lyricsDialog').addEventListener('click',e=>{if(e.target===$('lyricsDialog'))closePlayerDetail()});
 $('detailPlay').onclick=togglePlay;
 $('detailPrev').onclick=()=>advance(true);
 $('detailNext').onclick=()=>advance(false);
 $('detailShuffle').onclick=()=>{state.shuffle=!state.shuffle;updatePlayer();void saveCloudCheckpoint(true)};
 $('detailRepeat').onclick=()=>{state.repeat=!state.repeat;updatePlayer();void saveCloudCheckpoint(true)};
 $('detailQueueBtn').onclick=()=>{closePlayerDetail();$('queueDrawer').hidden=false;renderQueue()};
 $('detailSeek').oninput=e=>{const seek=e.currentTarget;seek.style.setProperty('--filled',seek.value+'%');if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=Number(seek.value)/100*audio.duration};

$('playlistForm').onsubmit=async e=>{
  e.preventDefault();if(!requireUser())return;
  const name=$('playlistName').value.trim();if(!name)return;
  const submit=$('playlistForm').querySelector('button[type=submit]');submit.disabled=true;
  try{
   const created={id:crypto.randomUUID(),name,description:'',created_at:new Date().toISOString()};state.playlists.unshift(created);persistPersonal();
$('playlistDialog').close();$('playlistName').value='';
   if(state.pendingAdd){const pending=state.pendingAdd;state.pendingAdd=null;await addPlaylistTrack(created.id,pending.id)}
   else{state.view='playlists';render();say('本机歌单已创建。')}
  }catch(e){say(e.message)}finally{submit.disabled=false}
 };
 $('playBtn').onclick=togglePlay;
 $('prevBtn').onclick=()=>advance(true);
 $('nextBtn').onclick=()=>advance(false);
 $('shuffleBtn').onclick=()=>{state.shuffle=!state.shuffle;updatePlayer()};
 $('repeatBtn').onclick=()=>{state.repeat=!state.repeat;updatePlayer()};
 $('likeNow').onclick=()=>{if(state.current)toggleFavorite(state.current)};
 $('queueBtn').onclick=()=>{setSidebarOpen(false,false);$('queueDrawer').hidden=!$('queueDrawer').hidden;renderQueue()};
 $('closeQueue').onclick=()=>{$('queueDrawer').hidden=true};
 $('lyricsBtn').onclick=openPlayerDetail;
 $('seekBar').oninput=e=>{if(Number.isFinite(audio.duration))audio.currentTime=Number(e.target.value)/100*audio.duration};
 function setVolume(value){
  const v=Math.max(0,Math.min(1,Number(value)||0));
  audio.volume=v;
  $('volume').value=String(v);
  $('detailVolume').value=String(v);
  $('detailVolume').style.setProperty('--filled',(v*100)+'%');
  $('detailVolumeValue').textContent=Math.round(v*100)+'%';
  try{localStorage.setItem('ayer-music-volume-v2',String(v))}catch(_e){}
 }
 $('volume').oninput=e=>setVolume(e.target.value);
 $('detailVolume').oninput=e=>setVolume(e.target.value);
 let savedVolume=1;
 try{const saved=localStorage.getItem('ayer-music-volume-v2');if(saved!==null&&Number.isFinite(Number(saved)))savedVolume=Number(saved)}catch(_e){}
 setVolume(savedVolume);
 audio.addEventListener('timeupdate',()=>{
  updateMiniProgress();
  if(Number.isFinite(audio.duration)&&audio.duration>0)$('seekBar').value=String(100*audio.currentTime/audio.duration);
  $('timeNow').textContent=formatTime(audio.currentTime);
  $('detailTimeNow').textContent=formatTime(audio.currentTime);
  syncDetailTimeline();
  updateLyric();
  updateMediaPosition();
  if(!audio.paused&&audio.readyState>=HTMLMediaElement.HAVE_METADATA&&!audio.seeking){if(stallProbe&&Math.abs(audio.currentTime-stallProbe.position)>.15)clearStallProbe();recoveryPosition=audio.currentTime;void saveCloudCheckpoint();if(Date.now()-lastLocalSave>=10000){lastLocalSave=Date.now();persistLocalQueue()}}
 });
 audio.addEventListener('durationchange',()=>{lastMediaPositionSecond=-1;updatePlayer()});
 audio.addEventListener('seeked',()=>{recoveryPosition=audio.currentTime;persistLocalQueue();watchStall()});
 audio.addEventListener('pause',()=>{
  if(audio.paused&&!audio.ended&&!audio.error)stopPlaybackIntent();
  persistLocalQueue();
 });
 window.addEventListener('online',recoverOnWake);
 window.addEventListener('pageshow',recoverOnWake);
 window.addEventListener('pagehide',persistLocalQueue);
 document.addEventListener('freeze',persistLocalQueue);
 document.addEventListener('resume',recoverOnWake);
 window.addEventListener('offline',()=>{if(wantsPlayback)recoveryPosition=audio.currentTime||recoveryPosition;persistLocalQueue()});
 for(const ev of ['playing','play','pause','waiting','canplay','ended','seeking'])audio.addEventListener(ev,()=>{
  updatePlayer();
  if(ev==='playing'){cancelRecovery();recordPlay()}
  else if(ev==='waiting')watchStall();
  else if(ev==='canplay'||ev==='seeking')clearStallProbe();
 });
 audio.addEventListener('stalled',watchStall);
 audio.addEventListener('ended',()=>{if(audio.ended)advance(false,true)});
 audio.addEventListener('error',()=>{
  if(!state.current||!wantsPlayback||!audio.error||audio.error.code===MediaError.MEDIA_ERR_ABORTED)return;
  clearStallProbe();recoveryNeeded=true;
  if(!recoveryBusy&&recoveryAttempts>=3){stopPlaybackIntent();say('播放连接未恢复，可点播放键从原进度重试。')}
  else scheduleNetworkRecovery();
 });
 setSidebarOpen(false,false);
 $('mobileMenu').onclick=()=>setSidebarOpen($('mobileMenu').getAttribute('aria-expanded')!=='true');
 $('closeMobileMenu').onclick=()=>setSidebarOpen(false);
 $('backdrop').onclick=()=>setSidebarOpen(false);
 sidebarViewport.addEventListener('change',()=>setSidebarOpen(false,false));
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&$('radioSidebar').classList.contains('open')){event.preventDefault();setSidebarOpen(false)}
 });
 if('mediaSession' in navigator){
  const actions={play:requestPlayback,pause:pausePlayback,stop:pausePlayback,previoustrack:()=>advance(true),nexttrack:()=>advance(false),seekbackward:details=>seekBy(-(Number(details?.seekOffset)||10)),seekforward:details=>seekBy(Number(details?.seekOffset)||10),seekto:details=>{if(Number.isFinite(details.seekTime)&&Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(audio.duration,details.seekTime))}};
  for(const [name,fn] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(name,fn)}catch(_e){}}
 }
 // Static edition: no auth listener.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){recoverOnWake();if(navigator.onLine)loadAll()}else persistLocalQueue()});
 setInterval(()=>{if(document.visibilityState==='visible')loadAll()},60000);
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
hydratePersonal();personalHydrated=true;attach();void loadLocalLibrary().then(()=>loadAll());
