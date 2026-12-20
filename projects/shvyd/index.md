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

<h2 id="speed-tests">Speed tests</h2>

Before picking defaults, I timed several translation APIs and models from English to Ukrainian. Each number is the median time in seconds for a complete response across three warm repeats of the same text, including network and response reading.

<div class="benchmarks">

| Provider | 21 words | 90 words | 623 words |
| --- | ---: | ---: | ---: |
| Azure, auto source | 0.157 | 0.481 | 0.398 |
| DeepL speed | 0.242 | 0.758 | 1.007 |
| DeepL quality | 0.281 | 1.003 | 1.315 |
| Groq Qwen3.8 27B | 0.261 | 0.444 | — |
| North Small Translate | 0.331 | 1.023 | 6.303 |
| Gemini 3.5 Flash-Lite | 0.641 | 1.199 | 3.884 |
| DeepSeek V4 Flash | 0.587 | 1.030 | 5.218 |

</div>

These are service-call timings collected on 2 October 2026, not click-to-visible popup timings. Azure and DeepL return complete responses; the other rows stream. Groq started text fastest on the 90-word paragraph at 0.064 s, though its account's 1,000-output-token limit blocked the 623-word repeats. DeepSeek V4 Flash ran with reasoning off via OpenCode Go. Google Cloud Translation was skipped because onboarding asked for payment, so there is no Google timing here.

Azure finished fastest overall and comes with a 2 million character monthly free tier. DeepL was slower, yet handled the sampled idioms more naturally, so Shvyd uses Azure by default and supports DeepL with your own key.

[How were these timings collected?](https://github.com/Zheckan/shvyd/blob/e12eafa7cab65609ecf714dee6b6b02e62879de5/docs/translation-options.md#L28-L46)


### Post comments

Please add BYOK((BYOK stands for “bring your own key”)) to this project. Azure offers generous free limits, and I don’t want to pay for it if multiple users will use this extension.

<link rel="stylesheet" href="translation.css">
<script type="module" src="translation.js"></script>
