<!-- zrub:agents-project-guide:start -->
## Project overview

Yevhenii Zhaivoronok's personal site at https://zheckan.com: a homepage with a random grayscale photo, and a
blog. Plain HTML, CSS and browser JavaScript with no framework and no bundler. `build.js` turns markdown posts
into pages in `dist/`, and a Cloudflare Worker (Workers Builds, `wrangler.jsonc`) publishes `main`.

The owner reads mostly on a phone. Reader features are hidden, useful interactions a reader stumbles on
(pinch to resize, tap the skylark for the outline, side notes in the margin), never gimmicks or big buttons.
The logo is the skylark in `img/logo.svg`.

## Important paths and conventions

- `posts/<slug>/index.md` is a post, with its photos beside it. `pnpm new "Title"` makes one from
  `posts/template.md` as a draft. `build.js`'s header documents the frontmatter and markdown extras:
  `((side notes))` and `<!-- notes to self -->`.
- `projects/<slug>/index.md` is a project, written like a post (`build.js`'s header has the fields). With text
  under its frontmatter it gets a page at `/projects/<slug>/`; without, the lists link straight to its `link:`.
- `template.html` wraps every post and the blog index. Its inline head script applies saved reading settings
  before paint, so they live in `localStorage` under `reading` as CSS variables and `data-` attributes.
- `reader.js` holds every reading interaction; the comment at its top lists them. `photos.js` lets readers
  move photos, with text flowed around them by Pretext, which the build copies to `dist/vendor/pretext/`.
- `cards.js` draws each page's link preview card at build time, `preview.jpg` beside the page and `/img/og.jpg`
  for the homepage. satori lays out the text with the Inter fonts in `fonts/`, and sharp adds the photo.
- `images.js` resizes photos at build time and caches the results in `node_modules/.cache/zheckan-images/`.
  The homepage photo sizes appear in both `images.js` and `index.html`; a test keeps them in step.
- The site address lives in `SITE_URL` in `build.js` and in `index.html`'s link preview tags.
- The owner's email address stays off the site and out of requests to outside services.
- Work goes in stacked PRs, managed with `gh stack` (`gh stack add <branch>` for the next layer, `gh stack submit`
  to push and open its PR in the GitHub stack). Only a bigger change gets a new PR; small follow-ups and fixes go
  on the branch being worked on. The owner merges them bottom-up when they ask.
- Commit messages follow Conventional Commits (`feat: …`, `fix: …`, `docs: …`, `chore: …`), with a body that says
  why when it isn't obvious.
- New dependencies are pinned exactly, to a release at least two weeks old.

## Development and verification

- `pnpm test` runs every `*.test.js` with `node --test`.
- `pnpm check:markdown` validates posts and projects, including drafts, against temporary builds.
  CI runs it in the Build job before the production build.
- `pnpm preview` serves the site with drafts on port 2442 and rebuilds on every page load.
  `pnpm preview:phone` also serves it to the Wi-Fi network. The owner often has their own preview running on
  2442; start yours with `PORT=2443`, and stop only that one when done (`lsof -ti tcp:2443 -sTCP:LISTEN | xargs kill`),
  never with `pkill`, which also stops the owner's.
- Check UI changes in a browser at phone size with touch (390×844, 3x) as well as desktop. Reader gestures need
  real touch events, such as Playwright's `hasTouch` and CDP `Input.dispatchTouchEvent` for pinches.
- CI runs `Tests` and `Build` as separate checks on every PR (`.github/workflows/ci.yml`). Labels come from
  the Clef workflow in `.github/workflows/labels.yml`.
- A PR that changes a post gets a review comment from `.github/workflows/post-review.yml`: plain checks, Harper
  for spelling and grammar, and Clef on whether it's ready. `pnpm review posts/<slug>` prints the same review
  locally, with Clef only when `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` are set. Names Harper doesn't
  know go in `posts/words.txt`.

## FINDINGS

Findings live in `docs/findings.md`. Read it before starting and record new
findings there.

## Installed by zrub

This editable section was installed by
[zrub](https://github.com/Zheckan/zrub#readme).

- Agent maintenance manual (updates, reinstallation, the GitHub standard):
  `docs/project-guides/zrub.md`
- When creating or restructuring TypeScript CI, read the CI setup guide and
  confirm whether the user prefers separate check results or lower runner
  usage: https://github.com/Zheckan/zrub/blob/main/resources/typescript-ci-setup/typescript-ci-setup.md
- GitHub repository setup standard (repository settings, the
  `main-protection` branch ruleset, and release-tag protection, with the exact
  `gh api` commands): https://github.com/Zheckan/zrub/blob/main/resources/github-repo-setup-profile/github-repo-setup-profile.md
<!-- zrub:agents-project-guide:end -->

## Writing and feature reviews

When drafting, editing or reviewing a post or project, read [Writing for this site](docs/writing.md).
Use its examples to suggest specific edits that suit the passage. When adding, changing or dropping a
reader interaction or project demo, update the corresponding entry so future reviews reflect the checkout.
