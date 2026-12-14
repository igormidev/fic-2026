// node scripts/pack.mjs /absolute/path/to/private /absolute/path/to/key
// The sources and key must stay outside the site repository.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomBytes, createCipheriv, pbkdf2Sync, createHash } from 'node:crypto';
import { resolve, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const [source, keyFile, destination] = process.argv.slice(2).map((x) => resolve(x));
for (const x of [source, keyFile])
  assert(x && relative(root, x).startsWith('..'), 'Keep private inputs outside the web root');
const output = destination || join(root, 'data');
const password = (await readFile(keyFile, 'utf8')).trim();
assert(password.length >= 20);
const salt = randomBytes(16);
const key = pbkdf2Sync(password, salt, 600000, 32, 'sha256');
const people = JSON.parse(await readFile(join(source, 'people.json'), 'utf8'));
const files = new Map();
function pack(name, bytes) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(name));
  const body = Buffer.concat([cipher.update(bytes), cipher.final()]);
  const packed = Buffer.concat([iv, body, cipher.getAuthTag()]);
  files.set(name, packed);
}
assert.equal(people.length, 9);
assert.equal(new Set(people.map((p) => p.id)).size, people.length);
const meta = [];
for (const [index, p] of people.entries()) {
  assert(/^[a-z]+$/.test(p.id));
  assert(p.name && p.months.length === 12);
  const months = p.months.map((month) => {
    assert(month.length <= 3);
    return month.map(({ pt, ja }) => {
      assert(pt && ja && pt.length <= 55 && ja.length <= 26);
      assert(!/https?:|slack|@[a-z0-9_]+\.|\n|sk_\w+/i.test(pt + ja));
      return { pt, ja };
    });
  });
  assert(p.role.pt && p.role.ja);
  const person = { id: p.id, name: p.name, role: { pt: p.role.pt, ja: p.role.ja }, months };
  if (p.roleNote) {
    assert(p.roleNote.pt && p.roleNote.ja);
    person.roleNote = { pt: p.roleNote.pt, ja: p.roleNote.ja };
  }
  for (const layer of ['a', 'b', 's'])
    pack(index + layer, await readFile(join(source, 'faces', p.id + layer + '.webp')));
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
    pack(index + lang, Buffer.concat([motion, mp3]));
  }
  meta.push(person);
}
pack('book', Buffer.from(JSON.stringify(meta)));
files.set('book', Buffer.concat([salt, files.get('book')]));
await mkdir(output, { recursive: true });
for (const [name, data] of files) await writeFile(join(output, name + '.bin'), data);
console.log(
  'Sealed',
  files.size,
  'files for',
  people.length,
  'people.',
  createHash('sha256').update(files.get('book')).digest('hex').slice(0, 10),
);
