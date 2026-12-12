// Reading settings on post pages. Each one is a CSS variable or a data attribute on <html>:
//
//   --size      text size in px          pinch, or ⌘/Ctrl + scroll, on the text; on a phone, carry the skylark
//   --measure   column width in em       drag either edge of the text
//   --offset    0 left, 0.5 centre, 1 right   carry the column by the skylark
//   data-font   sans or serif            the Aa panel
//   data-theme  auto, light, dark or safelight   the Aa panel
//
// The Aa panel sets all of them too, for keyboards. Settings are saved in this browser under "reading",
// and the inline script in template.html applies them before the page draws.
//
// Further down are things a reader finds by accident: shrinking the text past its smallest size, or tapping
// the skylark, folds the post into its outline; a skylark on a wire at the top shows how far along the reader
// is and how many minutes are left; the post reopens where the reader stopped; a double-click on a paragraph
// dims the rest, and with a mouse the focus follows the pointer; side notes move into the margin when there's
// room; and code blocks have a copy button. photos.js lets a reader move photos.
const root = document.documentElement
const column = document.querySelector('.column')
const prose = document.querySelector('.prose')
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
  placeNotes()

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

// Keeps the text at height y on the screen where it is while the text reflows: the block nearest to y,
// and the same point within it, so a tall paragraph doesn't drift either.
function keepInPlace(y, change) {
  const candidates = [...(prose?.children ?? []), ...document.querySelectorAll('main > :not(.prose)')]
  let anchor = null
  let closest = Infinity
  for (const element of candidates) {
    const rect = element.getBoundingClientRect()
    const distance = rect.height === 0 ? Infinity : Math.max(rect.top - y, y - rect.bottom, 0)
    if (distance < closest) [anchor, closest] = [element, distance]
  }
  const before = anchor?.getBoundingClientRect()
  const share = before ? clamp((y - before.top) / before.height, 0, 1) : 0
  change()
  if (!anchor) return
  const after = anchor.getBoundingClientRect()
  scrollBy(0, after.top + share * after.height - (before.top + share * before.height))
}

