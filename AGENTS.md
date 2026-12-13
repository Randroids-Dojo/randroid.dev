# AGENTS.md - Site Conventions for AI Agents

## Repos NOT to showcase on randroid.dev

The following public repos exist but should NOT be added as story cards or playable cards on the site:

- **Godot-Claude-Skills** (`Randroids-Dojo/Godot-Claude-Skills`) - old, not worth showcasing
- **Rumored** (`Randroids-Dojo/Rumored`) - old, not worth showcasing

## Card Ordering

Playable cards and story cards in `index.html` must always be ordered **newest first** (most recently added cards at the top of their section). When adding a new card, place it above all existing cards in the relevant grid (`playable-grid` or `tools-grid`). Blog cards follow the same convention, ordered by publish date descending.

## Dojo TV

- Keep Randy’s face, the channel dial, the trailer and the follow links front and center. Lead with something a visitor can hear, play or see for themselves. Keep the project catalog and earlier writing searchable.
- Follow `README.md`. Edit `scripts/stories.mjs` and rebuild. Never hand-edit the generated story block, story pages or RSS feed. Preserve published IDs, dates and links. Put the newest story first and rotate `spotlight` for a hands-on pick.
- A private build can be a story when there is public evidence or a cleared excerpt. Publish only material fit for the public web. Never paste internal notes, unpublished URLs, private source, credentials or personal data.
- The counts in the `#play`, `#tools` and `#blog` summaries must match the entries in their grids. There are no hero counters.
- Run `node scripts/verify.mjs` before publishing and `node scripts/verify-live.mjs` from the released revision afterward. Exercise the live lead and follow controls without posting feedback.
