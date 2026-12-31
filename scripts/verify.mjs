// Offline checks. The optional browser pass also blocks external requests and fakes feedback.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { stories, storyFile, storyPath, discord, subscribe, spotlight, channels } from './stories.mjs';
import { newsletterAction } from './newsletter.mjs';

const root = new URL('../', import.meta.url);
const host = 'https://randroid.dev/';
const read = file => readFileSync(new URL(file, root), 'utf8');
const pages = ['index.html', ...stories.map(storyFile)];
const paths = new Map(stories.map(s => [storyFile(s), storyPath(s)]));
const files = new Map(stories.map(s => [storyPath(s), storyFile(s)]));
const publicPath = file => paths.get(file) ?? file;
const localFile = path => files.get(path) ?? path;
const routes = JSON.parse(read('vercel.json'));
const extras = ['privacy.html', 'subscribe/check.html', 'subscribe/welcome.html'];
const home = read('index.html');
const feed = read('feed.xml');
execFileSync(process.execPath, [fileURLToPath(new URL('./build-stories.mjs', import.meta.url)), '--check'], { stdio: 'inherit' });
const storySection = home.split('<!-- Start stories -->')[1].split('<!-- End stories -->')[0];
const front = [...storySection.matchAll(/<h[23]><a href="([^"]+)"/g)].map(m => m[1]);
assert.equal(front[0], storyPath(stories[0]), 'Newest story leads');
const jaxStore = 'https://apps.apple.com/us/app/jaxs-jailbreak/id6847793828';
const jaxGame = 'https://jaxs-jailbreak.vercel.app/';
const jaxHome = jaxGame + '?utm_source=randroid.dev&utm_medium=referral&utm_campaign=jax-story';
const jaxDemo = 'https://www.crazygames.com/game/jax-s-jailbreak';
const jaxStories = ['stories/build-the-prison.html', 'stories/jaxs-jailbreak.html'];
const workshop = jaxGame + '?utm_source=randroid.dev&utm_medium=story&utm_campaign=toyboxes-outgrown-launch';
assert.ok(feed.includes(`href=&quot;${jaxGame}&quot;`), 'The Workshop still links to the original game');
if (spotlight) assert.ok(front.includes(storyPath(stories.find(s => s.id === spotlight))), 'Spotlight is visible');
const listed = [...storySection.matchAll(/class="story-entry" href="([^"]+)"/g)].map(m => m[1]);
assert.deepEqual([...front, ...listed].sort(), stories.map(storyPath).sort(), 'Each story appears once');
assert.deepEqual([...feed.matchAll(/<guid isPermaLink="true">https:\/\/randroid\.dev\/stories\/([a-z0-9-]+)\.html<\/guid>/g)].map(m => m[1]), stories.map(s => s.id), 'RSS order');
for (const [id, kind] of [['play', 'playable-card'], ['tools', 'story-card'], ['blog', 'blog-card']]) {
  const header = home.split(`id="${id}"`)[1].split('</summary>')[0];
  const total = home.split(`class="entry ${kind}"`).length - 1;
  assert.equal(Number(header.match(/class="count">(\d+)/)[1]), total, id + ' count');
}
for (const slug of home.matchAll(/data-post="([^"]+)"/g)) {
  assert.ok(home.includes(`<template id="${slug[1]}">`));
  assert.ok(home.includes(`href="#blog/${slug[1]}"`));
}
for (const file of [...pages, ...extras]) {
  const html = read(file);
  assert.ok(html.includes('<script defer src="/_vercel/insights/script.js"></script>'), file + ' page counter');
  if (extras.includes(file)) {
    assert.equal(html.match(/<link rel="canonical" href="(.*?)"/)[1], host + file);
    for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = new URL(ref, new URL(file, host));
      if (url.origin !== new URL(host).origin || url.pathname.startsWith('/_vercel/')) continue;
      assert.ok(existsSync(new URL(url.pathname === '/' ? 'index.html' : url.pathname.slice(1), root)), file + ' → ' + ref);
    }
    continue;
  }
  const address = host + (file === 'index.html' ? '' : publicPath(file));
  assert.equal(html.match(/<link rel="canonical" href="(.*?)"/)[1], address);
  assert.ok(read('sitemap.xml').includes(`<loc>${address}</loc>`));
  assert.ok(html.includes('application/rss+xml') && html.includes(discord) && html.includes(subscribe), file);
  assert.ok(html.includes(`action="${newsletterAction}"`) && html.includes('name="email_address"'), file + ' email form');
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  if (file !== 'index.html') {
    assert.equal(schema.mainEntityOfPage, address);
    assert.ok(home.includes(`href="${publicPath(file)}"`), file + ' missing on homepage');
    assert.ok(feed.includes(`<link>${address}</link>`));
    assert.ok(feed.includes(`<guid isPermaLink="true">${host}${file}</guid>`));
  }
  if (file === 'stories/skip-tutorial.html') {
    for (const [id, video] of [['stairs', 'option2-stairs'], ['spot', 'skip-tutorial']]) {
      assert.ok(feed.includes(address + '#' + id) && html.includes(video + '.vtt'));
      assert.equal(html.split('id="' + id + '"').length, 2, 'One video per fragment');
    }
    assert.ok(read('assets/station/skip-tutorial.vtt').includes('a person sitting at a computer'));
    assert.equal(publicPath(file), 'vibe-coding-went-mainstream');
    for (const source of ['/582', '/' + file]) {
      assert.equal(routes.redirects.find(r => r.source === source)?.destination, '/' + publicPath(file));
    }
    assert.equal(routes.rewrites.find(r => r.source === '/' + publicPath(file))?.destination, '/' + file);
    assert.equal(html.match(/property="og:url" content="([^"]+)"/)[1], address);
  }
  if (file === 'stories/his-favorite-now.html') {
    assert.ok(feed.includes(address + '#spot'));
    assert.ok(html.includes('kind="captions"') && html.includes('keepsies-r1.vtt'));
    assert.ok(read('assets/station/keepsies-r1.vtt').includes("It's his favorite now."));
  }
  if (file === 'stories/the-last-roll.html') {
    for (const id of ['spot', 'throw', 'overstay']) {
      assert.ok(feed.includes(address + '#' + id) && html.includes(`id="${id}"`), 'RSS path for ' + id);
    }
    assert.ok(html.includes('option2.vtt') && read('assets/station/option2.vtt').includes('Stay home.'));
  }
  const item = feed.split('<item>').find(part => part.includes(`<guid isPermaLink="true">${address}</guid>`));
  if (jaxStories.includes(file)) {
    assert.ok(item?.includes(`href=&quot;${jaxDemo}&quot;&gt;Play the demo on CrazyGames`));
    assert.equal(html.split(`href="${jaxDemo}"`).length - 1, 2);
    assert.equal(html.split(`href="${jaxStore}"`).length - 1, 2);
    assert.ok(html.includes('iPhone · US $2.99') && html.includes('Android · US $2.99'));
    assert.ok(html.includes(`class="text-link" href="${jaxStore}" target="_blank" rel="noopener">Jax’s Jailbreak on the App Store, iPhone (US $2.99)`));
  }
  if (file === 'stories/jaxs-jailbreak.html') {
    assert.equal(schema.datePublished, '2026-12-13');
    assert.ok(schema.dateModified >= '2026-12-31');
    const anchor = '<h2 id="crazygames">Dust instead of blood</h2>';
    assert.ok(html.includes(anchor) && html.includes('id="update"><time datetime="2026-12-31"'));
    assert.ok(item?.includes('<pubDate>Sun, 13 Dec 2026 00:00:00 GMT</pubDate>'));
    assert.ok(item.includes(address + '#crazygames') && item.includes('Dust instead of blood'));
    assert.ok(!html.includes(jaxGame) && !item.includes(jaxGame));
    assert.ok(!home.includes('dev.randroid.jaxsjailbreak') && !feed.includes('dev.randroid.jaxsjailbreak'));
    assert.ok(!home.includes(jaxStore) && !feed.includes(jaxStore));
    for (const frame of ['jax-web.png', 'jax-crazygames.png']) {
      const crop = frame.replace('.png', '-crop.png');
      assert.ok(html.includes(`href="../assets/station/${frame}"><img src="../assets/station/${crop}" width="560" height="315"`));
      assert.ok(!home.includes(crop) && !feed.includes(crop));
      assert.ok(html.indexOf(frame) > html.indexOf(anchor));
      assert.ok(!home.includes(frame) && !feed.includes(frame));
    }
  }
  if (file === 'stories/muse.html') {
    assert.equal(schema.datePublished, '2026-12-13');
    assert.ok(schema.dateModified >= '2026-12-17');
    assert.ok(html.includes('<time datetime="2026-12-17">Updated December 17, 2026</time>'));
    assert.ok(html.includes('href="#update"'));
    assert.equal(html.match(/id="update"/g)?.length, 1);
    assert.ok(html.includes('<h2 id="notes-in-texas">Muse Notes stopped in Texas</h2>'));
    assert.ok(item?.includes('<pubDate>Sun, 13 Dec 2026 00:00:00 GMT</pubDate>'));
    for (const ref of ['1KG4UBA8Sz8', '1170061678695896/', 'assets/station/muse-notes.png']) {
      assert.ok(html.includes(ref) && item.includes(ref), 'Muse follow-up missing ' + ref);
    }
  }
  const base = new URL(address);
  const refs = html.matchAll(/(?:href|src|property="og:image" content)="([^"]+)"/g);
  for (const [, ref] of refs) {
    const url = new URL(ref, base);
    assert.ok(url.protocol === 'https:', 'Unexpected URL ' + ref);
    if (url.origin !== base.origin || url.pathname.startsWith('/_vercel/')) continue;
    const target = url.pathname === '/' ? 'index.html' : localFile(url.pathname.slice(1));
    assert.ok(existsSync(new URL(target, root)), file + ' → ' + target);
    if (url.hash && !url.hash.startsWith('#blog/')) assert.ok(read(target).includes(`id="${url.hash.slice(1)}"`), ref);
  }
}
for (const [, path] of read('styles.css').matchAll(/url\("(assets\/[^"]+)"\)/g)) {
  assert.ok(existsSync(new URL(path, root)), path);
}
console.log('Archive counts, article URLs, local links, media, metadata, email forms and page counters passed.');