// The content box of <body>, which the column moves and stretches inside.
function page() {
  const style = getComputedStyle(document.body)
  const left = document.body.getBoundingClientRect().left + parseFloat(style.paddingLeft)
  return { left, width: document.body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const nearest = (value, stops, reach) => stops.find((stop) => Math.abs(stop - value) <= reach) ?? value

// 1. Text size: pinch on a phone or trackpad, or hold ⌘ or Ctrl and scroll. Keep shrinking past the
// smallest size and the post folds into its outline; zoom back in to unfold it.
const MIN_SIZE = 14
const MAX_SIZE = 32
function resize(size, y) {
  size = Math.round(clamp(size, MIN_SIZE, MAX_SIZE) * 2) / 2
  if (size === settings['--size']) return
  adjusting()
  keepInPlace(y, () => set({ '--size': size }))
  say(`${size}px`)
}

// A scroll gesture is a run of wheel events with no pause longer than this. Its starting size is the one
// the outline gives back when it unfolds.
let wheel = { last: 0, size: 0, push: 0 }
column.addEventListener(
  'wheel',
  (event) => {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    if (event.timeStamp - wheel.last > 400) wheel = { size: settings['--size'], push: 0 }
    wheel.last = event.timeStamp
    const delta = clamp(event.deltaY, -30, 30)

    if (outline.open) return delta < -2 && closeOutline()
    const atSmallest = settings['--size'] === MIN_SIZE && delta > 0
    wheel.push = atSmallest ? wheel.push + delta : 0
    if (wheel.push > 120) return openOutline(wheel.size)
    resize(settings['--size'] * Math.exp(-delta / 300), event.clientY)
  },
  { passive: false },
)

// On a touch screen the text follows the fingers. While pinching, the column scales around the point between
// them like a photo, with a label at the fingers saying the size. Letting go sets that size and rewraps the
// lines, keeping the paragraph under the fingers in place. Pinching past the smallest size fades the
// paragraphs, and letting go then folds the post into its outline. In the outline, spreading two fingers
// unfolds it.
const spread = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const middle = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
const FOLD = 0.75 // pinching the text to this share of the smallest size folds the post
const OPEN = 1.15 // spreading the outline this much opens the post again
const fingers = document.querySelector('.pinch-label')
let pinch = null

function point(text, at) {
  fingers.textContent = text
  // Above the fingers, but never off the edge of the screen.
  fingers.style.left = `${clamp(at.x, 100, innerWidth - 100)}px`
  fingers.style.top = `${Math.max(at.y, 110)}px`
  fingers.classList.add('shown')
}

column.addEventListener('touchstart', (event) => {
  if (event.touches.length !== 2) return
  const at = middle(event.touches)
  const rect = column.getBoundingClientRect()
  pinch = { spread: spread(event.touches), size: settings['--size'], scale: 1, at, folding: false }
  column.style.transformOrigin = `${at.x - rect.left}px ${at.y - rect.top}px`
  root.classList.add('pinching')
})

column.addEventListener(
  'touchmove',
  (event) => {
    if (!pinch || event.touches.length !== 2) return
    event.preventDefault()
    pinch.scale = spread(event.touches) / pinch.spread
    pinch.at = middle(event.touches)

    if (outline.open) {
      column.style.scale = clamp(pinch.scale, 0.9, 1.25)
      return point(pinch.scale > OPEN ? 'Let go to open the post' : 'Spread to open the post', pinch.at)
    }

    const size = pinch.size * pinch.scale
    const canFold = headings.length >= 2
    // 0 at the smallest size, 1 where letting go folds the post.
    const fold = canFold ? clamp((MIN_SIZE - size) / (MIN_SIZE * (1 - FOLD)), 0, 1) : 0
    if (fold === 1 && !pinch.folding) navigator.vibrate?.(8)
    pinch.folding = fold === 1
    root.style.setProperty('--fold', fold)
    column.style.scale = clamp(size, canFold ? MIN_SIZE * FOLD : MIN_SIZE, 32) / pinch.size
    if (fold === 1) point('Let go for the outline', pinch.at)
    else if (fold > 0) point('Keep pinching for the outline', pinch.at)
    else point(`${Math.round(clamp(size, MIN_SIZE, 32))}px`, pinch.at)
  },
  { passive: false },
)

function endPinch(event) {
  if (!pinch || event.touches.length >= 2) return
  const { scale, size: before, at, folding } = pinch
  pinch = null
  fingers.classList.remove('shown')
  root.classList.remove('pinching')
  root.style.removeProperty('--fold')
  const settle = () => {
    column.style.scale = ''
    column.style.transformOrigin = ''
  }

  if (outline.open) {
    settle()
    if (scale > OPEN) closeOutline()
    return
  }
  if (folding) {
    settle()
    return openOutline(before)
  }
  const size = Math.round(clamp(before * scale, MIN_SIZE, 32) * 2) / 2
  // A cross-fade from the scaled text to the rewrapped text, where the browser can.
  transition(() => {
    settle()
    if (size !== before) keepInPlace(at.y, () => set({ '--size': size }))
  })
}
column.addEventListener('touchend', endPinch)
column.addEventListener('touchcancel', endPinch)
// Safari zooms the whole page on a pinch unless its own gesture event is cancelled.
column.addEventListener('gesturestart', (event) => event.preventDefault())

// 1. Width: drag either edge of the text. The other edge stays where it is, and a centred column stays centred.
// The width pulls towards the three preset widths.
function lettersPerLine(width) {
  const style = getComputedStyle(column.querySelector('.prose p') ?? column)
  const context = document.createElement('canvas').getContext('2d')
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const sample = 'The fog came in on Monday and did not leave until Thursday, so it was a good week to write.'
  return Math.round(width / (context.measureText(sample).width / sample.length))
}

for (const edge of column.querySelectorAll('.edge')) {
  edge.addEventListener('pointerdown', (event) => {
    event.preventDefault()
    edge.setPointerCapture(event.pointerId)
    const { left: origin, width: room } = page()
    const size = settings['--size']
    const centred = settings['--offset'] === 0.5
    const leftSide = edge.classList.contains('left')
    // Where the column's edges are now, measured from the left of the page's content area.
    const rect = column.getBoundingClientRect()
    const start = rect.left - origin
    const end = rect.right - origin
    const anchorY = innerHeight / 2

    const move = ({ clientX }) => {
      // The edge moves as far as the pointer does, so it doesn't jump to the pointer when grabbed.
      const moved = clientX - event.clientX
      const x = clamp((leftSide ? start : end) + moved, 0, room)
      let width = centred ? end - start + 2 * (leftSide ? -moved : moved) : leftSide ? end - x : x - start
      width = nearest(clamp(width / size, 22, room / size), WIDTHS, 0.8) * size
      const measure = Math.round((width / size) * 10) / 10
      const changes = { '--measure': measure }
      // The free space beside the column is shared out by --offset, so keeping one edge still means a new offset.
      if (!centred && room - width > 1) {
        const offset = clamp((leftSide ? end - width : start) / (room - width), 0, 1)
        changes['--offset'] = Math.round(nearest(offset, POSITIONS, 0.02) * 1000) / 1000
      }
      adjusting()
      keepInPlace(anchorY, () => set(changes))
      say(`${lettersPerLine(Math.min(width, room))} letters per line`)
    }
    const stop = () => {
      edge.removeEventListener('pointermove', move)
      edge.classList.remove('held')
    }
    edge.classList.add('held')
    edge.addEventListener('pointermove', move)
    edge.addEventListener('pointerup', stop, { once: true })
    edge.addEventListener('pointercancel', stop, { once: true })
  })
}

// 2. The skylark: carry it sideways and the column follows a beat behind. Drop it to leave the column there;
// it settles on the left, centre or right when it's close. Tap it for the outline. Where the column fills the
// screen, as on a phone, there's nowhere to move it, so carrying the bird sizes the text instead, like a slider
// from where it was picked up: the right edge of the screen is the biggest size, the left edge the smallest.
// A pinch does the same, but in Safari it fights the pinch that closes the tab.
const lark = document.querySelector('.lark')

// The outline opens from either skylark, and a second tap closes it. A post without headings has no outline,
// so the bird only hops.
function tapLark(bird) {
  if (outline.open) return closeOutline()
  if (headings.length >= 2) return openOutline(settings['--size'])
  if (!reduceMotion) bird.animate([{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }], 300)
}

lark.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  lark.setPointerCapture(event.pointerId)
  const start = lark.getBoundingClientRect()
  const grab = { x: event.clientX - start.left, y: event.clientY - start.top }
  const { left, width: room } = page()
  const columnLeft = column.getBoundingClientRect().left - left
  const free = room - column.getBoundingClientRect().width
  const sizing = free < 8
  const startSize = settings['--size']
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
    if (sizing) {
      const dx = clientX - event.clientX
      const room = dx < 0 ? event.clientX - 8 : innerWidth - 8 - event.clientX
      const end = dx < 0 ? MIN_SIZE : MAX_SIZE
      resize(startSize + (end - startSize) * clamp(Math.abs(dx) / Math.max(room, 1), 0, 1), clientY)
    } else column.style.marginLeft = `${clamp(columnLeft + clientX - event.clientX, 0, free)}px`
  }

  const drop = () => {
    lark.removeEventListener('pointermove', move)
    if (!moved) return tapLark(lark)

    // Fly home: measure where the bird is, put it back on its perch, and animate the difference.
    const from = lark.getBoundingClientRect()
    const offset = free > 0 ? parseFloat(column.style.marginLeft) / free : settings['--offset']
    lark.classList.remove('flying')
    lark.style.left = lark.style.top = column.style.marginLeft = ''
    root.classList.replace('carrying', 'settling')
    if (!sizing) set({ '--offset': Math.round(nearest(offset, POSITIONS, 0.08) * 100) / 100 })
    setTimeout(() => root.classList.remove('settling'), 700)

    const to = lark.getBoundingClientRect()
    if (!reduceMotion) {
      lark.animate([{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: '0 0' }], {
        duration: 550,
        easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)',
      })
    }
  }

  lark.addEventListener('pointermove', move)
  lark.addEventListener('pointerup', drop, { once: true })
  lark.addEventListener('pointercancel', drop, { once: true })
})

