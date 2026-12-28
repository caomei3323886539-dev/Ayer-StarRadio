
/* 星音 Studio — 音乐发布与管理平台 (本机静态前端；无任何凭据；不写入远端) */
(() => {
'use strict';
const A = window.__STUDIO_ASSETS__ || {icons:'assets/icons/'};
const DATA = window.__STUDIO_DATA__ || null;
const CATALOG_URL = '../data/tracks.json';
const VERSION_URL = '../version.json';
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon = (n, alt='') => '<img src="' + (window.__ICONMAP__ ? (window.__ICONMAP__[n + '.webp'] || '') : A.icons + n + '.webp') + '" alt="' + esc(alt) + '" decoding="async">';
const coverOf = t => window.__COVERMAP__ ? (window.__COVERMAP__[t.track_id + '.webp'] || '') : '../' + t.cover.path;
const audioOf = t => '../' + t.audio.path;
const fmtBytes = b => b >= 1048576 ? (b/1048576).toFixed(2)+' MiB' : (b/1024).toFixed(1)+' KiB';
const fmtDate = s => { const d = new Date(s); if (!Number.isFinite(d.getTime())) return '—'; const f = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d); const g = k => (f.find(x=>x.type===k)||{}).value; return g('year')+'-'+g('month')+'-'+g('day')+' '+g('hour')+':'+g('minute'); };
const fmtTime = s => { s = Math.max(0, s|0); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const albumName = t => t.album || '未归类单曲';
const enc = new TextEncoder();
let toastTimer;
function toast(msg){ const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove('show'), 2600); }
function download(blob, name){ const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 60000); }

let doc = null, tracks = [], ledger = {};
const edits = {};
let selectedId = null;
const catalogState = { mode:'tracks', q:'', album:'', artist:'', sort:'newest', missingOnly:false };
const DRAFT_KEY = 'ayer-star-studio-draft-v1';

function bust(url){ return url + (url.includes('?') ? '&' : '?') + '_t=' + Date.now(); }
async function loadData(){
  if (DATA) return DATA;
  const r = await fetch(bust(CATALOG_URL), {cache:'no-store'});
  if (!r.ok) throw new Error('无法读取公开目录');
  return r.json();
}
async function loadVersion(){
  try {
    const r = await fetch(bust(VERSION_URL), {cache:'no-store'});
    if (r.ok) return r.json();
  } catch {}
  return null;
}

const VIEWS = { overview:'发布新歌曲', catalog:'曲库管理', release:'发布新歌曲', submit:'发布记录与审核' };
function showView(name){
  if (!VIEWS[name] || name === 'overview') name = 'release';
  $$('.view').forEach(v => v.hidden = v.dataset.view !== name);
  $$('[data-nav]').forEach(b => { if (b.dataset.nav === name) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
  $('#mobileTitle').textContent = VIEWS[name];
  history.replaceState(null, '', '#'+name);
  window.scrollTo({top:0});
  closeInspector();
  document.body.dataset.view = name;
}
window.addEventListener('hashchange', () => showView(location.hash.slice(1)));

function stats(){
  const albums = new Set(tracks.map(albumName));
  const artists = new Set(tracks.map(t => t.artist || '未知创作者'));
  const bytes = tracks.reduce((n,t)=>n + t.audio.bytes + t.cover.bytes, 0);
  return { albums, artists, bytes };
}
function renderOverview(){
  const s = stats();
  if ($('#navCount')) $('#navCount').textContent = String(tracks.length);
  $('#kpiTracks').textContent = tracks.length;
  $('#kpiAlbums').textContent = s.albums.size;
  $('#kpiArtists').textContent = s.artists.size;
  $('#kpiSize').innerHTML = (s.bytes/1048576).toFixed(1) + '<span>MiB</span>';
  const missing = tracks.filter(t => !(t.lyrics||'').trim());
  const noAlbum = tracks.filter(t => !t.album);
  const future = tracks.filter(t => Date.parse(t.published_at) > Date.now());
  const items = [];
  if (missing.length) items.push(['warn', missing.length, missing.length + ' 首曲目待补充 LRC 歌词', '点击筛选这些曲目并在详情中编辑歌词', 'missing']);
  if (noAlbum.length) items.push(['', noAlbum.length, noAlbum.length + ' 首曲目未填写专辑', noAlbum.map(t=>'《'+t.title+'》').join('、'), 'noalbum']);
  future.forEach(t => items.push(['warn', '!', '《' + t.title + '》公开发布时间为 ' + fmtDate(t.published_at), '晚于当前日期，仅影响排序与展示，请确认是否符合预期', 'future:'+t.track_id]));
  $('#insights').innerHTML = items.map(x => '<button class="insight ' + x[0] + '" data-insight="' + esc(x[4]) + '"><span class="tag">' + esc(x[1]) + '</span><span><b>' + esc(x[2]) + '</b><small>' + esc(x[3]) + '</small></span><span class="go">前往 ›</span></button>').join('') || '<p class="hint">暂无需要处理的事项。</p>';
  const entries = Object.entries(ledger);
  $('#ledgerRecent').innerHTML = entries.length ? entries.map(([name, sha]) => {
    const id = (name.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/) || [])[0];
    const t = tracks.find(x => x.track_id === id);
    return '<div class="ledger-item">' + (t ? '<img class="cover" src="' + coverOf(t) + '" alt="">' : '') + '<div style="min-width:0"><b>' + (t ? esc(t.title) : esc(name)) + '</b><small>' + esc(name) + '</small><small>SHA-256 ' + esc(sha) + '</small></div></div>';
  }).join('') : '<p class="hint">暂无发布记录。</p>';
  const list = [...tracks].sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at)).slice(0,4);
  $('#recentList').innerHTML = list.map(t => '<button class="track-row" data-track="' + t.track_id + '" style="grid-template-columns:56px minmax(0,1fr) auto"><img class="cover" src="' + coverOf(t) + '" alt=""><span><b>' + esc(t.title) + '</b><small>' + esc(albumName(t)) + ' · ' + esc(fmtDate(t.published_at)) + '</small></span><span>' + ((t.lyrics||'').trim() ? '<span class="lyr-tag">已有 LRC</span>' : '<span class="lyr-tag miss">待补歌词</span>') + '</span></button>').join('');
}

