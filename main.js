(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const localAssets = (document.body.classList.contains('article-page') ? '../' : '') + 'assets/station/';
  const isPlainClick = e => !e.metaKey && !e.altKey && !e.ctrlKey && !e.shiftKey && e.button === 0;

  if (location.protocol === 'file:') {
    for (const link of $$('a[data-local-story]')) link.href = link.dataset.localStory;
  }

  for (const figure of $$('.spot')) {
    const video = $('video', figure);
    for (const button of $$('button[data-at]', figure)) {
      const reveal = () => {
        if (video.currentTime < Number(button.dataset.showAt || 0)) return;
        button.hidden = false;
        video.removeEventListener('timeupdate', reveal);
      };
      video.addEventListener('timeupdate', reveal);
      reveal();
      button.addEventListener('click', () => {
        const freeze = button.hasAttribute('data-freeze');
        if (freeze) video.pause();
        // A first click on a cue can precede even the metadata with preload="none".
        if (!video.readyState) video.preload = 'auto';
        video.currentTime = Number(button.dataset.at);
        if (!freeze) video.play().catch(() => video.focus());
      });
    }
  }

  const street = $('.street');
  if (street) {
    const slider = $('input', street);
    const reveal = () => {
      street.style.setProperty('--split', slider.value + '%');
      slider.setAttribute('aria-valuetext', `${slider.value}% day two, ${100 - slider.value}% day six`);
    };
    slider.addEventListener('input', reveal);
    reveal();
    slider.hidden = false;
    $('#overstay figcaption span').hidden = false;
  }

  const playLinks = $$('template[data-jax-play]');
  if (playLinks.length) {
    fetch('/api/jax-play', { credentials: 'omit' })
      .then(response => response.ok && response.json())
      .then(status => {
        if (status.available === true) playLinks.forEach(link => link.replaceWith(link.content));
      })
      .catch(() => {}); // Leave both working links in place if the store cannot be verified.
  }

  // Don't keep a voice clip playing under a video or game.
  function stopAudio() {
    $$('.fish-audio').forEach(audio => audio.pause());
  }

  function show(dialog) {
    stopAudio();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  document.addEventListener('click', event => {
    const dialog = event.target.closest('dialog');
    if (!dialog) return;
    if (event.target.closest('[data-close]')) return dialog.close();
    if (event.target !== dialog) return;
    const { left, top, right, bottom } = dialog.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) dialog.close();
  });

  // A copyable address is still available in browsers without clipboard permission.
  async function copy(text, button) {
    const label = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied!';
      button.disabled = true;
      setTimeout(() => {
        button.textContent = label;
        button.disabled = false;
      }, 1800);
    } catch {
      const field = button.closest('dialog')?.querySelector('input');
      if (field) {
        field.focus();
        field.select();
        button.textContent = 'Select and copy above';
      } else {
        window.prompt('Copy this story link', text);
      }
    }
  }

  function setupFeed() {
    const dialog = document.createElement('dialog');
    dialog.className = 'paper-dialog';
    dialog.setAttribute('aria-labelledby', 'feed-title');
    dialog.innerHTML = `
      <div class="dialog-bar">
        <h2 id="feed-title">Stories by RSS</h2>
        <button type="button" data-close aria-label="Close RSS instructions">×</button>
      </div>
      <div class="dialog-body">
        <p>Paste this address into your feed reader to get each new story, including the full text.</p>
        <label>Feed address<input type="url" value="https://randroid.dev/feed.xml" readonly></label>
        <button class="stamp" type="button" aria-live="polite">Copy feed address</button>
        <a class="text-link">Open the feed</a>
      </div>`;
    document.body.append(dialog);
    const field = $('input', dialog);
    const button = $('.stamp', dialog);
    field.addEventListener('click', () => field.select());
    button.addEventListener('click', () => copy(field.value, button));
    for (const link of $$('.feed-link')) {
      link.addEventListener('click', event => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        $('a', dialog).href = link.getAttribute('href');
        show(dialog);
      });
    }
    const share = $('.share');
    if (share) {
      share.hidden = false;
      share.setAttribute('aria-live', 'polite');
      share.addEventListener('click', () => copy($('link[rel="canonical"]').href, share));
    }
  }

  function setupFish(button) {
    const audio = button.nextElementSibling;
    const fish = $('img', button);
    const line = $('.fish-voice span', button);
    const recordings = [
      ['hello-1', 'Blub, blub, blub!'],
      ['hungry-2', 'Time to feed the goldfish!'],
      ['overfed-1', 'The goldfish is full. No more food!'],
      ['happy-2', 'The goldfish loves clean water.'],
    ];
    let next = 0;
    const rest = () => {
      button.classList.remove('talking');
      fish.src = localAssets + 'goldfish.webp';
    };
    audio.addEventListener('playing', () => {
      button.classList.add('talking');
      fish.src = localAssets + 'talk.webp';
    });
    audio.addEventListener('pause', rest);
    audio.addEventListener('ended', rest);
    button.addEventListener('click', async () => {
      const [file, text] = recordings[next];
      next = (next + 1) % recordings.length;
      audio.src = localAssets + file + '.mp3';
      line.textContent = text;
      try {
        await audio.play();
      } catch (error) {
        if (error.name !== 'AbortError') {
          rest();
          line.textContent = 'Audio unavailable. Tap to retry.';
          next = 0;
        }
      }
    });
  }

  // An interactive look at the 2012 poster. No timing or fine motor control required here.
  function setupJax(print) {
    const knock = $('.jax-knock', print);
    const again = $('.jax-again', print);
    const cue = $('.jax-cue', print);
    const status = $('[role=status]', print);
    const costumes = $$('.jax-pose img', print);
    let beat = 0;
    let sound;
    function tap() {
      if (!window.AudioContext) return;
      try {
        sound ||= new AudioContext();
        if (sound.state === 'suspended') sound.resume().catch(() => {});
        const t = sound.currentTime;
        const tone = sound.createOscillator();
        const volume = sound.createGain();
        tone.type = 'triangle';
        tone.frequency.setValueAtTime(beat === 1 ? 305 : 268, t);
        tone.frequency.exponentialRampToValueAtTime(91, t + .065);
        volume.gain.setValueAtTime(.0001, t);
        volume.gain.exponentialRampToValueAtTime(.33, t + .002);
        volume.gain.exponentialRampToValueAtTime(.0001, t + .105);
        tone.connect(volume).connect(sound.destination);
        tone.start(t);
        tone.stop(t + .11);
      } catch { /* The visual knock works without audio. */ }
    }
    function render() {
      const open = beat >= 2;
      const suit = open ? (beat - 2) % costumes.length : 0;
      print.dataset.state = open ? 'open' : beat ? 'once' : 'closed';
      costumes.forEach((art, i) => { art.hidden = i !== suit; });
      cue.textContent = open ? 'Change costume' : beat ? 'One more knock' : 'Knock twice';
      knock.setAttribute('aria-label', open ? 'Change costume on the original WiNF poster' : cue.textContent + ' on the Jax’s Jailbreak title');
      again.hidden = !open;
      status.textContent = open ? 'The original WiNF Studios poster from 2012. Jax is wearing ' + costumes[suit].dataset.suit + '.' :
        beat ? 'One more knock.' : '';
    }
    knock.addEventListener('click', () => {
      tap();
      beat++;
      render();
    });
    again.addEventListener('click', () => {
      beat = 0;
      render();
      knock.focus({ preventScroll: true });
    });
    render();
    knock.hidden = false;
  }

  function setupPick(section) {
    const hand = $('.handful', section);
    const cards = $$('button', hand);
    const result = $('.result', section);
    const again = $('.deal', section);
    function deal() {
      for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      hand.replaceChildren(...cards);
      hand.classList.remove('revealed');
      cards.forEach((card, i) => {
        card.removeAttribute('aria-disabled');
        card.classList.remove('chosen');
        card.setAttribute('aria-label', 'Turn over Keepsies card ' + (i + 1));
      });
      result.textContent = '';
      again.hidden = true;
    }
    cards.forEach(card => card.addEventListener('click', () => {
      if (hand.classList.contains('revealed')) return;
      card.classList.add('chosen');
      hand.classList.add('revealed');
      cards.forEach(c => {
        c.setAttribute('aria-disabled', 'true');
        c.setAttribute('aria-label', (c === card ? 'Your pick, ' : '') + 'Keepsies, ' + $('img', c).alt);
      });
      result.textContent = card.dataset.result;
      again.hidden = false;
    }));
    again.addEventListener('click', () => {
      deal();
      cards[0].focus({preventScroll: true});
    });
    deal();
    section.hidden = false;
  }

  function setupGuess(section) {
    const choices = $$('.lineup button', section);
    choices.forEach(choice => choice.addEventListener('click', () => {
      if (section.classList.contains('revealed')) return;
      section.classList.add('revealed');
      choice.classList.add('chosen');
      choices.forEach(c => {
        $('b', c).hidden = false;
        c.setAttribute('aria-disabled', 'true');
      });
      $('.result', section).textContent = choice.dataset.result;
    }));
    $('.lineup', section).hidden = false;
    $('.paper-guess', section).hidden = true;
  }

  function setupTV(hero) {
    const poster = $('#host');
    const theater = $('#theater');
    const video = $('video', theater);
    const action = $('#watch');
    const buttons = $$('.dial button', hero);
    const channels = [
      {
        picture: poster.getAttribute('src'), alt: poster.alt,
        line: $('#tagline').textContent, caption: $('#channel').textContent,
        name: $('#program-title').textContent, href: action.getAttribute('href'),
      },
      ...buttons.slice(1).map(button => button.dataset),
    ];

    buttons.forEach((button, i) => button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const item = channels[i];
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
      hero.dataset.channel = String(i + 1);
      poster.src = item.picture;
      poster.alt = item.alt;
      $('#tagline').textContent = item.line;
      $('#channel').textContent = item.caption;
      $('#program-title').textContent = item.name;
      action.href = item.href;
      action.target = i ? '_blank' : '_self';
      action.rel = 'noopener';
      $('span', action).textContent = i ? 'YouTube ↗' : 'Watch trailer';
      action.setAttribute('aria-label', i ? `Watch “${item.name}” on YouTube` : 'Watch trailer');
      hero.classList.add('tuning');
    }));
    hero.addEventListener('animationend', () => hero.classList.remove('tuning'));
    action.addEventListener('click', e => {
      if (!isPlainClick(e) || hero.dataset.channel !== '1') return;
      e.preventDefault();
      if (!video.poster) video.poster = localAssets + 'trailer-start.jpg';
      show(theater);
      video.play().catch(() => {
        // Native controls remain available if the browser blocks script playback.
      });
    });
    const finish = () => {
      video.pause();
      video.currentTime = 0;
      $('details', theater).open = false;
    };
    theater.addEventListener('close', finish);
    window.addEventListener('pagehide', () => video.pause());
  }

  function setupArchive() {
    const search = $('#search');
    const groups = $$('.shelf').map(shelf => ({
      shelf, count: $('.count', shelf), entries: $$('.entry', shelf),
    }));
    const key = text => text.toLowerCase().normalize('NFKD').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const sources = new Map($$('.entry').map(entry => [entry, key(entry.textContent + ' ' + (entry.dataset.aliases || ''))]));
    let previous;
    function filter() {
      const query = key(search.value);
      if (query && !previous) previous = groups.map(g => g.shelf.open);
      let total = 0;
      groups.forEach(({shelf, count, entries}, i) => {
        let visible = 0;
        for (const entry of entries) {
          entry.hidden = !query.split(' ').every(term => sources.get(entry).includes(term));
          if (!entry.hidden) visible++;
        }
        total += visible;
        count.textContent = visible;
        shelf.hidden = !visible;
        if (query) shelf.open = visible > 0;
        else if (previous) shelf.open = previous[i];
      });
      if (!query) previous = undefined;
      $('#matches').textContent = query ? (total ? `${total} result${total === 1 ? '' : 's'}` : 'No matches. Try another title or a word like “puzzle”.') : '';
    }
    search.addEventListener('input', filter);
    search.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        search.value = '';
        filter();
      }
    });
    const player = $('#player');
    function play(title, href) {
      const frame = document.createElement('iframe');
      frame.src = href;
      frame.title = title;
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; fullscreen';
      frame.allowFullscreen = true;
      $('#game-name').textContent = title;
      $('#pop-out').href = href;
      player.append(frame);
      show(player);
    }
    player.addEventListener('close', () => $('iframe', player)?.remove());
    for (const anchor of $$('[data-embed]')) {
      anchor.addEventListener('click', e => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        play($('h3', anchor.closest('.entry')).textContent, anchor.href);
      });
    }
    const visit = $('.visit');
    visit.addEventListener('submit', e => {
      e.preventDefault();
      const value = visit.elements.home.value.toLowerCase();
      if (!/^[a-z0-9_-]{1,20}$/.test(value)) return;
      const card = visit.closest('.entry');
      play($('h3', card).textContent, new URL('/' + value, card.dataset.url).href);
    });

    const reader = $('#reader');
    const post = $('article', reader);
    function route() {
      const hash = location.hash;
      const slug = /^#blog\/(post-\d+)$/.exec(hash)?.[1];
      const template = slug && document.getElementById(slug);
      if (template?.content) {
        post.replaceChildren(template.content.cloneNode(true));
        if (!reader.open) show(reader);
        reader.scrollTop = 0;
        return;
      }
      if (reader.open) reader.close();
      if (['#play', '#tools', '#blog'].includes(hash)) {
        search.value = '';
        filter();
        $(hash).open = true;
        $(hash).scrollIntoView();
      }
    }
    for (const anchor of $$('.blog-card a')) {
      anchor.addEventListener('click', e => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        history.pushState({archivePost: true}, '', anchor.hash);
        route();
      });
    }
    reader.addEventListener('close', () => {
      post.replaceChildren();
      if (!location.hash.startsWith('#blog/')) return;
      if (history.state?.archivePost) history.back();
      else {
        history.replaceState(null, '', '#blog');
        route();
      }
    });
    window.addEventListener('hashchange', route);
    window.addEventListener('pageshow', () => { if (search.value) filter(); });
    route();
  }

  function setupFeedback() {
    const link = $('#feedback');
    const dialog = $('#feedback-panel');
    const form = $('#feedback-form');
    const status = $('#feedback-status');
    const submit = $('button', form);
    const message = form.elements.message;
    link.addEventListener('click', event => {
      if (!isPlainClick(event) || location.protocol === 'file:' || location.protocol === 'about:') return;
      event.preventDefault();
      if (form.hidden) {
        form.hidden = false;
        status.replaceChildren();
      }
      show(dialog);
    });
    message.addEventListener('input', () => message.setCustomValidity(''));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const name = form.elements.name.value.trim();
      const text = message.value.trim();
      if (!text) {
        message.setCustomValidity('Enter a message first.');
        message.reportValidity();
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Posting…';
      status.replaceChildren();
      try {
        const result = await fetch('/api/feedback', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            title: name ? 'Site Feedback from ' + name : 'Site Feedback',
            body: name ? text + '\n\n- ' + name : text,
          }),
        });
        if (!result.ok) throw new Error('Feedback request failed');
        const issue = await result.json();
        if (!Number.isInteger(issue.number)) throw new Error('Missing issue number');
        const receipt = document.createElement('a');
        receipt.href = 'https://github.com/Randroids-Dojo/randroid.dev/issues/' + issue.number;
        receipt.textContent = 'View issue #' + issue.number;
        receipt.target = '_blank';
        receipt.rel = 'noopener';
        status.replaceChildren('Thanks for the feedback! ', receipt);
        form.reset();
        form.hidden = true;
        $('[data-close]', dialog).focus();
      } catch {
        status.textContent = 'I couldn’t confirm your post. Your message is still here. Please check GitHub before trying again.';
      } finally {
        submit.disabled = false;
        submit.textContent = 'Post public feedback';
      }
    });
  }

  setupFeed();
  $$('.aquarium').forEach(setupFish);
  if ($('#pick')) setupPick($('#pick'));
  if ($('#guess')) setupGuess($('#guess'));
  if ($('#knock')) setupJax($('#knock'));
  window.addEventListener('pagehide', stopAudio);
  if ($('#hero')) {
    setupTV($('#hero'));
    setupArchive();
    setupFeedback();
    const shuffle = $('#shuffle');
    const choices = $$('#stories h2 a, #stories h3 a, #stories .story-entry').map(a => a.href);
    shuffle.hidden = false;
    shuffle.addEventListener('click', () => {
      location.assign(choices[Math.floor(Math.random() * choices.length)]);
    });
  }
})();
