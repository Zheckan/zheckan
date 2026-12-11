const field = document.querySelector('#year input')
const grid = document.querySelector('#year canvas')
const caption = document.querySelector('#year output')
const save = document.querySelector('#year a')
const day = 86400000
const now = new Date()
// Do the arithmetic with UTC midnights so a daylight saving change never costs a dot.
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
field.value = now.getFullYear() + '-01-01'
const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
let start, count, position

function paint(canvas, highlight) {
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#171715'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const step = canvas.width / 19
  const top = (canvas.height - 20 * step) / 2
  for (let i = 0; i < count; i++) {
    const date = start + i * day
    ctx.fillStyle = date === today ? '#ef915f' : date < today ? '#f5f4ed' : '#504e49'
    ctx.beginPath()
    ctx.arc((i % 19 + .5) * step, top + (Math.floor(i / 19) + .5) * step, step * .26, 0, Math.PI * 2)
    ctx.fill()
    if (i === highlight) {
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 5
      ctx.stroke()
    }
  }
}

function inspect(index) {
  position = Math.max(0, Math.min(count - 1, index))
  caption.textContent = format.format(start + position * day) + ' · Day ' + (position + 1) + ' of ' + count
  paint(grid, position)
}
function update() {
  if (!field.valueAsDate) return
  start = field.valueAsNumber
  const end = field.valueAsDate
  end.setUTCFullYear(end.getUTCFullYear() + 1)
  count = (end - start) / day
  inspect((today - start) / day)
  const wallpaper = document.createElement('canvas')
  wallpaper.width = 1290
  wallpaper.height = 2796
  paint(wallpaper)
  save.href = wallpaper.toDataURL()
}
function point(event) {
  const box = grid.getBoundingClientRect()
  const step = box.width / 19
  const column = Math.max(0, Math.min(18, Math.floor((event.clientX - box.left) / step)))
  inspect(column + 19 * Math.floor((event.clientY - box.top) / step))
}
grid.onpointerdown = event => {
  grid.setPointerCapture(event.pointerId)
  point(event)
}
grid.onpointermove = event => { if (grid.hasPointerCapture(event.pointerId)) point(event) }
grid.onkeydown = event => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -19, ArrowDown: 19 }[event.key]
  if (!step) return
  event.preventDefault()
  inspect(position + step)
}
field.onchange = update
update()
