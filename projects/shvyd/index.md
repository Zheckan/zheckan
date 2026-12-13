---
title: shvyd
date: 2026-10-02
description: Translates the text you select, in a small popup beside it, in any Chromium browser.
link: https://github.com/Zheckan/shvyd
---

Shvyd is a Chromium extension. Select text on a website, click Translate and read the translation beside the original. The popup picks up the page’s colours.

![Shvyd showing a Ukrainian translation under the selected English text](popup.png)

## Try a sentence

Select part of the sentence or tap a word, then choose Translate. The first word is my surname in Ukrainian.

<div id="translation">
  <p lang="uk">Жайворонок співає над полем.</p>
  <output hidden></output>
  <button type="button">Translate the sentence</button>
</div>

This example uses four handwritten translations. In the [extension](https://github.com/Zheckan/shvyd/releases/latest), you can switch languages, copy the result or move the popup out of the way. Only clicking Translate sends the selection for translation.

<link rel="stylesheet" href="translation.css">
<script type="module" src="translation.js"></script>
