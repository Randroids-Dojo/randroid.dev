import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/jax-play.js';

const listing = 'https://play.google.com/store/apps/details?id=dev.randroid.jaxsjailbreak';
const page = `<link rel="canonical" href="${listing}&amp;hl=en_US"><title id="main-title">Jax&#39;s Jailbreak - Apps on Google Play</title><meta itemprop="price" content="$2.99">`;

test('only the public Jax listing with an offer enables Google Play', async t => {
  for (const [status, body, available] of [
    [200, page, true],
    [200, page.replace('&#39;', '’'), true],
    [404, page, false],
    [200, page.replace('jaxsjailbreak', 'jaxsjailbreak2'), false],
    [200, page.replace('Jailbreak', 'Another Game'), false],
    [200, page.replace('price', 'description'), false],
    [200, page.replace('$2.99', '$4.99'), false],
    [200, page.replace('$2.99', '$2.990'), false],
    [200, page.replace('$2.99', 'Free'), false],
    [200, '<title>Sign in</title>', false],
    [0, '', false],
  ]) {
    const get = t.mock.method(globalThis, 'fetch', async () => {
      if (!status) throw Error('offline');
      return new Response(body, { status });
    });
    let code, cache;
    const result = await handler({method:'GET'}, {
      status(n) { code = n; return this; },
      setHeader(name, value) { if (name === 'Cache-Control') cache = value; }, json(value) { return value; },
    });
    assert.equal(get.mock.callCount(), 1);
    assert.equal(get.mock.calls[0].arguments[0], listing + '&hl=en_US&gl=US');
    assert.equal(code, 200);
    assert.deepEqual(result, { available });
    assert.equal(cache, 'public, max-age=0, s-maxage=' + (available ? 900 : 15));
    get.mock.restore();
  }
});