// Enter and Space click the button without any pointer events.
lark.addEventListener('click', (event) => event.detail === 0 && tapLark(lark))

lark.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -0.5, ArrowRight: 0.5 }[event.key]
  if (!step) return
  event.preventDefault()
  set({ '--offset': clamp(Math.round((settings['--offset'] + step) * 2) / 2, 0, 1) })
})

// Runs a change as a View Transition where the browser has them, so the page morphs instead of jumping.
function transition(change) {
  if (!document.startViewTransition || reduceMotion) return change()
  // The browser skips the animation if, say, the phone rotates halfway; the change itself still happens.
  const run = document.startViewTransition(change)
  run.ready.catch(() => {})
  run.finished.catch(() => {})
}

// The outline: every paragraph folds away and the headings stay, numbered, with the section being read
// marked. Picking a heading unfolds the post there. Posts with fewer than two headings don't fold.
const outline = { open: false, size: MIN_SIZE }
const headings = prose ? [...prose.querySelectorAll(':scope > h2, :scope > h3')] : []
headings.forEach((heading, index) => (heading.style.viewTransitionName = `heading-${index}`))

function openOutline(sizeBefore) {
  if (outline.open || headings.length < 2) return
  const here = headings.findLast((heading) => heading.getBoundingClientRect().top < innerHeight * 0.4) ?? headings[0]
  Object.assign(outline, { open: true, size: sizeBefore })
  focusOn(null)
  transition(() => {
    root.classList.add('outline')
    for (const heading of headings) {
      heading.classList.toggle('here', heading === here)
      heading.tabIndex = 0
    }
    scrollTo(0, 0)
  })
  const touch = matchMedia('(hover: none)').matches
  say(touch ? 'The outline. Tap a heading, or spread two fingers' : 'The outline. Pick a heading, or zoom back in', 2500)
}

