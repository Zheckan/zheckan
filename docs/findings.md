# Findings

This document records what agents and humans learn while working in this
repository: concise, verified, project-wide surprises, recurring sources of
confusion, and non-obvious constraints.

## How to record

- Verify before recording: run the command or read the file that proves it.
- Record outcomes and durable facts, not the steps taken to discover them.
  This document is not a work log.
- Never record secrets or credentials.
- Correct or remove a finding as soon as it stops being true. A stale finding
  is worse than a missing one.
- Keep each finding short enough that the next reader can act on it without
  asking how.

## FINDINGS

- Cloudflare builds with Node 22 unless `.node-version` says otherwise, and `import.meta.main` is
  missing on older Node 22 releases. `build.js` checks `process.argv[1]` instead, so `pnpm build` never quietly
  builds nothing.
- `document.startViewTransition` rejects its `ready` and `finished` promises when the viewport changes mid-way,
  for example when a phone rotates. Catch both, as `transition()` in `reader.js` does.
- A touch listener that must call `preventDefault()` has to be registered, non-passive, before the touch starts.
  Adding it in `pointerdown` is too late, and the page scrolls anyway (`photos.js`).
- An `<img>` with `srcset` reports `naturalWidth` in CSS pixels at the density it picked, not the file's width.
- sharp's prebuilt binaries can't decode HEIC. Post photos must be JPEG, PNG or WebP.
- The site is a Cloudflare Worker with static assets, not a Pages project. Without `wrangler.jsonc`,
  `wrangler deploy` stops with "Missing entry-point" and the Workers Builds check fails. The Worker's name in the
  dashboard must match `name` there. PR branches run `wrangler preview` instead, which fails without a `previews`
  block. A user-owned token with Workers Builds Configuration: Edit reads the build logs through the API;
  Read isn't enough.
- `text-box: trim-both cap alphabetic` trims a side-note number to its cap height, yet Chrome and Safari still
  draw the digit about 0.7px low in an 11px mono font. `.aside-mark` makes up for it with less padding on top,
  measured from 10x screenshots. Re-measure if its font or size changes.
- Chrome on a Mac can't reach SF Mono by name unless the reader installed it, so code shows in Menlo there; Safari
  reaches it through `ui-monospace`. SF Pro is the system font, so `-apple-system` and `BlinkMacSystemFont` reach
  it in both.
- On iPhone, `touch-action` on `body` doesn't reach an `overflow: auto` box: a drag on one that has nothing to
  scroll moves the page. A held homepage gives such a list `touch-action: pinch-zoom` too. Never scroll a page
  back from a `scroll` handler to hold it; on a real iPhone that fights the finger and the page shakes.
- `touch-action` stops a page scrolling on iPhone, but not Safari's own window gestures: the window still
  bounces, and a drag down shrinks it towards the tab overview. A non-passive `touchmove` listener that calls
  `preventDefault()` for one finger stops both (`index.html`).
- Harper's lint positions count Unicode characters, not JavaScript's UTF-16 units, so `post-review.mjs` maps them
  through `Array.from(text)`. A word added with `importWords` doesn't cover its possessive: `DOU` and `DOU's`
  both go in `posts/words.txt`. Harper's `UseTitleCase` rule is off, since headings here are in sentence case.
- Clef's `score` answer is a probability-weighted level that can land between levels (3.6 of 4), not a whole
  number. On two made-up posts, a finished one scored 3.6 and rough notes 0.4, with every yes-or-no question on
  the right side of 0.5.
- Image-generated keyframes drift in scale and in proportion between sheets: the skylark's flight frames had a
  head 0.57 the size of its perched one but a bigger body, so scaling the whole sheet by the head made it grow
  1.5× on takeoff. Scale each frame by its beak-to-rump span, then correct the head locally, and put every pose
  on one canvas with one anchor (`design/bird-frames/PROMPTS.md`, `design/wire-birds/PROMPTS.md`).
- Letters aren't flat on top: a 4 slopes, an 0 is round, and there are gaps between letters, so a ledge at the
  height of the tallest letter leaves birds and seeds floating. birds.js draws each letter on a canvas to get the
  real edge, column by column.
- A skylark's beak reaches 12px past its feet. With seeds 14px apart, backing up to peck one puts its feet
  closer to the other. Picking again after each hop can trap it in a loop even on flat ground. Keep the
  seed through turns and hops, and release it if the bird flies away before pecking.
- Two points on the same letter ledge can be a whole stroke apart vertically. Check both axes from
  the beak when a seed lands and when the bird pecks. A blocked hop gives no guarantee of contact.
- style.css is global, so birds.js's class names share a namespace with reader.js's. A skylark from birds.js
  with the class `lark flying` picked up the carried skylark's `.lark.flying` (fixed position, 1.25× scale) and
  jumped and grew in flight. birds.js uses `skylark` and `power-line`; grep style.css before naming a class.
- To try the site with made-up posts, copy the files into a scratch folder; don't symlink them. `build()` copies a
  symlinked `index.html` or `img/` into `dist/` as a link, and then writes the post list and resized photos
  through it into the repo.
- Safari on iPhone (iOS 26 and later) tints its top and bottom bars from a popover's or dialog's `::backdrop`
  while it's open: the bars turn solid and keep their colour when the page's theme changes under them.
  `.reader::backdrop { display: none }` keeps the bars showing the page, and light dismiss still works.
  Checked in the iOS 27.2 simulator.
- Safari on iPhone shows a page only between its status bar and toolbar while it's scrolled to the top, and
  ignores `viewport-fit=cover` in a normal tab: a fixed layer stretched past the screen's edges and a background
  image on the root don't reach under the bars. Scrolled content does show through both bars, so the homepage
  is a little taller than the screen on touch screens and scrolls itself to the middle (`--above`, `--below`).
  A programmatic scroll leaves Safari's toolbar full size. The bars' solid colour otherwise comes from the
  `background-color` of a fixed element on top at that edge, at least a few pixels tall. Checked in the iOS
  27.2 simulator.
- A view transition that captures the whole page (the default `root` name) leaves the area under Safari's bars
  black on iPhone while it runs, since its snapshot covers only the screen between the bars. The homepage sets
  `view-transition-name: none` on the root, so the page stays live and only the named parts animate.
- Reparenting a dragged photo with `prose.append(photo)` clears pointer capture in Chrome. Capture the
  pointer again after moving the element or the next move and release can go to the text underneath it.
- In phone-sized Chrome a distant Markdown photo without width and height occupied 0 × 0 pixels until
  it loaded. Only lazy-load article images whose dimensions the build knows, so jumps and drags have a target.
- The reader saves only non-default settings. Keep the initial CSS variables, checked controls in
  `template.html` and `DEFAULTS` in `reader.js` in sync. A missing key also covers readers who
  explicitly chose an old default, because the stored value is indistinguishable from a first visit.
- satori sizes its root as `content-box`, so a root at 100% width and height with padding comes out larger than
  the card, and text anchored to its bottom falls off the image. `cards.js` sets `boxSizing: 'border-box'`.
- sharp's own text rendering (`sharp({ text })`) crops each image to the ink, so lines of different words
  don't share a baseline. That's why `cards.js` lays text out with satori instead.
- Apps that show a link preview as a small thumbnail cut the 1200×630 card's sides to about 1.6:1. Text
  within about 100px of the left edge gets cut off.
