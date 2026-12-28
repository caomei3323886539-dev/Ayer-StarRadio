(() => {
'use strict';

const THEME_KEY = 'ayer-star-radio-web-theme';
const APPEAR_KEY = 'ayer-star-radio-web-appearance';
const PERSONAL_KEY = 'ayer-radio-static-personal-v1';
const PLAYER_KEY = 'ayer-star-radio-web-player-v1';
const LYRIC_SIZE_KEY = 'ayer-star-radio-web-lyric-size';
const SPEEDS = [0.75, 1, 1.25, 1.5];
const LYRIC_SIZES = [
  { id: 'small', label: '小', scale: 0.84 },
  { id: 'standard', label: '标准', scale: 1 },
  { id: 'large', label: '大', scale: 1.22 },
];
const PRESETS = [
  { id: 'standard', label: '原声标准', desc: '保持原始音色', gains: [0, 0, 0, 0, 0] },
  { id: 'vocal', label: '清澈人声', desc: '轻提中高频，人声更通透', gains: [-1.5, -0.5, 2.5, 3, 1.5] },
  { id: 'night', label: '深夜柔和低音', desc: '温和增强低频，收敛高频', gains: [4, 2.5, 0, -1, -2] },
  { id: 'concert', label: '星穹空间', desc: '低频与高频两端轻扬，更开阔', gains: [3, 1, -1, 1.5, 3.5] },
];
const EQ_FREQS = [60, 230, 910, 3600, 14000];
const SLEEP_OPTIONS = [
  { id: '15', label: '15 分钟', minutes: 15 },
  { id: '30', label: '30 分钟', minutes: 30 },
  { id: '60', label: '60 分钟', minutes: 60 },
  { id: 'end', label: '播完当前歌曲后停止' },
  { id: 'off', label: '关闭定时' },
];
const ICONS = {
  home: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M10 19v-5h4v5c0 .55.45 1 1 1h3c.55 0 1-.45 1-1v-7h1.7c.46 0 .68-.57.33-.87L12.67 3.6c-.38-.34-.96-.34-1.34 0l-8.36 7.53c-.34.3-.13.87.33.87H5v7c0 .55.45 1 1 1h3c.55 0 1-.45 1-1z"/></svg>',
  library: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 5h-2v5.37c0 1.27-.9 2.44-2.16 2.6-1.69.23-3.11-1.25-2.8-2.95.2-1.1 1.18-1.95 2.3-2.02.63-.04 1.2.16 1.66.51V6c0-.55.45-1 1-1h2c.55 0 1 .45 1 1s-.45 1-1 1zM3 6c-.55 0-1 .45-1 1v13c0 1.1.9 2 2 2h13c.55 0 1-.45 1-1s-.45-1-1-1H5c-.55 0-1-.45-1-1V7c0-.55-.45-1-1-1z"/></svg>',
  settings: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M17 4h3.2c.4 0 .8.4.8.8V8c0 .6-.7.9-1.1.5L18.5 7l-3.2 3.2-1.4-1.4L17.1 5.6 15.6 4.1c-.4-.4-.1-1.1.5-1.1H17zM4.7 6.3 8.9 10.5 7.5 12 3.3 7.7A1 1 0 0 1 4.7 6.3zm14.2 9.2 1.4 1.4c.4.4.1 1.1-.5 1.1H17v-3.2c0-.4.4-.8.8-.8h.1zM7.5 12 3.3 16.3a1 1 0 1 0 1.4 1.4L8.9 13.5 7.5 12zm6.4-.2 1.4 1.4L18.5 17l1.4-1.4c.4-.4 1.1-.1 1.1.5v3.1c0 .4-.4.8-.8.8H17c-.6 0-.9-.7-.5-1.1L17.9 18l-4-4.2z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M8.2 5.4c0-.9 1-1.4 1.7-.9l9.1 6.1c.7.4.7 1.4 0 1.8l-9.1 6.1c-.7.5-1.7 0-1.7-.9V5.4z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M7 5.5h3.2c.4 0 .8.4.8.8v11.4c0 .4-.4.8-.8.8H7c-.4 0-.8-.4-.8-.8V6.3c0-.4.4-.8.8-.8zm6.8 0H17c.4 0 .8.4.8.8v11.4c0 .4-.4.8-.8.8h-3.2c-.4 0-.8-.4-.8-.8V6.3c0-.4.4-.8.8-.8z"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M6.2 6.1c0-.8.9-1.3 1.6-.8l7.3 5.1V6.4c0-.5.4-.9.9-.9h1.3c.5 0 .9.4.9.9v11.2c0 .5-.4.9-.9.9H16c-.5 0-.9-.4-.9-.9v-4l-7.3 5.1c-.7.5-1.6 0-1.6-.8V6.1z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M17.8 6.1c0-.8-.9-1.3-1.6-.8L8.9 10.4V6.4c0-.5-.4-.9-.9-.9H6.7c-.5 0-.9.4-.9.9v11.2c0 .5.4.9.9.9H8c.5 0 .9-.4.9-.9v-4l7.3 5.1c.7.5 1.6 0 1.6-.8V6.1z"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zm0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm8.8 12.1-3.2-3.2 1.4-1.4 3.2 3.2a1 1 0 0 1-1.4 1.4z"/></svg>',
  clear: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 10.6 7.8 6.4 6.4 7.8 10.6 12 6.4 16.2l1.4 1.4L12 13.4l4.2 4.2 1.4-1.4L13.4 12l4.2-4.2-1.4-1.4z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 5a7 7 0 0 1 6.3 4H16l3.5 3.5L23 9h-2.5A9 9 0 0 0 3.1 10.4l1.9.6A7 7 0 0 1 12 5zm0 14a7 7 0 0 1-6.3-4H8L4.5 11.5 1 15h2.5A9 9 0 0 0 20.9 13.6l-1.9-.6A7 7 0 0 1 12 19z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 20.4 10.6 19C5.4 14.4 2 11.3 2 7.6 2 4.5 4.4 2.2 7.4 2.2c1.7 0 3.4.8 4.6 2.1 1.2-1.3 2.9-2.1 4.6-2.1 3 0 5.4 2.3 5.4 5.4 0 3.7-3.4 6.8-8.6 11.4L12 20.4z"/></svg>',
  heartO: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M16.6 3.2c-1.7 0-3.4.8-4.6 2.1C10.8 4 9.1 3.2 7.4 3.2 4.4 3.2 2 5.5 2 8.6c0 3.7 3.4 6.8 8.6 11.4L12 21.4l1.4-1.4C18.6 15.4 22 12.3 22 8.6c0-3.1-2.4-5.4-5.4-5.4zm-.1 13.3L12 19.1l-4.5-4.1C4.8 12.6 4 11 4 8.6 4 6.6 5.5 5.2 7.4 5.2c1.5 0 2.9.9 3.6 2.2h2c.7-1.3 2.1-2.2 3.6-2.2 1.9 0 3.4 1.4 3.4 3.4 0 2.4-.8 4-3.5 6.4z"/></svg>',
  more: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 8.2A1.8 1.8 0 1 0 12 4.6a1.8 1.8 0 0 0 0 3.6zm0 5.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zm0 5.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z"/></svg>',
  lyrics: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5 4h14c.6 0 1 .4 1 1v10.2c0 .4-.2.7-.5.9L14 20.5V16H5c-.6 0-1-.4-1-1V5c0-.6.4-1 1-1zm2 3.2v1.6h10V7.2H7zm0 3.4v1.6h7v-1.6H7z"/></svg>',
  lyricsLg: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M5 4h14c.6 0 1 .4 1 1v10.2c0 .4-.2.7-.5.9L14 20.5V16H5c-.6 0-1-.4-1-1V5c0-.6.4-1 1-1zm2 3.2v1.6h10V7.2H7zm0 3.4v1.6h7v-1.6H7z"/></svg>',
  eq: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M5 10.5h2.2V19H5v-8.5zm5.9-5.5h2.2V19h-2.2V5zm5.9 8H19V19h-2.2v-6z"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor" aria-hidden="true"><path d="M7.4 9.3 12 13.9l4.6-4.6 1.4 1.4L12 16.7 6 10.7z"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 10.6 7.8 6.4 6.4 7.8 10.6 12 6.4 16.2l1.4 1.4L12 13.4l4.2 4.2 1.4-1.4L13.4 12l4.2-4.2-1.4-1.4z"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 7h9.2l-1.6-1.6L16 4l4 4-4 4-1.4-1.4L16.2 9H7v3H5V8c0-.6.4-1 1-1h1zm10 10H7.8l1.6 1.6L8 20l-4-4 4-4 1.4 1.4L7.8 15H17v-3h2v4c0 .6-.4 1-1 1h-1z"/></svg>',
  repeat1: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M7 7h9.2l-1.6-1.6L16 4l4 4-4 4-1.4-1.4L16.2 9H7v3H5V8c0-.6.4-1 1-1h1zm10 10H7.8l1.6 1.6L8 20l-4-4 4-4 1.4 1.4L7.8 15H17v-3h2v4c0 .6-.4 1-1 1h-1zM12.2 10.2h1.3V15h-1.1v-3.3l-.9.3-.3-.9 1-.4z"/></svg>',
  add: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M4 17.2V20h2.8l8.2-8.2-2.8-2.8L4 17.2zM19.7 7.3c.4-.4.4-1 0-1.4l-1.6-1.6a1 1 0 0 0-1.4 0l-1.2 1.2 2.8 2.8 1.4-1z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M9 4h6l1 2h4v2H4V6h4l1-2zm-2 6h2v8H7v-8zm4 0h2v8h-2v-8zm4 0h2v8h-2v-8zM6 20h12v2H6v-2z"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M14.7 6.3 9 12l5.7 5.7-1.4 1.4L6.2 12l7.1-7.1z"/></svg>',
  playlistAdd: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M4 7h12v2H4V7zm0 4h12v2H4v-2zm0 4h8v2H4v-2zm13-1h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.1 13.4 6-6-1.4-1.4-4.6 4.6-2.1-2.1-1.4 1.4 3.5 3.5z"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 4.2 7.8 8.4l1.4 1.4L11 8v8h2V8l1.8 1.8 1.4-1.4L12 4.2zM5 18h14v2H5v-2z"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 19.8 7.8 15.6l1.4-1.4L11 16V8h2v8l1.8-1.8 1.4 1.4L12 19.8zM5 4h14v2H5V4z"/></svg>',
  bedtime: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12.1 3.1A8.9 8.9 0 0 0 4 12.2 8.8 8.8 0 0 0 12.8 21a8.9 8.9 0 0 0 8.1-5.2 7.2 7.2 0 0 1-8.8-12.7z"/></svg>',
  speed: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 4a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm.8 2.2 1.5 5.2-1.9.6-1.5-5.2 1.9-.6z"/></svg>',
  queue: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M4 7h12v2H4V7zm0 4h12v2H4v-2zm0 4h8v2H4v-2zm14.5-1.2 3.2 2.2-3.2 2.2v-4.4z"/></svg>',
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const audio = $('#audio');

const state = {
  tracks: [],
  view: 'home',
  query: '',
  libFilter: 'all',
  sort: 'default',
  playlistId: '',
  queue: [],
  index: -1,
  shuffle: false,
  loop: 'off',
  speed: 1,
  preset: 'standard',
  vinyl: false,
  showLyrics: false,
  seeking: false,
  sleepMode: 'off',
  sleepUntil: 0,
  sleepTimer: 0,
  sleepTrack: '',
  durations: {},
  lyrics: [],
  lyricIndex: -1,
  lyricSize: 'standard',
  lyricHoldUntil: 0,
  lastCount: 0,
  lastSync: 0,
  syncing: false,
  buffering: false,
  appear: 'auto',
  menuTrack: '',
  menuPlaylist: '',
  pickerTrack: '',
  modal: null,
  personal: loadPersonal(),
  scrolls: { home: 0, library: 0, settings: 0 },
};

let audioCtx = null;
let mediaSource = null;
let eqFilters = [];
let playRequestSeq = 0;
let loadedTrackId = '';
let playbackWanted = false;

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
function fmtSleep(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = n => String(n).padStart(2, '0');
  return h ? h + ':' + two(m) + ':' + two(s) : two(m) + ':' + two(s);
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
  return (t.album || '').trim();
}
function subtitleOf(t) {
  return [t.artist, albumName(t)].filter(Boolean).join(' · ') || t.artist || '';
}
function current() {
  return state.queue[state.index] || null;
}
function isPlayAbortError(err) {
  return err?.name === 'AbortError' || /interrupted by a new load request|interrupted by a call to pause|The operation was aborted/i.test(err?.message || '');
}
function resolvedMediaSrc(src) {
  if (!src) return '';
  try { return new URL(src, location.href).href; } catch { return String(src); }
}
function activeAudioSrc() {
  return resolvedMediaSrc(audio.currentSrc || audio.src || '');
}
function isSameLoadedTrack(t) {
  if (!t || audio.error) return false;
  const nextSrc = resolvedMediaSrc(audioOf(t));
  const active = activeAudioSrc();
  if (!nextSrc || !active) return false;
  if (loadedTrackId && loadedTrackId !== t.track_id) return false;
  return active === nextSrc;
}
function clearBuffering(seq) {
  if (seq != null && seq !== playRequestSeq) return;
  state.buffering = false;
  updatePlayerUi();
}
let playErrorToastSeq = 0;
function toastPlayFailure(seq, err) {
  if (seq !== playRequestSeq || playErrorToastSeq === seq) return;
  playErrorToastSeq = seq;
  if (err?.name === 'NotAllowedError') toast('请再次点击播放按钮开始播放');
  else toast('音频加载失败，请稍后重试');
}
function handlePlayError(err, seq) {
  if (seq !== playRequestSeq || isPlayAbortError(err)) return;
  playbackWanted = false;
  state.buffering = false;
  updatePlayerUi();
  toastPlayFailure(seq, err);
}
function requestPlay(seq) {
  playbackWanted = true;
  ensureAudioGraph();
  try { audioCtx?.resume?.()?.catch?.(() => {}); } catch {}
  const playPromise = audio.play();
  if (playPromise && typeof playPromise.then === 'function') {
    return playPromise.catch(err => handlePlayError(err, seq));
  }
  return Promise.resolve();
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
function icon(name) { return ICONS[name] || ''; }
function paintIcons(root = document) {
  $$('[data-icon]', root).forEach(el => { el.innerHTML = icon(el.dataset.icon); });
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
  const label = $('#syncLabel');
  if (label) label.textContent = text;
  const btn = $('#syncBtn');
  if (btn) {
    btn.classList.toggle('busy', kind === 'busy');
    btn.classList.toggle('err', kind === 'err');
  }
}

async function syncCatalog(manual = false) {
  state.syncing = true;
  setSync('busy', manual ? '正在同步曲库' : '正在读取曲库');
  renderLibraryChrome();
  try {
    const prevIds = new Set(state.tracks.map(t => t.track_id));
    const [catalog] = await Promise.all([fetchJson('data/tracks.json'), fetchJson('version.json').catch(() => null)]);
    if (catalog.schema_version !== 1 || !Array.isArray(catalog.tracks)) throw new Error('目录格式无效');
    state.tracks = published(catalog.tracks).sort(byNewest);
    const added = state.tracks.filter(t => !prevIds.has(t.track_id)).length;
    const count = state.tracks.length;
    state.lastSync = Date.now();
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
  } catch (err) {
    console.error(err);
    setSync('err', '同步失败');
    toast('曲库同步失败：' + err.message);
  } finally {
    state.syncing = false;
    renderLibraryChrome();
  }
}

function durationOf(t) {
  return state.durations[t.track_id];
}

function historyTracks() {
  return state.personal.history.map(h => state.tracks.find(t => t.track_id === h.track_id)).filter(Boolean);
}

function trackById(id) {
  return state.tracks.find(t => t.track_id === id);
}

function trackRow(t, queue, playlistId) {
  const playing = current()?.track_id === t.track_id;
  const liked = state.personal.favorites.includes(t.track_id);
  const live = playing && !audio.paused;
  return '<div class="track-row' + (playing ? ' playing' : '') + '" data-play="' + esc(t.track_id) + '" data-queue="' + esc(queue || '') + '" data-playlist="' + esc(playlistId || '') + '">' +
    '<span class="cover-wrap"><img class="cover" src="' + esc(coverOf(t)) + '" alt="">' +
    (live ? '<span class="eq-overlay">' + icon('eq') + '</span>' : '') + '</span>' +
    '<span class="track-copy"><span class="title-line"><b>' + esc(t.title) + '</b>' +
    (t.lyrics ? '<span class="lyric-badge" title="含同步歌词">' + icon('lyrics') + '</span>' : '') +
    '</span><small>' + esc(subtitleOf(t)) + '</small></span>' +
    '<span class="row-actions">' +
      '<button type="button" class="' + (liked ? 'liked' : '') + '" data-fav="' + esc(t.track_id) + '" aria-label="' + (liked ? '取消收藏' : '收藏') + '">' + icon(liked ? 'heart' : 'heartO') + '</button>' +
      '<button type="button" data-more="' + esc(t.track_id) + '" data-playlist="' + esc(playlistId || '') + '" aria-label="更多操作">' + icon('more') + '</button>' +
    '</span></div>';
}

function renderHome() {
  const root = $('#viewHome');
  const featured = state.tracks[0];
  if (!featured) {
    root.innerHTML = '<div class="empty">曲库还是空的，发布完成后会自动出现在这里。</div>';
    return;
  }
  const recent = historyTracks();
  const latestPreview = state.tracks.slice(0, 6);
  const recentBlock = recent.length
    ? '<h2 class="section-title">最近播放</h2><div class="recent-rail">' + recent.map(t =>
      '<button type="button" class="recent-card" data-play="' + esc(t.track_id) + '" data-queue="recent">' +
      '<img src="' + esc(coverOf(t)) + '" alt=""><b>' + esc(t.title) + '</b><small>' + esc(albumName(t) || t.artist) + '</small></button>'
    ).join('') + '</div>'
    : '';
  const fallbackBlock = recent.length
    ? ''
    : '<div class="home-fallback"><h2 class="section-title">快速开听 · 最新上架</h2><div class="recent-rail">' +
      latestPreview.map(t =>
        '<button type="button" class="recent-card" data-play="' + esc(t.track_id) + '" data-queue="all">' +
        '<img src="' + esc(coverOf(t)) + '" alt=""><b>' + esc(t.title) + '</b><small>' + esc(albumName(t) || t.artist) + '</small></button>'
      ).join('') + '</div></div>';
  root.innerHTML =
    '<div class="page-head"><div class="grow"><h1>立即收听</h1><p>星音电台 · 已同步线上曲库</p></div>' +
      '<button type="button" class="round-btn glass-strong" id="shuffleAll" aria-label="随机播放全部">' + icon('shuffle') + '</button></div>' +
    '<div class="home-showcase">' +
    '<article class="hero featured-mobile" data-play="' + esc(featured.track_id) + '" data-queue="all">' +
      '<img class="cover" src="' + esc(coverOf(featured)) + '" alt="">' +
      '<div class="scrim"></div>' +
      '<div class="copy"><p class="kicker">精选推荐</p><h2>' + esc(featured.title) + '</h2>' +
      '<p class="sub">' + esc(albumName(featured) || featured.artist) + '</p></div>' +
      '<button type="button" class="hero-play play-fab" data-play="' + esc(featured.track_id) + '" data-queue="all" aria-label="播放精选推荐">' + icon('play') + '</button>' +
    '</article>' +
    '<section class="home-side glass">' + recentBlock + fallbackBlock + '</section>' +
    '</div>' +
    '<h2 class="section-title">全部曲目 · ' + state.tracks.length + '</h2>' +
    '<div class="track-list">' + state.tracks.map(t => trackRow(t, 'all')).join('') + '</div>';
}

function matchesQuery(t, q) {
  if (!q) return true;
  return [t.title, t.artist, t.album, t.lyrics].some(v => String(v || '').toLowerCase().includes(q));
}

function sortTracks(list) {
  const copy = [...list];
  if (state.sort === 'title') return copy.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  if (state.sort === 'artist') return copy.sort((a, b) => a.artist.localeCompare(b.artist, 'zh-CN') || a.title.localeCompare(b.title, 'zh-CN'));
  if (state.sort === 'duration') {
    return copy.sort((a, b) => {
      const da = durationOf(a) || 0, db = durationOf(b) || 0;
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da - db;
    });
  }
  return copy;
}

function libraryTracks() {
  const q = state.query.trim().toLowerCase();
  let list = [];
  if (state.libFilter === 'fav') list = state.personal.favorites.map(trackById).filter(Boolean);
  else if (state.libFilter === 'recent') list = historyTracks();
  else list = state.tracks;
  return sortTracks(list.filter(t => matchesQuery(t, q)));
}

function playlistTracks(id) {
  return state.personal.items.filter(i => i.playlist_id === id).sort((a, b) => a.sort_order - b.sort_order)
    .map(i => trackById(i.track_id)).filter(Boolean);
}

function renderLibraryChrome() {
  const refresh = $('#libraryRefresh');
  if (!refresh) return;
  refresh.innerHTML = state.syncing ? '<span class="mini-buffer" style="display:block"></span>' : icon('refresh');
}

function renderLibrary() {
  const root = $('#viewLibrary');
  const q = state.query;
  const filters = [
    ['all', '全部'], ['fav', '收藏'], ['playlists', '歌单'], ['recent', '最近播放'],
  ];
  const sorts = [
    ['default', '默认'], ['title', '歌名 A–Z'], ['artist', '歌手'], ['duration', '时长'],
  ];
  let body = '';
  if (state.libFilter === 'playlists') {
    body = '<div id="viewPlaylists">' + renderPlaylistsBody() + '</div>';
  } else {
    const list = libraryTracks();
    const queue = state.libFilter === 'fav' ? 'fav' : state.libFilter === 'recent' ? 'recent' : 'library';
    body = list.length
      ? '<div class="track-list">' + list.map(t => trackRow(t, queue)).join('') + '</div>'
      : '<div class="empty">' + (state.libFilter === 'fav' ? '还没有收藏的歌曲' : state.libFilter === 'recent' ? '暂无播放记录' : (q ? '没有匹配的曲目' : '曲库为空')) + '</div>';
  }
  root.innerHTML =
    '<div class="page-head" style="padding-bottom:10px"><div class="grow"><h1>资料库</h1></div>' +
      '<button type="button" class="icon-btn" id="libraryRefresh" aria-label="同步曲库">' + (state.syncing ? '<span class="mini-buffer" style="display:block"></span>' : icon('refresh')) + '</button></div>' +
    '<label class="search-bar glass">' + icon('search') +
      '<input id="searchInput" type="search" placeholder="搜索歌曲、专辑、艺术家" autocomplete="off" value="' + esc(q) + '">' +
      (q ? '<button type="button" id="clearSearch" aria-label="清除">' + icon('clear') + '</button>' : '') +
    '</label>' +
    '<div class="lib-toolbar"><div class="pills">' + filters.map(([id, label]) =>
      '<button type="button" class="pill' + (state.libFilter === id ? ' active' : '') + (state.libFilter === id ? '' : ' glass') + '" data-filter="' + id + '">' + label + '</button>'
    ).join('') + '</div>' +
    (state.libFilter === 'playlists' ? '' :
      '<div class="sort-row"><span class="sort-label">排序</span>' + sorts.map(([id, label]) =>
        '<button type="button" class="sort-pill' + (state.sort === id ? ' active' : '') + '" data-sort="' + id + '">' + label + '</button>'
      ).join('') + '</div>') +
    '</div>' +
    body;
}

function renderPlaylistsBody() {
  const q = state.query.trim().toLowerCase();
  if (state.playlistId) {
    const p = state.personal.playlists.find(x => x.id === state.playlistId);
    if (!p) { state.playlistId = ''; return renderPlaylistsBody(); }
    const songs = playlistTracks(p.id).filter(t => matchesQuery(t, q));
    return '<article class="playlist-detail glass"><header>' +
      '<button type="button" class="icon-btn" id="playlistBack" aria-label="返回">' + icon('back') + '</button>' +
      '<div class="grow"><h2>' + esc(p.name) + '</h2><p>' + playlistTracks(p.id).length + ' 首歌曲</p></div>' +
      '<button type="button" class="icon-btn" data-rename-playlist="' + esc(p.id) + '" aria-label="重命名">' + icon('edit') + '</button>' +
      '<button type="button" class="icon-btn" data-delete-playlist="' + esc(p.id) + '" aria-label="删除">' + icon('trash') + '</button>' +
      '</header>' +
      (songs.length ? '<button type="button" class="play-all" data-play-playlist="' + esc(p.id) + '">' + icon('play') + ' 播放全部</button>' : '') +
      '</article>' +
      (songs.length ? '<div class="track-list">' + songs.map(t => trackRow(t, 'playlist:' + p.id, p.id)).join('') + '</div>' : '<div class="empty">歌单里还没有歌曲，可在任意歌曲菜单点击「加入歌单」</div>');
  }
  const shown = state.personal.playlists.filter(p => !q || p.name.toLowerCase().includes(q));
  return '<button type="button" class="playlist-cta" id="createPlaylist">' + icon('add') + ' 新建自定义歌单</button>' +
    (shown.length ? '<div class="playlist-grid">' + shown.map(p => {
      const songs = playlistTracks(p.id);
      const cover = songs[0];
      return '<article class="playlist-card glass" data-open-playlist="' + esc(p.id) + '">' +
        (cover ? '<img src="' + esc(coverOf(cover)) + '" alt="">' : '<span class="playlist-fallback">' + icon('queue') + '</span>') +
        '<div class="grow"><b>' + esc(p.name) + '</b><small>' + songs.length + ' 首歌曲</small></div>' +
        (songs.length ? '<button type="button" class="icon-btn" data-play-playlist="' + esc(p.id) + '" aria-label="播放歌单">' + icon('play') + '</button>' : '') +
        '<button type="button" class="icon-btn" data-rename-playlist="' + esc(p.id) + '" aria-label="重命名">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-btn" data-delete-playlist="' + esc(p.id) + '" aria-label="删除">' + icon('trash') + '</button>' +
      '</article>';
    }).join('') + '</div>' : '<div class="empty">还没有自定义歌单，点击上方新建或从设置导入 JSON 备份</div>');
}

function sleepLabel() {
  if (state.sleepMode === 'end') return '本曲结束后停止';
  if (state.sleepMode === 'countdown' && state.sleepUntil) return '睡眠定时 ' + fmtSleep(state.sleepUntil - Date.now());
  return '';
}
function speedLabel() {
  const n = state.speed;
  return (Number.isInteger(n) ? n.toFixed(1) : String(n)) + 'x';
}
function presetLabel() {
  return (PRESETS.find(p => p.id === state.preset) || PRESETS[0]).label;
}

function renderSettings() {
  const theme = document.body.dataset.theme === 'sretia' ? 'sretia' : 'orbit';
  const syncText = state.lastSync ? new Date(state.lastSync).toLocaleString('zh-CN', { hour12: false }) : '尚未同步';
  $('#viewSettings').innerHTML =
    '<div class="settings-page"><h1>设置</h1><div class="settings-grid">' +
    '<article class="settings-card glass"><h2>主题皮肤</h2><div class="skin-grid">' +
      '<button type="button" class="skin-card' + (theme === 'orbit' ? ' selected' : '') + '" data-theme-set="orbit">' +
        (theme === 'orbit' ? '<span class="skin-check">' + icon('check') + '</span>' : '') +
        '<img src="./assets/theme-preview-default.png" alt=""><b>常态 · 星音蓝白</b><small>Concept U 星轨电台标</small></button>' +
      '<button type="button" class="skin-card' + (theme === 'sretia' ? ' selected' : '') + '" data-theme-set="sretia">' +
        (theme === 'sretia' ? '<span class="skin-check">' + icon('check') + '</span>' : '') +
        '<img src="./assets/theme-preview-sletia.png" alt=""><b>斯蕾缇娅主题</b><small>紫罗兰星云 · 绯红高光</small></button>' +
    '</div>' +
    (theme === 'orbit' ? '<div class="appear-row" style="margin-top:12px">' +
      [['auto', '自动'], ['light', '浅色'], ['dark', '深色']].map(([id, label]) =>
        '<button type="button" class="appear-pill' + (state.appear === id ? ' active' : ' glass') + '" data-appear="' + id + '">' + label + '</button>'
      ).join('') + '</div>' : '') +
    '<button type="button" class="upcoming" id="upcomingSkin"><span class="mark">✦</span><span><b>更多艾耶尔角色主题 · 敬请期待</b><small class="helper">已上线：星音常态 · 斯蕾缇娅</small></span></button>' +
    '</article>' +
    '<article class="settings-card glass"><h2>数据备份与互通</h2>' +
      '<div class="info-row"><span>当前存档</span><b>收藏 ' + state.personal.favorites.length + ' 首 · 歌单 ' + state.personal.playlists.length + ' 个 · 最近 ' + state.personal.history.length + ' 条</b></div>' +
      '<div class="backup-row"><button type="button" class="glass-btn glass" id="settingsExport">' + icon('upload') + ' 导出 JSON</button>' +
      '<label class="glass-btn glass">' + icon('download') + ' 导入 JSON<input id="settingsImport" type="file" accept=".json,application/json" hidden></label></div>' +
      '<p class="helper">支持导出标准 UTF-8 备份及导入网页版收藏/歌单 JSON，导入将自动去重合并。</p></article>' +
    '<article class="settings-card glass"><h2>曲库同步</h2>' +
      '<div class="info-row"><span>线上曲库曲目</span><b>' + state.tracks.length + ' 首</b></div>' +
      '<div class="info-row"><span>最近同步时间</span><b>' + esc(syncText) + '</b></div>' +
      '<button type="button" class="text-btn" id="settingsSync">' + icon('refresh') + ' 立即同步 tracks.json</button>' +
      (state.personal.history.length ? '<button type="button" class="text-btn" id="clearHistory">清空最近播放记录（' + state.personal.history.length + ' 条）</button>' : '') +
    '</article>' +
    '<article class="settings-card glass"><h2>播放与歌词</h2>' +
      '<button type="button" class="text-btn" id="settingsSleep"><span>睡眠定时关闭</span><b style="float:right;color:var(--ink2)">' + (sleepLabel() || '未开启') + '</b></button>' +
      '<p class="helper" style="padding:0 8px">歌词字号</p><div class="size-row" style="padding:0 8px">' +
        LYRIC_SIZES.map(s => '<button type="button" class="size-pill' + (state.lyricSize === s.id ? ' active' : ' glass') + '" data-lyric-size="' + s.id + '">' + s.label + '</button>').join('') +
      '</div>' +
      '<div class="info-row"><span>播放倍速</span><b>' + speedLabel() + '</b></div>' +
      '<div class="info-row"><span>音效预设</span><b>' + presetLabel() + '</b></div>' +
      '<p class="helper">倍速与音效可在全屏播放页底部「倍速与音效」中调整。</p></article>' +
    '<article class="settings-card glass"><h2>星音发布台</h2>' +
      '<a class="studio-link" href="./studio/"><span>前往星音 Studio 发布新歌</span><small>./studio/</small></a></article>' +
    '<article class="settings-card glass"><h2>关于星音电台</h2>' +
      '<div class="info-row"><span>网页版本</span><b>2.2.0-web</b></div>' +
      '<div class="info-row"><span>数据来源</span><b>同源直连</b></div>' +
      '<div class="info-row"><span>播放引擎</span><b>HTML Audio + Web Audio</b></div></article>' +
    '</div></div>';
}

function render() {
  const y = window.scrollY;
  renderHome();
  renderLibrary();
  renderSettings();
  updatePlayerUi();
  window.scrollTo(0, y);
}

function showView(name) {
  const allowed = ['home', 'library', 'settings'];
  if (!allowed.includes(name)) name = 'home';
  if (state.view) state.scrolls[state.view] = window.scrollY;
  state.view = name;
  document.body.dataset.view = name;
  $$('.view').forEach(v => { v.hidden = v.dataset.view !== name; });
  $$('.tabbar [data-view]').forEach(b => {
    const on = b.dataset.view === name;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  window.scrollTo(0, state.scrolls[name] || 0);
}

function queueFrom(kind, track) {
  if (kind === 'library') return libraryTracks();
  if (kind === 'fav') return state.personal.favorites.map(trackById).filter(Boolean);
  if (kind === 'recent') return historyTracks();
  if (kind && kind.startsWith('playlist:')) return playlistTracks(kind.slice(9));
  if (kind === 'queue') return state.queue;
  return state.tracks;
}

async function playTrack(id, queueKind) {
  const track = trackById(id);
  if (!track) return;
  const queue = queueFrom(queueKind, track);
  state.queue = queue.length ? queue : [track];
  state.index = Math.max(0, state.queue.findIndex(t => t.track_id === id));
  await loadCurrent(true);
}

function ensureAudioGraph() {
  if (audioCtx) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audioCtx = new Ctx();
  mediaSource = audioCtx.createMediaElementSource(audio);
  eqFilters = EQ_FREQS.map((freq, i) => {
    const f = audioCtx.createBiquadFilter();
    f.type = i === 0 ? 'lowshelf' : i === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
    f.frequency.value = freq;
    f.Q.value = 1;
    f.gain.value = 0;
    return f;
  });
  mediaSource.connect(eqFilters[0]);
  eqFilters.forEach((f, i) => { if (eqFilters[i + 1]) f.connect(eqFilters[i + 1]); });
  eqFilters[eqFilters.length - 1].connect(audioCtx.destination);
  applyPreset();
}

function applyPreset() {
  const preset = PRESETS.find(p => p.id === state.preset) || PRESETS[0];
  eqFilters.forEach((f, i) => { f.gain.value = preset.gains[i] || 0; });
}

async function loadCurrent(autoplay) {
  const t = current();
  if (!t) return;
  const seq = ++playRequestSeq;
  const nextSrc = audioOf(t);
  const sameTrack = isSameLoadedTrack(t);
  if (autoplay) playbackWanted = true;
  if (!sameTrack) {
    audio.src = nextSrc;
    loadedTrackId = t.track_id;
    audio.addEventListener('loadedmetadata', () => {
      if (seq !== playRequestSeq) return;
      if (Number.isFinite(audio.duration)) state.durations[t.track_id] = audio.duration;
    }, { once: true });
  } else if (!loadedTrackId) {
    loadedTrackId = t.track_id;
  }
  audio.playbackRate = state.speed;
  if (autoplay && (audio.paused || !sameTrack)) {
    state.buffering = true;
  }
  renderLyrics(t);
  updatePlayerUi();
  persistPlayer();
  rememberHistory(t);
  renderHome();
  if (state.view === 'library') renderLibrary();
  updateMediaSession(t);
  if (!autoplay) return;
  if (sameTrack && !audio.paused && !audio.ended) {
    if (audio.readyState >= 3) clearBuffering(seq);
    return;
  }
  await requestPlay(seq);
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
  if (audio.paused) {
    const seq = ++playRequestSeq;
    state.buffering = true;
    updatePlayerUi();
    requestPlay(seq);
  } else {
    playRequestSeq++;
    playbackWanted = false;
    state.buffering = false;
    audio.pause();
  }
}

function step(dir) {
  if (!state.queue.length) return;
  if (state.shuffle) state.index = Math.floor(Math.random() * state.queue.length);
  else state.index = (state.index + dir + state.queue.length) % state.queue.length;
  loadCurrent(true);
}

function cycleLoop() {
  state.loop = state.loop === 'off' ? 'all' : state.loop === 'all' ? 'one' : 'off';
  toast(state.loop === 'all' ? '列表循环' : state.loop === 'one' ? '单曲循环' : '循环关闭');
  persistPlayer();
  updatePlayerUi();
}

function setSpeed(speed) {
  state.speed = SPEEDS.includes(speed) ? speed : 1;
  audio.playbackRate = state.speed;
  persistPlayer();
  updatePlayerUi();
  renderSettings();
}

function setPreset(id) {
  state.preset = PRESETS.some(p => p.id === id) ? id : 'standard';
  applyPreset();
  persistPlayer();
  updatePlayerUi();
  renderSettings();
}

function clearSleep() {
  clearTimeout(state.sleepTimer);
  state.sleepMode = 'off';
  state.sleepUntil = 0;
  state.sleepTrack = '';
}

function setSleep(option) {
  clearSleep();
  if (option === 'off') {
    toast('已关闭睡眠定时');
  } else if (option === 'end') {
    state.sleepMode = 'end';
    state.sleepTrack = current()?.track_id || '';
    toast('将在本曲结束后停止');
  } else {
    const minutes = Number(option);
    state.sleepMode = 'countdown';
    state.sleepUntil = Date.now() + minutes * 60000;
    state.sleepTimer = setTimeout(() => {
      audio.pause();
      clearSleep();
      updatePlayerUi();
      renderSettings();
      toast('睡眠定时已结束');
    }, minutes * 60000);
    toast('将在 ' + minutes + ' 分钟后暂停');
  }
  closeSheets();
  updatePlayerUi();
  renderSettings();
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
    box.innerHTML = '<div class="empty" style="color:rgba(255,255,255,.75)">这首歌暂无同步歌词</div>';
    return;
  }
  box.innerHTML = state.lyrics.map((line, i) =>
    '<button type="button" class="lyric-line" data-lyric="' + i + '"><span class="orig">' + esc(line.text || '♪') + '</span>' +
    (line.trText ? '<span class="tr">' + esc(line.trText) + '</span>' : '') + '</button>'
  ).join('');
}

function updateLyrics() {
  if (!state.lyrics.length) return;
  const t = audio.currentTime + 0.25;
  let idx = 0;
  for (let i = 0; i < state.lyrics.length; i++) if (state.lyrics[i].time <= t) idx = i;
  if (idx === state.lyricIndex) return;
  state.lyricIndex = idx;
  $$('.lyric-line').forEach((el, i) => el.classList.toggle('active', i === idx));
  if (Date.now() < state.lyricHoldUntil) return;
  const active = $('.lyric-line.active');
  if (active) {
    const pane = $('#lyricsScroll');
    pane.scrollTo({ top: Math.max(0, active.offsetTop - pane.clientHeight / 2 + active.clientHeight / 2), behavior: 'smooth' });
  }
}

function setPlayIcon(el, playing, size) {
  if (!el) return;
  el.innerHTML = playing ? icon('pause') : icon('play');
  el.style.fontSize = size;
  el.setAttribute('aria-label', playing ? '暂停' : '播放');
}

function updatePlayerUi() {
  const t = current();
  const playing = !!(t && !audio.paused);
  const mini = $('#playerBar');
  mini.hidden = !t;
  document.body.dataset.mini = t ? 'on' : 'off';
  $('#barTitle').textContent = t ? t.title : '等待播放';
  $('#barArtist').textContent = t ? t.artist : '从曲库选择一首歌曲';
  $('#barCover').src = t ? coverOf(t) : './icon-192.png';
  $('#fullTitle').textContent = t ? t.title : '等待播放';
  $('#fullMeta').textContent = t ? subtitleOf(t) : '星音电台';
  $('#fullCover').src = t ? coverOf(t) : './icon-192.png';
  $('#vinylCover').src = t ? coverOf(t) : './icon-192.png';
  $('#fullBg').style.backgroundImage = t ? 'url("' + coverOf(t) + '")' : '';
  setPlayIcon($('#playBtn'), playing, '30px');
  setPlayIcon($('#fullPlay'), playing, '42px');
  $('#nextBtn').innerHTML = icon('next');
  $('#nextBtn').style.fontSize = '28px';
  $('#miniBuffer').hidden = !state.buffering;
  const vinylLive = !!(playing && state.vinyl && (!state.showLyrics || matchMedia('(min-width:960px)').matches));
  $('#vinylDisc .vinyl-disc')?.classList.toggle('is-playing', vinylLive);
  $('#tonearm').classList.toggle('dropped', vinylLive);
  const dur = audio.duration || durationOf(t || {}) || 0;
  const cur = audio.currentTime || 0;
  const ratio = dur ? cur / dur : 0;
  if (!state.seeking) $('#fullSeekFill').style.width = (ratio * 100) + '%';
  $('#fullTime').textContent = fmt(cur);
  $('#fullDur').textContent = dur ? fmt(dur) : '--:--';
  $('#miniFill').style.width = (ratio * 100) + '%';
  $('#fullQueueBtn').textContent = '播放队列 · ' + state.queue.length + ' 首';
  $('#fullShuffle').classList.toggle('active', state.shuffle);
  $('#fullShuffle').innerHTML = icon('shuffle');
  $('#fullPrev').innerHTML = icon('prev');
  $('#fullNext').innerHTML = icon('next');
  $('#fullLoop').innerHTML = icon(state.loop === 'one' ? 'repeat1' : 'repeat');
  $('#fullLoop').classList.toggle('active', state.loop !== 'off');
  $('#closePlayer').innerHTML = icon('down');
  $('#lyricsToggle').innerHTML = icon('lyricsLg');
  $('#lyricsToggle').classList.toggle('active', state.showLyrics);
  $('#fullAddPlaylist').innerHTML = icon('playlistAdd');
  const liked = t && state.personal.favorites.includes(t.track_id);
  $('#fullFav').innerHTML = icon(liked ? 'heart' : 'heartO');
  $('#fullFav').style.color = liked ? 'var(--np-heart)' : '#fff';
  const sleep = sleepLabel();
  $('#sleepBtn').innerHTML = icon('bedtime') + (sleep || '睡眠定时');
  $('#sleepBtn').classList.toggle('active', !!sleep);
  $('#speedBtn').innerHTML = icon('speed') + '倍速与音效 · ' + speedLabel() + (state.preset !== 'standard' ? ' · ' + presetLabel() : '');
  $('#lyricSizeCycle').textContent = (LYRIC_SIZES.find(s => s.id === state.lyricSize) || LYRIC_SIZES[1]).label;
  updateLyrics();
}

function updateMediaSession(t) {
  if (!('mediaSession' in navigator) || !t) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.artist,
    album: albumName(t) || t.artist,
    artwork: [{ src: coverOf(t), sizes: '512x512', type: t.cover?.mime || 'image/png' }],
  });
  navigator.mediaSession.setActionHandler('play', () => {
    const seq = ++playRequestSeq;
    state.buffering = true;
    updatePlayerUi();
    return requestPlay(seq);
  });
  navigator.mediaSession.setActionHandler('pause', () => {
    playRequestSeq++;
    playbackWanted = false;
    state.buffering = false;
    audio.pause();
  });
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
    preset: state.preset,
  }));
}

