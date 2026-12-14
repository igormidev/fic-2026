import test from 'node:test';
import assert from 'node:assert/strict';
import { profileIndex, readLink, shareLink } from '../links.js';

const team = [{ id: 'first' }, { id: 'second' }];
const code = 'example-test-code_with-dashes';

test('original team links and unknown profiles use the first member', () => {
  for (const hash of ['#' + code, '#' + code + '/missing', '#' + code + '/']) {
    const link = readLink(hash);
    assert.equal(link.code, code);
    assert.equal(profileIndex(team, link.profile), 0);
  }
});

test('all invitations have separate crawler URLs and keep the code out of the request', () => {
  for (let n = 1; n <= 9; n++) {
    const url = new URL(shareLink('https://example.org/year/p8.html?source=test#old', code, n));
    assert.equal(url.pathname + url.search, '/year/p' + n + '.html?inicio=' + n);
    const link = readLink(url.hash, url.search, url.pathname);
    assert.deepEqual(link, { code, profile: String(n) });
    assert.equal(readLink(url.hash, '', url.pathname).profile, String(n));
  }
});
test('inicio supports one-based numbers and identifiers while old fragments still work', () => {
  for (const value of ['2', 'second']) {
    assert.equal(profileIndex(team, readLink('#' + code, '?inicio=' + value).profile), 1);
  }
  for (const value of ['-1', '3', '0', 'constructor', '2xx']) {
    assert.equal(profileIndex(team, value), 0);
  }
  assert.equal(readLink('#' + code + '/second', '?inicio=1').profile, 'second');
  assert.throws(() => shareLink('https://example.com/', code, 0), RangeError);
});
test('a preview URL alone never supplies credentials', () => {
  assert.equal(readLink('', '?inicio=2', '/year/p2.html').code, '');
  assert.equal(readLink('#/second').code, '');
});