function closeOutline(target = headings.find((heading) => heading.classList.contains('here'))) {
  if (!outline.open) return
  outline.open = false
  transition(() => {
    root.classList.remove('outline')
    for (const heading of headings) {
      heading.classList.remove('here')
      heading.removeAttribute('tabindex')
    }
    if (outline.size > MIN_SIZE) set({ '--size': outline.size })
    target?.scrollIntoView({ block: 'start' })
  })
}

prose?.addEventListener('click', (event) => {
  const heading = outline.open && event.target.closest('h2, h3')
  if (heading) closeOutline(heading)
})
prose?.addEventListener('keydown', (event) => {
  if (outline.open && event.key === 'Enter' && event.target.matches('h2, h3')) closeOutline(event.target)
})

// Every code block gets a copy button: it shows on hover with a mouse, and always on a touch screen. Built here
// rather than at build time, so a page without this script has no button that does nothing.
for (const pre of prose?.querySelectorAll(':scope > pre') ?? []) {
  const code = document.createElement('div')
  code.className = 'code'
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'copy'
  button.textContent = 'Copy'
  pre.replaceWith(code)
  code.append(pre, button)
  let reset
  button.addEventListener('click', async () => {
    const text = pre.textContent.replace(/\n$/, '')
    let result = 'Copied'
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      result = copyBySelection(pre) ? 'Copied' : 'Selected'
    }
    button.textContent = result
    button.classList.add('done')
    clearTimeout(reset)
    reset = setTimeout(() => {
      button.textContent = 'Copy'
      button.classList.remove('done')
    }, 1600)
  })
}

// The Clipboard API only exists on secure pages, and `pnpm preview:phone` serves plain http over Wi-Fi. There the
// old copy command still works; if even that fails, the code stays selected for the reader to copy.
function copyBySelection(element) {
  const selection = getSelection()
  selection.selectAllChildren(element)
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {}
  if (copied) selection.removeAllRanges()
  return copied
}

// The post remembers where its reader stopped, by paragraph rather than by pixel so it survives a new text
// size, and opens there next time with a mark beside that paragraph. Reaching the end forgets the place.
const blocks = prose ? [...prose.children] : []
const PLACE = `reading-place:${location.pathname}`
const FORGET_AFTER = 60 * 24 * 60 * 60 * 1000

function savePlace() {
  if (root.classList.contains('peeking') || outline.open || blocks.length === 0) return
  const index = blocks.findIndex((block) => block.getBoundingClientRect().bottom > innerHeight * 0.3)
  const finished = scrollY + innerHeight >= document.documentElement.scrollHeight - 40
  try {
    if (index <= 0 || finished) localStorage.removeItem(PLACE)
    else localStorage.setItem(PLACE, JSON.stringify({ index, at: Date.now() }))
  } catch {}
}

let placeTimer
addEventListener('scroll', () => {
  clearTimeout(placeTimer)
  placeTimer = setTimeout(savePlace, 400)
})

function returnToPlace() {
  // A link to a heading, a reload, or the back button already put the reader somewhere on purpose.
  const arrival = performance.getEntriesByType('navigation')[0]?.type
  if (location.hash || arrival === 'reload' || arrival === 'back_forward') return
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(PLACE))
  } catch {}
  const block = saved && Date.now() - saved.at < FORGET_AFTER && blocks[saved.index]
  if (!block) return

  const go = () => scrollTo(0, block.getBoundingClientRect().top + scrollY - innerHeight * 0.3)
  go()
  // Photos above the place can finish loading and push it down. Go again then, unless the reader has moved.
  const landed = scrollY
  addEventListener('load', () => scrollY === landed && go(), { once: true })
  block.classList.add('left-off')
  setTimeout(() => block.classList.remove('left-off'), 6000)
  say('Back where you left off', 2500)
}

