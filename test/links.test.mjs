import test from 'node:test';
import assert from 'node:assert/strict';
import { profileIndex, readLink, shareLink } from '../links.js';

const team = [{ id: 'first' }, { id: 'second' }];

test('the public root, old bare fragments and unknown profiles open the first member', () => {
  for (const hash of ['', '#ignored', '#ignored/missing', '#ignored/']) {
    assert.equal(profileIndex(team, readLink(hash)), 0);
  }
});

test('all invitations have their own preview, without copying old fragments or parameters', () => {
  for (let n = 1; n <= 9; n++) {
    const link = shareLink('https://example.org/year/p8.html?source=test#old', n);
    assert.equal(link, 'https://example.org/year/p' + n + '.html?inicio=' + n);
    const url = new URL(link);
    for (const hash of ['', '#ignored']) {
      assert.equal(readLink(hash, url.search, url.pathname), String(n));
      assert.equal(readLink(hash, '', url.pathname), String(n));
    }
  }
});

test('inicio supports numbers and identifiers while old links still work', () => {
  for (const value of ['2', 'second']) {
    assert.equal(profileIndex(team, readLink('', '?inicio=' + value)), 1);
  }
  for (const value of ['-1', '3', '0', 'constructor', '2xx']) {
    assert.equal(profileIndex(team, value), 0);
  }
  assert.equal(readLink('#ignored/second', '?inicio=1'), 'second');
  assert.throws(() => shareLink('https://example.com/', 0), RangeError);
});
