import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {startStaticServer} from './range-static-server.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {tracks} = JSON.parse(await readFile('data/tracks.json', 'utf8'));
const newest = tracks.slice().sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
assert.ok(newest.length >= 2, 'need at least two tracks');
const first = newest[0];
const second = newest[1];

const server = await startStaticServer();
const root = server.root;
let browser;

function toastLooksLikeRace(text) {
  return /无法播放|interrupted by a new load request/i.test(text || '');
}

async function collectToasts(page) {
  await page.evaluate(() => {
    window.__starRadioToasts = [];
    const el = document.querySelector('#toast');
    const record = () => {
      const text = (el?.textContent || '').trim();
      if (text) window.__starRadioToasts.push(text);
    };
    new MutationObserver(record).observe(el, {childList: true, characterData: true, subtree: true, attributes: true});
  });
}

async function assertNoRaceToast(page) {
  const seen = await page.evaluate(() => window.__starRadioToasts || []);
  const current = await page.locator('#toast').textContent();
  const all = [...seen, current];
  assert.equal(all.some(toastLooksLikeRace), false, 'unexpected playback toast: ' + all.filter(Boolean).join(' | '));
}

try {
  browser = await chromium.launch({headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox']});
  const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, serviceWorkers: 'block'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  await page.route(url => /\.(mp3|wav)(\?|$)/i.test(url.pathname), async route => {
    await new Promise(resolve => setTimeout(resolve, 700));
    await route.continue();
  });

  await page.goto(root);
  await page.waitForFunction(n => document.querySelector('#syncLabel')?.textContent.includes(n + ' 首') && document.querySelectorAll('#viewHome .track-row').length === n, tracks.length);
  await collectToasts(page);

  const rowA = page.locator('#viewHome .track-row').filter({hasText: first.title}).first();
  const rowB = page.locator('#viewHome .track-row').filter({hasText: second.title}).first();
  await rowA.waitFor();
  await rowB.waitFor();

  await rowA.click();
  await rowB.click();

  await page.waitForFunction(({title, path}) => {
    const audio = document.querySelector('#audio');
    return document.querySelector('#barTitle')?.textContent === title
      && audio.currentSrc.endsWith(path)
      && audio.readyState >= 2
      && !audio.paused;
  }, {title: second.title, path: second.audio.path}, {timeout: 30000});
  await assertNoRaceToast(page);

  await rowB.click();
  await rowB.click();
  await page.waitForFunction(({title, path}) => {
    const audio = document.querySelector('#audio');
    return document.querySelector('#barTitle')?.textContent === title
      && audio.currentSrc.endsWith(path)
      && !audio.paused;
  }, {title: second.title, path: second.audio.path}, {timeout: 30000});
  await page.waitForTimeout(900);
  await assertNoRaceToast(page);

  assert.equal(await page.locator('#barTitle').textContent(), second.title);
  assert.deepEqual(errors, []);
  console.log('PLAYBACK RACE PASS: rapid track switch and same-track double tap');
  await context.close();
} finally {
  if (browser) await browser.close();
  await server.close();
}
