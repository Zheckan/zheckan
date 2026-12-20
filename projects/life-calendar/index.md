---
title: life-calendar
date: 2026-02-17
description: A phone wallpaper with a dot for every day, updated daily.
link: https://life-on-the-grid.vercel.app/
---
A wallpaper that fills in one dot every morning. I wanted weeks to start on Monday. That was enough of a reason to build a calendar.

<div id="year">
  <div class="lock-screen">
    <output></output><strong>9:41</strong>
    <canvas width="570" height="600" tabindex="0" aria-label="Move the calendar with the arrow keys"></canvas>
  </div>
  <div class="calendar-controls">
    <label>Day <input id="day" type="range" min="0"></label>
    <label>Size <input id="scale" type="range" min="35" max="94" value="78"></label>
    <label>Start <input type="date"></label>
    <button type="button">Save this wallpaper ↓</button>
  </div>
</div>

Slide through the days, resize the dots or drag the grid to move it. Saving gives you a single image without the clock. The date stays in your browser.

## A new wallpaper every morning

[Open Life Calendar](https://life-on-the-grid.vercel.app/), pick a layout and copy its wallpaper URL. Set up a daily automation in Shortcuts on iPhone or MacroDroid on Android to fetch that image and set it as your wallpaper.

The preview shows days. The full calendar can also show months, quarters, weeks of your life or a countdown to a deadline.

<link rel="stylesheet" href="year.css">
<script type="module" src="year.js"></script>
