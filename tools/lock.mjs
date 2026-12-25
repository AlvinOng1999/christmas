// Locks the gift. Reads message.txt and password.txt from this PC, writes gift.json.
// Only gift.json is published. The first line of message.txt is shown large.
// Run: node tools/lock.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const site = resolve(import.meta.dirname, '..');
const from = resolve(process.env.GIFT_FROM ?? site), out = resolve(process.env.GIFT_OUT ?? site, 'gift.json');
const stop = why => { console.error('Not locked: ' + why); process.exit(1); };
const b64 = b => Buffer.from(b).toString('base64');

// The page tidies what is typed in the same way, so capitals, spaces and punctuation don't matter.
const word = readFileSync(resolve(from, 'password.txt'), 'utf8').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
if (!word) stop('password.txt has no letters or numbers in it.');
const [big, ...rest] = readFileSync(resolve(from, 'message.txt'), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
if (!big) stop('message.txt is empty.');

const { subtle } = crypto, rounds = 1_000_000;
const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ big, rest: rest.join(' ').trim() })));
writeFileSync(out, JSON.stringify({ rounds, salt: b64(salt), iv: b64(iv), data: b64(data) }) + '\n');
console.log('Locked.');
if (word.length < 12) console.log('Note: a short password can be guessed by anyone who downloads gift.json and keeps trying.');
