(() => {
'use strict';

const THEME_KEY = 'ayer-star-radio-web-theme';
const PERSONAL_KEY = 'ayer-radio-static-personal-v1';
const PLAYER_KEY = 'ayer-star-radio-web-player-v1';
const SPEEDS = [0.75, 1, 1.25, 1.5];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const audio = $('#audio');

const state = {
  tracks: [],
  albums: [],
  view: 'home',
  album: '',
  query: '',
  sort: 'newest',
  queue: [],
  index: -1,
  shuffle: false,
  loop: 'all',
  speed: 1,
  vinyl: false,
  seeking: false,
  sleepUntil: 0,
  sleepTimer: 0,
  durations: {},
  lyrics: [],
  lyricIndex: -1,
  lastCount: 0,
  personal: loadPersonal(),
};

function loadPersonal() {
  try {
    const p = JSON.parse(localStorage.getItem(PERSONAL_KEY) || 'null');
    if (p && p.version === 1) {
      return {
        version: 1,
        name: typeof p.name === 'string' ? p.name : '星音旅人',
        favorites: Array.isArray(p.favorites) ? p.favorites : [],
        history: Array.isArray(p.history) ? p.history : [],
        playlists: Array.isArray(p.playlists) ? p.playlists : [],
        items: Array.isArray(p.items) ? p.items : [],
      };
    }
  } catch {}
  return { version: 1, name: '星音旅人', favorites: [], history: [], playlists: [], items: [] };
}
function savePersonal() {
  localStorage.setItem(PERSONAL_KEY, JSON.stringify(state.personal));
}
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
}
function fmt(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function mediaUrl(path) {
  return new URL('./' + String(path || '').replace(/^\.\//, ''), location.href).href;
}
function coverOf(t) {
  return t?.cover?.path ? mediaUrl(t.cover.path) : './icon-192.png';
}
function audioOf(t) {
  return mediaUrl(t.audio.path);
}
function albumName(t) {
  return (t.album || '').trim() || '未归类单曲';
}
function current() {
  return state.queue[state.index] || null;
}
function published(list) {
  return (list || []).filter(t => t && t.published === true);
}
function byNewest(a, b) {
  return Date.parse(b.published_at) - Date.parse(a.published_at);
}
function catalogUrl(file) {
  return './' + file + '?_t=' + Date.now();
}

function parseLrc(src) {
  const rows = [];
  String(src || '').split(/\r?\n/).forEach(line => {
    const tags = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    if (!tags.length) return;
    const tr = /\[tr\]/i.test(line);
    tags.forEach(m => {
      const frac = m[3] ? Number('0.' + m[3]) : 0;
      rows.push({ time: Number(m[1]) * 60 + Number(m[2]) + frac, text, tr });
    });
  });
  rows.sort((a, b) => a.time - b.time || Number(a.tr) - Number(b.tr));
  const lines = [];
  rows.forEach(row => {
    const last = lines[lines.length - 1];
    if (row.tr && last && Math.abs(last.time - row.time) < 0.05) last.trText = row.text;
    else if (!row.tr) lines.push({ time: row.time, text: row.text, trText: '' });
    else lines.push({ time: row.time, text: '', trText: row.text });
  });
  return lines;
}

async function fetchJson(file) {
  const res = await fetch(catalogUrl(file), { cache: 'no-store' });
  if (!res.ok) throw new Error(file + ' HTTP ' + res.status);
  return res.json();
}

function setSync(kind, text) {
  const pill = $('#syncBtn');
  pill.classList.toggle('busy', kind === 'busy');
  pill.classList.toggle('err', kind === 'err');
  $('#syncLabel').textContent = text;
}

async function syncCatalog(manual = false) {
  setSync('busy', manual ? '正在同步曲库' : '正在读取曲库');
  try {
    const prevIds = new Set(state.tracks.map(t => t.track_id));
    const [catalog] = await Promise.all([fetchJson('data/tracks.json'), fetchJson('version.json').catch(() => null)]);
    if (catalog.schema_version !== 1 || !Array.isArray(catalog.tracks)) throw new Error('目录格式无效');
    state.tracks = published(catalog.tracks).sort(byNewest);
    const albums = new Map();
    state.tracks.forEach(t => {
      const name = albumName(t);
      if (!albums.has(name)) albums.set(name, []);
      albums.get(name).push(t);
    });
    state.albums = [...albums.entries()].map(([name, tracks]) => ({ name, tracks, cover: tracks[0] }));
    const added = state.tracks.filter(t => !prevIds.has(t.track_id)).length;
    const count = state.tracks.length;
    if (manual) {
      if (!prevIds.size) setSync('ok', '已同步 · ' + count + ' 首');
      else if (added) setSync('ok', '已同步 · 新增 ' + added + ' 首');
      else setSync('ok', '已是最新 · ' + count + ' 首');
      toast($('#syncLabel').textContent);
    } else {
      setSync('ok', '已同步 · ' + count + ' 首');
    }
    state.lastCount = count;
    render();
    if (current()) renderLyrics(current());
    // Durations are filled from the active audio element to avoid aborting many media probes.
  } catch (err) {
    console.error(err);
    setSync('err', '同步失败');
    toast('曲库同步失败：' + err.message);
  }
}

function probeDurations() {
  state.tracks.forEach(t => {
    if (state.durations[t.track_id]) return;
    const a = new Audio();
    a.preload = 'metadata';
    a.src = audioOf(t);
    a.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(a.duration)) {
        state.durations[t.track_id] = a.duration;
        $$('[data-dur="' + t.track_id + '"]').forEach(el => { el.textContent = fmt(a.duration); });
      }
    }, { once: true });
  });
}

function durationOf(t) {
  return state.durations[t.track_id];
}

function trackRow(t, i, queue) {
  const playing = current()?.track_id === t.track_id;
  return '<button type="button" class="track-row' + (playing ? ' playing' : '') + '" data-play="' + esc(t.track_id) + '" data-queue="' + esc(queue || '') + '">' +
    '<span class="idx">' + (playing ? '♪' : (i + 1)) + '</span>' +
    '<img src="' + esc(coverOf(t)) + '" alt="">' +
    '<span><b>' + esc(t.title) + '</b><small>' + esc(t.artist) + '</small></span>' +
    '<span class="album">' + esc(albumName(t)) + '</span>' +
    '<span class="dur" data-dur="' + esc(t.track_id) + '">' + (durationOf(t) ? fmt(durationOf(t)) : '--:--') + '</span>' +
    '</button>';
}

function albumCard(album) {
  return '<button type="button" class="album-card" data-album="' + esc(album.name) + '">' +
    '<img src="' + esc(coverOf(album.cover)) + '" alt="">' +
    '<b>' + esc(album.name) + '</b><small>' + esc(album.cover.artist) + '</small></button>';
}

function renderHome() {
  const featured = state.tracks[0];
  const root = $('#viewHome');
  if (!featured) {
    root.innerHTML = '<div class="empty glass">曲库还是空的，发布完成后会自动出现在这里。</div>';
    return;
  }
  root.innerHTML =
    '<article class="hero glass">' +
      '<div><p class="kicker">最新发布</p><h1>' + esc(featured.title) + '</h1>' +
      '<p>' + esc(featured.artist) + ' · ' + esc(albumName(featured)) + '</p>' +
      '<div class="hero-actions"><button type="button" class="btn primary" data-play="' + esc(featured.track_id) + '">▶ 播放</button>' +
      '<button type="button" class="btn" data-fav="' + esc(featured.track_id) + '">' + (state.personal.favorites.includes(featured.track_id) ? '♥ 已收藏' : '♡ 收藏') + '</button></div></div>' +
      '<img class="hero-cover" src="' + esc(coverOf(featured)) + '" alt="">' +
    '</article>' +
    '<article class="featured-mobile" data-play="' + esc(featured.track_id) + '">' +
      '<img class="bg" src="' + esc(coverOf(featured)) + '" alt="">' +
      '<div class="copy"><small>最新发布</small><h1>' + esc(featured.title) + '</h1><p>' + esc(featured.artist) + ' · ' + esc(albumName(featured)) + '</p></div>' +
      '<button type="button" class="play-btn play-fab" data-play="' + esc(featured.track_id) + '" aria-label="播放最新发布">▶</button>' +
    '</article>' +
    '<div class="section-head"><h2>专辑与 EP</h2><button type="button" data-view="albums">来自实时曲库</button></div>' +
    '<div class="shelf">' + state.albums.map(albumCard).join('') + '</div>' +
    '<div class="section-head"><h2>最近发布</h2><span>' + state.tracks.length + ' 首</span></div>' +
    '<div class="track-list">' + state.tracks.map((t, i) => trackRow(t, i, 'all')).join('') + '</div>';
}

function filteredLibrary() {
  const q = state.query.trim().toLowerCase();
  let list = state.tracks.filter(t => !q || [t.title, t.artist, t.album, t.lyrics].some(v => String(v || '').toLowerCase().includes(q)));
  if (state.sort === 'title') list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  else if (state.sort === 'oldest') list = [...list].sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at));
  else list = [...list].sort(byNewest);
  return list;
}

