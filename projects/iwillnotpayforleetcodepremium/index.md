---
title: iwillnotpayforleetcodepremium
date: 2026-04-29
description: LeetCode practice on my own machine, with AI as a coach that doesn't give the answer away.
link: https://github.com/Zheckan/iwillnotpayforleetcodepremium
---

## Find the empty seat

A row has seats numbered 1 to 7. Six tickets have been scanned, in this order.

`4  2  6  1  7  3`

Which seat is empty? Now imagine ten million seats. Can you do it in one pass with only a few numbers in memory?

<div id="coach">
  <p hidden>Start smaller. If the tickets arrived in order, what would you know about the entire row before anyone arrived?</p>
  <p hidden>What can you add up without caring which ticket comes first?</p>
  <p hidden>Pair the first seat with the last, then the second with the second to last. What does each pair add up to?</p>
  <button type="button">I’m stuck</button>
  <label>Empty seat <input inputmode="numeric" size="2" maxlength="1"></label>
  <output aria-live="polite"></output>
</div>

## A little less help

Asking for a hint can cost you the best part of a problem. Once someone shows you the solution, you can’t unsee it.

These three hints are handwritten. The practice tool runs locally and uses an AI coach to nudge you along while you work.

<style>
.page h1, .date { overflow-wrap: anywhere; }
#coach p { padding: .65em 0; border-top: 1px solid var(--line); }
#coach button, #coach input { border: 0; background: none; font: inherit; color: inherit; border-bottom: 1px solid currentColor; }
#coach label { margin-left: .75em; font: .85rem var(--mono); }
#coach output { display: block; color: var(--muted); margin-top: .6em; }
</style>
<script type="module">
const coach = document.querySelector('#coach')
const hint = coach.querySelector('button')
hint.onclick = () => {
  coach.querySelector('p[hidden]').hidden = false
  hint.textContent = 'Another hint'
  hint.hidden = !coach.querySelector('p[hidden]')
}
coach.querySelector('input').oninput = event => {
  const seat = event.target.value
  coach.querySelector('output').textContent = !seat ? '' : seat === '5' ? 'Yes. How would you check ten million?' : 'Try again. Check the scanned tickets.'
}
</script>
