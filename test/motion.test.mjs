import test from 'node:test';
import assert from 'node:assert/strict';
import { pose } from '../motion.js';

test('scrubbing reads the current speech sample without accumulating animation state', () => {
  const track = Uint8Array.from([0, 0, 0, 0, 5, 12, 22, 0, 2, 6, 66, 0]);
  const a = pose(0.01, track, true, 1);
  assert.equal(a.jaw, 100 / 1396);
  assert.equal(a.y, -a.jaw / 2);
  assert.ok(a.angle > 2.9 && a.angle <= 3);
  assert.ok(pose(0.02, track, true, 1).angle < 0);
  assert.deepEqual(pose(0.01, track, true, 1), a);
  assert.equal(pose(0.03, track, true, 1).jaw, 0);
});
test('a pause and silence close the mouth and reset the sway', () => {
  const track = Uint8Array.from([4, 12, 5, 0, 0, 0, 0, 0]);
  assert.deepEqual(pose(0, track, false, 0), pose(0.01, track, true, 0));
  assert.equal(pose(0, track, false, 0).jaw, 0);
  assert.equal(pose(0, track, false, 0).angle, 0);
});
test('reduced motion removes sway and preserves articulation', () => {
  const track = Uint8Array.from([4, 12, 5, 0]);
  const normal = pose(0, track, true, 0);
  const reduced = pose(0, track, true, 0, true);
  assert.equal(reduced.angle, 0);
  assert.ok(reduced.jaw > 0);
  assert.equal(reduced.jaw, normal.jaw);
});