function renderLibrary() {
  const list = filteredLibrary();
  $('#viewLibrary').innerHTML =
    '<div class="section-head"><h2>曲库</h2><span>' + list.length + ' 首</span></div>' +
    '<div class="toolbar"><select id="librarySort" aria-label="排序">' +
      '<option value="newest">最新发布</option><option value="oldest">最早发布</option><option value="title">曲名</option>' +
    '</select></div>' +
    '<div class="track-list">' + (list.map((t, i) => trackRow(t, i, 'library')).join('') || '<div class="empty">没有匹配的曲目</div>') + '</div>';
  $('#librarySort').value = state.sort;
}

function renderAlbums() {
  const root = $('#viewAlbums');
  if (state.album) {
    const album = state.albums.find(a => a.name === state.album);
    if (!album) { state.album = ''; return renderAlbums(); }
    root.innerHTML =
      '<div class="section-head"><h2>' + esc(album.name) + '</h2><button type="button" id="albumBack">全部专辑</button></div>' +
      '<div class="hero glass"><div><p class="kicker">专辑</p><h1>' + esc(album.name) + '</h1><p>' + album.tracks.length + ' 首 · ' + esc(album.cover.artist) + '</p>' +
      '<div class="hero-actions"><button type="button" class="btn primary" data-play="' + esc(album.tracks[0].track_id) + '" data-queue="album">▶ 播放专辑</button></div></div>' +
      '<img class="hero-cover" src="' + esc(coverOf(album.cover)) + '" alt=""></div>' +
      '<div class="track-list">' + album.tracks.map((t, i) => trackRow(t, i, 'album')).join('') + '</div>';
    return;
  }
  root.innerHTML = '<div class="section-head"><h2>专辑</h2><span>' + state.albums.length + ' 张</span></div><div class="album-grid">' + state.albums.map(albumCard).join('') + '</div>';
}

