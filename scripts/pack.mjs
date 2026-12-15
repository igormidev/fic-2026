// node scripts/pack.mjs /absolute/path/to/private
// Only publish the final artwork, narration, motion and bilingual display text.
import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
assert.equal(process.argv.length, 3, 'Usage: node scripts/pack.mjs <source-folder>');
const source = await realpath(process.argv[2]);
assert(relative(root, source).startsWith('..' + sep), 'Keep private inputs outside the web root');
const output = join(root, 'data');
const people = JSON.parse(await readFile(join(source, 'people.json'), 'utf8'));
const files = new Map();

function displayText(value) {
  assert(typeof value === 'string' && value.trim());
  assert(!/https?:|slack|@[a-z0-9_]+\.|[\r\n]|sk_\w+/i.test(value));
  return value;
}

function bilingual({ pt, ja }) {
  return { pt: displayText(pt), ja: displayText(ja) };
}

assert.equal(people.length, 9);
assert.equal(new Set(people.map((p) => p.id)).size, people.length);
const meta = [];
for (const [index, p] of people.entries()) {
  assert(typeof p.id === 'string' && /^[a-z]+$/.test(p.id));
  assert.equal(p.months.length, 12);
  // Build from an allowlist. Source notes also contain private research references.
  const months = p.months.map((month) => {
    assert(month.length <= 3);
    return month.map((note) => {
      const text = bilingual(note);
      assert(text.pt.length <= 55 && text.ja.length <= 26);
      return text;
    });
  });
  const person = { id: p.id, name: displayText(p.name), role: bilingual(p.role), months };
  if (p.roleNote) person.roleNote = bilingual(p.roleNote);
  for (const layer of ['a', 'b', 's']) {
    const image = await readFile(join(source, 'faces', p.id + layer + '.webp'));
    files.set(index + layer + '.webp', image);
  }
  for (const lang of ['pt', 'ja']) {
    const base = join(source, 'audio', p.id + '-' + lang);
    const mp3 = await readFile(base + '.mp3');
    const motion = await readFile(base + '.motion');
    const duration = motion.length / 400;
    assert(duration >= 180 && duration <= 240 && motion.length % 4 === 0);
    const samples = execFileSync(
      'ffmpeg',
      ['-v', 'error', '-i', base + '.mp3', '-ac', '1', '-ar', '2000', '-f', 's16le', '-'],
      { maxBuffer: 4 * 1024 * 1024 },
    );
    assert(Math.abs(samples.length / 4000 - duration) < 0.1);
    const wave = Array.from({ length: 90 }, (_, i) => {
      let sum = 0;
      const count = Math.floor(samples.length / 180);
      for (let j = 0; j < count; j++) sum += Math.abs(samples.readInt16LE((i * count + j) * 2));
      return Math.round(Math.min(100, Math.sqrt(sum / count) * 1.82));
    });
    person[lang] = { duration, wave };
    // The browser can stream the original MP3 without waiting for animation data.
    files.set(index + lang + '.mp3', mp3);
    files.set(index + lang + '.motion', motion);
  }
  meta.push(person);
}
files.set('people.json', JSON.stringify(meta) + '\n');
await mkdir(output, { recursive: true });
for (const [name, data] of files) await writeFile(join(output, name), data);
console.log('Packed', files.size, 'public files for', people.length, 'people.');
