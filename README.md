# Randroid’s Dojo TV

Randy Lutcavich’s homepage, experiment stories, playable catalog and writing archive at [randroid.dev](https://randroid.dev/).

The published pages are plain HTML, CSS and JavaScript. Open [index.html](index.html) directly to preview the site. Fonts, the trailer, voice samples and all article images are local. External destinations and embedded games need a connection.

## Add a story

1. Add a record to [scripts/stories.mjs](scripts/stories.mjs), newest first. The date is the date of the story. It can be different from the release date of the game or video it covers. Keep the ID stable once published. It sets the local filename and the RSS identifier. To give a story a different public address, set `slug` and add the corresponding rewrite and redirects in [vercel.json](vercel.json).
2. Put the cover in `assets/station/` as a WebP. Use its filename without the extension for `art` and write its alt text. Pick another story’s ID for `next`. Use public links and screenshots for projects developed in private.
3. Run `node scripts/build-stories.mjs`. It updates the marked sections in [index.html](index.html), the [full-text RSS feed](feed.xml), the [sitemap](sitemap.xml) and each page in [stories](stories/). Make story edits in the source list so they survive the next build.
4. Run `node scripts/verify.mjs` to check URLs, referenced assets, feed entries, metadata and archive counts. Commit the source and generated files together.

The newest story leads the homepage and fills the **Latest story** line on the first screen. Keep new titles to about 50 characters so that line takes two rows on a phone and leaves the trailer button in view. Set `spotlight` in `scripts/stories.mjs` to the ID of a favorite hands-on piece to keep it alongside another recent story. Set it to `null` for strict chronological order. Remaining pieces appear under **More stories**. A new story gets the Dojo TV cover for sharing until its own image is available.

## Change the channel lineup

Keep 01 as the introduction. To feature a public clip, link it from the relevant story and update one entry in `channels` in [scripts/stories.mjs](scripts/stories.mjs). Use its YouTube ID, true duration and a short hook that works on a phone. Rebuild, then check the image, button text and video destination on the dial. Add new evidence to an existing experiment without changing its publication date or RSS ID.

## Update the archive

Add new entries at the top of the matching grid in [index.html](index.html) and update its summary count. Keep a normal outbound link for every game. Add `data-embed` to the launch link only for sites that work in a third-party frame. Games that use first-party sign-in or refuse embedding open in their own tab. Original writing remains accessible at `#blog/post-1` through `#blog/post-6`.

## Browser checks and cover art

The optional visual tools use Playwright. Install it in a separate tools folder to keep the site dependency-free. Set `PLAYWRIGHT_MODULE` to the absolute path of the installed Playwright package if it is outside the project.

- `node scripts/verify.mjs --browser` runs Chromium and WebKit against local files. The test intercepts the feedback endpoint, blocks external requests and never creates an issue.
- `node scripts/covers.mjs` captures the social images and the four viewport previews used by the glass-break Easter egg. Pass story IDs (for example `node scripts/covers.mjs jaxs-jailbreak`) to limit article covers to specific stories. Run the story build again after creating new covers so the pages pick up the new images. Review each crop before publishing.
- `node scripts/build-stories.mjs --check` fails if the generated HTML or feed is out of sync.

## Release

Vercel deploys `main` to `https://randroid.dev/`. After deployment, run `node scripts/verify-live.mjs` from the released revision. It compares the public pages, images, styles, scripts and RSS with the local files and checks that the trailer supports seeking. Open the live lead story, try its interaction or link and check the follow options. Keep test visits separate from audience results.

## Follow and feedback

YouTube handles video subscriptions. Readers can also follow `https://randroid.dev/feed.xml` in an RSS reader or subscribe by email. The email form (homepage `#follow` and every story's closing panel, from [scripts/newsletter.mjs](scripts/newsletter.mjs)) posts to Kit, which sends a confirmation first, then redirects to [subscribe/check.html](subscribe/check.html); confirming lands on [subscribe/welcome.html](subscribe/welcome.html). The site itself stores no email addresses. Each page loads Vercel Web Analytics (`/_vercel/insights/script.js`), which counts page views without cookies. [privacy.html](privacy.html) says all of this in plain words; change it whenever what the site collects changes. Never submit the live form during checks: the browser check answers Kit's request itself. Discord opens a community invite for ideas. The feedback form is separate and creates a public GitHub issue through the existing [API handler](api/feedback.js) on the deployed site. When opened from a local file, the feedback link goes to GitHub’s new issue form.

The SplitShot pages under [splitshot](splitshot/) are independent of the homepage and the story build.

### Jax store links

Both Jax's Jailbreak stories link to the App Store and the CrazyGames demo. “Build a prison” also opens the original game for the Workshop. Each story's Google Play links stay in templates until `/api/jax-play` confirms the public US package, title and $2.99 offer. The server checks a fixed URL and caches a verified offer at the edge for 15 minutes and an unavailable result for 15 seconds. If the price, package or page changes, verify the real listing before updating the check and stories together. Run `node --test scripts/jax-play.test.mjs` for the availability cases and `node scripts/verify.mjs --browser` for both story layouts.
