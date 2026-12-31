// Run from the released revision. Read-only. No feedback requests or outbound game visits.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { stories } from './stories.mjs';

const origin = 'https://randroid.dev/';
const root = new URL('../', import.meta.url);
const pages = [
  'index.html', 'feed.xml', 'robots.txt', 'sitemap.xml', 'main.js', 'styles.css', 'easter-egg.js',
  ...stories.map(s => `stories/${s.id}.html`),
  'splitshot/privacy/index.html', 'splitshot/apple/index.html', 'splitshot/apple/privacy/index.html',
  'privacy.html', 'subscribe/check.html', 'subscribe/welcome.html'
];

async function check(file, range = false) {
  const url = new URL(file.replace(/index\.html$/, ''), origin);
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
    headers: range ? { Range: 'bytes=0-1023' } : {},
  });
  assert.equal(response.status, range ? 206 : 200, `${url} returned ${response.status}`);
  const expected = readFileSync(new URL(file, root));
  if (range) assert.equal(response.headers.get('content-range'), `bytes 0-1023/${expected.length}`);
  const actual = Buffer.from(await response.arrayBuffer());
  assert.ok(actual.equals(range ? expected.subarray(0, 1024) : expected), `Production differs from this checkout at ${url}`);
}

for (let i = 0; i < pages.length; i += 4) {
  await Promise.all(pages.slice(i, i + 4).map(file => check(file)));
}
const artwork = new Set(['assets/station/randy.webp', 'assets/station/cover.jpg']);
for (const file of ['index.html', ...stories.map(s => `stories/${s.id}.html`)]) {
  const html = readFileSync(new URL(file, root), 'utf8');
  for (const [, path] of html.matchAll(/(?:src|data-picture|property="og:image" content)="([^"]+)"/g)) {
    const url = new URL(path, origin + file);
    if (url.origin === new URL(origin).origin && /\.(webp|jpg|png|svg)$/.test(url.pathname)) artwork.add(url.pathname.slice(1));
  }
}
const images = [...artwork];
for (let i = 0; i < images.length; i += 4) {
  await Promise.all(images.slice(i, i + 4).map(file => check(file)));
}
for (const file of ['trailer', 'keepsies-r1', 'option2', 'option2-throw', 'option2-stairs', 'skip-tutorial']) {
  await check(`assets/station/${file}.mp4`, true);
}
await check('assets/station/keepsies-r1.vtt');
await check('assets/station/option2.vtt');
await check('assets/station/option2-stairs.vtt');
await check('assets/station/skip-tutorial.vtt');
const shortcut = await fetch(new URL('582', origin), { redirect: 'manual', signal: AbortSignal.timeout(20000) });
assert.ok([301, 302, 307, 308].includes(shortcut.status), 'Missing /582 story redirect');
assert.equal(new URL(shortcut.headers.get('location'), origin).href, origin + 'stories/skip-tutorial.html');
const counter = await fetch(new URL('_vercel/insights/script.js', origin), { signal: AbortSignal.timeout(20000) });
assert.equal(counter.status, 200, 'Vercel Web Analytics script is not served. Is Web Analytics enabled for the project?');
console.log(`Verified ${origin} against this revision. ${stories.length} stories, RSS, scripts, CSS, ${images.length} images, SplitShot pages, privacy and subscribe pages, the page counter and trailer seeking passed.`);