function playlistTracks(id) {
  return state.personal.items.filter(i => i.playlist_id === id).sort((a, b) => a.sort_order - b.sort_order)
    .map(i => state.tracks.find(t => t.track_id === i.track_id)).filter(Boolean);
}

function renderPlaylists() {
  const favs = state.personal.favorites.map(id => state.tracks.find(t => t.track_id === id)).filter(Boolean);
  const root = $('#viewPlaylists');
  root.innerHTML =
    '<div class="section-head"><h2>歌单</h2><span>保存在此浏览器</span></div>' +
    '<div class="toolbar">' +
      '<button type="button" class="btn primary" id="createPlaylist">＋ 新建歌单</button>' +
      '<button type="button" class="btn" id="exportPersonal">导出 JSON</button>' +
      '<label class="btn">导入 JSON<input id="importPersonal" type="file" accept=".json,application/json" hidden></label>' +
    '</div>' +
    '<article class="playlist-card glass"><div class="section-head"><h2>我喜欢的音乐</h2><span>' + favs.length + ' 首</span></div>' +
      (favs.length ? '<div class="track-list">' + favs.map((t, i) => trackRow(t, i, 'fav')).join('') + '</div>' : '<div class="empty">还没有收藏</div>') +
    '</article>' +
    state.personal.playlists.map(p => {
      const songs = playlistTracks(p.id);
      return '<article class="playlist-card glass"><div class="section-head"><h2>' + esc(p.name) + '</h2><span>' + songs.length + ' 首</span></div>' +
        '<div class="toolbar"><button type="button" class="btn" data-play-playlist="' + esc(p.id) + '">播放歌单</button>' +
        '<button type="button" class="btn" data-add-current="' + esc(p.id) + '">加入当前歌曲</button>' +
        '<button type="button" class="btn" data-rename-playlist="' + esc(p.id) + '">重命名</button></div>' +
        (songs.length ? '<div class="track-list">' + songs.map((t, i) => trackRow(t, i, 'playlist:' + p.id)).join('') + '</div>' : '<div class="empty">歌单是空的</div>') +
      '</article>';
    }).join('');
}