// Progress: once the top of the post is out of sight, a smaller skylark rides a wire along the top of the
// screen, as far along as the reader is, with the minutes left at the end of the wire. The reading time under
// the title counts down the same way. Tap the bird for the outline. Both stay still while the outline is open.
const wire = column.querySelector('.wire')
const minutes = document.querySelector('.minutes')
const total = Number(minutes?.dataset.minutes)
const words = blocks.map((block) => block.textContent.split(/\s+/).filter(Boolean).length)
const allWords = words.reduce((sum, count) => sum + count, 0)

// Only count plausible forward progress while the tab is visible. Keep a single blended speed locally.
let pace = 220
let sample
let clockMode = 0
try {
  const saved = Number(localStorage.getItem('reading-wpm'))
  if (saved >= 80 && saved <= 550) pace = saved
} catch {}
function learnSpeed(index) {
  if (document.hidden || outline.open || root.classList.contains('peeking')) {
    sample = null
    return
  }
  const now = performance.now()
  if (sample && sample.index === index) return
  if (sample && index > sample.index) {
    const elapsed = now - sample.time
    const count = words.slice(sample.index, index).reduce((a, b) => a + b, 0)
    const rate = count * 60000 / elapsed
    if (elapsed > 5000 && elapsed < 90000 && rate >= 80 && rate <= 550) {
      pace = Math.round(pace * .85 + rate * .15)
      try { localStorage.setItem('reading-wpm', pace) } catch {}
    }
  }
  sample = { index, time: now }
}
document.addEventListener('visibilitychange', () => { sample = null })

function timeLeft() {
  const index = blocks.findIndex(block => block.getBoundingClientRect().bottom > innerHeight * .3)
  if (index < 0 || (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 40)) return 'Finished'
  learnSpeed(index)
  const next = blocks.findIndex((block, i) => i > index && headings.includes(block))
  const section = clockMode === 2 && next !== -1
  const unread = words.slice(index, section ? next : undefined).reduce((a, b) => a + b, 0)
  const duration = unread / pace
  if (clockMode === 1) {
    const finish = new Date(Date.now() + 60000 * duration)
    return 'Finish by ' + finish.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
  const estimate = duration < 1 ? '<1 min' : Math.ceil(duration) + ' min'
  if (clockMode === 2) return estimate + (section ? ' to next section' : ' to end')
  return estimate + (index === 0 ? ' read' : ' left')
}

let progressFrame
let shown
function progress() {
  progressFrame = null
  if (outline.open) return
  const read = clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight), 0, 1)
  wire.style.setProperty('--read', read)
  const text = timeLeft()
  const label = wire.querySelector('.remaining')
  if (text !== shown) shown = minutes.textContent = label.textContent = text
  label.classList.toggle('before', read > 0.5)
}

if (prose && minutes && allWords > 0) {
  wire.hidden = false
  for (const control of [minutes, wire.querySelector('.remaining')]) {
    control.tabIndex = 0
    control.setAttribute('role', 'button')
    control.title = 'Switch between time left, finish time and next section'
    control.onclick = () => {
      clockMode = (clockMode + 1) % 3
      progress()
    }
    control.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      control.click()
    }
  }
  setInterval(() => { if (!document.hidden && clockMode === 1) progress() }, 30000)
  // The wire shows only after the perch, with the skylark on it, has scrolled out of sight.
  new IntersectionObserver(([entry]) => root.classList.toggle('aloft', !entry.isIntersecting)).observe(column.querySelector('.perch'))
  addEventListener('scroll', () => (progressFrame ??= requestAnimationFrame(progress)), { passive: true })
  addEventListener('resize', progress)
  wire.querySelector('.wire-lark').addEventListener('click', (event) => tapLark(event.currentTarget))
  progress()
}

// Focus: double-click a paragraph and the rest of the post dims. With a mouse, the focus then follows the
// pointer up and down the text. J and K or the arrow keys move it too, and take over from the pointer until the
// pointer really moves again, not just because the page scrolled under it. Scrolling carries the focus with it,
// and Esc or another double-click ends it.
let focused = null
function focusOn(block, { scroll = true } = {}) {
  focused?.classList.remove('focused')
  focused = block
  root.classList.toggle('focusing', Boolean(block))
  if (!block) return
  block.classList.add('focused')
  if (scroll) block.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
}

