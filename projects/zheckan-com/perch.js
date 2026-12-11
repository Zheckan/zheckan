// The isolated frame runs the same letter sampler and flock as the missing page.
const word = document.querySelector('#word')
const field = document.querySelector('input')
const face = document.querySelector('#face')
const trace = document.querySelector('canvas')
let mode = 0

function outlineInk() {
  const shape = letterTops(word)
  trace.width = innerWidth
  trace.height = innerHeight
  const pen = trace.getContext('2d')
  pen.fillStyle = '#d06638'
  if (mode && shape) shape.tops.forEach((y, x) => {
    if (!isFinite(y) || (mode === 2 && x % 5)) return
    pen.fillRect(shape.left + x, shape.top + y - 3, mode === 1 ? 1 : 2, 2)
  })
  document.querySelector('output').textContent = ['Ink', 'First ink in each column', 'Every fifth sample'][mode]
}
let landing
function redraw() {
  for (const seed of seeds) eat(seed)
  word.textContent = field.value.trim() || '404'
  word.style.fontSize = '100px'
  word.style.fontSize = Math.min(100, 100 * (innerWidth - 36) / word.scrollWidth) + 'px'
  outlineInk()
  if (reduceMotion) perch()
  else {
    clearTimeout(landing)
    if (!resident.away && !resident.move?.leaving) leave(resident, performance.now())
    wake()
    // A visitor typing a word should see the result before the usual 12–25 second rest.
    landing = setTimeout(() => {
      const now = performance.now()
      if (resident.away) enter(resident, now)
      if (ledgeOf('perch')) goHome(resident, now)
      else fly(resident, innerWidth / 2, innerHeight - 6, now, { ledge: 'ground' })
      wake()
    }, 850)
  }
}
word.onclick = () => {
  mode = (mode + 1) % 3
  outlineInk()
}
field.oninput = redraw
field.form.onsubmit = event => event.preventDefault()
face.onclick = () => {
  word.style.fontFamily = face.textContent === 'Serif' ? 'var(--serif)' : 'var(--sans)'
  face.textContent = face.textContent === 'Serif' ? 'Sans' : 'Serif'
  redraw()
}
addEventListener('resize', redraw)
