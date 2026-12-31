// Run with node scripts/build-stories.mjs. No runtime or installation needed on the host.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stories, storyFile, storyPath, subscribe, discord, keepsies, jaxHome, spotlight, channels } from './stories.mjs';
import { analytics, newsletterForm } from './newsletter.mjs';

const origin = 'https://randroid.dev/';
const base = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(base + path, 'utf8');
const output = (path, html) => {
  if (!process.argv.includes('--check')) writeFileSync(base + path, html);
  else if (read(path) !== html) throw new Error(`Rebuild ${path} with node scripts/build-stories.mjs`);
};
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const url = story => origin + storyPath(story);
const storyHref = (story, prefix = '') => `href="${prefix}${storyPath(story)}"` +
  (story.slug ? ` data-local-story="${prefix}${storyFile(story)}"` : '');
const date = story => new Date(story.date + 'T00:00:00Z');
/** A real calendar day written YYYY-MM-DD, so 2026-13-01 or 2026-02-30 never reach a page or the feed. */
const realDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(+new Date(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const readable = story => date(story).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
// A follow-up added to a published story. The story keeps its date, URL and RSS ID.
const updated = story => story.body.filter(p => p.update).at(-1)?.update;
const day = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const get = id => {
  const item = stories.find(s => s.id === id);
  if (!item) throw new Error('Unknown story ' + id);
  return item;
};

const icons = {
  broadcast: '<svg aria-hidden="true" viewBox="0 0 56 36"><circle cx="28" cy="18" r="7"/><path d="M15 7q-9 11 0 22M41 7q9 11 0 22M9 2Q-4 18 9 34M47 2q13 16 0 32" fill="none" stroke="currentColor" stroke-width="4.5"/></svg>',
  speaker: '<svg viewBox="0 0 30 24" aria-hidden="true"><path d="M2 7h6l8-6v22l-8-6H2z"/><path d="M20 7q4 5 0 10m4-14q8 9 0 18" stroke="currentColor" fill="none" stroke-width="2.4"/></svg>',
  next: '<span aria-hidden="true">→</span>',
  out: '<span aria-hidden="true">↗</span>',
};
const photo = (name, alt, prefix = '', loading = 'lazy') => {
  const path = `assets/station/${name}.webp`;
  if (!existsSync(base + path)) throw new Error('Missing ' + path);
  return `<img src="${prefix}${path}" alt="${esc(alt)}" loading="${loading}">`;
};
function jaxPrint(story, prefix, loading) {
  const poster = photo('jax-poster', 'The original Jumping Jax’s Jail Break ad from WiNF Studios.', prefix, loading);
  if (prefix === origin) {
    return `${poster}<p><a href="${url(story)}#knock">Knock twice to meet the original Jax on Dojo TV</a></p>`;
  }
  const article = prefix === '../';
  const suits = [['stripes', 'Stripes'], ['orange', 'Jailbird'], ['devil', 'Balrog']];
  return `<div class="jax-print"${article ? ' id="knock"' : ''}>
            ${photo('jax', article ? 'Jax in yellow looking through the bars of his cell.' : story.alt, prefix, loading)}
            <div class="jax-souvenir">
              <div class="jax-ad">${poster}<span>WiNF Studios · 2012</span></div>
              <span class="jax-pose" aria-hidden="true">${suits.slice(0, article ? 3 : 1).map(([file, suit], i) =>
                `<img src="${prefix}assets/station/jax-${file}.webp" alt="" data-suit="${suit}"${i ? ' hidden' : ''}>`).join('')}</span>
            </div>${article ? `
            <button class="jax-knock" type="button" hidden>
              <img class="jax-letters" src="../assets/station/jax-logo.svg" alt="Jax’s Jailbreak">
              <span class="jax-cue">Knock twice</span>
            </button>
            <button class="jax-again" type="button" hidden>↻ Replay</button>
            <span class="sr-only" role="status"></span>` : ''}
          </div>`;
}

function artwork(story, prefix = '', loading = 'lazy') {
  if (story.art === 'jax') return jaxPrint(story, prefix, loading);
  if (story.art === 'fish') {
    return `<button class="aquarium" type="button">
            <span class="bubbles" aria-hidden="true"></span>
            ${photo('goldfish', story.alt, prefix, loading)}
            <span class="sr-only">Play the next goldfish voice clip. </span>
            <span class="fish-voice" aria-live="polite">${icons.speaker}<span>Tap to hear me</span></span>
          </button>
          <audio class="fish-audio" preload="none"></audio>`;
  }
  if (story.art === 'revision' || story.art === 'recipes') {
    const values = story.art === 'revision' ? ['33', '38'] : ['76,964', '10'];
    return `<div class="drawing ${story.art}" role="img" aria-label="${esc(story.alt)}"><b>${values[0]}</b><i>${values[1]}</i></div>`;
  }
  return photo(story.art, story.alt, prefix, loading);
}

const gameLabel = story => story.gameLabel ? `<span class="game-label">${esc(story.gameLabel)}</span>` : '';

function feature(story) {
  const game = ['finding-players', 'sixteen-shorts', 'his-favorite-now'].includes(story.id) ? ['Play Keepsies', keepsies] :
    story.art === 'jax' || story.id === 'build-the-prison' ? ['Play Jax', jaxHome] : null;
  const video = story.body.some(p => p.demo === 'spot');
  const other = game || (video && story.links.find(([, href]) => href.startsWith('https://youtu.be/')));
  // An interactive cover must never be nested in a link.
  const print = story.art === 'fish' ? artwork(story) :
    `<a class="feature-print art" ${storyHref(story)} tabindex="-1" aria-hidden="true">
          ${artwork(story)}
        </a>`;
  return `      <article class="feature">
        ${print}
        <div class="copy">
          <p class="mono kicker">${esc(story.section)}</p>
          <h2><a ${storyHref(story)}>${esc(story.title)}</a></h2>
          <p>${esc(story.intro)}</p>${gameLabel(story)}
          <div class="story-links">
            <a class="stamp" ${storyHref(story)}>${game ? 'Read &amp; play' : video ? 'Watch &amp; read' : 'Read the story'} ${icons.next}</a>${other ? `
            ${action(game ? game[0] : 'YouTube', other[1])}` : ''}
          </div>
        </div>
      </article>`;
}
function highlight(s) {
  const media = s.art === 'fish' ? artwork(s) :
    `<a class="art" ${storyHref(s)} aria-hidden="true" tabindex="-1">${artwork(s)}</a>`;
  return `        <article class="highlight">
          ${media}
          <p class="mono">${esc(s.section)}</p>
          <h3><a ${storyHref(s)}>${esc(s.title)} ${icons.next}</a></h3>
          <p>${esc(s.intro)}</p>
        </article>`;
}
function listing(s) {
  const pic = s.art === 'fish' ? photo('goldfish', s.alt) : artwork(s);
  return `          <li><a class="story-entry" ${storyHref(s)}>
            <div class="thumb ${s.art}-art" aria-hidden="true">${pic}</div>
            <div><span class="mono">${esc(s.section)}</span><h3>${esc(s.title)}</h3></div>
            ${icons.next}
          </a></li>`;
}
function dial() {
  if (channels.length !== 2) throw new Error('Pick clips for channels 02 and 03');
  return channels.map((clip, i) => {
    const n = '0' + (i + 2);
    const link = get(clip.story).links.find(([, href]) =>
      ['https://youtu.be/', 'https://www.youtube.com/shorts/', 'https://www.youtube.com/watch?v='].some(prefix => href === prefix + clip.video));
    if (!link || !/^[\w-]{11}$/.test(clip.video)) throw new Error('Link the video from its story first: ' + clip.story);
    const picture = `assets/station/${clip.picture}.webp`;
    if (!existsSync(base + picture)) throw new Error('Missing ' + picture);
    return `          <button type="button" aria-pressed="false" aria-label="${n}, ${esc(clip.label)}"
            data-picture="${esc(picture)}" data-alt="${esc(clip.alt)}"
            data-caption="Ch ${n}  /  ${esc(clip.caption)}" data-line="${esc(clip.line)}"
            data-name="${esc(clip.name)}" data-href="${esc(link[1])}">${n}</button>`;
  }).join('\n');
}

// The masthead fills the first screen, so the newest story needs a way in from there.
const latest = s => `      <a class="latest" ${storyHref(s)}><span class="mono kicker">Latest story</span> <b>${esc(s.title)} ${icons.next}</b></a>`;

function front() {
  const [lead, ...others] = stories;
  const picked = spotlight && spotlight !== lead.id ? get(spotlight) : null;
  const rest = others.filter(story => story !== picked);
  const highlights = picked ? [picked, rest.shift()] : rest.splice(0, 2);
  return `${feature(lead)}
      <div class="highlights">
${highlights.map(highlight).join('\n')}
      </div>
      <div class="more-header">
        <h2>More stories</h2>
        <button type="button" id="shuffle" hidden>
          <svg viewBox="0 0 24 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M1 5h2q4 0 9 7t8 6h2m-5-4 5 4-5 4M1 18h2q3 0 6-4m4-6q3-4 6-4h3m-5-4 5 4-5 4"/></svg>
          Surprise me
        </button>
      </div>
      <ul class="more-stories">
${rest.map(listing).join('\n')}
      </ul>`;
}

function blindPick() {
  const cards = [
    ['penguin', 'Penguin chick', 'You picked the penguin chick. I get to keep my axolotl.'],
    ['axolotl', 'Axolotl', 'You got my axolotl. Rematch?'],
    ['lamb', 'Lamb', 'You picked the lamb. That was close. My axolotl stays with me.'],
  ];
  return `<section id="pick" aria-label="A sample hand of Keepsies" hidden>
          <h2>Pick one.</h2>
          <p class="sample">A demo hand. Your real collection stays the same.</p>
          <div class="handful">
            ${cards.map(([image, animal, result]) => `<button type="button" data-result="${esc(result)}">
              <span class="inner-card">
                <span class="back" aria-hidden="true">Keepsies</span>
                ${photo(image, animal, '../')}
              </span>
            </button>`).join('\n            ')}
          </div>
          <p class="result" role="status"></p>
          <button type="button" class="deal text-link" hidden>Shuffle and try again</button>
        </section>`;
}

// Three pictures to choose from. The view counts stay hidden until a reader picks one.
function guess() {
  const shorts = [
    ['shorts-f1', 'My AI Spoiled the F1 Season Finale', '1,201', 'That one got 1,201. The button got 38,475.'],
    ['shorts-button', 'Where Are the Buttons on Meta’s AI Gadget?', '38,475', 'Yep. 38,475 views for looking for a button.'],
    ['shorts-agents', 'All 16 public Keepsies Shorts, added up', '828', 'All sixteen together got 828. The button got 38,475.'],
  ];
  return `<section id="guess" aria-label="Guess which one got 38,475 views">
          <h2>One of these got 38,475 views.</h2>
          <p class="sample">Pick it. Views as of December 22, 2026.</p>
          <div class="paper-guess">
            <p>${shorts.map(([, label]) => esc(label)).join(' · ')}</p>
            <details>
              <summary>Show the view counts</summary>
              <p>${shorts.map(([, label, views]) => `${esc(label)} — <b>${views}</b>`).join('<br>')}</p>
            </details>
          </div>
          <div class="lineup" hidden>
            ${shorts.map(([image, label, views, result]) => `<button type="button" data-result="${esc(result)}">
              <span class="frame">${photo(image, '', '../')}<b hidden>${views}</b></span>
              <span class="label">${esc(label)}</span>
            </button>`).join('\n            ')}
          </div>
          <p class="result" role="status"></p>
        </section>`;
}

function postcard(story, caption, prefix) {
  const source = prefix + 'assets/station/jax-';
  const front = `<img src="${source}postcard.jpg" width="860" height="1134" loading="lazy" alt="Nell’s postcard with a rotary phone and a skull stamp. She writes, “That racket on our last call? A pigeon flew into the kitchen.”">`;
  if (prefix === origin) {
    return `<figure><a href="${url(story)}#postcard">${front}</a><figcaption>JJJB · 1 OCT 12. ${esc(caption)}</figcaption></figure>
        <p><a href="${url(story)}#postcard">Lift the stamp on Nell’s postcard</a> to find the old skull and a note from Nell. “P.S. Hired him. He works for crumbs. Two knocks on the title.”</p>`;
  }
  return `<figure class="nell" id="postcard">
          <details>
            <summary>
              ${front}
              <span class="peel-cue"><span>Lift the stamp</span><span>Put it back</span> <span aria-hidden="true">↘</span></span>
            </summary>
            <img src="${source}postscript.jpg" width="860" height="1134" loading="lazy" alt="The original skull power-up is under the stamp. Nell’s note now reads, “P.S. Hired him. He works for crumbs. Two knocks on the title.”">
          </details>
          <figcaption><span class="postmark">JJJB<br>1 OCT 12</span>${esc(caption)}</figcaption>
        </figure>`;
}

const inlineCover = s => s.body.some(p => p.clip || p.demo === 'cover' || p.demo === 'spot');

function paragraphs(story, prefix) {
  return story.body.map(p => {
    if (typeof p === 'string') return `<p>${esc(p)}</p>`;
    if (Array.isArray(p)) return `<p>${p.map(part => typeof part === 'string' ? esc(part) :
      `<a href="${esc(part[1])}" target="_blank" rel="noopener">${esc(part[0])}</a>`).join('')}</p>`;
    if (p.update) {
      // The byline links to the newest update, so only that one carries the id.
      const newest = p === story.body.findLast(q => q.update);
      return `<p class="update-note"${newest ? ' id="update"' : ''}><time datetime="${p.update}">Updated ${day(p.update)}</time></p>
        <h2${p.anchor ? ` id="${esc(p.anchor)}"` : ''}>${esc(p.heading)}</h2>`;
    }
    if (p.heading) return `<h2>${esc(p.heading)}</h2>`;
    if (p.steps || p.list) {
      const items = (p.steps || p.list).map(text => `<li>${esc(text)}</li>`).join('');
      return p.steps ? `<ol>${items}</ol>` : `<ul>${items}</ul>`;
    }
    if (p.clip) {
      if (prefix === origin) return `<p><a href="${url(story)}#clip">Watch the clip</a></p>`;
      const media = file => {
        const path = 'assets/station/' + file;
        if (!existsSync(base + path)) throw new Error('Missing video asset ' + path);
        return esc(prefix + path);
      };
      return `<figure id="clip" class="spot">
          <video controls playsinline muted preload="none" aria-label="${esc(p.label)}"
            src="${media(p.clip)}" poster="${media(p.poster)}" width="${p.width}" height="${p.height}"></video>
          <figcaption>${esc(p.caption)}</figcaption>
        </figure>`;
    }
    if (p.comparison) {
      // The side-by-side frames belong in the article body only.
      if (prefix === origin) return `<p><a href="${url(story)}#${esc(p.anchor)}">Compare the two frames</a></p>`;
      const frames = p.comparison.map(({ file, crop, alt }) => {
        const base = prefix + 'assets/station/';
        return `<a href="${base}${esc(file)}"><img src="${base}${esc(crop)}" width="560" height="315" loading="lazy" alt="${esc(alt)}"></a>`;
      });
      return `<figure class="still comparison">
          ${frames.join('\n          ')}
          <figcaption>${esc(p.caption)}</figcaption>
        </figure>`;
    }
    if (p.still) {
      const src = prefix + 'assets/station/' + p.still;
      if (!existsSync(base + 'assets/station/' + p.still)) throw new Error('Missing assets/station/' + p.still);
      return `<figure class="still">
          <a href="${src}"><img src="${src}" width="${p.width}" height="${p.height}" loading="lazy" alt="${esc(p.alt)}"></a>
          <figcaption>${esc(p.caption)}</figcaption>
        </figure>`;
    }
    if (p.demo === 'postcard') return postcard(story, p.caption, prefix);
    if (p.demo === 'cover') {
      const print = artwork(story, prefix, 'lazy');
      return prefix === origin ? print : `<div class="article-print ${story.art}-art">${print}</div>`;
    }
    if (p.demo === 'pick') {
      if (prefix === origin) return `<p><a href="${url(story)}#pick">Try a sample hand on randroid.dev</a></p>`;
      return blindPick();
    }
    if (p.demo === 'spot') {
      const anchor = esc(p.anchor || 'spot');
      if (prefix === origin) return `<p><a href="${url(story)}#${anchor}">Watch ${esc(p.label)}</a></p>`;
      const base = prefix + 'assets/station/';
      return `<figure class="spot" id="${anchor}">
          <video width="${p.width}" height="${p.height}" controls playsinline preload="none" poster="${base}${p.poster || story.art}.webp" src="${base}${p.file}.mp4" aria-label="${esc(p.alt)}">
            <track kind="captions" label="English" srclang="en" src="${base}${p.file}.vtt">
          </video>
          <figcaption>${esc(p.label)} <button type="button" data-at="${p.at}" data-show-at="${p.showAt}" hidden>${esc(p.replay)}</button></figcaption>
        </figure>`;
    }
    if (p.demo === 'throw') {
      if (prefix === origin) return `<p><a href="${url(story)}#throw">Watch both throws side by side at half speed</a></p>`;
      return `<figure class="spot" id="throw">
          <div class="days mono"><span>Day 1</span><span>Day 2</span></div>
          <video width="1280" height="640" controls playsinline muted preload="none" poster="../assets/station/option2-throw.webp" src="../assets/station/option2-throw.mp4" aria-label="Two silent throws at half speed. On the left the blue player has already let go while on the right the player in the suit is still winding up."></video>
          <figcaption>Half speed
            <button type="button" data-at="0" hidden>Throw both</button>
            <button type="button" data-at="3.82" data-freeze hidden>Freeze the throw</button>
          </figcaption>
        </figure>`;
    }
    if (p.demo === 'overstay') {
      if (prefix === origin) return `<p><a href="${url(story)}#overstay">Slide between day two and day six outside the hotel</a></p>`;
      return `<figure id="overstay">
          <div class="street">
            <div><img width="1280" height="720" loading="lazy" src="../assets/station/overstay-day-6.webp" alt="On day six, red and blue police lights shine through the fog. A puddle reflects two posters on the hotel wall."><span class="mono">Day 6</span></div>
            <div><img width="1280" height="720" loading="lazy" src="../assets/station/overstay-day-2.webp" alt="On day two, the same hotel has clean windows, flat lighting and a dry street."><span class="mono">Day 2</span></div>
            <input type="range" min="0" max="100" value="48" aria-label="Compare the hotel on day two and day six" hidden>
          </div>
          <figcaption>The Overstay, from the same spot on the crosswalk.<span hidden> Drag the line to change days.</span></figcaption>
        </figure>`;
    }
    if (p.demo === 'guess') {
      if (prefix === origin) return `<p><a href="${url(story)}#guess">Take a guess on randroid.dev</a></p>`;
      return guess();
    }
    if (p.aside) return `<blockquote>${esc(p.aside)}</blockquote>`;
    if (p.screens) {
      const shots = p.screens.map(({ file, label, width, height, alt }) => {
        const src = prefix + 'assets/station/' + file;
        return `<figure>
            <a href="${src}"><img src="${src}" width="${width}" height="${height}" loading="lazy" alt="${esc(label)}. ${esc(alt)}"></a>
            <figcaption>${esc(label)}</figcaption>
          </figure>`;
      });
      return `<div class="phone-shots">${shots.join('\n          ')}</div>`;
    }
    return `<figure>${photo(p.image, p.alt, prefix)}<figcaption>${esc(p.caption)}</figcaption></figure>`;
  }).join('\n        ');
}
const action = (title, href, style = 'text-link') =>
  `<a class="${style}" href="${esc(href)}" target="_blank" rel="noopener">${esc(title)} ${icons.out}</a>`;
// The demo and Apple link work without JavaScript. Both Play links require a verified US offer.
const storeButton = (store, device, href) =>
  `<a class="stamp" href="${esc(href)}" target="_blank" rel="noopener"><span>${esc(store)} <small>${esc(device)} · US $2.99</small></span> ${icons.out}</a>`;
const playLink = link => `<template data-jax-play>${link}</template>`;
const gameLinks = s => !s.stores ? '' : `
        <div class="game-links" role="group" aria-label="Play Jax’s Jailbreak">
          ${storeButton('App Store', 'iPhone', s.stores.apple)}
          ${playLink(storeButton('Google Play', 'Android', s.stores.play))}
          ${action(...s.stores.demo)}
        </div>`;
const actions = s => [
  ...s.links.map(([title, href], i) => action(title, href, i ? 'text-link' : 'stamp')),
  ...(s.stores ? [
    action('Jax’s Jailbreak on the App Store, iPhone (US $2.99)', s.stores.apple),
    playLink(action('Jax’s Jailbreak on Google Play, Android (US $2.99)', s.stores.play)),
  ] : []),
].join('\n          ');

const brands = `    <div class="brands">
      <small>© 2026 Randroid LLC</small>
      <a href="https://toyboxes.app" target="_blank" rel="noopener">Toyboxes</a>
      <a href="https://outgrown.toyboxes.app" target="_blank" rel="noopener">Toyboxes Outgrown</a>
    </div>`;

function article(s) {
  const next = get(s.next);
  const shareImage = existsSync(base + 'assets/covers/' + s.id + '.jpg')
    ? 'assets/covers/' + s.id + '.jpg' : 'assets/station/cover.jpg';
  const pageTitle = s.title.length > 49 ? s.title : s.title + ' • Randroid’s Dojo TV';
  const metadata = {
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: s.title, description: s.intro, datePublished: s.date,
    ...(updated(s) ? { dateModified: updated(s) } : {}),
    mainEntityOfPage: url(s), image: origin + shareImage,
    author: { '@type': 'Person', '@id': origin + '#randy', name: 'Randy Lutcavich', url: origin },
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageTitle)}</title>
  <meta name="description" content="${esc(s.intro)}">
  <meta name="author" content="Randy Lutcavich">
  <meta name="theme-color" content="#ebfa19">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${url(s)}">
  <meta property="og:title" content="${esc(s.title)}">
  <meta property="og:description" content="${esc(s.intro)}">
  <meta property="og:image" content="${origin}${shareImage}">
  <meta property="og:image:alt" content="${esc(s.title)} • Randy Lutcavich">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${url(s)}">
  <link rel="alternate" type="application/rss+xml" title="Stories from Randroid’s Dojo" href="../feed.xml">
  <link rel="icon" href="../assets/station/signal.svg">
  <link rel="stylesheet" href="../styles.css">
  <script type="application/ld+json">${JSON.stringify(metadata).replaceAll('<', '\\u003c')}</script>
  <script src="../main.js" defer></script>
  ${analytics}
</head>
<body class="article-page">
  <header>
    <nav class="wrap" aria-label="Main">
      <a class="station" href="../index.html">${icons.broadcast} Randroid.dev</a>
      <a href="../index.html#stories">All stories</a>
      <a href="${subscribe}" class="subscribe" target="_blank" rel="noopener" aria-label="Subscribe on YouTube">Subscribe ${icons.out}</a>
    </nav>
  </header>
  <main>
    <article${s.compact ? ' class="compact"' : ''}>
      <header class="article-title">
        <p class="mono kicker">${esc(s.section)}</p>
        <h1>${esc(s.title)}</h1>
        <p class="intro">${esc(s.intro)}</p>${gameLabel(s)}${gameLinks(s)}
        <div class="byline">
          <a href="../index.html" rel="author"><span class="avatar"></span> Randy Lutcavich</a>
          <time datetime="${s.date}">${readable(s)}</time>${updated(s) ? `
          <a class="updated" href="#update">Updated ${day(updated(s))}</a>` : ''}
          <button class="share" type="button" hidden>Copy link</button>
        </div>
      </header>${inlineCover(s) ? '' : `
      <div class="article-print ${s.art}-art">
        ${artwork(s, '../', 'eager')}
      </div>`}
      <div class="prose">
        ${paragraphs(s, '../')}
        ${s.links.length ? `<div class="story-links">
          ${actions(s)}
        </div>` : ''}
        <p class="signature">Randy</p>
      </div>
    </article>
    <aside class="article-outro">
      <p class="mono">Over to you</p>
      <h2>${esc(s.question)}</h2>
      <a href="${discord}" class="text-link" target="_blank" rel="noopener">Tell me on Discord ${icons.out}</a>${s.follow ? `
      <p class="follow-note">${esc(s.follow)}</p>` : ''}
      <div class="story-links">
        <a class="stamp" href="${subscribe}" target="_blank" rel="noopener">Subscribe on YouTube ${icons.out}</a>
        <a class="text-link feed-link" href="../feed.xml">Get new stories by RSS</a>
      </div>
      ${newsletterForm('newsletter-email', '../')}
    </aside>
    <a ${s.slug || next.slug ? storyHref(next, '../') : `href="${next.id}.html"`} class="next-story">
      <span class="mono">Read next</span>
      <strong>${esc(next.title)} ${icons.next}</strong>
    </a>
  </main>
  <footer class="wrap site-footer">
    <a href="../index.html">← Dojo TV</a>
    <a href="../index.html#stories">Stories</a>
    <a href="../index.html#projects">Projects</a>
    <a href="../index.html#follow">Follow Randy</a>
${brands}${s.credit ? `\n    <small>${esc(s.credit)}</small>` : ''}
  </footer>
</body>
</html>
`;
}

function rssItem(s) {
  const contents = [
    `<p>${esc(s.intro)}</p>`,
    s.gameLabel ? `<p>${esc(s.gameLabel)}</p>` : '',
    ...(inlineCover(s) || ['fish', 'recipes', 'revision'].includes(s.art) ? [] : [artwork(s, origin, 'eager')]),
    paragraphs(s, origin),
    ...s.links.map(([label, href, feedHref = href]) => `<p><a href="${esc(feedHref)}">${esc(label)}</a></p>`),
    `<p><a href="${url(s)}">${s.art === 'fish' ? 'Hear the fish' : 'Read on randroid.dev'}</a></p>`,
  ].join('');
  return `    <item>
      <title>${esc(s.title)}</title>
      <link>${url(s)}</link>
      <guid isPermaLink="true">${origin}${storyFile(s)}</guid>
      <pubDate>${date(s).toUTCString()}</pubDate>
      <dc:creator>Randy Lutcavich</dc:creator>
      <description>${esc(contents)}</description>
    </item>`;
}

function rss() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Randroid’s Dojo TV</title>
    <link>${origin}</link>
    <atom:link href="${origin}feed.xml" rel="self" type="application/rss+xml"/>
    <description>Randy Lutcavich’s experiments with games, AI, gadgets and music.</description>
    <language>en-US</language>
    <lastBuildDate>${new Date(stories.map(s => updated(s) ?? s.date).sort().at(-1) + 'T00:00:00Z').toUTCString()}</lastBuildDate>
${stories.map(rssItem).join('\n')}
  </channel>
</rss>
`;
}

if (new Set(stories.map(s => s.id)).size !== stories.length || new Set(stories.map(storyPath)).size !== stories.length) throw new Error('Use a unique ID and URL for every story');
if (!process.argv.includes('--check')) mkdirSync(base + 'stories', { recursive: true });
for (const [i, s] of stories.entries()) {
  if (!/^[a-z0-9-]+$/.test(s.id) || !Number.isFinite(+date(s)) || date(s).toISOString().slice(0, 10) !== s.date) throw new Error('Invalid story ' + s.id);
  if (s.next === s.id) throw new Error('Choose another story to read next after ' + s.id);
  if (i && s.date > stories[i - 1].date) throw new Error('Put the newest story first');
  for (const p of s.body.filter(p => p.update)) {
    if (!realDay(p.update) || p.update <= s.date || !p.heading) throw new Error('Invalid update to ' + s.id);
  }
  if (s.slug != null && !/^[a-z0-9-]+$/.test(s.slug)) throw new Error('Invalid story URL for ' + s.id);
  output(storyFile(s), article(s).replace(/[ \t]+$/gm, ''));
}

const index = section(section(read('index.html'), 'brands', brands, 4), 'latest', latest(stories[0]), 6);
function section(html, name, content, indent) {
  const begin = `<!-- Start ${name} -->`;
  const end = `<!-- End ${name} -->`;
  const start = html.indexOf(begin);
  const stop = html.indexOf(end);
  if (start < 0 || stop <= start) throw new Error(`Missing ${name} markers in index.html`);
  return html.slice(0, start + begin.length) + '\n' + content + '\n' + ' '.repeat(indent) + html.slice(stop);
}
output('index.html', section(section(index, 'channels', dial(), 10), 'stories', front(), 6));
output('feed.xml', rss());
output('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[origin, ...stories.map(url)].map(href => `  <url><loc>${esc(href)}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${stories.length} stories, homepage and RSS feed ${process.argv.includes('--check') ? 'in sync' : 'written'}.`);
