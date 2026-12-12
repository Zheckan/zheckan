const field = document.querySelector('#year input[type=date]')
const grid = document.querySelector('#year canvas')
const screen = grid.parentElement
const caption = screen.querySelector('output')
const slider = document.querySelector('#day')
const scale = document.querySelector('#scale')
const day = 86400000
const now = new Date()
// Calendar arithmetic uses midnight UTC to avoid gaps at daylight saving boundaries.
const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
field.value = now.getFullYear() + '-01-01'
const format = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
let start, count, pending
let x = .5, y = .56

function paint(canvas, left, top, width) {
  const ctx = canvas.getContext('2d')
  const step = width / 19
  const active = slider.valueAsNumber
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i === active ? '#ef915f' : i < active ? '#f5f4ed' : '#504e49'
    ctx.beginPath()
    ctx.arc(left + (i % 19 + .5) * step, top + (Math.floor(i / 19) + .5) * step, step * .26, 0, Math.PI * 2)
    ctx.fill()
  }
}

function inspect() {
  pending = null
  caption.textContent = format.format(start + slider.valueAsNumber * day)
  grid.getContext('2d').clearRect(0, 0, grid.width, grid.height)
  paint(grid, 0, 0, grid.width)
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
function place() {
  const width = scale.valueAsNumber / 100
  const height = width * 20 / 19 * 1290 / 2796
  x = clamp(x, width / 2, 1 - width / 2)
  y = clamp(y, .28 + height / 2, 1 - height / 2)
  const left = x - width / 2
  const top = y - height / 2
  grid.style.width = width * 100 + '%'
  grid.style.left = left * 100 + '%'
  grid.style.top = top * 100 + '%'
  return { left, top, width }
}
function update() {
  if (!field.valueAsDate) return
  start = field.valueAsNumber
  const end = field.valueAsDate
  end.setUTCFullYear(end.getUTCFullYear() + 1)
  count = (end - start) / day
  slider.max = count - 1
  slider.value = clamp((today - start) / day, 0, count - 1)
  inspect()
}

// Moving and resizing only position the existing bitmap. Redraw it when the day changes.
grid.onpointerdown = event => {
  if (!event.isPrimary || event.button) return
  const box = screen.getBoundingClientRect()
  const originX = x, originY = y
  grid.setPointerCapture(event.pointerId)
  grid.onpointermove = move => {
    if (move.pointerId !== event.pointerId) return
    x = originX + (move.clientX - event.clientX) / box.width
    y = originY + (move.clientY - event.clientY) / box.height
    place()
  }
}
grid.onlostpointercapture = () => { grid.onpointermove = null }
grid.onkeydown = event => {
  const step = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }[event.key]
  if (!step) return
  event.preventDefault()
  x += step[0] * .03
  y += step[1] * .03
  place()
}
slider.oninput = () => { pending ??= requestAnimationFrame(inspect) }
scale.oninput = place
field.onchange = update
document.querySelector('#year button').onclick = () => {
  const wallpaper = document.createElement('canvas')
  wallpaper.width = 1290
  wallpaper.height = 2796
  const ctx = wallpaper.getContext('2d')
  ctx.fillStyle = '#171715'
  ctx.fillRect(0, 0, wallpaper.width, wallpaper.height)
  const box = place()
  paint(wallpaper, box.left * wallpaper.width, box.top * wallpaper.height, box.width * wallpaper.width)
  wallpaper.toBlob(blob => {
    if (!blob) return
    const download = document.createElement('a')
    download.download = 'my-year.png'
    download.href = URL.createObjectURL(blob)
    download.click()
    setTimeout(() => URL.revokeObjectURL(download.href), 60000)
  })
}
update()
place()
