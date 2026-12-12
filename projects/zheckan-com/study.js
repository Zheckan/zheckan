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
