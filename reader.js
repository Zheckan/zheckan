// Reading settings on post pages. Each one is a CSS variable or a data attribute on <html>:
//
//   --size      text size in px          pinch, or ⌘/Ctrl + scroll, on the text
//   --measure   column width in em       drag the edge beside the text
//   --offset    0 left, 0.5 centre, 1 right   carry the column by the skylark
//   data-font   sans or serif            the Aa panel
//   data-theme  light, dark or safelight pull the cord, or drop the skylark on it
//
// The Aa panel sets all of them too, for keyboards. Settings are saved in this browser under "reading",
// and the inline script in template.html applies them before the page draws.
const root = document.documentElement
const column = document.querySelector('.column')
const form = document.getElementById('reader')
const hud = document.querySelector('.hud')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

const DEFAULTS = { '--size': 18, '--measure': 32, '--offset': 0, 'data-font': 'sans', 'data-theme': 'auto' }
const UNITS = { '--size': 'px', '--measure': 'em', '--offset': '' }
const WIDTHS = [27, 32, 39]
const POSITIONS = [0, 0.5, 1]

const settings = { ...DEFAULTS }
try {
  for (const [key, value] of Object.entries(JSON.parse(localStorage.getItem('reading')) ?? {})) {
    if (key in DEFAULTS) settings[key] = key in UNITS ? parseFloat(value) : value
  }
} catch {}

function set(changes) {
  Object.assign(settings, changes)
  for (const [key, value] of Object.entries(changes)) {
    if (key in UNITS) root.style.setProperty(key, value + UNITS[key])
    else if (value === DEFAULTS[key]) root.removeAttribute(key)
    else root.setAttribute(key, value)
  }
  for (const input of form.querySelectorAll('input')) input.checked = String(settings[input.name]) === input.value
  column.querySelector('.edge').classList.toggle('left', settings['--offset'] > 0.5)

  const stored = {}
  for (const [key, value] of Object.entries(settings)) {
    if (value !== DEFAULTS[key]) stored[key] = key in UNITS ? value + UNITS[key] : value
  }
  try {
    localStorage.setItem('reading', JSON.stringify(stored))
  } catch {}
}

// A small label at the bottom of the screen that says what just changed.
let hudTimer
function say(text, duration = 1200) {
  hud.textContent = text
  hud.classList.add('shown')
  clearTimeout(hudTimer)
  hudTimer = setTimeout(() => hud.classList.remove('shown'), duration)
}

// Turns off the column's transitions while a gesture changes it, so it follows the hand exactly.
let adjustingTimer
function adjusting() {
  root.classList.add('adjusting')
  clearTimeout(adjustingTimer)
  adjustingTimer = setTimeout(() => root.classList.remove('adjusting'), 250)
}

// Keeps the paragraph at height y in the same place on screen while the text reflows around it.
function keepInPlace(y, change) {
  const x = column.getBoundingClientRect().left + 8
  const anchor = document.elementFromPoint(x, y)?.closest('.prose > *, main > *')
  const before = anchor?.getBoundingClientRect().top
  change()
  if (anchor) scrollBy(0, anchor.getBoundingClientRect().top - before)
}

// The content box of <body>, which the column moves and stretches inside.
function page() {
  const style = getComputedStyle(document.body)
  const left = document.body.getBoundingClientRect().left + parseFloat(style.paddingLeft)
  return { left, width: document.body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const nearest = (value, stops, reach) => stops.find((stop) => Math.abs(stop - value) <= reach) ?? value

// 1. Text size: pinch on a phone or trackpad, or hold ⌘ or Ctrl and scroll.
function resize(size, y) {
  size = Math.round(clamp(size, 14, 32) * 2) / 2
  if (size === settings['--size']) return
  adjusting()
  keepInPlace(y, () => set({ '--size': size }))
  say(`${size}px`)
}

column.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    resize(settings['--size'] * Math.exp(-clamp(event.deltaY, -30, 30) / 300), event.clientY)
  },
  { passive: false },
)

