const example = document.querySelector('#translation')
const line = example.querySelector('p')
const popup = example.querySelector('output')
const dictionary = ['skylark', 'sings', 'over', 'the field']
const words = line.textContent.split(' ').map(text => {
  const span = document.createElement('span')
  span.textContent = text
  return span
})
line.replaceChildren()
for (const word of words) line.append(word, ' ')

function translate(selected) {
  for (const word of words) word.classList.toggle('translated', selected.includes(word))
  popup.hidden = !selected.length
  if (popup.hidden) return
  popup.textContent = selected.length === words.length
    ? 'A skylark sings over the field.'
    : selected.map(word => dictionary[words.indexOf(word)]).join(' ')
  const first = selected[0]
  popup.style.top = first.offsetTop - 8 + 'px'
  popup.style.left = Math.min(first.offsetLeft, example.clientWidth - popup.offsetWidth) + 'px'
}

document.addEventListener('selectionchange', () => {
  const selection = getSelection()
  if (!selection.rangeCount || selection.isCollapsed) return
  if (!line.contains(selection.anchorNode)) return translate([])
  const range = selection.getRangeAt(0)
  translate(words.filter(word => range.intersectsNode(word)))
})
line.addEventListener('click', event => {
  if (words.includes(event.target) && getSelection().isCollapsed) translate([event.target])
})
example.querySelector('button').onclick = () => translate(words)
document.addEventListener('pointerdown', event => {
  if (!example.contains(event.target)) translate([])
})
addEventListener('keydown', event => { if (event.key === 'Escape') translate([]) })
addEventListener('resize', () => translate([]))