// The visible block at a height on the screen, or the nearest one when that height falls between blocks.
function blockNear(y) {
  return blocks.reduce(
    (best, block) => {
      const rect = block.getBoundingClientRect()
      const distance = Math.max(rect.top - y, y - rect.bottom, 0)
      return rect.height > 0 && distance < best.distance ? { block, distance } : best
    },
    { block: focused, distance: Infinity },
  ).block
}

const TAKE_BACK = 24 // px the pointer must travel after a key before it steers the focus again
let steering = 'keys' // 'pointer' while the focus follows the mouse
let pointer = null // where the mouse last was, and pointerY if that was over the text
let pointerY = null
let keysAt = null
let lastPointerType = 'mouse'
addEventListener('pointerdown', (event) => (lastPointerType = event.pointerType), { capture: true })
addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return
  pointer = { x: event.clientX, y: event.clientY }
  pointerY = event.target.closest?.('.prose') ? event.clientY : null
  if (!focused || outline.open || pointerY === null) return
  if (steering === 'keys') {
    if (keysAt && Math.hypot(pointer.x - keysAt.x, pointer.y - keysAt.y) < TAKE_BACK) return
    steering = 'pointer'
  }
  const block = blockNear(pointerY)
  if (block !== focused) focusOn(block, { scroll: false })
})

const blockAt = (target) => target.closest?.('.prose > *')
prose?.addEventListener('dblclick', (event) => {
  const block = blockAt(event.target)
  if (outline.open || !block || event.target.closest('a, img, .aside, .copy')) return
  getSelection()?.removeAllRanges()
  focusOn(focused === block ? null : block, { scroll: false })
  steering = lastPointerType === 'touch' ? 'keys' : 'pointer'
  keysAt = null
  if (focused) say(steering === 'pointer' ? 'Focus follows the pointer. J and K move it, Esc ends it' : 'Focus. J and K move it, Esc ends it', 2500)
})
prose?.addEventListener('click', (event) => {
  const block = focused && blockAt(event.target)
  if (block && block !== focused && !event.target.closest('a, .aside, .copy')) focusOn(block, { scroll: false })
})

// After a scroll, the focus goes to the block under the pointer while the pointer steers, and otherwise to the
// block in the middle of the screen.
let focusTimer
addEventListener('scroll', () => {
  if (!focused) return
  clearTimeout(focusTimer)
  focusTimer = setTimeout(() => {
    const near = blockNear(steering === 'pointer' && pointerY !== null ? pointerY : innerHeight / 2)
    if (near !== focused) focusOn(near, { scroll: false })
  }, 150)
})

addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (outline.open) closeOutline()
    else focusOn(null)
    return
  }
  if (!focused || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea')) return
  const step = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  steering = 'keys'
  keysAt = pointer
  const visible = blocks.filter((block) => block.getBoundingClientRect().height > 0)
  const next = visible[visible.indexOf(focused) + step]
  if (next) focusOn(next)
})

// Side notes: what the writer put in double brackets. Where there's room beside the text, every note sits in
// the margin next to its line, and its number lights up with it. Otherwise a note is a small number in the
// text, and tapping it opens the note under the line it's in.
const NOTE_GAP = 40 // between the text and a margin note, clear of the edge's grip
const NOTE_WIDTH = [176, 288] // a margin narrower than the first leaves the notes in the text

function placeNotes() {
  if (!prose?.querySelector('.aside')) return
  const { left, width: room } = page()
  const rect = column.getBoundingClientRect()
  const right = left + room - rect.right - NOTE_GAP
  const leftSide = rect.left - left - NOTE_GAP
  const space = Math.max(right, leftSide)
  const side = space < NOTE_WIDTH[0] ? 'inline' : right >= leftSide ? 'right' : 'left'
  root.dataset.notes = side
  if (side !== 'inline') root.style.setProperty('--note-width', `${Math.min(space, NOTE_WIDTH[1])}px`)
}

prose?.addEventListener('click', (event) => {
  const mark = event.target.closest('.aside-mark')
  if (!mark) return
  const note = mark.nextElementSibling
  if (root.dataset.notes !== 'inline') {
    // The note is already beside the line; point at it.
    if (!reduceMotion) note.animate([{ color: 'var(--fg)' }, {}], { duration: 900, easing: 'ease-out' })
    return
  }
  const open = mark.getAttribute('aria-expanded') !== 'true'
  mark.setAttribute('aria-expanded', open)
  note.classList.toggle('open', open)
})

