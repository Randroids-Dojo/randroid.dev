// Optional artwork export. Requires Playwright with Chromium, never a running web server.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stories } from './stories.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const selected = process.argv.slice(2);
for (const id of selected) {
  if (!stories.some(s => s.id === id)) throw new Error('Unknown story ' + id);
}
const site = new URL('../', import.meta.url);
const output = file => fileURLToPath(new URL(file, site));
const posterCSS = `
  body { background:var(--bg);overflow:hidden }
  #print { width:1200px;height:630px;position:relative;isolation:isolate }
  #print .station { position:absolute;left:58px;top:46px;font-size:22px;gap:.6em }
  #print h1 {
    position:absolute;left:54px;top:49%;transform:translateY(-50%) rotate(-3deg);
    font:400 96px/1.035 var(--display);text-transform:uppercase;letter-spacing:-.021em;
    width:552px;text-wrap:balance;overflow-wrap:break-word;
  }
  #print .sign { display:flex;gap:17px;align-items:center;position:absolute;left:53px;bottom:38px }
  #print .avatar { width:72px;height:72px;border:2px solid var(--ink) }
  #print .credit { background:var(--ink);color:var(--paper);font:400 34px/1.2 var(--pen);padding:4px 22px 10px;transform:rotate(-2deg) }
  #print .article-print,#print:before {
    position:absolute;top:-8px;right:-3px;width:560px;height:648px;margin:0;
    clip-path:polygon(5% 0,100% 0,100% 100%,1% 100%,5% 87%,1% 74%,8% 67%,5% 58%,7% 46%,2% 27%,6% 21%,3% 13%);
  }
  #print:before { content:"";right:14px;transform:rotate(-.8deg);background:var(--paper) }
  #print .article-print>img { width:100%;height:100%;object-fit:cover;transform:none;box-shadow:none;border:0;max-height:none;max-width:none }
  #print .article-print { padding:0 }
  #print .jax-print { height:100% }
  #print .jax-print>img { object-position:80% center }
  #print .jax-souvenir:before { width:40%;top:20%;left:7% }
  #print .jax-ad { width:46%;top:43%;left:10% }
  #print .jax-pose { width:32%;top:65%;left:42% }
  #print .muse-art img { object-position:center 25% }
  #print .sunset-art img { object-position:16% center }
  #print .agents-art img { object-position:20% center }
  #print .randy-art img { object-position:right center;height:121%;filter:grayscale(1) contrast(1.42) }
  #print .remote-art img { object-position:26% center }
  #print .highway-art img { height:205%;object-position:10.5% top }
  #print .model-art img { object-position:30% top }
  #print .drawing { width:100%;aspect-ratio:auto }
  #print .drawing b { font-size:41cqw;left:20% }
  #print .drawing i { font-size:37cqw;bottom:15% }
  #print .recipes b { font-size:24cqw;left:13%;top:22% }
  #print .recipes i { font-size:32cqw;bottom:21% }
  #print .aquarium { height:100% }
  #print .aquarium img { top:21%;right:3%;width:83% }
  #print .fish-voice { bottom:13%;left:16%;font-size:30px }
  #print .theseus-art { background:#2b1816;display:grid;place-items:center }
  #print .theseus-art img { width:88%;height:auto;transform:rotate(7deg);margin-left:8%;border:6px solid var(--paper) }
`;
const browser = await chromium.launch();
try {
  mkdirSync(output('assets/covers'), { recursive: true });
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route(/^https?:/, r => r.abort());
  const load = async (file, width, height) => {
    await page.setViewportSize({width, height});
    await page.goto(new URL(file, site).href);
    await page.evaluate(() => document.fonts.ready);
  };
  await load('index.html', 1200, 800);
  await page.locator('.poster').screenshot({ path: output('assets/station/cover.jpg'), quality: 88 });
  for (const [name, width, height] of [
    ['site-preview', 1440, 960], ['site-preview-mid', 1080, 800],
    ['site-preview-tablet', 820, 1180], ['site-preview-mobile', 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({path: output(name + '.jpg'), quality: 81});
  }

  const colors = ['#ebfa19', '#ffb4dc', '#5acaf8', '#ff614d'];
  for (const [i, s] of stories.entries()) {
    if (selected.length && !selected.includes(s.id)) continue;
    await load('stories/' + s.id + '.html', 1200, 630);
    await page.addStyleTag({ content: posterCSS });
    await page.evaluate(async ({ bg, coverArt }) => {
      document.body.style.setProperty('--bg', bg);
      const get = selector => document.querySelector(selector);
      const block = document.createElement('div');
      block.id = 'print';
      const sign = document.createElement('div');
      sign.className = 'sign';
      const name = document.createElement('span');
      name.className = 'credit';
      name.textContent = get('[rel=author]').textContent.trim();
      sign.append(get('.avatar'), name);
      const photo = get('.article-print') || document.createElement('div');
      const video = get('#spot video, #clip video');
      if (video) {
        const still = new Image();
        still.src = coverArt ? '../assets/station/' + coverArt + '.webp' : video.poster.replace('-start.webp', '.webp');
        photo.className = 'article-print';
        still.style.objectPosition = '49% center';
        if (!get('#clip')) still.style.transform = 'scale(1.18)';
        photo.append(still);
      }
      block.append(get('.station'), get('h1'), photo, sign);
      document.body.replaceChildren(block);
      if (get('#knock')) {
        get('#knock').removeAttribute('data-state');
        get('.jax-knock').remove();
      }
      if (get('.fish-voice')) get('.fish-voice').textContent = 'Blub, blub, blub!';
      await Promise.all([...document.images].map(img => img.decode()));
      await document.fonts.ready;
      const title = get('h1');
      let size = 96;
      while ((title.offsetHeight > 388 || title.scrollWidth > 556) && size > 54) {
        title.style.fontSize = --size + 'px';
      }
      if (title.offsetHeight > 388) throw Error(title.textContent + ' is too long');
    }, { bg: colors[i % colors.length], coverArt: s.coverArt });
    await page.screenshot({path: output('assets/covers/' + s.id + '.jpg'), quality: 86});
  }
} finally {
  await browser.close();
}