function restorePlayer() {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY) || 'null');
    if (!p) return;
    state.speed = SPEEDS.includes(p.speed) ? p.speed : 1;
    state.loop = p.loop || 'off';
    state.shuffle = !!p.shuffle;
    state.vinyl = !!p.vinyl;
    state.preset = PRESETS.some(x => x.id === p.preset) ? p.preset : 'standard';
    audio.playbackRate = state.speed;
    setArtMode(state.vinyl);
    const queue = (p.queue || []).map(trackById).filter(Boolean);
    if (!queue.length) return;
    state.queue = queue;
    state.index = Math.min(Math.max(0, p.index || 0), queue.length - 1);
    loadCurrent(false).then(() => { if (p.time) audio.currentTime = p.time; updatePlayerUi(); });
  } catch {}
}

function setArtMode(vinyl) {
  state.vinyl = vinyl;
  if (vinyl) state.showLyrics = false;
  applyVisualMode();
  persistPlayer();
}

function applyVisualMode() {
  const lyrics = state.showLyrics;
  const desktop = matchMedia('(min-width:960px)').matches;
  const hideArt = lyrics && !desktop;
  $('#fullPlayer').classList.toggle('lyrics-open', lyrics);
  $('#lyricsPane').hidden = !lyrics;
  $('#artStage').hidden = hideArt;
  $('#fullCover').hidden = hideArt || state.vinyl;
  $('#vinylDisc').hidden = hideArt || !state.vinyl;
  $('#showCover').classList.toggle('active', !lyrics && !state.vinyl);
  $('#showVinyl').classList.toggle('active', !lyrics && state.vinyl);
}

