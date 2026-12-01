// Reading settings on post pages. Each one is a CSS variable or a data attribute on <html>:
//
//   --size      text size in px          pinch, or ⌘/Ctrl + scroll, on the text
//   --measure   column width in em       drag either edge of the text
//   --offset    0 left, 0.5 centre, 1 right   carry the column by the skylark
//   data-font   sans or serif            the Aa panel
//   data-theme  auto, light, dark or safelight   the Aa panel
//
// The Aa panel sets all of them too, for keyboards. Settings are saved in this browser under "reading",
// and the inline script in template.html applies them before the page draws.
//
// Further down are three things a reader finds by accident: shrinking the text past its smallest size folds
// the post into its outline, the post reopens where the reader stopped, and a double-click on a paragraph
// dims the rest. photos.js lets a reader move the photos.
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
function resize(size, y) {
  size = Math.round(clamp(size, MIN_SIZE, 32) * 2) / 2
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
// it settles on the left, centre or right when it's close.
const lark = document.querySelector('.lark')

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
  }

  const drop = () => {
    lark.removeEventListener('pointermove', move)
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

// The post remembers where its reader stopped, by paragraph rather than by pixel so it survives a new text
// size, and opens there next time with a mark beside that paragraph. Reaching the end forgets the place.
const blocks = prose ? [...prose.children] : []
const PLACE = `reading-place:${location.pathname}`
const FORGET_AFTER = 60 * 24 * 60 * 60 * 1000

function savePlace() {
  if (outline.open || blocks.length === 0) return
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

// Focus: double-click a paragraph and the rest of the post dims. J and K or the arrow keys move along,
// scrolling carries the focus with it, and Esc or another double-click ends it.
let focused = null
function focusOn(block, { scroll = true } = {}) {
  focused?.classList.remove('focused')
  focused = block
  root.classList.toggle('focusing', Boolean(block))
  if (!block) return
  block.classList.add('focused')
  if (scroll) block.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
}

const blockAt = (target) => target.closest?.('.prose > *')
prose?.addEventListener('dblclick', (event) => {
  const block = blockAt(event.target)
  if (outline.open || !block || event.target.closest('a, img')) return
  getSelection()?.removeAllRanges()
  focusOn(focused === block ? null : block, { scroll: false })
  if (focused) say('Focus. J and K move it, Esc ends it', 2500)
})
prose?.addEventListener('click', (event) => {
  const block = focused && blockAt(event.target)
  if (block && block !== focused && !event.target.closest('a')) focusOn(block, { scroll: false })
})

let focusTimer
addEventListener('scroll', () => {
  if (!focused) return
  clearTimeout(focusTimer)
  focusTimer = setTimeout(() => {
    const middle = innerHeight / 2
    const near = blocks.reduce((best, block) => {
      const rect = block.getBoundingClientRect()
      const distance = Math.abs(rect.top + rect.height / 2 - middle)
      return rect.height > 0 && distance < best.distance ? { block, distance } : best
    }, { block: focused, distance: Infinity })
    if (near.block !== focused) focusOn(near.block, { scroll: false })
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
  const visible = blocks.filter((block) => block.getBoundingClientRect().height > 0)
  const next = visible[visible.indexOf(focused) + step]
  if (next) focusOn(next)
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
returnToPlace()

// The first visit gets a hint, so the gestures are found.
try {
  if (!localStorage.getItem('reading-hint')) {
    localStorage.setItem('reading-hint', '1')
    const hint = matchMedia('(hover: hover)').matches ? 'Drag either edge of the text, or carry the skylark' : 'Pinch the text, or carry the skylark'
    setTimeout(() => say(hint, 4500), 800)
  }
} catch {}
