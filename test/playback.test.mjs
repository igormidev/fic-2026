import test from 'node:test';
import assert from 'node:assert/strict';
import { Playback } from '../playback.js';

function setup() {
  const media = {
    paused: true,
    muted: false,
    currentTime: 0,
    attempts: [],
    play() {
      this.attempts.push(this.src);
      if (this.rejection) return Promise.reject(new DOMException('denied', this.rejection));
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
    load() {
      this.error = null;
      this.currentTime = 0;
    },
  };
  const player = new Playback(media, () => {});
  return { media, player };
}

test('requests the unmuted MP3 immediately, without waiting for metadata or a click', async () => {
  const { media, player } = setup();
  player.select('0pt.mp3');
  assert.deepEqual(media.attempts, ['0pt.mp3']);
  assert.equal(media.autoplay, true);
  assert.equal(media.muted, false);
  await Promise.resolve();
  assert.equal(player.state, 'playing');
  player.pause();
  assert.equal(media.autoplay, false);
  media.oncanplay();
  player.resume();
  assert.equal(media.attempts.length, 1);
  assert.equal(player.state, 'paused');
});

test('a blocked opening preserves the first word until playback is allowed', async () => {
  const { media, player } = setup();
  media.rejection = 'NotAllowedError';
  player.select('8ja.mp3');
  await Promise.resolve();
  assert.equal(player.state, 'blocked');
  assert.equal(media.currentTime, 0);
  assert.equal(media.muted, false);
  media.rejection = null;
  player.resume();
  await Promise.resolve();
  assert.equal(player.state, 'playing');
  media.ended = true;
  media.onended();
  player.resume();
  assert.equal(player.state, 'ended');
  assert.equal(media.attempts.length, 2);
});

test('switching voices ignores a pending rejection from the previous source', async () => {
  const { media, player } = setup();
  media.rejection = 'AbortError';
  player.select('4pt.mp3');
  media.rejection = null;
  player.select('4ja.mp3');
  await Promise.resolve();
  assert.equal(player.state, 'playing');
  assert.equal(media.src, '4ja.mp3');
  assert.equal(player.attempts, 0);
});

test('network failures retry from the right position and pause cancels retries', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { media, player } = setup();
  player.select('2pt.mp3');
  await Promise.resolve();
  media.currentTime = 37;
  media.error = { code: 2 };
  media.onerror();
  assert.equal(player.state, 'retrying');
  t.mock.timers.tick(1500);
  await Promise.resolve();
  assert.equal(media.attempts.length, 2);
  assert.equal(media.currentTime, 37);
  assert.equal(player.state, 'playing');
  media.error = { code: 2 };
  media.onerror();
  player.pause();
  t.mock.timers.tick(30000);
  assert.equal(media.attempts.length, 2);
});
