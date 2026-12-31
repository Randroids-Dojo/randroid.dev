// Check a fixed public listing, never a visitor-supplied URL. No browser identifiers go to Google.
const listing = 'https://play.google.com/store/apps/details?id=dev.randroid.jaxsjailbreak';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  let available = false;
  try {
    const response = await fetch(listing + '&hl=en_US&gl=US', {
      redirect: 'error', signal: AbortSignal.timeout(4000),
    });
    if (response.status === 200) {
      const page = await response.text();
      const canonical = page.match(/<link rel="canonical" href="([^"]+)"/i)?.[1].split('&')[0];
      available = canonical === listing &&
        /<title[^>]*>Jax(?:['’]|&#39;|&#x27;|&apos;)s Jailbreak\b/i.test(page) &&
        /<meta itemprop="price" content="\$2\.99"/i.test(page);
    }
  } catch {
    // Network errors, redirects and consent pages must never enable a download link.
  }
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=' + (available ? 900 : 15));
  return res.status(200).json({ available });
}