async function browserChecks(engine, width, height) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: {width, height}, reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.setDefaultTimeout(8000);
    const errors = [];
    let posts = 0;
    let signups = 0;
    let playAvailable = false;
    const origin = 'https://dojo.test';
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.url() === newsletterAction) {
        // Never reaches Kit. Kit answers with a 302 to the check-your-email page. Browsers can't be
        // handed a faked redirect for a form post, so a refresh to the same page stands in for it.
        assert.equal(request.method(), 'POST');
        assert.equal(new URLSearchParams(request.postData()).get('email_address'), 'reader@example.com');
        signups++;
        return route.fulfill({ status: 200, contentType: 'text/html', body: `<meta http-equiv="refresh" content="0;url=${origin}/subscribe/check.html">` });
      }
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/jax-play') return route.fulfill({ json: { available: playAvailable } });
      if (url.pathname === '/api/feedback') {
        assert.equal(request.method(), 'POST');
        assert.equal(request.postDataJSON().body, 'Local fixture');
        posts++;
        return route.fulfill({status: 201, json: {number: 10}});
      }
      const path = new URL(localFile(url.pathname.slice(1)), root);
      if (!path.href.startsWith(root.href) || !existsSync(path)) return route.abort();
      // Match the host's byte ranges so seeking in a video works offline.
      const range = request.headers().range?.match(/^bytes=(\d+)-(\d*)$/);
      if (range && path.pathname.endsWith('.mp4')) {
        const data = readFileSync(path);
        const start = Number(range[1]);
        const end = Math.min(Number(range[2] || data.length - 1), data.length - 1);
        if (start > end) return route.fulfill({ status: 416, headers: { 'content-range': `bytes */${data.length}` } });
        return route.fulfill({
          status: 206, contentType: 'video/mp4', body: data.subarray(start, end + 1),
          headers: { 'content-range': `bytes ${start}-${end}/${data.length}`, 'accept-ranges': 'bytes' },
        });
      }
      return route.fulfill({ path: fileURLToPath(path) });
    });
    const open = async file => {
      await page.goto(origin + '/' + publicPath(file));
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, file + ' overflow');
    };
    await open('index.html');
    if (stories[0].art === 'jax' || stories[0].id === 'build-the-prison') assert.equal(await page.getAttribute('.feature .text-link', 'href'), jaxHome);
    for (const i of [2,3,1]) {
      await page.click(`.dial button:nth-child(${i})`);
      await page.locator('#host').evaluate(el => el.decode());
      assert.equal(await page.getAttribute('#hero', 'data-channel'), String(i));
      if (i > 1) {
        const clip = channels[i - 2];
        assert.ok((await page.getAttribute('#watch', 'href')).endsWith(clip.video));
        assert.equal(await page.textContent('#program-title'), clip.name);
        assert.ok(feed.includes(clip.video));
      }
    }
    await page.click('#watch');
    await page.waitForFunction(() => document.querySelector('video').currentTime > .1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('video').paused);
    const checkVoice = async () => {
      await page.click('.aquarium');
      await page.waitForFunction(() => document.querySelector('.fish-audio').currentTime > .01);
    };
    if (await page.locator('.aquarium').count()) await checkVoice();
    await page.click('.feature .stamp');
    await page.waitForURL(origin + '/' + storyPath(stories[0]));
    await page.goBack();
    for (const query of ["Jax's", 'Jumping Jax’s Jailbreak', 'Jump Jax!', 'JumpJax', 'JJJB2']) {
      await page.fill('#search', query);
      assert.deepEqual(await page.locator('.entry:visible h3').allTextContents(), ['Jax’s Jailbreak'], query);
    }
    const jaxCard = page.locator('.playable-card:visible');
    assert.equal(await jaxCard.getAttribute('data-url'), jaxHome);
    assert.equal(await jaxCard.locator('[data-embed]').getAttribute('href'), jaxHome);
    await jaxCard.locator('[data-embed]').click();
    assert.equal(await page.getAttribute('#player iframe', 'src'), jaxHome);
    assert.equal(await page.getAttribute('#pop-out', 'href'), jaxHome);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#player', { state: 'hidden' });
    await page.fill('#search', '');
    await page.click('#blog summary');
    await page.click('[href="#blog/post-6"]');
    await page.waitForSelector('#reader[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#reader', {state:'hidden'});
    await page.fill('#newsletter-email', 'reader@example.com');
    await page.click('.newsletter button');
    await page.waitForURL(origin + '/subscribe/check.html');
    assert.equal(signups, 1);
    await open('index.html');
    // The masthead fills the window. This line is the only story a visitor sees before scrolling.
    const latest = page.locator('.latest');
    const line = await latest.boundingBox();
    assert.ok(line.height >= 44 && line.y + line.height < page.viewportSize().height, 'Latest story on the first screen');
    const trailer = await page.locator('#watch').boundingBox();
    assert.ok(trailer.y + trailer.height < page.viewportSize().height, 'Trailer button on the first screen');
    await latest.click();
    await page.waitForURL(origin + '/' + storyPath(stories[0]));
    await page.goBack();
    await page.click('#feedback');
    await page.fill('#feedback-form textarea', 'Local fixture');
    await page.click('#feedback-form button');
    await page.waitForSelector('#feedback-status a');
    assert.equal(posts, 1);
    for (const file of [...pages.slice(1), ...extras]) {
      await open(file);
      if (file.startsWith('stories/')) assert.equal(await page.locator('.newsletter input[type=email]').count(), 1, file);
      if (await page.locator('.aquarium').count()) await checkVoice();
      if (file === 'stories/skip-tutorial.html') {
        // Check the opening before scrolling to the stills farther down the page.
        await page.setViewportSize({ width: 360, height: 746 });
        assert.ok(await page.locator('#stairs').evaluate(el => {
          const box = el.getBoundingClientRect();
          return box.top >= 0 && box.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
        }), 'The staircase and its cue fit on the first phone screen');
        await page.setViewportSize({ width, height });
      }
      // Each still opens the full frame, even when the article uses a crop.
      for (const still of await page.locator('.still img').all()) {
        await still.scrollIntoViewIfNeeded();
        await page.waitForFunction(img => img.complete && img.naturalWidth, await still.elementHandle());
        assert.ok(await still.evaluate(img => (img.closest('.comparison') ? img.src.replace('-crop.png', '.png') : img.src) === img.closest('a').href &&
          img.naturalWidth === +img.getAttribute('width') && img.naturalHeight === +img.getAttribute('height')), file + ' still');
        assert.ok(await still.evaluate(img => img.alt.length > 40 && img.closest('figure').querySelector('figcaption').textContent.trim()), file + ' still text');
      }
      if (file === 'stories/skip-tutorial.html') {
        for (const [selector, time] of [['#stairs', 9.6], ['#spot', 9.4]]) {
          const figure = page.locator(selector);
          const video = figure.locator('video');
          await video.evaluate(v => {
            v.muted = true;
            v.textTracks[0].mode = 'hidden';
          });
          await figure.locator('button').click();
          await page.waitForFunction(({selector, time}) => {
            const v = document.querySelector(selector + ' video');
            return !v.paused && v.currentTime >= time && v.currentTime < 12 && v.readyState >= 2;
          }, {selector, time});
          await video.evaluate(v => v.pause());
          await page.waitForFunction(v => v.textTracks[0].cues?.length > 0, await video.elementHandle());
        }
      }
      if (file === 'stories/saved-her-spot.html') {
        const clip = page.locator('#clip video');
        assert.ok(await clip.isVisible());
        assert.ok(await clip.evaluate(v => v.controls && v.muted && v.playsInline));
        await clip.scrollIntoViewIfNeeded();
        await clip.evaluate(v => v.play());
        await page.waitForFunction(() => document.querySelector('#clip video').currentTime > 0.1);
        await clip.evaluate(v => v.pause());
        assert.ok(feed.includes('saved-her-spot.html#clip'));
      }
      if (file === 'stories/steam-controller-xbox.html') {
        assert.equal(await page.getAttribute('.byline time', 'datetime'), '2026-07-30');
        assert.equal(await page.getAttribute('#update time', 'datetime'), '2026-12-29');
        assert.equal(await page.locator('.prose ol li').count(), 7);
      }
      if (file === 'stories/the-last-roll.html') {
        // Cue buttons also have to work before the viewer has played either clip.
        await page.click('#spot button');
        await page.waitForFunction(() => {
          const v = document.querySelector('#spot video');
          return !v.paused && v.currentTime >= 54 && v.currentTime < 56 && v.readyState >= 2;
        });
        await page.locator('#spot video').evaluate(v => v.pause());
        await page.click('#throw [data-freeze]');
        await page.waitForFunction(() => {
          const v = document.querySelector('#throw video');
          return v.paused && !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - 3.82) < .04;
        });
        await page.getByRole('button', { name: 'Throw both' }).click();
        await page.waitForFunction(() => {
          const v = document.querySelector('#throw video');
          return !v.paused && v.currentTime > 0 && v.currentTime < 2;
        });
        const slider = page.locator('#overstay input');
        await slider.press('Home');
        assert.equal(await slider.getAttribute('aria-valuetext'), '0% day two, 100% day six');
        await slider.press('End');
        assert.equal(await page.locator('.street').evaluate(el => el.style.getPropertyValue('--split')), '100%');
      }
      if (file === 'stories/his-favorite-now.html') {
        const video = page.locator('#spot video');
        const replay = page.locator('#spot button');
        assert.ok(await replay.isHidden());
        await video.evaluate(async v => {
          v.muted = true;
          await v.play();
          v.currentTime = 9.5;
        });
        await replay.click();
        await page.waitForFunction(() => {
          const v = document.querySelector('#spot video');
          return !v.paused && v.currentTime >= 2.9 && v.currentTime < 5;
        });
        await video.evaluate(v => v.pause());
      }
      if (await page.locator('#pick').count()) {
        await page.locator('.handful button').first().click();
        assert.equal(await page.locator('.chosen').count(), 1);
        await page.click('.deal');
        assert.equal(await page.locator('.chosen').count(), 0);
      }
      if (await page.locator('#guess').count()) {
        assert.equal(await page.locator('#guess .paper-guess').isVisible(), false);
        assert.equal(await page.locator('.lineup b').count(), 3);
        assert.equal(await page.locator('.lineup b:visible').count(), 0, 'Counts stay hidden until a guess');
        await page.locator('.lineup button').nth(2).click();
        assert.equal(await page.locator('.lineup b:visible').count(), 3);
        assert.equal(await page.locator('.lineup .chosen').count(), 1);
        const first = await page.textContent('#guess .result');
        await page.locator('.lineup button').first().dispatchEvent('click');
        assert.ok(first && await page.textContent('#guess .result') === first, 'First guess stands');

        // The feed points to this section even when the interactive script fails to load.
        const counts = await page.locator('.lineup b').allTextContents();
        await page.route('**/main.js', route => route.abort());
        await open(file + '?fallback#guess');
        await page.unroute('**/main.js');
        assert.ok(await page.locator('#guess:target summary').isVisible());
        assert.equal(await page.locator('.lineup button:visible').count(), 0);
        assert.equal(await page.locator('#guess details b:visible').count(), 0);
        await page.locator('#guess summary').click();
        assert.deepEqual(await page.locator('#guess details b:visible').allTextContents(), counts);
      }
      if (await page.locator('#knock').count()) {
        assert.deepEqual(await page.locator('.phone-shots,#postcard,#knock').evaluateAll(nodes => nodes.map(n => n.id || n.className)),
          ['phone-shots', 'postcard', 'knock']);
        const shots = page.locator('.phone-shots img');
        assert.equal(await shots.count(), 2);
        await page.locator('.phone-shots').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll('.phone-shots img')].every(img => img.complete && img.naturalWidth));
        for (const shot of await shots.all()) {
          assert.ok(await shot.evaluate(img => img.src === img.closest('a').href && img.naturalWidth === +img.getAttribute('width')));
        }
        const pair = page.locator('.comparison');
        await pair.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => [...document.querySelectorAll('.comparison img')].every(i => i.naturalWidth));
        assert.equal(await page.getAttribute('.story-links .stamp + .text-link', 'href'), jaxStore);
        const frames = await pair.locator('img').evaluateAll(imgs => Promise.all(imgs.map(async i => {
          const { left, right, top, bottom } = i.getBoundingClientRect();
          const full = new Image();
          full.src = i.closest('a').href;
          await full.decode();
          const opens = i.src.replace('-crop.png', '.png') === full.src
            && i.naturalWidth === 560 && i.naturalHeight === 315
            && full.naturalWidth === 1280 && full.naturalHeight === 720;
          return { left, right, top, bottom, opens };
        })));
        assert.equal(frames.length, 2);
        assert.ok(frames.every(f => f.opens && f.left >= 0 && f.right <= page.viewportSize().width));
        assert.ok(frames[0].right < frames[1].left && frames[0].top === frames[1].top);
        const caption = await pair.locator('figcaption').boundingBox();
        assert.ok(caption.y >= frames[0].bottom && caption.x + caption.width <= page.viewportSize().width);
        const mail = page.locator('#postcard');
        const stamp = mail.locator('summary');
        const secret = mail.locator('details > img');
        await mail.scrollIntoViewIfNeeded();
        assert.equal(await secret.isVisible(), false);
        const height = await mail.evaluate(el => el.offsetHeight);
        await stamp.press('Enter');
        await secret.waitFor({ state: 'visible' });
        await page.waitForFunction(() => [...document.querySelectorAll('#postcard img')].every(img => img.complete && img.naturalWidth));
        assert.equal(await mail.evaluate(el => el.offsetHeight), height, 'Peeling a stamp moved the story');
        await stamp.click();
        assert.equal(await secret.isVisible(), false);
        assert.ok(feed.includes(host + 'assets/station/jax-postcard.jpg') && feed.includes(host + file + '#postcard'));
        const print = page.locator('#knock');
        await print.scrollIntoViewIfNeeded();
        const door = print.locator('.jax-knock');
        assert.equal(await print.getAttribute('data-state'), 'closed');
        await door.press('Enter');
        assert.equal(await print.getAttribute('data-state'), 'once');
        await door.press('Space');
        assert.equal(await print.getAttribute('data-state'), 'open');
        await print.locator('.jax-ad img').evaluate(img => img.decode());
        for (const [i, suit] of ['Stripes', 'Jailbird', 'Balrog', 'Stripes'].entries()) {
          if (i) await door.click();
          const sprite = print.locator('[data-suit]:visible');
          assert.equal(await sprite.getAttribute('data-suit'), suit);
          await sprite.evaluate(img => img.decode());
        }
        await print.locator('.jax-again').click();
        assert.equal(await print.getAttribute('data-state'), 'closed');
        assert.ok(await door.evaluate(el => el === document.activeElement));
      }
      if (jaxStories.includes(file)) {
        assert.equal(await page.getAttribute('.game-links .stamp', 'href'), jaxStore);
        assert.equal(await page.getAttribute('.game-links .text-link', 'href'), jaxDemo);
        assert.equal(await page.locator('a[href*="play.google.com"]').count(), 0);
        assert.equal(await page.getAttribute('.story-links .stamp', 'href'),
          file === 'stories/build-the-prison.html' ? workshop : jaxDemo);
        assert.equal(await page.getByRole('link', { name: 'Play the demo on CrazyGames' }).count(), 2);
        playAvailable = true;
        await open(file);
        const storeLinks = page.locator('a[href*="play.google.com"]');
        await storeLinks.first().waitFor({ state: 'visible' });
        assert.equal(await storeLinks.count(), 2);
        for (const link of await storeLinks.all()) {
          assert.ok((await link.textContent()).includes('US $2.99'));
          const dest = new URL(await link.getAttribute('href'));
          assert.equal(dest.origin + dest.pathname, 'https://play.google.com/store/apps/details');
          assert.equal(dest.searchParams.get('id'), 'dev.randroid.jaxsjailbreak');
          assert.equal(dest.searchParams.get('referrer'), 'utm_source=randroid.dev&utm_medium=story&utm_campaign=jax-play-launch');
        }
        playAvailable = false;
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'browser checks passed.');
  } finally {
    await browser.close();
  }
}
if (process.argv.includes('--browser')) {
  const { chromium, webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
  await browserChecks(chromium, 1440, 900);
  await browserChecks(webkit, 390, 844);
}
