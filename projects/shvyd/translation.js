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

const action = example.querySelector('button')
let selection = []
function select(selected) {
  selection = selected
  popup.hidden = true
  action.textContent = selected.length ? 'Translate selection' : 'Translate the sentence'
  for (const word of words) word.classList.toggle('translated', selected.includes(word))
}

action.onclick = () => {
  const selected = selection.length ? selection : words
  popup.hidden = false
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
  if (!line.contains(selection.anchorNode)) return select([])
  const range = selection.getRangeAt(0)
  select(words.filter(word => range.intersectsNode(word)))
})
line.addEventListener('click', event => {
  if (words.includes(event.target) && getSelection().isCollapsed) select([event.target])
})
document.addEventListener('pointerdown', event => {
  if (!example.contains(event.target)) select([])
})
addEventListener('keydown', event => { if (event.key === 'Escape') select([]) })
addEventListener('resize', () => select([]))
