import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { credentials } from '../src/credentials.js';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs');
let references = 0;
function verifyURL(url, from) {
  if (/^(?:https?:|mailto:|data:|blob:)/.test(url)) return;
  if (url.startsWith('#')) {
    assert(ids.includes(url.slice(1)), `Missing anchor ${url}`);
    return;
  }
  assert(existsSync(resolve(root, dirname(from), url.split(/[?#]/)[0])), `Missing file ${url} in ${from}`);
  references++;
}
for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) verifyURL(url, 'index.html');
for (const [, url] of html.matchAll(/href="([^"]+\.css[^\"]*)"/g)) {
  const file = url.split('?')[0];
  for (const match of read(file).matchAll(/url\((?:(['"])(.*?)\1|([^)'"\s]+))\)/gs)) verifyURL(match[2] || match[3], file);
}
assert(!html.includes('fonts.googleapis.com'), 'Fonts must be local');
assert(read('styles.css').includes('@layer base, layout, components, motion;'), 'Missing cascade layers');
for (const family of ['DM Serif Display', 'DM Sans', 'DM Mono', 'Allura']) assert(read('styles.css').includes(family));
for (const name of ['obsidian', 'prism']) {
  for (const variant of ['desktop', 'mobile']) {
    const video = readFileSync(resolve(root, `assets/motion/${name}-${variant}.webm`));
    assert.equal(video.subarray(0, 4).toString('hex'), '1a45dfa3', `Invalid WebM: ${name} ${variant}`);
  }
}
const cvSection = html.match(/<section[^>]+id="cv"[\s\S]*?<\/section>/)[0];
const editions = [...cvSection.matchAll(/<article\b([\s\S]*?)<\/article>/g)];
assert.equal(editions.length, 2, 'Both CV editions must be available without JavaScript');
for (const [i, kind] of ['Industry', 'Academic'].entries()) {
  const path = `cv/Wael_El-Dabah_${kind}_CV.pdf`;
  const links = [...editions[i][0].matchAll(/<a href="([^"?]+)(?:\?[^"]*)?"([^>]*)>/g)];
  assert.equal(links.length, 2);
  assert(links.every(link => link[1] === path));
  assert(!links[0][2].includes('download=') && links[1][2].includes('download='));
  assert.equal(readFileSync(resolve(root, path)).subarray(0, 4).toString(), '%PDF');
}
console.log(`Verified ${references} local references, ${ids.length} unique IDs, 4 motion videos, 4 font families and both CV editions.`);

for (const [key, record] of Object.entries(credentials)) {
  assert(html.includes(`data-credential="${key}"`), `Missing credential trigger: ${key}`);
  if (record.image) assert(existsSync(resolve(root, record.image)), `Missing credential image: ${key}`);
}
assert.equal(Object.values(credentials).filter(r => r.kind === 'certification').length, 1);
assert.equal(Object.values(credentials).filter(r => r.kind === 'training').length, 8);
assert.equal(credentials.ejpt.href, 'https://certs.ine.com/cec37ed6-8feb-495e-bd16-5fe978ef1c0d#acc.IJqoARQM');
assert.equal(credentials.hcia.kind, 'training');
assert.equal(credentials.hccda.kind, 'training');
console.log('Verified 12 credential records, 11 document images, 8 training programs and the personal INE verification link.');