function searchHits() {
  const q = ($('#searchInput').value || state.query).trim().toLowerCase();
  if (!q) return [];
  return state.tracks.filter(t => [t.title, t.artist, t.album, t.lyrics].some(v => String(v || '').toLowerCase().includes(q)));
}

function renderSearch() {
  const hits = searchHits();
  $('#viewSearch').innerHTML =
    '<div class="section-head"><h2>搜索</h2><span>' + (hits.length ? hits.length + ' 首' : '输入关键词') + '</span></div>' +
    '<div class="track-list">' + (hits.map((t, i) => trackRow(t, i, 'search')).join('') || '<div class="empty">搜索歌曲、歌手、专辑或歌词</div>') + '</div>';
}

function renderSettings() {
  $('#viewSettings').innerHTML =
    '<div class="section-head"><h2>设置</h2></div>' +
    '<article class="settings-card glass"><h3>主题</h3><div class="theme-switch">' +
      '<button type="button" data-theme-set="orbit">星轨蓝白</button>' +
      '<button type="button" data-theme-set="sretia">斯蕾缇娅</button></div></article>' +
    '<article class="settings-card glass"><h3>曲库</h3><p>当前 ' + state.tracks.length + ' 首公开曲目，全部从本站相对路径读取。</p>' +
      '<button type="button" class="btn primary" id="settingsSync">同步曲库</button></article>' +
    '<article class="settings-card glass"><h3>个人数据</h3><div class="toolbar">' +
      '<button type="button" class="btn" id="settingsExport">导出 JSON</button>' +
      '<label class="btn">导入 JSON<input id="settingsImport" type="file" accept=".json,application/json" hidden></label></div></article>' +
    '<article class="settings-card glass"><h3>发布台</h3><p><a href="./studio/">打开星音 Studio →</a></p></article>';
  applyTheme(document.body.dataset.theme);
}

function render() {
  renderHome();
  renderLibrary();
  renderAlbums();
  renderPlaylists();
  renderSearch();
  renderSettings();
  updatePlayerUi();
}

function showView(name) {
  const allowed = ['home', 'library', 'albums', 'playlists', 'search', 'settings'];
  if (!allowed.includes(name)) name = 'home';
  state.view = name;
  document.body.dataset.view = name;
  $$('.view').forEach(v => { v.hidden = v.dataset.view !== name; });
  $$('[data-view]').forEach(b => {
    if (b.dataset.view === name) b.classList.add('active');
    else if (b.matches('button')) b.classList.remove('active');
  });
}

function queueFrom(kind, track) {
  if (kind === 'library') return filteredLibrary();
  if (kind === 'album') return (state.albums.find(a => a.name === (state.album || albumName(track))) || { tracks: state.tracks }).tracks;
  if (kind === 'fav') return state.personal.favorites.map(id => state.tracks.find(t => t.track_id === id)).filter(Boolean);
  if (kind && kind.startsWith('playlist:')) return playlistTracks(kind.slice(9));
  if (kind === 'search') return searchHits();
  return state.tracks;
}

async function playTrack(id, queueKind) {
  const track = state.tracks.find(t => t.track_id === id);
  if (!track) return;
  const queue = queueFrom(queueKind, track);
  state.queue = queue.length ? queue : [track];
  state.index = Math.max(0, state.queue.findIndex(t => t.track_id === id));
  await loadCurrent(true);
}

