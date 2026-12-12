const slider = document.querySelector('.wing-study input')
slider.oninput = () => {
  slider.previousElementSibling.style.maskPosition = slider.value * 20 + '% 0'
  slider.nextElementSibling.textContent = '0' + (slider.valueAsNumber + 1) + ' / 06'
}

// Give native text the same visible boundaries as the positioned fragments in photos.js.
// Wrapping the inline content leaves line breaking and selection to the browser.
const toggle = document.querySelector('#lines').closest('.prose > *')
for (let block = toggle.nextElementSibling; block && !block.matches('h2'); block = block.nextElementSibling) {
  if (!block.matches('p') || block.querySelector('img')) continue
  const lines = document.createElement('span')
  lines.className = 'sample-lines'
  lines.append(...block.childNodes)
  block.append(lines)
}

// Two fixed examples for this write-up. New posts never need an edition.
const versions = document.createElement('details')
versions.className = 'editions'
versions.innerHTML = '<summary>Earlier layouts</summary><label><input type="range" min="0" max="2" value="2" aria-label="Reader edition"><output>Today</output></label>'
document.querySelector('.date').after(versions)
const dial = versions.querySelector('input')
function browseEdition() {
  const n = dial.valueAsNumber
  const name = ['First blog · 708fb55', 'First reader · f3c16db', 'Today'][n]
  versions.querySelector('output').textContent = name
  dial.setAttribute('aria-valuetext', name)
  document.documentElement.dataset.edition = ['first', 'early', 'today'][n]
  placeNotes()
}
dial.oninput = browseEdition
versions.ontoggle = () => {
  if (!versions.open) {
    dial.value = 2
    browseEdition()
  }
}