function applyLyricSize(id) {
  const size = LYRIC_SIZES.find(s => s.id === id) || LYRIC_SIZES[1];
  state.lyricSize = size.id;
  document.documentElement.style.setProperty('--lyric-scale', String(size.scale));
  localStorage.setItem(LYRIC_SIZE_KEY, size.id);
}

function applyAppearance(mode) {
  state.appear = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto';
  localStorage.setItem(APPEAR_KEY, state.appear);
  if (state.appear === 'auto') document.documentElement.removeAttribute('data-appearance');
  else document.documentElement.dataset.appearance = state.appear;
}

function applyTheme(theme) {
  const next = theme === 'sretia' ? 'sretia' : 'orbit';
  document.body.dataset.theme = next;
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  const dark = next === 'sretia' || state.appear === 'dark' || (state.appear === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', next === 'sretia' ? '#8A72D0' : (dark ? '#0A1A33' : '#EAF3FF'));
}

function openPlayer() {
  if (!current()) return;
  $('#fullPlayer').hidden = false;
  $('#npBackdrop').hidden = false;
  document.body.classList.add('np-open');
  applyVisualMode();
}
function closePlayer() {
  $('#fullPlayer').hidden = true;
  $('#npBackdrop').hidden = true;
  document.body.classList.remove('np-open');
}

function closeSheets() {
  ['queueDrawer', 'playlistSheet', 'sleepSheet', 'speedSheet', 'trackMenu'].forEach(id => { $('#' + id).hidden = true; });
}

function renderQueue() {
  $('#queueList').innerHTML = state.queue.map(t =>
    '<button type="button" class="track-row" data-play="' + esc(t.track_id) + '" data-queue="queue">' +
    '<img class="cover" src="' + esc(coverOf(t)) + '" alt="" style="width:42px;height:42px;border-radius:10px">' +
    '<span class="track-copy"><b>' + esc(t.title) + '</b><small>' + esc(t.artist) + '</small></span></button>'
  ).join('') || '<div class="empty">队列是空的</div>';
}

function openPlaylistPicker(trackId) {
  const t = trackById(trackId);
  if (!t) return;
  state.pickerTrack = trackId;
  $('#playlistSheetTrack').textContent = t.title;
  $('#playlistPickerList').innerHTML = state.personal.playlists.map(p => {
    const songs = playlistTracks(p.id);
    const has = songs.some(s => s.track_id === trackId);
    return '<button type="button" class="sheet-option glass" data-pick-playlist="' + esc(p.id) + '"><span><b>' + esc(p.name) + '</b><small class="helper">' + songs.length + ' 首歌曲</small></span>' + (has ? icon('check') : '') + '</button>';
  }).join('') || '<div class="empty">还没有自定义歌单，点上方即可新建</div>';
  closeSheets();
  $('#playlistSheet').hidden = false;
}

function addToPlaylist(pid, trackId) {
  if (state.personal.items.some(i => i.playlist_id === pid && i.track_id === trackId)) {
    toast('已在该歌单中');
    return;
  }
  const order = Math.max(-1, ...state.personal.items.filter(i => i.playlist_id === pid).map(i => i.sort_order)) + 1;
  state.personal.items.push({ playlist_id: pid, track_id: trackId, sort_order: order });
  savePersonal();
  render();
  toast('已加入歌单');
}

function addToQueue(trackId) {
  const t = trackById(trackId);
  if (!t) return;
  if (!state.queue.length) { playTrack(trackId, 'all'); return; }
  if (!state.queue.some(x => x.track_id === trackId)) state.queue.push(t);
  persistPlayer();
  updatePlayerUi();
  toast('已加入播放队列');
}

function openModal(cfg) {
  state.modal = cfg;
  $('#modalTitle').textContent = cfg.title;
  $('#modalText').hidden = !cfg.text;
  $('#modalText').textContent = cfg.text || '';
  $('#modalInput').hidden = !!cfg.hideInput;
  $('#modalInput').value = cfg.value || '';
  $('#modalConfirm').textContent = cfg.confirm || '保存';
  $('#modalBackdrop').hidden = false;
  if (!cfg.hideInput) setTimeout(() => $('#modalInput').focus(), 20);
}
function closeModal() {
  state.modal = null;
  $('#modalBackdrop').hidden = true;
}

function exportPersonal() {
  const payload = JSON.stringify({ format: 'ayer-radio-personal-v1', personal: state.personal }, null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  a.download = 'ayer-radio-personal.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function normalizeImported(data) {
  if (data?.format === 'ayer-radio-personal-v1' && data.personal?.version === 1) return data.personal;
  if (data?.schema_version === 1 && Array.isArray(data.favorites)) {
    const playlists = [];
    const items = [];
    (data.playlists || []).forEach(p => {
      playlists.push({ id: p.id, name: p.name, description: '', created_at: new Date(p.createdAt || Date.now()).toISOString() });
      (p.trackIds || []).forEach((tid, i) => items.push({ playlist_id: p.id, track_id: tid, sort_order: i }));
    });
    return {
      version: 1,
      name: '星音旅人',
      favorites: data.favorites,
      history: (data.recent_plays || []).map(id => ({ track_id: id, played_at: new Date().toISOString(), play_count: 1 })),
      playlists,
      items,
    };
  }
  throw new Error('备份格式无效');
}

async function importPersonal(file) {
  const data = JSON.parse(await file.text());
  const p = normalizeImported(data);
  const fav = [...new Set([...(p.favorites || []), ...state.personal.favorites])];
  const historyMap = new Map();
  [...(p.history || []), ...state.personal.history].forEach(h => { if (h?.track_id && !historyMap.has(h.track_id)) historyMap.set(h.track_id, h); });
  const playlists = [...state.personal.playlists];
  (p.playlists || []).forEach(pl => { if (!playlists.some(x => x.id === pl.id)) playlists.push(pl); });
  const items = [...state.personal.items];
  (p.items || []).forEach(it => {
    if (!items.some(x => x.playlist_id === it.playlist_id && x.track_id === it.track_id)) items.push(it);
  });
  state.personal = {
    version: 1,
    name: typeof p.name === 'string' ? p.name : state.personal.name,
    favorites: fav,
    history: [...historyMap.values()].slice(0, 100),
    playlists,
    items,
  };
  savePersonal();
  render();
  toast('个人数据已导入');
}

function toggleFavorite(id) {
  const i = state.personal.favorites.indexOf(id);
  if (i >= 0) state.personal.favorites.splice(i, 1); else state.personal.favorites.unshift(id);
  savePersonal();
  render();
}

function openTrackMenu(btn) {
  const id = btn.dataset.more;
  const playlistId = btn.dataset.playlist || '';
  state.menuTrack = id;
  state.menuPlaylist = playlistId;
  const menu = $('#trackMenu');
  menu.innerHTML =
    '<button type="button" data-menu="playlist">加入歌单</button>' +
    '<button type="button" data-menu="queue">加入播放队列</button>' +
    (playlistId ? '<button type="button" data-menu="remove">从当前歌单移除</button>' : '');
  const r = btn.getBoundingClientRect();
  menu.hidden = false;
  const top = Math.min(window.innerHeight - menu.offsetHeight - 12, r.bottom + 4);
  const left = Math.min(window.innerWidth - menu.offsetWidth - 12, Math.max(12, r.right - menu.offsetWidth));
  menu.style.top = top + 'px';
  menu.style.left = left + 'px';
}

function fillSleepSheet() {
  $('#sleepSheetStatus').textContent = sleepLabel() || '选择定时时长，到点后将平滑暂停播放';
  $('#sleepOptions').innerHTML = SLEEP_OPTIONS.map(o =>
    '<button type="button" class="sheet-option glass" data-sleep="' + o.id + '"><span>' + o.label + '</span></button>'
  ).join('');
}
function fillSpeedSheet() {
  $('#speedPills').innerHTML = SPEEDS.map(s =>
    '<button type="button" class="size-pill' + (state.speed === s ? ' active' : ' glass') + '" data-speed="' + s + '">' + (Number.isInteger(s) ? s.toFixed(1) : s) + 'x</button>'
  ).join('');
  $('#presetOptions').innerHTML = PRESETS.map(p =>
    '<button type="button" class="sheet-option glass" data-preset="' + p.id + '"><span><b>' + p.label + '</b><small class="helper">' + p.desc + '</small></span>' + (state.preset === p.id ? icon('check') : '') + '</button>'
  ).join('');
}

function bindSeek(hit) {
  const ratioFrom = e => {
    const r = hit.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  hit.addEventListener('pointerdown', e => {
    state.seeking = true;
    hit.classList.add('dragging');
    hit.setPointerCapture(e.pointerId);
    const ratio = ratioFrom(e);
    $('#fullSeekFill').style.width = (ratio * 100) + '%';
    seekRatio(ratio);
  });
  hit.addEventListener('pointermove', e => {
    if (!state.seeking) return;
    const ratio = ratioFrom(e);
    $('#fullSeekFill').style.width = (ratio * 100) + '%';
    seekRatio(ratio);
  });
  const end = () => { state.seeking = false; hit.classList.remove('dragging'); };
  hit.addEventListener('pointerup', end);
  hit.addEventListener('pointercancel', end);
}

function bindSwipeClose() {
  let startY = 0, dragging = false;
  const start = e => { startY = e.clientY; dragging = true; };
  const move = e => {
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (dy > 0) $('#fullPlayer').style.transform = 'translateY(' + dy + 'px)';
  };
  const end = e => {
    if (!dragging) return;
    dragging = false;
    const dy = (e.clientY || startY) - startY;
    $('#fullPlayer').style.transform = '';
    if (dy > 90) closePlayer();
  };
  ['npHandle', 'npStage'].forEach(id => {
    const el = $('#' + id) || $('.np-top');
    el.addEventListener('pointerdown', start);
  });
  $('.np-top').addEventListener('pointerdown', start);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
}

function bind() {
  paintIcons();
  $('#playBtn').innerHTML = icon('play');
  $('#nextBtn').innerHTML = icon('next');
  $('#closeQueue').innerHTML = icon('close');
  $('#closePlaylistSheet').innerHTML = icon('close');
  $('#closeSleepSheet').innerHTML = icon('close');
  $('#closeSpeedSheet').innerHTML = icon('close');

  document.addEventListener('click', async e => {
    if (!e.target.closest('#trackMenu') && !e.target.closest('[data-more]')) $('#trackMenu').hidden = true;
    const viewBtn = e.target.closest('.tabbar [data-view]');
    if (viewBtn) { showView(viewBtn.dataset.view); return; }
    const themeBtn = e.target.closest('[data-theme-set]');
    if (themeBtn) { applyTheme(themeBtn.dataset.themeSet); renderSettings(); return; }
    const appearBtn = e.target.closest('[data-appear]');
    if (appearBtn) { applyAppearance(appearBtn.dataset.appear); applyTheme(document.body.dataset.theme); renderSettings(); return; }
    const filterBtn = e.target.closest('[data-filter]');
    if (filterBtn) { state.libFilter = filterBtn.dataset.filter; if (state.libFilter !== 'playlists') state.playlistId = ''; renderLibrary(); return; }
    const sortBtn = e.target.closest('[data-sort]');
    if (sortBtn) { state.sort = sortBtn.dataset.sort; renderLibrary(); return; }
    if (e.target.closest('#shuffleAll')) {
      const shuffled = [...state.tracks].sort(() => Math.random() - 0.5);
      if (shuffled[0]) { state.queue = shuffled; state.index = 0; await loadCurrent(true); }
      return;
    }
    if (e.target.closest('#libraryRefresh') || e.target.closest('#settingsSync') || e.target.id === 'syncBtn') { syncCatalog(true); return; }
    if (e.target.closest('#clearSearch')) { state.query = ''; renderLibrary(); return; }
    if (e.target.closest('#upcomingSkin')) { toast('更多艾耶尔角色主题正在筹备中，后续版本将通过皮肤扩展槽位陆续上线，敬请期待～'); return; }
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) { e.preventDefault(); toggleFavorite(favBtn.dataset.fav); return; }
    const moreBtn = e.target.closest('[data-more]');
    if (moreBtn) { e.preventDefault(); e.stopPropagation(); openTrackMenu(moreBtn); return; }
    const menuAct = e.target.closest('[data-menu]');
    if (menuAct) {
      const id = state.menuTrack;
      $('#trackMenu').hidden = true;
      if (menuAct.dataset.menu === 'playlist') openPlaylistPicker(id);
      if (menuAct.dataset.menu === 'queue') addToQueue(id);
      if (menuAct.dataset.menu === 'remove' && state.menuPlaylist) {
        state.personal.items = state.personal.items.filter(i => !(i.playlist_id === state.menuPlaylist && i.track_id === id));
        savePersonal(); render(); toast('已从歌单移除');
      }
      return;
    }
    const playBtn = e.target.closest('[data-play]');
    if (playBtn && !e.target.closest('[data-fav],[data-more]')) {
      await playTrack(playBtn.dataset.play, playBtn.dataset.queue || 'all');
      return;
    }
    const lyric = e.target.closest('[data-lyric]');
    if (lyric) {
      audio.currentTime = state.lyrics[+lyric.dataset.lyric].time;
      const seq = playRequestSeq;
      requestPlay(seq);
      return;
    }
    if (e.target.closest('#createPlaylist')) {
      openModal({ title: '新建自定义歌单', confirm: '创建', onConfirm: name => {
        if (!name.trim()) return;
        state.personal.playlists.push({ id: crypto.randomUUID(), name: name.trim().slice(0, 80), description: '', created_at: new Date().toISOString() });
        savePersonal(); renderLibrary(); renderSettings();
      }});
      return;
    }
    const openPl = e.target.closest('[data-open-playlist]');
    if (openPl && !e.target.closest('button')) { state.playlistId = openPl.dataset.openPlaylist; renderLibrary(); return; }
    const playPl = e.target.closest('[data-play-playlist]');
    if (playPl) {
      const songs = playlistTracks(playPl.dataset.playPlaylist);
      if (songs[0]) playTrack(songs[0].track_id, 'playlist:' + playPl.dataset.playPlaylist);
      return;
    }
    const rename = e.target.closest('[data-rename-playlist]');
    if (rename) {
      const p = state.personal.playlists.find(x => x.id === rename.dataset.renamePlaylist);
      openModal({ title: '重命名歌单', value: p?.name || '', confirm: '保存', onConfirm: name => {
        if (p && name.trim()) { p.name = name.trim().slice(0, 80); savePersonal(); renderLibrary(); }
      }});
      return;
    }
    const del = e.target.closest('[data-delete-playlist]');
    if (del) {
      const p = state.personal.playlists.find(x => x.id === del.dataset.deletePlaylist);
      openModal({ title: '删除歌单', text: '确认删除「' + (p?.name || '') + '」吗？歌单内的歌曲本身不会被删除。', hideInput: true, confirm: '删除', onConfirm: () => {
        if (!p) return;
        state.personal.playlists = state.personal.playlists.filter(x => x.id !== p.id);
        state.personal.items = state.personal.items.filter(i => i.playlist_id !== p.id);
        if (state.playlistId === p.id) state.playlistId = '';
        savePersonal(); render();
      }});
      return;
    }
    if (e.target.id === 'playlistBack') { state.playlistId = ''; renderLibrary(); return; }
    if (e.target.closest('#createAndAddPlaylist')) {
      openModal({ title: '新建歌单', confirm: '创建并加入', onConfirm: name => {
        if (!name.trim()) return;
        const id = crypto.randomUUID();
        state.personal.playlists.push({ id, name: name.trim().slice(0, 80), description: '', created_at: new Date().toISOString() });
        addToPlaylist(id, state.pickerTrack);
        $('#playlistSheet').hidden = true;
      }});
      return;
    }
    const pick = e.target.closest('[data-pick-playlist]');
    if (pick) { addToPlaylist(pick.dataset.pickPlaylist, state.pickerTrack); $('#playlistSheet').hidden = true; return; }
    const sizeBtn = e.target.closest('[data-lyric-size]');
    if (sizeBtn) { applyLyricSize(sizeBtn.dataset.lyricSize); renderSettings(); updatePlayerUi(); return; }
    if (e.target.closest('#settingsSleep') || e.target.id === 'sleepBtn') { fillSleepSheet(); closeSheets(); $('#sleepSheet').hidden = false; return; }
    const sleepOpt = e.target.closest('[data-sleep]');
    if (sleepOpt) { setSleep(sleepOpt.dataset.sleep); return; }
    if (e.target.id === 'speedBtn') { fillSpeedSheet(); closeSheets(); $('#speedSheet').hidden = false; return; }
    const speedOpt = e.target.closest('[data-speed]');
    if (speedOpt) { setSpeed(Number(speedOpt.dataset.speed)); fillSpeedSheet(); return; }
    const presetOpt = e.target.closest('[data-preset]');
    if (presetOpt) { setPreset(presetOpt.dataset.preset); fillSpeedSheet(); return; }
    if (e.target.id === 'clearHistory') {
      state.personal.history = [];
      savePersonal(); render(); toast('已清空最近播放');
      return;
    }
    if (e.target.id === 'settingsExport') exportPersonal();
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'searchInput') {
      state.query = e.target.value;
      const pos = e.target.selectionStart;
      renderLibrary();
      const input = $('#searchInput');
      if (input) { input.focus(); input.setSelectionRange(pos, pos); }
    }
  });

  $('#playBtn').addEventListener('click', e => { e.stopPropagation(); togglePlay(); });
  $('#fullPlay').addEventListener('click', togglePlay);
  $('#nextBtn').addEventListener('click', e => { e.stopPropagation(); step(1); });
  $('#fullPrev').addEventListener('click', () => step(-1));
  $('#fullNext').addEventListener('click', () => step(1));
  $('#fullLoop').addEventListener('click', cycleLoop);
  $('#fullShuffle').addEventListener('click', () => { state.shuffle = !state.shuffle; toast(state.shuffle ? '随机播放' : '顺序播放'); persistPlayer(); updatePlayerUi(); });
  $('#openPlayer').addEventListener('click', openPlayer);
  $('#playerBar').addEventListener('click', e => {
    if (e.target.closest('#playBtn,#nextBtn')) return;
    openPlayer();
  });
  $('#closePlayer').addEventListener('click', closePlayer);
  $('#npBackdrop').addEventListener('click', closePlayer);
  $('#showCover').addEventListener('click', () => { state.showLyrics = false; setArtMode(false); });
  $('#showVinyl').addEventListener('click', () => { state.showLyrics = false; setArtMode(true); });
  $('#lyricsToggle').addEventListener('click', () => { state.showLyrics = !state.showLyrics; applyVisualMode(); updatePlayerUi(); });
  $('#lyricSizeCycle').addEventListener('click', () => {
    const i = LYRIC_SIZES.findIndex(s => s.id === state.lyricSize);
    applyLyricSize(LYRIC_SIZES[(i + 1) % LYRIC_SIZES.length].id);
    updatePlayerUi();
    renderSettings();
  });
  $('#fullFav').addEventListener('click', () => { if (current()) toggleFavorite(current().track_id); });
  $('#fullAddPlaylist').addEventListener('click', () => { if (current()) openPlaylistPicker(current().track_id); });
  $('#fullQueueBtn').addEventListener('click', () => { renderQueue(); closeSheets(); $('#queueDrawer').hidden = false; });
  $('#closeQueue').addEventListener('click', () => { $('#queueDrawer').hidden = true; });
  $('#closePlaylistSheet').addEventListener('click', () => { $('#playlistSheet').hidden = true; });
  $('#closeSleepSheet').addEventListener('click', () => { $('#sleepSheet').hidden = true; });
  $('#closeSpeedSheet').addEventListener('click', () => { $('#speedSheet').hidden = true; });
  $('#modalCancel').addEventListener('click', closeModal);
  $('#modalConfirm').addEventListener('click', () => {
    const cfg = state.modal;
    const value = $('#modalInput').value;
    closeModal();
    cfg?.onConfirm?.(value);
  });
  $('#modalBackdrop').addEventListener('click', e => { if (e.target.id === 'modalBackdrop') closeModal(); });
  $('#lyricsScroll').addEventListener('scroll', () => { state.lyricHoldUntil = Date.now() + 3000; }, { passive: true });

  document.addEventListener('change', async e => {
    if (e.target.id === 'settingsImport') {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try { await importPersonal(file); } catch (err) { toast(err.message); }
    }
  });

  bindSeek($('#fullSeekHit'));
  bindSwipeClose();

  audio.addEventListener('play', updatePlayerUi);
  audio.addEventListener('pause', () => {
    if (!playbackWanted) state.buffering = false;
    updatePlayerUi();
  });
  audio.addEventListener('waiting', () => { state.buffering = true; updatePlayerUi(); });
  audio.addEventListener('playing', () => { clearBuffering(); });
  audio.addEventListener('canplay', () => { clearBuffering(); });
  audio.addEventListener('timeupdate', () => { updatePlayerUi(); persistPlayer(); });
  audio.addEventListener('loadedmetadata', updatePlayerUi);
  audio.addEventListener('error', () => {
    if (!audio.getAttribute('src') && !audio.src) return;
    playbackWanted = false;
    clearBuffering();
    toastPlayFailure(playRequestSeq);
  });
  audio.addEventListener('ended', () => {
    playbackWanted = false;
    state.buffering = false;
    if (state.sleepMode === 'end') { audio.pause(); clearSleep(); updatePlayerUi(); renderSettings(); toast('睡眠定时已结束'); return; }
    if (state.loop === 'one') {
      audio.currentTime = 0;
      requestPlay(playRequestSeq);
    }
    else if (state.loop === 'all' || state.index < state.queue.length - 1) step(1);
    else updatePlayerUi();
  });

  matchMedia('(min-width:960px)').addEventListener('change', () => { applyVisualMode(); updatePlayerUi(); });
  document.addEventListener('keydown', e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    if (e.code === 'ArrowRight') audio.currentTime += 5;
    if (e.code === 'ArrowLeft') audio.currentTime -= 5;
    if (e.key === 'n') step(1);
    if (e.key === 'p') step(-1);
    if (e.key === 'l') openPlayer();
    if (e.key === 'Escape') { closePlayer(); closeSheets(); closeModal(); }
  });
}

async function boot() {
  applyAppearance(localStorage.getItem(APPEAR_KEY) || 'auto');
  applyTheme(localStorage.getItem(THEME_KEY) || 'orbit');
  applyLyricSize(localStorage.getItem(LYRIC_SIZE_KEY) || 'standard');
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