async function loadCurrent(autoplay) {
  const t = current();
  if (!t) return;
  audio.src = audioOf(t);
  audio.playbackRate = state.speed;
  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration)) {
      state.durations[t.track_id] = audio.duration;
      $$('[data-dur="' + t.track_id + '"]').forEach(el => { el.textContent = fmt(audio.duration); });
    }
  }, { once: true });
  renderLyrics(t);
  updatePlayerUi();
  persistPlayer();
  rememberHistory(t);
  updateMediaSession(t);
  if (autoplay) {
    try { await audio.play(); } catch (err) { toast('无法播放：' + err.message); }
  }
}

function rememberHistory(t) {
  state.personal.history = [{ track_id: t.track_id, played_at: new Date().toISOString(), play_count: 1 }, ...state.personal.history.filter(h => h.track_id !== t.track_id)].slice(0, 100);
  savePersonal();
}

function togglePlay() {
  if (!current()) {
    if (state.tracks[0]) playTrack(state.tracks[0].track_id, 'all');
    return;
  }
  if (audio.paused) audio.play().catch(err => toast(err.message));
  else audio.pause();
}

function step(dir) {
  if (!state.queue.length) return;
  if (state.shuffle) state.index = Math.floor(Math.random() * state.queue.length);
  else state.index = (state.index + dir + state.queue.length) % state.queue.length;
  loadCurrent(true);
}

function cycleLoop() {
  state.loop = state.loop === 'all' ? 'one' : state.loop === 'one' ? 'off' : 'all';
  toast(state.loop === 'all' ? '列表循环' : state.loop === 'one' ? '单曲循环' : '播放完停止');
  persistPlayer();
}

function cycleSpeed() {
  const i = SPEEDS.indexOf(state.speed);
  state.speed = SPEEDS[(i + 1) % SPEEDS.length];
  audio.playbackRate = state.speed;
  $('#speedBtn').textContent = state.speed.toFixed(2).replace(/0$/, '') + 'x';
  persistPlayer();
}

function setSleep() {
  const options = [0, 15, 30, 45, 60];
  const currentMin = state.sleepUntil ? Math.max(0, Math.round((state.sleepUntil - Date.now()) / 60000)) : 0;
  const next = options[(options.findIndex(n => n === currentMin) + 1) % options.length] ?? 15;
  clearTimeout(state.sleepTimer);
  if (!next) {
    state.sleepUntil = 0;
    $('#sleepBtn').textContent = '睡眠定时';
    toast('已关闭睡眠定时');
    return;
  }
  state.sleepUntil = Date.now() + next * 60000;
  $('#sleepBtn').textContent = next + ' 分钟';
  state.sleepTimer = setTimeout(() => { audio.pause(); state.sleepUntil = 0; $('#sleepBtn').textContent = '睡眠定时'; toast('睡眠定时已结束'); }, next * 60000);
  toast('将在 ' + next + ' 分钟后暂停');
}

function downloadCurrent() {
  const t = current();
  if (!t) return;
  const a = document.createElement('a');
  a.href = audioOf(t);
  a.download = t.title + '.' + t.audio.path.split('.').pop();
  a.click();
}

function seekRatio(ratio) {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration, ratio * audio.duration));
}

function renderLyrics(t) {
  state.lyrics = parseLrc(t?.lyrics);
  state.lyricIndex = -1;
  const box = $('#lyricsScroll');
  if (!state.lyrics.length) {
    box.innerHTML = '<div class="empty">这首歌还没有同步歌词</div>';
    return;
  }
  box.innerHTML = state.lyrics.map((line, i) =>
    '<button type="button" class="lyric-line" data-lyric="' + i + '"><span class="orig">' + esc(line.text || '♪') + '</span>' +
    (line.trText ? '<span class="tr">' + esc(line.trText) + '</span>' : '') + '</button>'
  ).join('');
}

