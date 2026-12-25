// Locks the gift. Reads the QR screenshots and password.txt from this PC, writes gift.json.
// Only gift.json is published. Run: node tools/lock.mjs gift.jpeg
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import jsQR from 'jsqr';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import QRCode from 'qrcode';

const site = resolve(import.meta.dirname, '..');
const out = process.env.GIFT_OUT ?? resolve(site, 'gift.json');
const wordFile = process.env.GIFT_PASSWORD_FILE ?? resolve(site, 'password.txt');
const stop = why => { console.error('Not locked: ' + why); process.exit(1); };
const b64 = b => Buffer.from(b).toString('base64');

// The page tidies what is typed in the same way, so capitals, spaces and punctuation don't matter.
const word = readFileSync(wordFile, 'utf8').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
if (word.length < 12) stop('the password needs at least 12 letters or numbers.');
if (/^\p{N}+$/u.test(word)) stop('the password is only numbers, which is quick to guess.');

const files = process.argv.slice(2);
if (!files.length) stop('name at least one QR screenshot.');

function read(file) {
  const raw = readFileSync(resolve(site, file));
  const img = raw[0] === 0x89 ? PNG.sync.read(raw) : jpeg.decode(raw, { useTArray: true, maxMemoryUsageInMB: 1024 });
  const code = jsQR(new Uint8ClampedArray(img.data), img.width, img.height);
  if (!code) stop(`no QR code found in ${file}.`);
  return code.data;
}

const gifts = [];
for (const file of files) {
  const text = read(file);
  const png = await QRCode.toBuffer(text, { margin: 4, scale: 8, errorCorrectionLevel: 'M' });
  const back = PNG.sync.read(png);
  if (jsQR(new Uint8ClampedArray(back.data), back.width, back.height)?.data !== text) stop(`the clean copy of ${file} does not match.`);
  const link = /^https:\/\//i.test(text) ? text : null;
  gifts.push({ qr: 'data:image/png;base64,' + b64(png), link });
  console.log(`${file}: ${link ? 'link to ' + new URL(link).host : 'a code without a web link'}`);
}

const { subtle } = crypto, rounds = 1_000_000;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(gifts)));
writeFileSync(out, JSON.stringify({ rounds, salt: b64(salt), iv: b64(iv), data: b64(data) }) + '\n');
console.log(`Locked ${gifts.length} gift(s).`);
