---
title: life-calendar
date: 2026-02-17
description: A phone wallpaper with a dot for every day, updated daily.
link: https://life-on-the-grid.vercel.app/
---

<div id="year">
  <label>Start the year on <input type="date"></label>
  <canvas width="1140" height="1200" aria-label="One dot per day. Use the arrow keys to explore." tabindex="0"></canvas>
  <output></output>
  <a download="my-year.png">Save wallpaper ↓</a>
</div>

Each dot is one day. Slide across the dots to find a date. Set the start to your last birthday to see the year between birthdays.

The wallpaper is a snapshot made in your browser. The full project updates it daily.

<style>
#year { max-width: 22rem; font: 14px/1.5 var(--mono); }
#year input { background: transparent; color: inherit; border: 0; border-bottom: 1px solid var(--line); font: inherit; }
#year canvas { display: block; width: 100%; touch-action: none; margin: 1rem 0; border-radius: 6px; cursor: crosshair; }
#year output, #year a { display: block; margin-top: .6rem; }
</style>
<script type="module" src="year.js"></script>
