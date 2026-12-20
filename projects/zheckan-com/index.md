---
title: zheckan.com
date: 2026-11-29
description: A Markdown blog where you can move a photo and watch the text flow around it.
link: https://github.com/Zheckan/zheckan
---

You're looking at it. It's a simple portfolio site with a bunch of little Easter eggs. Like what, you ask? Double-click this paragraph, then move your cursor over the text or use the up and down arrow keys.

How's your ADHD now? Easier to read? Yeah, those little things.

## How to stand on a four

I wanted a few bird-related Easter eggs((since my surname means "skylark" in Ukrainian.)), so I needed a place for the birds to live.

A bird should be able to stand on a number. The first version gave the entire line of text a flat top. That worked remarkably well, provided you didn’t look at the bird’s feet. ((@2026-12-11 The same measurements now tell each grain where to land. A seed can balance on a slope that a bird would avoid.))

<iframe title="Type a perch, inspect its edge and drop seeds" src="perch.html" style="border:1px solid var(--line);width:100%;height:315px;border-radius:6px"></iframe>

Tap the letters to see their outline, then tap again to see the individual measurements. Type a different word or switch fonts. Tap the empty space above the letters to drop some grain.

A four has a slope, a zero has a curve, and the space between them has no business holding up a bird. The useful question turned out to be very small. At this particular horizontal position, how far can a seed fall before it hits ink?

The browser draws each letter on a spare canvas. Read the pixels down each column until the first dark one. Keep that height. A seed needs one answer. A bird needs a little stretch where the answers are almost the same, enough room for both feet.

[Finding the first ink in a column](https://github.com/Zheckan/zheckan/blob/70219b6e2fea9f5a5c13f5c36f4bd1516780b94d/birds.js#L113-L122)

## Six frames

<div class="wing-study">
  <span></span>
  <input type="range" min="0" max="5" value="0" aria-label="Flight frame">
  <output>01 / 06</output>
</div>

Scrub through the poses. The first four make a wingbeat. Then come the glide and the landing.

A different drawing for every pose creates a peculiar problem. A perfectly convincing flying bird can turn into a completely different bird the instant it lands. Match the size of the head and the body can grow instead. The distance from beak to rump is a better place to start. The last adjustment is where the feet touch down.

## What fits in a photograph

![A car on a street at night](/img/bg/street-1280.webp)

<label class="study"><input type="checkbox" id="crop"> Mark the phone crop</label>

On a narrow screen, the middle of this photograph misses the cars. The strip marks the three-quarter-width portrait file that the homepage prepares for a phone. An even narrower screen sees just part of that strip.

## What fits beside it

<label class="study"><input type="checkbox" id="lines"> Show the text rectangles</label>

Each rectangle follows one line of type. Move the photograph through the text to see a single line split into two.

![Mountains beyond the trees](/img/bg/mountain-1280.webp)

Pick up this photograph and move it over this paragraph. On a phone, hold it for a moment first. The space it leaves behind closes up and the text has to find a way around it. Try moving it a few pixels at a time near the edge of a line.

A line can have two pieces, one on either side of the picture. Sometimes there is just enough space on the left for a single word. Move the picture a little farther and that word has to go somewhere else. Moving that one word can change every line that follows.

The rest of the article stays ordinary text. Only paragraphs that meet the photograph need to be measured again. Double-click the photograph to put it back.

## An empty page

The birds still have a place of their own. [Visit the missing page](/404.html) and leave them a handful of seeds.

<link rel="stylesheet" href="study.css">
<script type="module" src="study.js"></script>

## The two pieces

For a separate experiment with movable text and build-time photos, these are the two packages to start with. Tap the package manager in either command to change both.

```managers
pnpm add @chenglou/pretext
npm install @chenglou/pretext
yarn add @chenglou/pretext
bun add @chenglou/pretext
```

```managers
pnpm add sharp
npm install sharp
yarn add sharp
bun add sharp
```