const spread = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
let pinch
column.addEventListener('touchstart', (event) => {
  pinch = event.touches.length === 2 ? { spread: spread(event.touches), size: settings['--size'] } : null
})
column.addEventListener(
  'touchmove',
  (event) => {
    if (!pinch || event.touches.length !== 2) return
    event.preventDefault()
    const [a, b] = event.touches
    resize((pinch.size * spread(event.touches)) / pinch.spread, (a.clientY + b.clientY) / 2)
  },
  { passive: false },
)
column.addEventListener('touchend', () => (pinch = null))
// Safari zooms the whole page on a pinch unless its own gesture event is cancelled.
column.addEventListener('gesturestart', (event) => event.preventDefault())

// 1. Width: drag the edge beside the text. It pulls towards the three preset widths.
function lettersPerLine(width) {
  const style = getComputedStyle(column.querySelector('.prose p') ?? column)
  const context = document.createElement('canvas').getContext('2d')
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const sample = 'The fog came in on Monday and did not leave until Thursday, so it was a good week to write.'
  return Math.round(width / (context.measureText(sample).width / sample.length))
}

const edge = column.querySelector('.edge')
edge.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  edge.setPointerCapture(event.pointerId)
  const { left, width: room } = page()
  const offset = settings['--offset']
  const size = settings['--size']
  const anchorY = innerHeight / 2

  const move = ({ clientX }) => {
    const x = clientX - left
    // The column's free space is shared out by --offset, so a centred column grows on both sides.
    const width = edge.classList.contains('left') ? room - x / offset : (x - room * offset) / (1 - offset)
    const measure = Math.round(nearest(clamp(width / size, 22, room / size), WIDTHS, 0.8) * 10) / 10
    adjusting()
    keepInPlace(anchorY, () => set({ '--measure': measure }))
    say(`${lettersPerLine(Math.min(measure * size, room))} letters per line`)
  }
  const stop = () => {
    edge.removeEventListener('pointermove', move)
    root.classList.remove('dragging-edge')
  }
  root.classList.add('dragging-edge')
  edge.addEventListener('pointermove', move)
  edge.addEventListener('pointerup', stop, { once: true })
  edge.addEventListener('pointercancel', stop, { once: true })
})

// 3. The cord: pull it down and let go to switch the light. It swings back on a spring.
const cord = document.querySelector('.cord')
const knob = cord.querySelector('button')
const rope = cord.querySelector('line')
const ROPE = parseFloat(getComputedStyle(cord).getPropertyValue('--rope'))
const position = { x: 0, y: 0 }
const velocity = { x: 0, y: 0 }
let frame

function drawCord() {
  knob.style.translate = `${position.x}px ${position.y}px`
  rope.setAttribute('x2', 12 + position.x)
  rope.setAttribute('y2', ROPE + position.y)
}

function swing() {
  cancelAnimationFrame(frame)
  if (reduceMotion) {
    position.x = position.y = 0
    return drawCord()
  }
  const step = () => {
    for (const axis of ['x', 'y']) {
      velocity[axis] = (velocity[axis] - 0.12 * position[axis]) * 0.88
      position[axis] += velocity[axis]
    }
    drawCord()
    const moving = Math.abs(position.x) + Math.abs(position.y) + Math.abs(velocity.x) + Math.abs(velocity.y) > 0.05
    if (moving) frame = requestAnimationFrame(step)
  }
  step()
}

const effectiveTheme = () =>
  settings['data-theme'] === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : settings['data-theme']

function switchLight(next = { light: 'dark', dark: 'safelight', safelight: 'light' }[effectiveTheme()]) {
  set({ 'data-theme': next })
  say({ light: 'Lights on', dark: 'Lights off', safelight: 'Darkroom safelight' }[next])
}

// Pulls the cord by itself, for a keyboard press or when the skylark lands on it.
function tug(theme) {
  position.y = 26
  velocity.y = 0
  drawCord()
  switchLight(theme)
  swing()
}