// Pointing at a number or its note in the margin lights up the other.
for (const aside of prose?.querySelectorAll('.aside') ?? []) {
  aside.addEventListener('pointerover', () => aside.classList.add('lit'))
  aside.addEventListener('pointerout', () => aside.classList.remove('lit'))
}
addEventListener('resize', placeNotes)

// The Aa panel, for keyboards and for the font.
form.addEventListener('change', ({ target }) => {
  set({ [target.name]: target.name in UNITS ? Number(target.value) : target.value })
})
form.querySelector('.reset').addEventListener('click', () => {
  set(DEFAULTS)
  say('Back to the defaults')
})

set({})
returnToPlace()

// The first visit gets a hint, so the gestures are found.
try {
  if (!localStorage.getItem('reading-hint')) {
    localStorage.setItem('reading-hint', '1')
    const hint = matchMedia('(hover: hover)').matches ? 'Drag either edge of the text, or carry the skylark' : 'Carry the skylark sideways to size the text, or tap it'
    setTimeout(() => say(hint, 4500), 800)
  }
} catch {}

// Slide along the wire to look elsewhere. Release on the wire to return, or pull down to stay.
if (prose && wire) {
  const track = document.createElement('div')
  track.className = 'peek-track'
  track.setAttribute('aria-hidden', 'true')
  wire.prepend(track)
  let bookmark
  function restore(stay = false) {
    if (!bookmark) return
    if (!stay) scrollTo(0, bookmark.y)
    bookmark = null
    root.classList.remove('peeking')
    if (stay) savePlace()
  }
  function peek(event) {
    if (bookmark?.pointer !== event.pointerId) return
    const { left, width } = wire.getBoundingClientRect()
    const position = clamp((event.clientX - left) / width, 0, 1)
    scrollTo(0, position * (root.scrollHeight - innerHeight))
    bookmark.stay = event.clientY > 80
    track.dataset.action = bookmark.stay ? 'Release to stay' : 'Release to return · pull down to stay'
  }
  track.onpointerdown = event => {
    if (!event.isPrimary || event.button || bookmark) return
    track.setPointerCapture(event.pointerId)
    bookmark = { y: scrollY, pointer: event.pointerId }
    track.style.setProperty('--bookmark', (100 * scrollY / (root.scrollHeight - innerHeight)) + '%')
    root.classList.add('peeking')
    peek(event)
  }
  track.onpointermove = peek
  track.onpointerup = event => {
    if (bookmark?.pointer === event.pointerId) restore(bookmark.stay)
  }
  track.onlostpointercapture = () => restore()
  addEventListener('blur', () => restore())
  addEventListener('pagehide', () => restore())
  addEventListener('keydown', event => { if (event.key === 'Escape') restore() })
}

// A fenced "managers" block lists complete alternatives, one per line. Never guess command syntax.
const commands = [...document.querySelectorAll('.prose pre > code.language-managers')].map(code => {
  const lines = code.textContent.trim().split('\n')
  const variants = new Map(lines.map(line => [line.split(' ')[0], line]))
  return { code, variants }
})
function chooseManager(preference) {
  for (const { code, variants } of commands) {
    const choices = [...variants.keys()]
    const name = variants.has(preference) ? preference : choices[0]
    const button = document.createElement('button')
    button.className = 'manager'
    button.textContent = name
    button.title = 'Change package manager'
    button.onclick = () => {
      const next = choices[(choices.indexOf(name) + 1) % choices.length]
      chooseManager(next)
      code.firstChild.focus({ preventScroll: true })
      try { localStorage.setItem('package-manager', next) } catch {}
    }
    code.replaceChildren(button, variants.get(name).slice(name.length))
  }
}
let manager
try { manager = localStorage.getItem('package-manager') } catch {}
chooseManager(manager)

// Reapply a historical layout to today's copy, without overwriting saved reading preferences.
if (prose && document.querySelector('.date time')) {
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
    root.dataset.edition = ['first', 'early', 'today'][n]
    placeNotes()
  }
  dial.oninput = browseEdition
  versions.ontoggle = () => {
    if (!versions.open) {
      dial.value = 2
      browseEdition()
    }
  }
}

addEventListener('beforeprint', () => {
  if (outline.open) root.classList.remove('outline')
  root.classList.remove('focusing')
})
addEventListener('afterprint', () => {
  root.classList.toggle('outline', outline.open)
  root.classList.toggle('focusing', Boolean(focused))
})

