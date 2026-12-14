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

test('shared links retain the Pages path and keep credentials out of the request', () => {
  const url = new URL(shareLink('https://example.org/year/?source=test#old', code, 'second'));
  assert.equal(url.pathname + url.search, '/year/');
  const link = readLink(url.hash);
  assert.deepEqual(link, { code, profile: 'second' });
  assert.equal(profileIndex(team, link.profile), 1);
  assert.equal(profileIndex([...team].reverse(), link.profile), 0);
});

test('bare pages remain locked', () => {
  assert.equal(readLink('').code, '');
  assert.equal(readLink('#/second').code, '');
});
