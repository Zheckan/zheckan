---
title: skellige
date: 2026-09-27
description: See how your Live Activity fits when another app shares the Dynamic Island.
link: https://www.npmjs.com/package/skellige
github: https://github.com/Zheckan/skellige
---

Your workout timer looks fine in the Dynamic Island. Then a food delivery starts. Can you still tell at a glance how long you’ve been running?

Skellige lets you try that on an iPhone Simulator. Start your app’s Live Activity, then use Skellige to start a timer in another app. Now the two apps compete for the same space.

## When your app has the island to itself

The compact view has room on both sides of the camera. In this recording, the blue bolt sits on the left and the countdown on the right. Press and hold to see the expanded view.

<button class="clip" type="button" data-clip="expand.gif"><img src="expand.webp" width="720" height="292" alt="A long press expands An Craite’s compact countdown."><span>Play recording</span></button>

## What fits in the circle?

Start a second activity and watch the orange flame appear beside the island. Both apps now use their minimal view. One is attached to the island. The other gets a small circle of its own.

Would you recognise your app in that circle? Try starting the other timer first, then yours. Check what’s still legible in each position.

<button class="clip" type="button" data-clip="split.gif"><img src="split.webp" width="720" height="292" alt="The blue timer shrinks and the orange flame appears beside it on the Home Screen."><span>Play recording</span></button>

Both recordings use Skellige’s own timers on an iPhone 18 Pro Max simulator running iOS 27.2.

## Three running, two visible

On supported models, [iOS can show up to three activities](https://developer.apple.com/design/human-interface-guidelines/live-activities) at once, with a circle on either side. It decides which ones appear.

In [one test on an iPhone 18 Pro simulator](https://github.com/Zheckan/skellige/blob/main/docs/stage-3-findings.md), a test app and two helpers all had live activities running. Only two appeared. When the first helper stopped, the second took its place.

## Try it with your app

On a Mac with Xcode installed, run this command and pick the simulator you use for your app.

```sh
npx skellige
```

Choose one to three helpers. Open a helper and tap **Activate Live Activity**, then go Home to compare it with your own. Tap the same button again to stop the timer.

<style>
.clip { display: block; width: 100%; padding: 0; border: 0; background: none; text-align: left; color: var(--muted); font: 13px var(--mono); cursor: pointer; }
.clip img { width: 100%; }
.clip span { display: inline-block; padding: .6rem 0; text-decoration: underline; text-underline-offset: .25em; }
</style>
<script type="module" src="clips.js"></script>