function updateLyrics() {
  if (!state.lyrics.length) return;
  const t = audio.currentTime;
  let idx = 0;
  for (let i = 0; i < state.lyrics.length; i++) if (state.lyrics[i].time <= t + 0.05) idx = i;
  if (idx === state.lyricIndex) return;
  state.lyricIndex = idx;
  $$('.lyric-line').forEach((el, i) => el.classList.toggle('active', i === idx));
  const active = $('.lyric-line.active');
  if (active) {
    const pane = $('#lyricsScroll');
    pane.scrollTo({ top: Math.max(0, active.offsetTop - pane.clientHeight / 2 + active.clientHeight / 2), behavior: 'smooth' });
  }
}

function updatePlayerUi() {
  const t = current();
  const playing = t && !audio.paused;
  $('#barTitle').textContent = t ? t.title : '等待播放';
  $('#barArtist').textContent = t ? t.artist : '从曲库选择一首歌曲';
  $('#barCover').src = t ? coverOf(t) : './icon-192.png';
  $('#fullTitle').textContent = t ? t.title : '等待播放';
  $('#fullMeta').textContent = t ? (t.artist + ' · ' + albumName(t)) : '星音电台';
  $('#fullCover').src = t ? coverOf(t) : './icon-192.png';
  $('#vinylCover').src = t ? coverOf(t) : './icon-192.png';
  $('#fullBg').style.backgroundImage = t ? 'url("' + coverOf(t) + '")' : '';
  ['playBtn', 'fullPlay'].forEach(id => { $('#' + id).textContent = playing ? '❚❚' : '▶'; $('#' + id).setAttribute('aria-label', playing ? '暂停' : '播放'); });
  $('#vinylDisc').classList.toggle('is-playing', !!(playing && state.vinyl));
  const dur = audio.duration || durationOf(t || {}) || 0;
  const cur = audio.currentTime || 0;
  const ratio = dur ? cur / dur : 0;
  if (!state.seeking) {
    $('#barSeek').value = String(Math.round(ratio * 1000));
    $('#fullSeek').value = String(Math.round(ratio * 1000));
  }
  $('#barTime').textContent = fmt(cur);
  $('#fullTime').textContent = fmt(cur);
  $('#barDur').textContent = fmt(dur);
  $('#fullDur').textContent = fmt(dur);
  $('#miniFill').style.width = (ratio * 100) + '%';
  $('#livePill').textContent = playing ? '正在播放 · 双语歌词' : '已暂停 · 双语歌词';
  updateLyrics();
}

function updateMediaSession(t) {
  if (!('mediaSession' in navigator) || !t) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.artist,
    album: albumName(t),
    artwork: [{ src: coverOf(t), sizes: '512x512', type: t.cover?.mime || 'image/png' }],
  });
  navigator.mediaSession.setActionHandler('play', () => audio.play());
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
  navigator.mediaSession.setActionHandler('seekto', d => { if (d.seekTime != null) audio.currentTime = d.seekTime; });
}

function persistPlayer() {
  localStorage.setItem(PLAYER_KEY, JSON.stringify({
    queue: state.queue.map(t => t.track_id),
    index: state.index,
    time: audio.currentTime || 0,
    speed: state.speed,
    loop: state.loop,
    shuffle: state.shuffle,
    vinyl: state.vinyl,
  }));
}

function restorePlayer() {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) || 'null');
    if (!p) return;
    state.speed = SPEEDS.includes(p.speed) ? p.speed : 1;
    state.loop = p.loop || 'all';
    state.shuffle = !!p.shuffle;
    state.vinyl = !!p.vinyl;
    audio.playbackRate = state.speed;
    $('#speedBtn').textContent = state.speed.toFixed(2).replace(/0$/, '') + 'x';
    setArtMode(state.vinyl);
    const queue = (p.queue || []).map(id => state.tracks.find(t => t.track_id === id)).filter(Boolean);
    if (!queue.length) return;
    state.queue = queue;
    state.index = Math.min(Math.max(0, p.index || 0), queue.length - 1);
    loadCurrent(false).then(() => { if (p.time) audio.currentTime = p.time; updatePlayerUi(); });
  } catch {}
}