// A project date has several useful scales. Keep the machine-readable date and the compact year.
if (location.pathname.startsWith('/projects/')) {
  for (const date of document.querySelectorAll('time[datetime]:is(.date time, .projects time)')) {
    const start = new Date(date.dateTime + 'T00:00:00Z')
    if (!Number.isFinite(+start)) continue
    const today = new Date()
    const days = Math.floor((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - start) / 86400000)
    const [value, unit] = days >= 365 ? [Math.floor(days / 365.25) || 1, 'year']
      : days >= 31 ? [Math.floor(days / 30.44), 'month'] : [days, 'day']
    const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-value, unit)
    const exact = start.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
    const labels = [date.textContent, exact, 'Started ' + relative]
    // The homepage landed with #2, seven days after the initial repository setup.
    if (location.pathname === '/projects/zheckan-com/') labels.push('First homepage merged after 7 days')
    let index = 0
    const toggle = document.createElement('button')
    toggle.className = 'project-start'
    toggle.textContent = labels[0]
    toggle.title = 'Show start date and elapsed time'
    toggle.onclick = () => {
      index = (index + 1) % labels.length
      toggle.textContent = labels[index]
    }
    date.replaceChildren(toggle)
  }
}

// Compare prose only. Each page keeps at most one bounded snapshot in this browser.
// A paragraph that moved unchanged is still familiar. Don't pair unrelated text after an insertion.
function compareEdition() {
  const key = 'read-copy:' + location.pathname
  const paragraphs = [...prose.querySelectorAll(':scope > p')].filter(p => !p.querySelector('img, input, button, output'))
  const copy = paragraphs.map(p => p.textContent.trim()).slice(0, 100)
  const current = JSON.stringify(copy)
  if (current.length > 50000) return
  const sample = location.hash === '#previous-edition' && location.pathname === '/projects/zheckan-com/'
  let previous
  if (sample) {
    previous = [...copy]
    previous[0] = 'This site: a photo, a markdown blog, and birds on the 404 page.'
  } else {
    try {
      previous = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, current)
    } catch { return }
  }
  if (!Array.isArray(previous) || previous.some(line => typeof line !== 'string')) return
  const known = new Set(previous)
  const now = new Set(copy)
  for (const [i, line] of copy.entries()) {
    if (known.has(line)) continue
    const old = previous[i]
    // Show exact wording only when the pairing is unambiguous.
    const changed = old && !now.has(old) && previous.length === copy.length &&
      (!i || previous[i - 1] === copy[i - 1]) && previous[i + 1] === copy[i + 1]
    const marker = document.createElement('button')
    marker.type = 'button'
    marker.className = 'revision'
    marker.setAttribute('aria-label', changed ? 'Show previous wording' : 'New since your last visit')
    marker.setAttribute('aria-expanded', 'false')
    const note = document.createElement('span')
    note.className = 'previous-copy'
    note.textContent = changed ? (sample ? 'Sample earlier wording — ' : 'Previously — ') + old : 'New or revised since your last visit.'
    note.hidden = true
    marker.onclick = () => {
      note.hidden = !note.hidden
      marker.setAttribute('aria-expanded', String(!note.hidden))
    }
    const paragraph = paragraphs[i]
    paragraph.classList.add('revised')
    paragraph.prepend(marker)
    paragraph.append(note)
  }
}
if (prose) compareEdition()

// Turn standalone links to specific lines into a local preview. Leave ordinary inline links alone.
for (const link of document.querySelectorAll('.prose > p > a:only-child')) {
  const url = new URL(link.href)
  const lines = url.hash.match(/^#L(\d+)(?:-L(\d+))?$/)
  const file = url.pathname.match(/^\/([^/]+\/[^/]+)\/blob\/[^/]+\/(.+)$/)
  const paragraph = link.parentElement
  if (url.hostname !== 'github.com' || !file || !lines || paragraph.textContent.trim() !== link.textContent) continue
  const details = document.createElement('details')
  details.className = 'source-link'
  const summary = document.createElement('summary')
  summary.textContent = link.textContent
  const locationLabel = document.createElement('code')
  const range = lines[2] ? 'lines ' + lines[1] + '–' + lines[2] : 'line ' + lines[1]
  locationLabel.textContent = file[2] + ' · ' + range
  link.textContent = 'Open ' + file[1] + ' on GitHub ↗'
  details.append(summary, locationLabel, link)
  paragraph.replaceWith(details)
  const index = blocks.indexOf(paragraph)
  if (index >= 0) blocks[index] = details
}