function effective(t){ return { ...t, ...(edits[t.track_id] || {}) }; }
function renderCatalogControls(){
  const albums = [...new Set(tracks.map(albumName))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  const artists = [...new Set(tracks.map(t => t.artist || '未知创作者'))];
  $('#albumFilter').innerHTML = '<option value="">全部专辑</option>' + albums.map(a => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('');
  $('#artistFilter').innerHTML = '<option value="">全部创作者</option>' + artists.map(a => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('');
}
function filtered(){
  const q = catalogState.q.normalize('NFKC').toLowerCase().trim();
  let list = tracks.map(effective).filter(t =>
    (!catalogState.album || albumName(t) === catalogState.album) &&
    (!catalogState.artist || (t.artist||'未知创作者') === catalogState.artist) &&
    (!catalogState.missingOnly || !(t.lyrics||'').trim()) &&
    (!q || [t.title, t.artist, t.album, t.track_id].some(v => String(v||'').normalize('NFKC').toLowerCase().includes(q))));
  const s = catalogState.sort;
  list.sort((a,b) => s === 'oldest' ? Date.parse(a.published_at)-Date.parse(b.published_at) : s === 'title' ? a.title.localeCompare(b.title,'zh-CN') : s === 'size' ? (b.audio.bytes+b.cover.bytes)-(a.audio.bytes+a.cover.bytes) : Date.parse(b.published_at)-Date.parse(a.published_at));
  return list;
}
function renderCatalog(){
  $$('[data-mode]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === catalogState.mode)));
  $('#missingChip').setAttribute('aria-pressed', String(catalogState.missingOnly));
  const list = filtered();
  $('#catalogCount').textContent = '显示 ' + list.length + ' / ' + tracks.length + ' 首公开曲目';
  const box = $('#catalogBody');
  if (catalogState.mode === 'albums') {
    const groups = new Map();
    list.forEach(t => { const k = albumName(t); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); });
    box.innerHTML = '<div class="album-grid">' + ([...groups].sort((a,b)=>a[0].localeCompare(b[0],'zh-CN')).map(([name, arr]) => '<button class="album-card" data-album="' + esc(name) + '"><img src="' + coverOf(arr[0]) + '" alt="" loading="lazy"><b>' + esc(name) + '</b><small>' + arr.length + ' 首 · ' + ((arr.reduce((n,t)=>n+t.audio.bytes+t.cover.bytes,0))/1048576).toFixed(2) + ' MiB</small></button>').join('') || '<p class="hint">没有符合条件的专辑。</p>') + '</div>';
    return;
  }
  box.innerHTML = '<div class="list-head"><span></span><span>曲目</span><span>专辑</span><span>歌词</span><span>容量</span></div><div class="track-list">' + (list.map(t => '<button class="track-row ' + (t.track_id===selectedId?'selected':'') + '" data-track="' + t.track_id + '"><img class="cover" src="' + coverOf(t) + '" alt="" loading="lazy"><span><b>' + esc(t.title) + '</b><small>' + esc(t.artist) + ' · ' + esc(fmtDate(t.published_at)) + (edits[t.track_id] ? ' · 有未导出修改' : '') + '</small></span><span class="meta">' + esc(albumName(t)) + '</span><span>' + ((t.lyrics||'').trim() ? '<span class="lyr-tag">已有 LRC</span>' : '<span class="lyr-tag miss">待补歌词</span>') + '</span><span class="fmt meta">' + ((t.audio.bytes + t.cover.bytes)/1048576).toFixed(2) + ' MiB</span></button>').join('') || '<p class="hint" style="padding:12px">没有符合条件的曲目。</p>') + '</div>';
}

function parseLrc(src){
  const out = [];
  String(src||'').split(/\r?\n/).forEach(line => {
    const tags = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    if (!tags.length) { if (text) out.push({ sec:null, label:'', text, tr:false }); return; }
    const isTr = /\[tr\]/i.test(line);
    tags.forEach(m => out.push({ sec: +m[1]*60 + +m[2] + (m[3] ? +('0.'+m[3]) : 0), label: m[1].padStart(2,'0') + ':' + m[2], text, tr: isTr }));
  });
  return out.sort((a,b) => (a.sec ?? 1e9) - (b.sec ?? 1e9));
}
function lrcPreviewHtml(src){
  const lines = parseLrc(src);
  if (!lines.length) return '<p class="hint" style="margin:0">暂无歌词。可粘贴或导入 LRC 文本。</p>';
  return lines.map(l => '<div class="lrc-line"><span class="t">' + esc(l.label) + '</span><span class="' + (l.tr?'tr':'') + '">' + (l.tr ? '译 · ' : '') + esc(l.text || '♪') + '</span></div>').join('');
}
function stamp(sec){ const m = Math.floor(sec/60), s = Math.floor(sec%60), c = Math.floor((sec%1)*100); return '[' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0') + '.' + String(c).padStart(2,'0') + ']'; }

const player = { audio: null, timer: null, pos: 0, dur: 0, playing: false };
function seededBars(seed, n=56){
  let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  const bars = [];
  for (let i=0;i<n;i++){ x = (x*1664525 + 1013904223) >>> 0; const env = Math.sin(Math.PI*i/n)*0.6+0.4; bars.push(0.18 + ((x>>>8)/16777215)*0.82*env); }
  return bars;
}
function renderWave(el, seed, progress){
  if (!el) return;
  const bars = seededBars(seed);
  el.innerHTML = bars.map((h,i) => '<i class="' + (i/bars.length <= progress ? 'on':'') + '" style="height:' + Math.round(h*100) + '%"></i>').join('');
}
function estimateDuration(t){ return Math.max(30, Math.round(t.audio.bytes / (t.audio.path.endsWith('.wav') ? 176400 : 40000))); }
function stopPlayer(){
  if (player.audio) { player.audio.pause(); player.audio = null; }
  clearInterval(player.timer); player.playing = false;
}
function updatePlayerUI(){
  const t = tracks.find(x => x.track_id === selectedId); if (!t || !$('#wave')) return;
  renderWave($('#wave'), t.track_id, player.dur ? player.pos / player.dur : 0);
  $('#playerTime').textContent = fmtTime(player.pos) + ' / ' + fmtTime(player.dur);
}
function setupPlayer(t){
  stopPlayer();
  player.pos = 0; player.dur = estimateDuration(t);
  $('#playerNote').textContent = '正在加载真实音频…';
  if (location.protocol.startsWith('http')) {
    const a = new Audio(audioOf(t));
    a.preload = 'metadata';
    a.addEventListener('loadedmetadata', () => { if (Number.isFinite(a.duration)) { player.audio = a; player.dur = a.duration; $('#playerNote').textContent = '真实音频试听 · ' + t.audio.path.split('.').pop().toUpperCase(); updatePlayerUI(); } });
    a.addEventListener('error', () => { player.audio = null; $('#playerNote').textContent = '真实音频暂不可用，仍可用示意波形打点。'; });
    a.load();
  }
  updatePlayerUI();
}
function stopPlaybackTick(){
  if (player.audio) player.audio.pause();
  clearInterval(player.timer); player.playing = false;
  const b = $('#playBtn'); if (b) { b.classList.remove('playing'); b.setAttribute('aria-label','播放'); }
}
function togglePlay(){
  const b = $('#playBtn');
  if (player.playing) { stopPlaybackTick(); return; }
  player.playing = true; b.classList.add('playing'); b.setAttribute('aria-label','暂停');
  if (player.pos >= player.dur) player.pos = 0;
  if (player.audio) { player.audio.currentTime = player.pos; player.audio.play().catch(()=>{}); }
  player.timer = setInterval(() => {
    if (player.audio) player.pos = player.audio.currentTime; else player.pos += 0.25;
    if (player.pos >= player.dur) { player.pos = player.dur; stopPlaybackTick(); }
    updatePlayerUI();
  }, 250);
}

let inspLastFocus = null;
function openInspector(id){
  const t = tracks.find(x => x.track_id === id); if (!t) return;
  inspLastFocus = document.activeElement;
  selectedId = id;
  const e = effective(t);
  $('#inspBody').innerHTML =
    '<div class="insp-hero"><img src="' + coverOf(t) + '" alt="' + esc(t.title) + ' 封面"><div><h3>' + esc(e.title) + '</h3><p>' + esc(e.artist) + ' · ' + esc(albumName(e)) + '</p><p>' + ((e.lyrics||'').trim() ? '<span class="lyr-tag">已有 LRC</span>' : '<span class="lyr-tag miss">待补歌词</span>') + '</p></div></div>' +
    '<div class="player"><div class="player-row"><button class="play-btn" id="playBtn" aria-label="播放"><span class="tri"></span></button><div class="wave" id="wave" role="slider" aria-label="播放进度" tabindex="0"></div><span class="time" id="playerTime">0:00</span></div><div class="player-note" id="playerNote"></div></div>' +
    '<div class="sub-card"><dl class="kv"><dt>曲目 UUID</dt><dd>' + esc(t.track_id) + '</dd><dt>公开发布</dt><dd>' + esc(fmtDate(t.published_at)) + '</dd><dt>音频格式</dt><dd>' + esc(t.audio.path.split('.').pop().toUpperCase()) + ' · ' + fmtBytes(t.audio.bytes) + '</dd><dt>封面</dt><dd>' + esc(t.cover.path.split('.').pop().toUpperCase()) + ' · ' + fmtBytes(t.cover.bytes) + '</dd><dt>音频 SHA-256</dt><dd>' + esc(t.audio.sha256) + '</dd><dt>封面 SHA-256</dt><dd>' + esc(t.cover.sha256) + '</dd></dl></div>' +
    '<div class="sub-card"><h4>编辑公开资料</h4>' +
      '<label class="lbl" for="edTitle">曲名</label><input class="field" id="edTitle" maxlength="200" value="' + esc(e.title) + '">' +
      '<label class="lbl" for="edArtist">创作者</label><input class="field" id="edArtist" maxlength="200" value="' + esc(e.artist) + '">' +
      '<label class="lbl" for="edAlbum">专辑</label><input class="field" id="edAlbum" maxlength="200" list="albumList" value="' + esc(e.album||'') + '">' +
      '<datalist id="albumList">' + [...new Set(tracks.map(x=>x.album).filter(Boolean))].map(a=>'<option value="' + esc(a) + '">').join('') + '</datalist>' +
      '<p class="hint">音频、封面、UUID 与公开发布时间保持不变；本页修改只保存在当前浏览器，需导出变更包后提交。</p></div>' +
    '<div class="sub-card"><h4>' + icon('lyrics') + 'LRC 歌词编辑器</h4>' +
      '<textarea class="field" id="edLyrics" spellcheck="false" placeholder="[00:00.00] 在此粘贴 LRC 歌词，[tr] 行表示中文翻译">' + esc(e.lyrics||'') + '</textarea>' +
      '<div class="row-actions"><label class="btn small file-btn">导入 .lrc<input type="file" id="lrcImport" accept=".lrc,.txt,text/plain"></label><button class="btn small" id="stampBtn" type="button">插入当前播放时间</button></div>' +
      '<label class="lbl">双语预览（[tr] 为翻译行）</label><div class="lrc-preview" id="lrcPreview">' + lrcPreviewHtml(e.lyrics) + '</div></div>' +
    '<div class="sub-card"><h4>变更前后对比</h4><div class="diff" id="diffBox"></div>' +
      '<div class="row-actions"><button class="btn primary" id="exportChange" type="button">导出变更包</button><button class="btn" id="restoreEdit" type="button">恢复原资料</button></div>' +
      '<p class="hint">导出文件：radio-metadata-' + esc(t.track_id) + '-*.json（astral-radio-metadata-change-v1），之后在「提交与发布」中预检。</p></div>';
  setupPlayer(t);
  renderDiff();
  $('#inspector').classList.add('open'); $('#inspector').setAttribute('aria-hidden','false');
  $('#inspBackdrop').classList.add('open');
  if (window.innerWidth > 1280) $('#app').classList.add('inspector-open');
  renderCatalog();
  $('#inspClose').focus();
}
function closeInspector(){
  if (!$('#inspector').classList.contains('open')) return;
  stopPlayer();
  $('#inspector').classList.remove('open'); $('#inspector').setAttribute('aria-hidden','true');
  $('#inspBackdrop').classList.remove('open');
  $('#app').classList.remove('inspector-open');
  selectedId = null; renderCatalog();
}
function currentEditValues(){
  return { title: $('#edTitle').value.trim(), artist: $('#edArtist').value.trim(), album: $('#edAlbum').value.trim(), lyrics: $('#edLyrics').value };
}
function computeChanges(t, vals){
  const out = {};
  for (const k of ['title','artist','album','lyrics']) {
    const orig = k === 'lyrics' ? String(t.lyrics ?? '') : String(t[k] ?? '');
    if (vals[k] !== orig) out[k] = vals[k];
  }
  return out;
}
function saveEdits(){
  const t = tracks.find(x => x.track_id === selectedId); if (!t) return;
  const vals = currentEditValues();
  const ch = computeChanges(t, vals);
  if (Object.keys(ch).length) edits[t.track_id] = vals; else delete edits[t.track_id];
  $('#lrcPreview').innerHTML = lrcPreviewHtml(vals.lyrics);
  renderDiff(); renderCatalog();
}
function renderDiff(){
  const t = tracks.find(x => x.track_id === selectedId); if (!t || !$('#diffBox')) return;
  const vals = currentEditValues(); const ch = computeChanges(t, vals);
  const labels = {title:'曲名', artist:'创作者', album:'专辑', lyrics:'歌词'};
  const keys = Object.keys(ch);
  const show = (v, k) => k === 'lyrics' ? (v.trim() ? v.split(/\r?\n/).filter(Boolean).length + ' 行 · ' + enc.encode(v).length + ' 字节' : '（空）') : (v || '（未填写）');
  $('#diffBox').innerHTML = keys.length ? keys.map(k => '<div class="diff-row"><b>' + labels[k] + '</b><div class="old">' + esc(show(String(t[k] ?? ''), k)) + '</div><div class="new">' + esc(show(ch[k], k)) + '</div></div>').join('') + '<p class="hint" style="margin:0">共 ' + keys.length + ' 项待审核变更。</p>' : '<p class="hint" style="margin:0">尚未修改资料。</p>';
  $('#exportChange').disabled = !keys.length || ('title' in ch && !ch.title) || ('artist' in ch && !ch.artist);
}
function exportChange(){
  const t = tracks.find(x => x.track_id === selectedId); if (!t) return;
  const vals = currentEditValues(); const changes = computeChanges(t, vals);
  if (!Object.keys(changes).length) return toast('没有需要导出的变更');
  if (('title' in changes && !changes.title) || ('artist' in changes && !changes.artist)) return toast('曲名和创作者不能为空');
  if (['title','artist','album'].some(k => changes[k]?.length > 200) || enc.encode(changes.lyrics ?? '').length > 1048576) return toast('资料长度超出限制');
  const patch = { format:'astral-radio-metadata-change-v1', track_id:t.track_id, approved:true,
    expected:{ updated_at:t.updated_at, title:String(t.title ?? ''), artist:String(t.artist ?? ''), album:String(t.album ?? ''), lyrics:String(t.lyrics ?? ''), audio_sha256:t.audio.sha256, cover_sha256:t.cover.sha256 }, changes };
  const rev = crypto.randomUUID().replaceAll('-','').slice(0,12);
  download(new Blob([JSON.stringify(patch, null, 2) + '\n'], {type:'application/json'}), 'radio-metadata-' + t.track_id + '-' + rev + '.json');
  toast('变更包已导出，尚未修改公开曲库');
}
window.addEventListener('beforeunload', () => {});

/* ---------- release wizard ---------- */
const rel = { step: 1, id: crypto.randomUUID(), title:'', artist:'艾耶尔大陆', album:'', publishedAt:'', lyrics:'', audio:null, cover:null, coverUrl:'', audioUrl:'', approved:false };
let draftTimer = null;
function nowLocal(){ const d = new Date(); const p = n => String(n).padStart(2,'0'); return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
function relFieldsFromDom(){
  rel.title = $('#relTitle').value; rel.artist = $('#relArtist').value; rel.album = $('#relAlbum').value; rel.publishedAt = $('#relDate').value; rel.lyrics = $('#relLyrics').value;
}
function relFieldsToDom(){
  $('#relTitle').value = rel.title; $('#relArtist').value = rel.artist; $('#relAlbum').value = rel.album; $('#relDate').value = rel.publishedAt || nowLocal(); $('#relLyrics').value = rel.lyrics;
}
function draftPayload(){ relFieldsFromDom(); return { format:'ayer-star-studio-draft-v1', id:rel.id, step:rel.step, title:rel.title, artist:rel.artist, album:rel.album, publishedAt:rel.publishedAt, lyrics:rel.lyrics, savedAt:new Date().toISOString() }; }
function saveDraft(manual=false){
  try { const p = draftPayload(); localStorage.setItem(DRAFT_KEY, JSON.stringify(p)); $('#draftState').innerHTML = '<span class="ok">● 草稿已自动保存</span> ' + new Date(p.savedAt).toLocaleTimeString('zh-CN',{hour12:false}); if (manual) toast('草稿已保存到本机'); }
  catch { $('#draftState').textContent = '当前浏览器无法保存草稿'; }
}
function scheduleDraft(){ $('#draftState').textContent = '正在保存…'; clearTimeout(draftTimer); draftTimer = setTimeout(()=>saveDraft(), 700); updateReleasePreview(); }
function restoreDraft(silent=false){
  let p = null; try { p = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch {}
  if (!p || p.format !== 'ayer-star-studio-draft-v1') { if (!silent) toast('本机没有可恢复的草稿'); return; }
  Object.assign(rel, { id:p.id || rel.id, title:p.title||'', artist:p.artist||'艾耶尔大陆', album:p.album||'', publishedAt:p.publishedAt||'', lyrics:p.lyrics||'', step: p.step || 1 });
  relFieldsToDom(); setStep(rel.step);
  $('#draftState').innerHTML = '<span class="ok">● 已恢复草稿</span> ' + (p.savedAt ? new Date(p.savedAt).toLocaleString('zh-CN',{hour12:false}) : '');
  updateReleasePreview();
  if (!silent) toast('已恢复本机草稿（媒体文件需重新选择）');
}
function clearDraft(){
  if (!confirm('清空草稿会删除本机保存的发布资料，继续吗？')) return;
  localStorage.removeItem(DRAFT_KEY);
  Object.assign(rel, { id: crypto.randomUUID(), title:'', artist:'艾耶尔大陆', album:'', publishedAt:'', lyrics:'', audio:null, cover:null, approved:false, step:1 });
  $('#relApproved').checked = false;
  relFieldsToDom(); setStep(1); updateMediaUI(); updateReleasePreview();
  $('#draftState').textContent = '草稿已清空'; toast('已清空草稿');
}
function setStep(n){
  rel.step = Math.min(4, Math.max(1, n));
  $$('[data-step-panel]').forEach(p => { p.hidden = false; });
  $$('.step').forEach(s => { const k = +s.dataset.step; if (k === rel.step) s.setAttribute('aria-current','step'); else s.removeAttribute('aria-current'); s.classList.toggle('done', k < rel.step); });
  if ($('#prevStep')) $('#prevStep').disabled = rel.step === 1;
  renderReleaseChecks();
}
function stepValid(n){
  relFieldsFromDom();
  if (n === 1) { if (!rel.title.trim() || !rel.artist.trim()) { toast('请填写曲名和创作者'); return false; } if (!rel.publishedAt) { toast('请选择公开发布时间'); return false; } }
  if (n === 2 && (!rel.audio || !rel.cover)) { toast('请选择音频与封面文件'); return false; }
  return true;
}
function updateMediaUI(){
  const a = rel.audio, c = rel.cover;
  $('#audioInfo').textContent = a ? a.name + ' · ' + fmtBytes(a.size) + ' · ' + a.name.split('.').pop().toUpperCase() : '支持 MP3 / WAV，单个文件小于 100 MiB';
  $('#coverInfo').textContent = c ? c.name + ' · ' + fmtBytes(c.size) + ' · ' + c.name.split('.').pop().toUpperCase() : '支持 PNG / WebP / JPG，建议正方形';
  $('#audioClear').hidden = !a; $('#coverClear').hidden = !c;
  if (rel.audioUrl) { $('#relAudioPreview').src = rel.audioUrl; $('#relAudioPreview').hidden = false; } else { $('#relAudioPreview').hidden = true; $('#relAudioPreview').removeAttribute('src'); }
  $('#coverThumb').src = rel.coverUrl || '../icon-192.png';
  updateReleasePreview();
}
async function pickMedia(kind, file){
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  const ok = kind === 'audio' ? ['mp3','wav'] : ['png','webp','jpg','jpeg'];
  if (!ok.includes(ext)) { toast(kind === 'audio' ? '音频仅支持 MP3 / WAV' : '封面仅支持 PNG / WebP / JPG'); return; }
  if (file.size < 1 || file.size >= 100*1024*1024) { toast('文件为空或超过 100 MiB'); return; }
  if (kind === 'cover') {
    const url = URL.createObjectURL(file);
    const okImg = await new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url; });
    if (!okImg) { URL.revokeObjectURL(url); toast('无法读取该图片'); return; }
    if (rel.coverUrl) URL.revokeObjectURL(rel.coverUrl);
    rel.cover = file; rel.coverUrl = url;
  } else {
    if (rel.audioUrl) URL.revokeObjectURL(rel.audioUrl);
    rel.audio = file; rel.audioUrl = URL.createObjectURL(file);
    if (!$('#relTitle').value.trim()) $('#relTitle').value = file.name.replace(/\.[^.]+$/, '').slice(0,200);
  }
  updateMediaUI(); scheduleDraft();
}
function updateReleasePreview(){
  relFieldsFromDom();
  $('#pvTitle').textContent = rel.title.trim() || '未命名曲目';
  $('#pvArtist').textContent = (rel.artist.trim() || '未设置创作者') + (rel.album.trim() ? ' · ' + rel.album.trim() : '');
  const img = $('#pvCover');
  if (rel.coverUrl) { img.src = rel.coverUrl; img.hidden = false; } else { img.hidden = true; $('#pvPlaceholder').hidden = false; }
  if (rel.coverUrl) $('#pvPlaceholder').hidden = true;
  renderWave($('#pvWave'), rel.id, 0.32);
  $('#pvMeta').innerHTML = '曲目 UUID：' + esc(rel.id) + '<br>音频：' + (rel.audio ? esc(rel.audio.name) : '未选择') + '<br>封面：' + (rel.cover ? esc(rel.cover.name) : '未选择') + '<br>歌词：' + (rel.lyrics.trim() ? parseLrc(rel.lyrics).length + ' 行' : '暂无') + '<br><span style="color:#9a7420">预览：星音电台 / Android 端播放页</span>';
  if (rel.step === 4) renderReleaseChecks();
}
function releaseChecks(){
  relFieldsFromDom();
  return [
    ['已填写曲名与创作者', !!(rel.title.trim() && rel.artist.trim())],
    ['已选择公开发布时间', !!rel.publishedAt],
    ['已选择音频（MP3 / WAV）', !!rel.audio],
    ['已选择封面（PNG / WebP / JPG）', !!rel.cover],
    ['歌词（可选）' + (rel.lyrics.trim() ? ' · ' + parseLrc(rel.lyrics).length + ' 行' : ' · 暂无'), true],
    ['已确认允许公开发布', rel.approved],
  ];
}
function renderReleaseChecks(){
  $('#relChecks').innerHTML = releaseChecks().map(x => '<li class="' + (x[1]?'ok':'') + '"><span class="mk">' + (x[1]?'✓':'·') + '</span>' + esc(x[0]) + '</li>').join('');
  $('#relSummary').textContent = 'radio-release-' + rel.id + '.zip';
}
const crcTable = Uint32Array.from({length:256}, (_,i) => { let c = i; for (let k=0;k<8;k++) c = c & 1 ? 0xedb88320 ^ (c>>>1) : c >>> 1; return c >>> 0; });
function crc32(u8){ let c = 0xffffffff; for (const b of u8) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function dosTime(d){ return { time: (d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1), date: ((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate() }; }
function buildZip(files){
  const parts = [], central = []; let offset = 0; const dt = dosTime(new Date());
  for (const [name, data] of files) {
    const n = enc.encode(name), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dt.time, true); lh.setUint16(12, dt.date, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, n.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), n, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dt.time, true); ch.setUint16(14, dt.date, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, n.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const cdSize = central.reduce((s, x) => s + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], {type:'application/zip'});
}
async function exportRelease(){
  relFieldsFromDom();
  for (const n of [1,2]) if (!stepValid(n)) { setStep(n); return; }
  if (!rel.approved) return toast('请先确认这些内容允许公开发布');
  const ext = e => { const x = e.split('.').pop().toLowerCase(); return x === 'jpeg' ? 'jpg' : x; };
  const d = new Date(rel.publishedAt);
  const manifest = { track_id: rel.id, title: rel.title.trim(), artist: rel.artist.trim(), album: rel.album.trim(), lyrics: rel.lyrics, published: true, published_at: d.toISOString(), audio_ext: ext(rel.audio.name), cover_ext: ext(rel.cover.name) };
  const [ab, cb] = await Promise.all([rel.audio.arrayBuffer(), rel.cover.arrayBuffer()]);
  const zip = buildZip([
    ['music/' + rel.id + '.' + manifest.audio_ext, new Uint8Array(ab)],
    ['covers/' + rel.id + '.' + manifest.cover_ext, new Uint8Array(cb)],
    ['releases/pending/' + rel.id + '.json', enc.encode(JSON.stringify(manifest, null, 2) + '\n')],
  ]);
  download(zip, 'radio-release-' + rel.id + '.zip');
  toast('发布包已生成，尚未上传');
}

/* ---------- submit ---------- */
async function sha256Hex(buf){ const h = await crypto.subtle.digest('SHA-256', buf); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2,'0')).join(''); }
function zipEntries(u8){
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('不是有效的 ZIP 文件');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const out = [];
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP 目录损坏');
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    const lnl = dv.getUint16(lo + 26, true), lel = dv.getUint16(lo + 28, true);
    out.push({ name, method, size, data: u8.subarray(lo + 30 + lnl + lel, lo + 30 + lnl + lel + size) });
    p += 46 + nl + el + cl;
  }
  return out;
}
async function inflateRaw(bytes){
  if (typeof DecompressionStream === 'undefined') throw new Error('浏览器不支持解压');
  const ds = new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
}
async function precheck(file){
  const box = $('#preResult'); box.innerHTML = '<div>正在检查…</div>';
  const lines = [];
  const add = (ok, text) => lines.push('<div class="' + (ok === true ? 'status-ok' : ok === false ? 'status-warn' : '') + '">' + (ok === true ? '✓ ' : ok === false ? '⚠ ' : '') + esc(text) + '</div>');
  try {
    const buf = await file.arrayBuffer();
    const sha = await sha256Hex(buf);
    add(null, '文件：' + file.name + ' · ' + fmtBytes(file.size));
    add(null, 'SHA-256：' + sha);
    const zipName = file.name.match(/^radio-release-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.zip$/);
    const metaName = file.name.match(/^radio-metadata-([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:-[0-9a-f]{12})?\.json$/);
    if (!zipName && !metaName) { add(false, '文件名不符合规范：应为 radio-release-<UUID>.zip 或 radio-metadata-<UUID>-<版本>.json'); }
    else if (zipName) {
      add(true, '文件名符合新曲目发布包规范');
      add(file.size < 100*1048576, file.size < 100*1048576 ? '大小在 100 MiB 限制内' : '超过 100 MiB 限制');
      add(null, file.size > 25*1048576 ? '超过 25 MiB：GitHub 网页上传受限，请使用 Git 客户端提交' : '不超过 25 MiB，可使用 GitHub 网页上传');
      const entries = zipEntries(new Uint8Array(buf));
      add(entries.length === 3, 'ZIP 条目数：' + entries.length + (entries.length === 3 ? '' : '（应为 3）'));
      const id = zipName[1];
      const man = entries.find(e => e.name === 'releases/pending/' + id + '.json');
      add(!!man, man ? '包含发布描述 releases/pending/<UUID>.json' : '缺少发布描述文件');
      if (man) {
        const raw = man.method === 8 ? await inflateRaw(man.data) : man.data;
        const m = JSON.parse(new TextDecoder().decode(raw));
        add(m.track_id === id, m.track_id === id ? '描述文件 UUID 与文件名一致' : '描述文件 UUID 与文件名不一致');
        add(m.published === true, m.published === true ? '已标记公开发布' : '未标记公开发布');
        const hasA = entries.some(e => e.name === 'music/' + id + '.' + m.audio_ext), hasC = entries.some(e => e.name === 'covers/' + id + '.' + m.cover_ext);
        add(hasA && hasC, hasA && hasC ? '包含音频与封面（' + m.audio_ext + ' / ' + m.cover_ext + '）' : '音频或封面路径与描述不符');
        add(null, '曲目：' + m.title + ' · ' + m.artist + (m.album ? ' · ' + m.album : ''));
        add(!tracks.some(t => t.track_id === id), tracks.some(t => t.track_id === id) ? '该 UUID 已存在于公开曲库' : 'UUID 未与公开曲库冲突');
      }
    } else {
      add(true, '文件名符合资料变更包规范');
      const m = JSON.parse(new TextDecoder().decode(buf));
      add(m.format === 'astral-radio-metadata-change-v1', m.format === 'astral-radio-metadata-change-v1' ? '格式 astral-radio-metadata-change-v1' : '格式不正确');
      add(m.approved === true, m.approved === true ? '已确认允许发布' : '未确认发布');
      add(m.track_id === metaName[1], m.track_id === metaName[1] ? 'UUID 与文件名一致' : 'UUID 与文件名不一致');
      const t = tracks.find(x => x.track_id === m.track_id);
      add(!!t, t ? '目标曲目：《' + t.title + '》' : '公开曲库中找不到目标曲目');
      const keys = Object.keys(m.changes || {});
      add(keys.length > 0 && keys.every(k => ['title','artist','album','lyrics'].includes(k)), '变更字段：' + (keys.join('、') || '无'));
      if (t && m.expected) {
        const fresh = m.expected.audio_sha256 === t.audio.sha256 && m.expected.cover_sha256 === t.cover.sha256 && m.expected.updated_at === t.updated_at;
        add(fresh, fresh ? '基于当前公开资料（未过期）' : '变更包已过期，请重新导出');
      }
    }
    const dup = Object.entries(ledger).find(([, v]) => v === sha);
    const sameName = ledger[file.name];
    if (dup) add(false, '与台账中已发布提交重复：' + dup[0]);
    else if (sameName) add(false, '台账中已有同名提交，请勿覆盖');
    else add(true, '未在已发布台账中发现重复提交');
  } catch (err) { add(false, '检查失败：' + err.message); }
  box.innerHTML = lines.join('');
}
function renderLedgerTable(){
  const rows = Object.entries(ledger);
  $('#ledgerTable').innerHTML = '<table class="ledger-table"><thead><tr><th></th><th>提交文件</th><th>对应曲目</th><th>SHA-256</th><th>状态</th></tr></thead><tbody>' + (rows.map(([name, sha]) => {
    const id = (name.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/) || [])[0];
    const t = tracks.find(x => x.track_id === id);
    return '<tr><td>' + (t ? '<img src="' + coverOf(t) + '" alt="">' : '') + '</td><td>' + esc(name) + '</td><td>' + (t ? esc(t.title) : '—') + '</td><td style="font-family:ui-monospace,Menlo,monospace;font-size:12px">' + esc(sha) + '</td><td><span class="lyr-tag">已应用</span></td></tr>';
  }).join('') || '<tr><td colspan="5">暂无记录</td></tr>') + '</tbody></table>';
  $('#siteInfo').textContent = tracks.length + ' 首 · ' + Object.keys(ledger).length + ' 条已应用记录';
  const box = $('#publishStatusList');
  if (box) {
    const list = [...tracks].sort((a,b)=>Date.parse(b.published_at)-Date.parse(a.published_at));
    box.innerHTML = list.map(t => '<article class="live-item"><img src="' + coverOf(t) + '" alt=""><div><b>' + esc(t.title) + '</b><small>' + esc(albumName(t)) + '</small><small>' + esc(fmtDate(t.published_at)) + ' JST</small><span class="ok-line">自动审核通过 · 已同步网页端与 App</span></div></article>').join('') || '<p class="hint">暂无已发布曲目。</p>';
  }
}

/* ---------- events ---------- */
function closeMenu(){ $('#menuSheet').classList.remove('open'); }
function bind(){
  $$('[data-nav]').forEach(b => b.addEventListener('click', () => { showView(b.dataset.nav); closeMenu(); }));
  $$('[data-goto]').forEach(b => b.addEventListener('click', () => showView(b.dataset.goto)));
  $('#insights').addEventListener('click', e => {
    const b = e.target.closest('[data-insight]'); if (!b) return;
    const a = b.dataset.insight;
    catalogState.mode = 'tracks'; catalogState.q = ''; catalogState.album = ''; catalogState.artist = '';
    $('#search').value = ''; $('#albumFilter').value = ''; $('#artistFilter').value = '';
    catalogState.missingOnly = a === 'missing';
    showView('catalog'); renderCatalog();
    if (a === 'noalbum') { const t = tracks.find(x => !x.album); if (t) openInspector(t.track_id); }
    if (a.startsWith('future:')) openInspector(a.slice(7));
  });
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => { catalogState.mode = b.dataset.mode; renderCatalog(); }));
  $('#search').addEventListener('input', e => { catalogState.q = e.target.value; renderCatalog(); });
  $('#albumFilter').addEventListener('change', e => { catalogState.album = e.target.value; renderCatalog(); });
  $('#artistFilter').addEventListener('change', e => { catalogState.artist = e.target.value; renderCatalog(); });
  $('#sort').addEventListener('change', e => { catalogState.sort = e.target.value; renderCatalog(); });
  $('#missingChip').addEventListener('click', () => { catalogState.missingOnly = !catalogState.missingOnly; renderCatalog(); });
  $('#catalogBody').addEventListener('click', e => {
    const row = e.target.closest('[data-track]'); if (row) return openInspector(row.dataset.track);
    const alb = e.target.closest('[data-album]'); if (alb) { catalogState.album = alb.dataset.album; $('#albumFilter').value = alb.dataset.album; catalogState.mode = 'tracks'; renderCatalog(); }
  });
  $('#recentList').addEventListener('click', e => { const b = e.target.closest('[data-track]'); if (b) { const id = b.dataset.track; showView('catalog'); openInspector(id); } });
  $('#inspClose').addEventListener('click', closeInspector);
  $('#inspBackdrop').addEventListener('click', closeInspector);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeInspector(); closeMenu(); } });
  $('#inspBody').addEventListener('input', e => { if (['edTitle','edArtist','edAlbum','edLyrics'].includes(e.target.id)) saveEdits(); });
  $('#inspBody').addEventListener('click', e => {
    if (e.target.closest('#playBtn')) togglePlay();
    const w = e.target.closest('#wave');
    if (w) { const r = w.getBoundingClientRect(); player.pos = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * player.dur; if (player.audio) player.audio.currentTime = player.pos; updatePlayerUI(); }
    if (e.target.closest('#exportChange')) exportChange();
    if (e.target.closest('#restoreEdit')) { const t = tracks.find(x => x.track_id === selectedId); delete edits[t.track_id]; openInspector(t.track_id); renderCatalog(); toast('已恢复原始资料'); }
    if (e.target.closest('#stampBtn')) {
      const ta = $('#edLyrics'); const s = stamp(player.pos) + ' ';
      const start = ta.selectionStart ?? ta.value.length; const before = ta.value.slice(0, start); const prefix = before && !before.endsWith('\n') ? '\n' : '';
      ta.value = before + prefix + s + ta.value.slice(start); saveEdits(); ta.focus();
    }
  });
  $('#inspBody').addEventListener('change', async e => {
    if (e.target.id === 'lrcImport' && e.target.files[0]) {
      try { const txt = new TextDecoder('utf-8', {fatal:true}).decode(await e.target.files[0].arrayBuffer()); $('#edLyrics').value = txt; saveEdits(); toast('歌词已导入'); }
      catch { toast('歌词文件不是有效的 UTF-8 文本'); }
      e.target.value = '';
    }
  });
  window.addEventListener('resize', () => { if (!$('#inspector').classList.contains('open')) return; $('#app').classList.toggle('inspector-open', window.innerWidth > 1280); });

  $$('.step').forEach(s => s.addEventListener('click', () => { const n = +s.dataset.step; for (let k = rel.step; k < n; k++) if (!stepValid(k)) return; setStep(n); scheduleDraft(); }));
  $('#prevStep').addEventListener('click', () => { setStep(rel.step - 1); scheduleDraft(); });
  $('#nextStep').addEventListener('click', () => { if (stepValid(rel.step)) { setStep(rel.step + 1); scheduleDraft(); } });
  ['relTitle','relArtist','relAlbum','relDate','relLyrics'].forEach(id => $('#'+id).addEventListener('input', scheduleDraft));
  $('#relAudio').addEventListener('change', e => { pickMedia('audio', e.target.files[0]); e.target.value = ''; });
  $('#relCover').addEventListener('change', e => { pickMedia('cover', e.target.files[0]); e.target.value = ''; });
  $('#audioClear').addEventListener('click', () => { rel.audio = null; if (rel.audioUrl) URL.revokeObjectURL(rel.audioUrl); rel.audioUrl = ''; updateMediaUI(); });
  $('#coverClear').addEventListener('click', () => { rel.cover = null; if (rel.coverUrl) URL.revokeObjectURL(rel.coverUrl); rel.coverUrl = ''; updateMediaUI(); });
  $('#relLrcImport').addEventListener('change', async e => { if (e.target.files[0]) { try { $('#relLyrics').value = new TextDecoder('utf-8',{fatal:true}).decode(await e.target.files[0].arrayBuffer()); scheduleDraft(); toast('歌词已导入'); } catch { toast('歌词文件不是有效的 UTF-8 文本'); } } e.target.value = ''; });
  $('#relStamp').addEventListener('click', () => { const a = $('#relAudioPreview'); const ta = $('#relLyrics'); const s = stamp(a && !a.hidden ? a.currentTime : 0) + ' '; ta.value += (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + s; scheduleDraft(); ta.focus(); });
  $('#relApproved').addEventListener('change', e => { rel.approved = e.target.checked; renderReleaseChecks(); });
  $('#exportRelease').addEventListener('click', exportRelease);
  $('#saveDraftBtn').addEventListener('click', () => saveDraft(true));
  $('#restoreDraftBtn').addEventListener('click', () => restoreDraft());
  $('#clearDraftBtn').addEventListener('click', clearDraft);
  $('#exportDraftBtn').addEventListener('click', () => { const p = draftPayload(); download(new Blob([JSON.stringify(p, null, 2)+'\n'], {type:'application/json'}), 'radio-draft-' + rel.id + '.json'); });
  $('#importDraftInput').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const p = JSON.parse(await f.text());
      const okNew = p.format === 'ayer-star-studio-draft-v1';
      const okOld = p.format === 'astral-radio-studio-draft-v1' && p.fields;
      if (!okNew && !okOld) throw new Error();
      const src = okOld ? { ...p.fields, id: p.track_id } : p;
      Object.assign(rel, { id: src.id || rel.id, title: src.title||'', artist: src.artist||'艾耶尔大陆', album: src.album||'', publishedAt: src.publishedAt||'', lyrics: src.lyrics||'' });
      relFieldsToDom(); updateReleasePreview(); saveDraft(); toast('草稿文件已导入');
    } catch { toast('草稿文件格式无效'); }
  });
  window.addEventListener('pagehide', () => { if (draftTimer) { clearTimeout(draftTimer); saveDraft(); } });

  const dz = $('#dropzone');
  ['dragenter','dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) precheck(f); });
  $('#preFile').addEventListener('change', e => { if (e.target.files[0]) precheck(e.target.files[0]); e.target.value = ''; });

  $('#menuBtn').addEventListener('click', () => { $('#menuSheet').classList.add('open'); });
  $('#menuSheet').addEventListener('click', e => { if (e.target === $('#menuSheet') || e.target.closest('[data-close-menu]')) closeMenu(); });
}

async function boot(){
  doc = await loadData();
  if (doc.schema_version !== 1 || !Array.isArray(doc.tracks)) throw new Error('目录格式无效');
  tracks = doc.tracks.filter(t => t.published === true);
  ledger = doc.studio_release_ledger || {};
  const version = await loadVersion();
  const ver = $('#studioVer');
  if (ver) ver.textContent = '星音 Studio V1 · 目录 ' + tracks.length + ' 首' + (version && version.version ? ' · ' + version.version : '');
  bind();
  renderOverview(); renderCatalogControls(); renderCatalog(); renderLedgerTable();
  relFieldsToDom();
  if (localStorage.getItem(DRAFT_KEY)) restoreDraft(true); else $('#draftState').textContent = '尚未保存草稿';
  setStep(rel.step); updateMediaUI();
  renderWave($('#pvWave'), rel.id, 0.32);
  showView(location.hash.slice(1) || 'release');
  document.body.dataset.ready = '1';
}
window.StarStudio = { showView, openInspector, precheck };
boot().catch(err => { console.error(err); document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px">目录加载失败：' + esc(err.message) + '</p>'); });
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
  });
}
})();