function setArtMode(vinyl) {
  state.vinyl = vinyl;
  $('#fullCover').hidden = vinyl;
  $('#vinylDisc').hidden = !vinyl;
  $('#showCover').classList.toggle('active', !vinyl);
  $('#showVinyl').classList.toggle('active', vinyl);
  persistPlayer();
}

function applyTheme(theme) {
  const next = theme === 'sretia' ? 'sretia' : 'orbit';
  document.body.dataset.theme = next;
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  $$('[data-theme-set]').forEach(b => b.classList.toggle('active', b.dataset.themeSet === next));
}

function openPlayer() { $('#fullPlayer').hidden = false; }
function closePlayer() { $('#fullPlayer').hidden = true; }
function renderQueue() {
  $('#queueList').innerHTML = state.queue.map((t, i) => trackRow(t, i, 'queue')).join('') || '<div class="empty">队列是空的</div>';
}

function exportPersonal() {
  const payload = JSON.stringify({ format: 'ayer-radio-personal-v1', personal: state.personal }, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  a.download = 'ayer-radio-personal.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importPersonal(file) {
  const data = JSON.parse(await file.text());
  const p = data.personal;
  if (data.format !== 'ayer-radio-personal-v1' || !p || p.version !== 1) throw new Error('备份格式无效');
  state.personal = {
    version: 1,
    name: typeof p.name === 'string' ? p.name : '星音旅人',
    favorites: Array.isArray(p.favorites) ? p.favorites : [],
    history: Array.isArray(p.history) ? p.history : [],
    playlists: Array.isArray(p.playlists) ? p.playlists : [],
    items: Array.isArray(p.items) ? p.items : [],
  };
  savePersonal();
  render();
  toast('个人数据已导入');
}

function bind() {
  document.addEventListener('click', async e => {
    const viewBtn = e.target.closest('[data-view]');
    if (viewBtn && viewBtn.matches('button')) { showView(viewBtn.dataset.view); return; }
    const themeBtn = e.target.closest('[data-theme-set]');
    if (themeBtn) { applyTheme(themeBtn.dataset.themeSet); return; }
    const albumBtn = e.target.closest('[data-album]');
    if (albumBtn) { state.album = albumBtn.dataset.album; showView('albums'); renderAlbums(); return; }
    if (e.target.id === 'albumBack') { state.album = ''; renderAlbums(); return; }
    const playBtn = e.target.closest('[data-play]');
    if (playBtn) { await playTrack(playBtn.dataset.play, playBtn.dataset.queue || 'all'); return; }
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      const id = favBtn.dataset.fav;
      const i = state.personal.favorites.indexOf(id);
      if (i >= 0) state.personal.favorites.splice(i, 1); else state.personal.favorites.unshift(id);
      savePersonal(); render(); return;
    }
    const lyric = e.target.closest('[data-lyric]');
    if (lyric) { audio.currentTime = state.lyrics[+lyric.dataset.lyric].time; audio.play().catch(() => {}); return; }
    if (e.target.id === 'createPlaylist') {
      const name = prompt('歌单名称');
      if (!name || !name.trim()) return;
      state.personal.playlists.push({ id: crypto.randomUUID(), name: name.trim().slice(0, 80), description: '', created_at: new Date().toISOString() });
      savePersonal(); renderPlaylists(); return;
    }
    const playPl = e.target.closest('[data-play-playlist]');
    if (playPl) {
      const songs = playlistTracks(playPl.dataset.playPlaylist);
      if (songs[0]) playTrack(songs[0].track_id, 'playlist:' + playPl.dataset.playPlaylist);
      return;
    }
    const addCur = e.target.closest('[data-add-current]');
    if (addCur && current()) {
      const pid = addCur.dataset.addCurrent;
      const order = Math.max(-1, ...state.personal.items.filter(i => i.playlist_id === pid).map(i => i.sort_order)) + 1;
      state.personal.items.push({ playlist_id: pid, track_id: current().track_id, sort_order: order });
      savePersonal(); renderPlaylists(); toast('已加入歌单'); return;
    }
    const rename = e.target.closest('[data-rename-playlist]');
    if (rename) {
      const p = state.personal.playlists.find(x => x.id === rename.dataset.renamePlaylist);
      const name = prompt('新的歌单名称', p?.name || '');
      if (p && name && name.trim()) { p.name = name.trim().slice(0, 80); savePersonal(); renderPlaylists(); }
    }
  });

  $('#searchInput').addEventListener('input', () => {
    state.query = $('#searchInput').value;
    if (state.view !== 'search') showView('search');
    renderSearch();
    if (window.innerWidth <= 900) showView('library');
    renderLibrary();
  });
  $('#syncBtn').addEventListener('click', () => syncCatalog(true));
  $('#playBtn').addEventListener('click', togglePlay);
  $('#fullPlay').addEventListener('click', togglePlay);
  $('#prevBtn').addEventListener('click', () => step(-1));
  $('#nextBtn').addEventListener('click', () => step(1));
  $('#fullPrev').addEventListener('click', () => step(-1));
  $('#fullNext').addEventListener('click', () => step(1));
  $('#loopBtn').addEventListener('click', cycleLoop);
  $('#fullLoop').addEventListener('click', cycleLoop);
  $('#fullShuffle').addEventListener('click', () => { state.shuffle = !state.shuffle; toast(state.shuffle ? '随机播放' : '顺序播放'); persistPlayer(); });
  $('#speedBtn').addEventListener('click', cycleSpeed);
  $('#sleepBtn').addEventListener('click', setSleep);
  $('#downloadBtn').addEventListener('click', downloadCurrent);
  $('#openPlayer').addEventListener('click', openPlayer);
  $('#closePlayer').addEventListener('click', closePlayer);
  $('#showCover').addEventListener('click', () => setArtMode(false));
  $('#showVinyl').addEventListener('click', () => setArtMode(true));
  $('#queueBtn').addEventListener('click', () => { renderQueue(); $('#queueDrawer').hidden = false; });
  $('#fullQueueBtn').addEventListener('click', () => { renderQueue(); $('#queueDrawer').hidden = false; });
  $('#closeQueue').addEventListener('click', () => { $('#queueDrawer').hidden = true; });
  $('#volumeBar').addEventListener('input', e => { audio.volume = Number(e.target.value); });
  ['barSeek', 'fullSeek'].forEach(id => {
    const el = $('#' + id);
    el.addEventListener('pointerdown', () => { state.seeking = true; });
    el.addEventListener('input', () => seekRatio(Number(el.value) / 1000));
    el.addEventListener('change', () => { state.seeking = false; });
  });
  document.addEventListener('change', async e => {
    if (e.target.id === 'librarySort') { state.sort = e.target.value; renderLibrary(); }
    if (e.target.id === 'importPersonal' || e.target.id === 'settingsImport') {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try { await importPersonal(file); } catch (err) { toast(err.message); }
    }
  });
  document.addEventListener('click', e => {
    if (e.target.id === 'exportPersonal' || e.target.id === 'settingsExport') exportPersonal();
    if (e.target.id === 'settingsSync') syncCatalog(true);
  });

  audio.addEventListener('play', updatePlayerUi);
  audio.addEventListener('pause', updatePlayerUi);
  audio.addEventListener('timeupdate', () => { updatePlayerUi(); persistPlayer(); });
  audio.addEventListener('loadedmetadata', updatePlayerUi);
  audio.addEventListener('ended', () => {
    if (state.loop === 'one') { audio.currentTime = 0; audio.play(); }
    else if (state.loop === 'all' || state.index < state.queue.length - 1) step(1);
    else updatePlayerUi();
  });

  document.addEventListener('keydown', e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    if (e.code === 'ArrowRight') audio.currentTime += 5;
    if (e.code === 'ArrowLeft') audio.currentTime -= 5;
    if (e.key === 'n') step(1);
    if (e.key === 'p') step(-1);
    if (e.key === 'l') openPlayer();
    if (e.key === 'Escape') { closePlayer(); $('#queueDrawer').hidden = true; }
  });
}

async function boot() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'orbit');
  bind();
  showView('home');
  await syncCatalog(false);
  restorePlayer();
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

window.StarRadioWeb = { syncCatalog, playTrack, parseLrc, state };
boot();
})();
