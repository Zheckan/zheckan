---
title: shvyd
date: 2026-10-02
description: Select text in a Chromium browser and read the translation beside it.
github: https://github.com/Zheckan/shvyd
---

Shvyd is a Chromium extension. Select text on a website, click Translate and read the translation beside the original. The popup picks up the page’s colors.

![Shvyd showing a Ukrainian translation under the selected English text](popup.png)

Are there thousands of similar extensions? Yes. Is this one different? Based on my research, yes, it is. Shvyd uses the fastest translation API I could find and lets you choose between two of the fastest APIs. It does not store your data (mainly because I don’t want to pay for storage, and I have no use for the data). Most importantly, it adapts to a website’s theme, so you’ll no longer get flashbangs of white pop-ups on dark websites.

The extension is open source. It’s built around the functionality I want and need, and the philosophy of keeping things as simple as possible. You can check it out for yourself. If there’s something you want to add or change, I welcome PRs. However, please understand that I’ll merge only changes I find useful or that won’t get in the way of how I use this extension.

## Try a sentence

Select part of the sentence or tap a word, then choose Translate. The first word is my surname in Ukrainian.

<div id="translation">
  <p lang="uk">Жайворонок співає над полем.</p>
  <output hidden></output>
  <button type="button">Translate the sentence</button>
</div>

This example uses four handwritten translations. In the [extension](https://github.com/Zheckan/shvyd/releases/latest), you can switch languages, copy the result or move the popup out of the way. Only clicking Translate sends the selection for translation.


### Post comments

Please add BYOK((BYOK stands for “bring your own key”)) to this project. Azure offers generous free limits, and I don’t want to pay for it if multiple users will use this extension.

<link rel="stylesheet" href="translation.css">
<script type="module" src="translation.js"></script>
