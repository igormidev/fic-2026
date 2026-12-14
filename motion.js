// Shoebill Frame's saved two-piece rig. Rotation is around the artwork center.
const TICK = 0.45;
const MAX_ANGLE = 3;
const MAX_OPENING = 100 / 1396;

// A linear sweep starting at neutral, with its first peak half a tick later.
function sway(seconds) {
  const phase = (seconds / TICK + 0.5) % 2;
  return 1 - 2 * Math.abs(phase - 1);
}

/**
 * Supply the audio clock and the matching .motion Uint8Array, or a normalized
 * instantaneous opening. Each 10 ms sample stores jaw fifths, activity twelfths
 * and elapsed phrase time in centiseconds (little-endian). No playback state
 * is accumulated, so skipping or switching voices cannot carry motion across.
 *
 * Rotate both full-size layers as a group, offsetting the upper one by y and
 * the lower by y + jaw, each as a fraction of the original image height.
 */
export function pose(timeSeconds, level, talking, index, reducedMotion = false) {
  let opening = 0,
    activity = 0,
    elapsed = 0;
  if (talking && Number.isFinite(timeSeconds) && timeSeconds >= 0) {
    if (level instanceof Uint8Array) {
      const offset = Math.floor(timeSeconds * 100 + 1e-9) * 4;
      if (offset + 3 < level.length && level[offset + 1]) {
        opening = level[offset] / 5;
        activity = level[offset + 1] / 12;
        elapsed = (level[offset + 2] | (level[offset + 3] << 8)) / 100;
      }
    } else if (Number.isFinite(level) && level > 0) {
      opening = Math.round(Math.min(1, level) * 5) / 5;
      activity = Math.min(1, level * 5);
      elapsed = timeSeconds;
    }
  }
  const jaw = opening * MAX_OPENING;
  const angle = reducedMotion ? 0 : MAX_ANGLE * activity * sway(elapsed);
  return { x: 0, y: -jaw / 2, angle, scale: 1, jaw };
}

// The small navigation heads use the rig's manual sweep, staggered per person.
export function jingle(seconds, index = 0, reducedMotion = false) {
  return reducedMotion ? 0 : MAX_ANGLE * sway(seconds + index * 0.15);
}