knob.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  knob.setPointerCapture(event.pointerId)
  cancelAnimationFrame(frame)
  const start = { x: event.clientX, y: event.clientY }
  let pulled = false

  const move = ({ clientX, clientY }) => {
    const dy = clientY - start.y
    position.x = clamp((clientX - start.x) * 0.5, -28, 28)
    // The rope stretches a little past its length, then resists.
    position.y = dy < 40 ? Math.max(dy, -8) : 40 + (dy - 40) * 0.25
    pulled ||= position.y > 22
    drawCord()
  }
  const release = ({ clientX, clientY }) => {
    knob.removeEventListener('pointermove', move)
    const tapped = Math.hypot(clientX - start.x, clientY - start.y) < 4
    if (tapped) return tug()
    if (pulled) switchLight()
    swing()
  }
  knob.addEventListener('pointermove', move)
  knob.addEventListener('pointerup', release, { once: true })
})
// A click with no pointer behind it is a keyboard press; pointer pulls are handled above.
knob.addEventListener('click', (event) => event.detail === 0 && tug())

// 2. The skylark: carry it sideways and the column follows a beat behind. Drop it to leave the column there;
// it settles on the left, centre or right when it's close. Drop it on the cord to switch the light.
const lark = document.querySelector('.lark')
const nearCord = (x, y) => {
  const rect = knob.getBoundingClientRect()
  return Math.hypot(x - (rect.left + rect.width / 2), y - (rect.top + rect.height / 2)) < 60
}

lark.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  lark.setPointerCapture(event.pointerId)
  const start = lark.getBoundingClientRect()
  const grab = { x: event.clientX - start.left, y: event.clientY - start.top }
  const { left, width: room } = page()
  const columnLeft = column.getBoundingClientRect().left - left
  const free = room - column.getBoundingClientRect().width
  let moved = false

  const move = ({ clientX, clientY }) => {
    if (!moved && Math.hypot(clientX - event.clientX, clientY - event.clientY) < 4) return
    if (!moved) {
      moved = true
      root.classList.add('carrying')
      lark.classList.add('flying')
    }
    lark.style.left = `${clientX - grab.x}px`
    lark.style.top = `${clientY - grab.y}px`
    column.style.marginLeft = `${clamp(columnLeft + clientX - event.clientX, 0, free)}px`
    root.classList.toggle('lark-near-cord', nearCord(clientX, clientY))
  }

  const drop = ({ clientX, clientY }) => {
    lark.removeEventListener('pointermove', move)
    root.classList.remove('lark-near-cord')
    if (!moved) return lark.animate([{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }], 300)

    // Fly home: measure where the bird is, put it back on its perch, and animate the difference.
    const from = lark.getBoundingClientRect()
    const offset = free > 0 ? parseFloat(column.style.marginLeft) / free : settings['--offset']
    lark.classList.remove('flying')
    lark.style.left = lark.style.top = column.style.marginLeft = ''
    root.classList.replace('carrying', 'settling')
    set({ '--offset': Math.round(nearest(offset, POSITIONS, 0.08) * 100) / 100 })
    setTimeout(() => root.classList.remove('settling'), 700)

    const to = lark.getBoundingClientRect()
    if (!reduceMotion) {
      lark.animate([{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: '0 0' }], {
        duration: 550,
        easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
      })
    }
    if (nearCord(clientX, clientY)) tug(effectiveTheme() === 'light' ? 'dark' : 'light')
  }

  lark.addEventListener('pointermove', move)
  lark.addEventListener('pointerup', drop, { once: true })
  lark.addEventListener('pointercancel', drop, { once: true })
})

lark.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -0.5, ArrowRight: 0.5 }[event.key]
  if (!step) return
  event.preventDefault()
  set({ '--offset': clamp(Math.round((settings['--offset'] + step) * 2) / 2, 0, 1) })
})

// The Aa panel, for keyboards and for the font.
form.addEventListener('change', ({ target }) => {
  set({ [target.name]: target.name in UNITS ? Number(target.value) : target.value })
})
form.querySelector('.reset').addEventListener('click', () => {
  set(DEFAULTS)
  say('Back to the defaults')
})

set({})

// The first visit gets a hint and a little sway of the cord, so the gestures are found.
try {
  if (!localStorage.getItem('reading-hint')) {
    localStorage.setItem('reading-hint', '1')
    setTimeout(() => {
      velocity.x = 3
      swing()
      say(matchMedia('(hover: hover)').matches ? 'Drag the edge of the text, carry the skylark, or pull the cord' : 'Pinch the text, carry the skylark, or pull the cord', 4500)
    }, 800)
  }
} catch {}
