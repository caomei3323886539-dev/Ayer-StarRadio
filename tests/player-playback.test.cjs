const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('player.js', 'utf8');

function extractFn(name) {
  const start = script.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' missing');
  const next = script.indexOf('\nfunction ', start + 1);
  assert.ok(next > start, name + ' end');
  return script.slice(start, next);
}

test('playback race guards ignore AbortError and stale play requests', () => {
  assert.match(script, /let playRequestSeq = 0;/);
  assert.match(script, /const seq = \+\+playRequestSeq;/);
  assert.match(script, /function isPlayAbortError\(err\)/);
  assert.match(script, /function isSameLoadedTrack\(t\)/);
  assert.match(script, /audioCtx\?\.resume\?\.\(\)\?\.catch\?\.\(\(\) => \{\}\)/);
  assert.doesNotMatch(script, /await audioCtx\.resume\(\)/);
  assert.doesNotMatch(script, /无法播放：/);
  assert.match(script, /请再次点击播放按钮开始播放/);
  assert.match(script, /音频加载失败，请稍后重试/);
  assert.match(script, /state\.buffering = true/);

  const context = {};
  vm.runInNewContext(extractFn('isPlayAbortError') + '; result = isPlayAbortError;', context);
  const isPlayAbortError = context.result;
  assert.equal(isPlayAbortError({ name: 'AbortError', message: 'The play() request was interrupted by a new load request.' }), true);
  assert.equal(isPlayAbortError({ name: 'AbortError', message: 'The play() request was interrupted by a call to pause().' }), true);
  assert.equal(isPlayAbortError({ message: 'The operation was aborted.' }), true);
  assert.equal(isPlayAbortError({ name: 'NotAllowedError', message: 'play() failed because the user didn\'t interact with the document first.' }), false);
  assert.equal(isPlayAbortError({ name: 'NotSupportedError', message: 'Failed to load' }), false);
});

test('same-track taps compare resolved audio URLs before reassigning src', () => {
  assert.match(extractFn('activeAudioSrc'), /audio\.currentSrc \|\| audio\.src/);
  assert.match(extractFn('isSameLoadedTrack'), /activeAudioSrc\(\)/);
  assert.match(script, /if \(!sameTrack\) \{\s*audio\.src = nextSrc;/);
  assert.match(script, /if \(sameTrack && !audio\.paused && !audio\.ended\)/);
});
