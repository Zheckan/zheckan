# Writing for this site

A field guide to the portfolio experiments and the existing reader. PR numbers identify the
experiments. An entry here doesn't mean it shipped. Check the current branch before recommending it.

## Review a draft

1. Read the opening and the outline on their own. A project should tell you what you can do with it
   before you try anything. In a post, look for the observation or question that made the author want
   to write it. Move that sentence up if it's buried.
2. Find where a reader might lose the thread, wonder what changed or want to see the evidence.
   Point to the passage, name the problem and propose a concrete edit in the author's voice. Keep the
   original wording when it already does the job. A short piece can work without any special features.
3. For each suggestion involving the site, check the relevant example below and the actual rendered
   page. Say what the reader will see on a phone. Keep private notes, unsupported personal anecdotes,
   invented dates and guessed camera settings out of published copy.

For example, “I fixed the bird animation” leaves the hard part invisible. “The four has a slope.
The bird was standing on air.” gives the reader a reason to try the contour demo. For an article
about a conference, put the takeaway next to the talk and move optional travel details into a side note.

## What to put in Markdown

- **Sections.** Use sentence-case `##` and `###` headings that make sense out of context. With at least
  two, tapping the skylark or shrinking the type far enough reveals the outline. Check that the titles
  alone tell the story. Each heading gets an id from its words, so `/blog/<slug>/#the-talks` opens at
  “The talks”. Renaming a heading breaks links to it.
- **Background.** Write `The talk started late. ((The previous session ran over.))` when the aside
  is skippable. Tap the number to expand or collapse the note below its line. On wide screens,
  the note stays visible in the margin.
  Keep a necessary qualification in the sentence. Private reminders go in `<!-- comments -->`.
- **Later observations · #48.** Use `((@2026-12-11 A seed can balance on a slope a bird avoids.))`
  for a dated follow-up that adds something to an earlier claim. Correct errors in the main text.
- **Photos · #50, #51.** Put a JPEG, PNG or WebP beside the post. Use a separate paragraph such as
  `![A single car under the streetlights](street.jpg)` for a movable reference. A tap opens the
  full frame. This article gathers its local Markdown photos, including inline ones. All photos
  groups published posts and projects by publication month and labels other sources. A date link
  returns to the image. Tap outside or press Escape to close. Hold and move a standalone photo
  to flow text around it, or release near the column edge to keep it in sight while scrolling.
  Write “the car under the streetlights” instead of relying on “the photo above”.
- **Link previews.** When someone pastes a link into LinkedIn, Messages or a chat app, the card
  shows the title, the description and the first Markdown photo, framed in colour. A page without a
  photo gets a homepage photo behind its title. Put the photo that should stand for the page first,
  and keep the description to one sentence, since the card cuts it off after three lines.
  `pnpm build` puts each card at `preview.jpg` beside its page.
- **Printing · #53.** Alt text doubles as a caption for standalone photos. Print to PDF to check
  captions, inline notes, external URLs, page breaks and numbering. Explain the result of an
  interactive example in words so it survives a printout.
- **Source · #56.** Put a GitHub file link with a line fragment on its own line. Label it with
  the question it answers. The disclosure shows the file and range before the reader opens GitHub.
  Pin a commit so the range still points to the right code.

[How does the bird find the first pixel of ink?](https://github.com/Zheckan/zheckan/blob/70219b6e2fea9f5a5c13f5c36f4bd1516780b94d/birds.js#L113-L122)

- **Commands · #49.** Use ordinary fenced code for one command. When several package managers
  really work, use a `managers` fence with one complete, verified alternative per line. Tapping the
  first word updates compatible blocks and saves the choice. Copy uses the visible command.

```managers
pnpm add sharp
npm install sharp
yarn add sharp
bun add sharp
```

## What the reader does automatically

- **Layout and focus.** Pinch to resize or carry the skylark. Drag a column edge on desktop.
  The column starts centred at the Wide setting (45em, about 100 characters per line) where space
  allows. The browser remembers changes to width and position. Reset restores both defaults. Double-click a paragraph to focus,
  navigate with J/K or arrows and press Escape to leave. A return visit can restore the reading
  position. Keep paragraphs short enough to focus on one thought at a time.
- **Progress · #46, #47.** Drag along the wire to peek, release to return or pull down to stay.
  Tap the time for the estimated finish or time to the next section. A local reading-speed
  estimate adapts with use. Natural section breaks make useful stopping points.
- **Revisions · #55.** A mark can reveal wording from the last visit in this browser. The comparison
  is limited to 100 plain paragraphs and 50,000 characters. Ambiguous changes get a general marker.
  Use an explicit dated note when every reader should see an update.

## Project examples and homepage details

For a project with a live site and a public repository, put the live URL in `link:` and the
repository URL in `github:`. Both links appear under the title and open in a new tab.
With only one destination, use `link:` alone. Projects without a write-up go straight to `link:` from the list.
A project with `draft: true` opens its write-up in local preview and uses `link:` on deploy.

Each demo lives beside its [project Markdown](../projects/). Borrow a pattern only when it explains
a decision or lets someone test the central claim.

| Where | What to try | Editorial use |
| --- | --- | --- |
| [Homepage](../index.html) · #37, #38 | Hold empty space or Space to lift the overlay, drag to pan and release to return. Following the author link back keeps a fitting frame in the same tab. | Check the phone crop, exposure details and contrast. Leave location metadata out. |
| About · #39 | Tap the name on About to switch between English and Ukrainian. Tap again to switch back. | Keep the name legible in both scripts. Leave the switch unlabelled on screen as an Easter egg. |
| [Shvyd](../projects/shvyd/index.md) · #40 | Compare the extension screenshot with selecting a word, then pressing Translate. | Explain the browser extension first. Identify the four-word local example. |
| [Life Calendar](../projects/life-calendar/index.md) · #41 | Slide through days, move and size the grid, save the wallpaper. | Distinguish the downloaded image from the daily automation via Shortcuts or MacroDroid. |
| [Coding coach](../projects/iwillnotpayforleetcodepremium/index.md) · #42 | Ask for hints one at a time. | Optional pattern for teaching a problem. The sample hints are handwritten. |
| [Skellige](../projects/skellige/index.md) · #43 | Run your app alongside a helper. Compare the compact view with the attached and detached minimal views in the clips. | Explain what readers can still recognise when their app competes for space. Distinguish active timers from visible ones. |
| [This website](../projects/zheckan-com/index.md) · #44 | Edit the perch, inspect ink and samples, drop seeds, scrub flight frames, mark the crop and outline text lines. | Drop a few seeds over the zero. Watch a bird back up to peck. Seeds beyond reach fall to the ground. The 404 page has the full flock. |
| Project years · #54 | Tap the year for the date and elapsed time. The site also has a verified milestone. | Use the actual project start date. Only include milestones backed by evidence. |

## Check the result

Run `pnpm check:markdown` to validate all posts and projects, including drafts. It checks metadata,
side notes, command blocks, leftover markup and local links, images and anchors. It builds temporary
copies of the published site and the draft preview, so a link from a published article to a draft
fails. It leaves your preview alone and doesn’t contact external sites. CI runs it in **Build**.
Use backticks around examples of the syntax to show them literally.

Run `pnpm review posts/<slug>` for a post. The automated checks and this editorial review have
different jobs. Preview the page at phone width and desktop, try the interaction you recommend,
and verify that headings, notes, images and links still make sense with JavaScript unavailable.
For a release, check the production build as well. Local previews include drafts.
