---
title: skellige
date: 2026-09-27
description: Starts several Live Activities with one command, to see how they share the Dynamic Island.
link: https://github.com/Zheckan/skellige
---

How do you test a Live Activity when another app is already using the Dynamic Island? Skellige installs up to three small helper apps on an iPhone Simulator. You can start a timer in each one and watch how much room iOS leaves for your app.

## One activity

Hold the blue lightning bolt and the timer expands. This is An Craite, the first helper.

<button class="clip" type="button" data-clip="expand.gif"><img src="expand.webp" width="720" height="292" alt="A long press expands An Craite’s compact countdown."><span>Play recording</span></button>

## Two activities

Go Home with a second timer running. The orange flame gets its own circle. Look at how much of the first timer still fits.

<button class="clip" type="button" data-clip="split.gif"><img src="split.webp" width="720" height="292" alt="The blue timer shrinks and the orange flame appears beside it on the Home Screen."><span>Play recording</span></button>

Both clips are from an iPhone 18 Pro Max simulator running iOS 27.2. iOS chooses what to show, so an activity can be running even when its icon is missing.

## Try it in Xcode

On a Mac with Xcode installed, run the command below. Pick a simulator and a helper count, then tap Activate Live Activity in each helper.

```sh
npx skellige
```

<style>
.clip { display: block; width: 100%; padding: 0; border: 0; background: none; text-align: left; color: var(--muted); font: 13px var(--mono); cursor: pointer; }
.clip img { width: 100%; }
.clip span { display: inline-block; padding: .6rem 0; text-decoration: underline; text-underline-offset: .25em; }
</style>
<script type="module" src="clips.js"></script>
