// Photos a reader can move. Pick up a photo in a post, carry it into the text and let go: the words part
// around it on both sides while it moves, and stay that way where it lands. Double-click a moved photo to
// send it home. A reload always shows the post as written.
//
// CSS can only wrap text around a float at the left or right edge. So the paragraphs a photo overlaps are laid
// out by Pretext (github.com/chenglou/pretext), one line at a time, in the gaps beside the photo. Every other
// paragraph stays ordinary HTML. A flowed paragraph keeps its original text in the page, hidden visually, for
// screen readers, and draws the visible lines from it with the same links, bold and code.
const prose = document.querySelector('.prose')
const photos = prose ? [...prose.querySelectorAll(':scope > p > img:only-child')] : []

const GAP = 18 // room between a photo and the words beside it
const NARROWEST = 48 // a gap narrower than this beside a photo stays empty
const HOLD = 350 // on a touch screen, a photo is picked up by holding it this long, so swipes still scroll

// Pretext loads the first time a pointer reaches a photo, not with the page.
let pretext
let loading
const loadPretext = () => (loading ??= import('@chenglou/pretext/rich-inline').then((module) => (pretext = module)))

const moved = new Map() // photo -> { x, y, width, height } in the prose's own coordinates
let blocks = null // the untouched post's layout, measured when the first photo moves
let carrying = null // the photo in the reader's hand right now

// Measures every block of the post as written: where it starts and how tall it is.
function measure() {
  const origin = prose.getBoundingClientRect().top
  return [...prose.children].map((element, index, all) => {
    const rect = element.getBoundingClientRect()
    const next = all[index + 1]?.getBoundingClientRect().top
    const photo = photos.find((image) => image.parentElement === element)
    const text = !photo && element.matches('p')
    const style = getComputedStyle(element)
    return {
      element,
      photo,
      text,
      top: rect.top - origin,
      height: rect.height,
      // How much the blocks below move up when this photo's paragraph is emptied.
      span: next === undefined ? rect.height : next - rect.top,
      width: element.clientWidth,
      lineHeight: parseFloat(style.lineHeight),
      prepared: null,
      flowing: false,
    }
  })
}

// The paragraph's text as Pretext items: one per run of text, with the font it's drawn in.
function prepare(block) {
  let source = block.element.querySelector(':scope > .source')
  if (!source) {
    source = document.createElement('span')
    source.className = 'source'
    source.append(...block.element.childNodes)
    const lines = document.createElement('span')
    lines.className = 'lines'
    lines.ariaHidden = 'true'
    block.element.append(source, lines)
  }
  block.lines = block.element.querySelector(':scope > .lines')

  block.nodes = []
  const items = []
  // Side notes stay out of the drawn lines; their numbers stay in.
  const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT, (node) =>
    node.parentElement.closest('.aside-note') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  )
  for (let node; (node = walker.nextNode()); ) {
    const style = getComputedStyle(node.parentElement)
    items.push({ text: node.data, font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}` })
    block.nodes.push(node)
  }
  block.prepared = pretext.prepareRichInline(items)
}

// Copies the formatting around a text node (a link, bold, code) so a drawn piece of it looks the same.
function dress(node, text) {
  let piece = document.createTextNode(text)
  for (let element = node.parentElement; !element.classList.contains('source'); element = element.parentElement) {
    const copy = element.cloneNode(false)
    if (copy.matches('a')) copy.tabIndex = -1
    copy.append(piece)
    piece = copy
  }
  return piece
}

// The stretches of a line at height top..bottom that no photo covers, as [x, width] pairs.
function gaps(top, bottom, width, obstacles) {
  let runs = [[0, width]]
  for (const o of obstacles) {
    if (o.top >= bottom || o.bottom <= top) continue
    runs = runs.flatMap(([x, w]) => {
      const pieces = []
      if (o.left > x) pieces.push([x, Math.min(w, o.left - x)])
      if (o.right < x + w) pieces.push([Math.max(x, o.right), x + w - Math.max(x, o.right)])
      return pieces
    })
  }
  return runs.filter(([, w]) => w >= NARROWEST)
}

// Lays one paragraph out line by line around the photos, and draws it. Returns its new height.
function flow(block, top, obstacles) {
  const { layoutNextRichInlineLineRange, materializeRichInlineLineRange } = pretext
  if (!block.prepared) prepare(block)
  const local = obstacles.map((o) => ({ ...o, top: o.top - top, bottom: o.bottom - top }))
  const drawn = []
  let cursor
  let y = 0
  let bottom = 0
  let finished = false

  while (!finished && y < block.lineHeight * 400) {
    for (const [x, width] of gaps(y, y + block.lineHeight, block.width, local)) {
      const range = layoutNextRichInlineLineRange(block.prepared, width, cursor)
      if (!range) {
        finished = true
        break
      }
      const line = document.createElement('span')
      line.style.translate = `${x}px ${y}px`
      for (const fragment of materializeRichInlineLineRange(block.prepared, range).fragments) {
        line.append(dress(block.nodes[fragment.itemIndex], (fragment.gapBefore > 0 ? ' ' : '') + fragment.text))
      }
      // A space at the end keeps words apart when the text is copied.
      line.append(' ')
      drawn.push(line)
      bottom = y + block.lineHeight
      cursor = range.end
    }
    if (!finished) y += block.lineHeight
  }

  block.lines.replaceChildren(...drawn)
  block.element.classList.add('flowing')
  block.flowing = true
  block.element.style.height = `${bottom}px`
  return bottom
}

function unflow(block) {
  if (!block.flowing) return
  block.flowing = false
  block.element.classList.remove('flowing')
  block.element.style.height = ''
  block.lines.replaceChildren()
}

// Walks the post top to bottom, keeping track of how far each block has moved, and flows only the
// paragraphs a photo overlaps. The rest go back to plain HTML.
function layout() {
  const obstacles = [...moved.values()].map(({ x, y, width, height }) => ({
    left: x - GAP,
    right: x + width + GAP,
    top: y - GAP / 2,
    bottom: y + height + GAP / 2,
  }))
  let shift = 0
  for (const block of blocks) {
    if (block.photo) {
      if (moved.has(block.photo)) shift -= block.span
      continue
    }
    if (!block.text) continue
    const top = block.top + shift
    const hit = obstacles.some((o) => o.top < top + block.height && o.bottom > top)
    if (hit) shift += flow(block, top, obstacles) - block.height
    else unflow(block)
  }
}

let frame
const relayout = () => {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(layout)
}

// Animates a photo from where it was to where it is now, so a move never jumps.
function glide(photo, from) {
  const to = photo.getBoundingClientRect()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !to.width) return
  photo.animate(
    [
      {
        transformOrigin: 'top left',
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
      },
      { transformOrigin: 'top left', transform: 'none' },
    ],
    { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  )
}

function place(photo, x, y) {
  const spot = moved.get(photo)
  spot.x = Math.min(Math.max(x, 0), prose.clientWidth - spot.width)
  spot.y = Math.min(Math.max(y, 0), prose.offsetHeight - spot.height)
  photo.style.left = `${spot.x}px`
  photo.style.top = `${spot.y}px`
}

// Lifts a photo out of its paragraph and makes it free, at about half the column's width.
function free(photo, pointer) {
  if (moved.size === 0) blocks = measure()
  const from = photo.getBoundingClientRect()
  const home = photo.parentElement
  const width = Math.min(photo.naturalWidth || from.width, prose.clientWidth * 0.48)
  const height = width * (from.height / from.width)
  // Keep the same point of the photo under the pointer as it shrinks.
  const grab = { x: (pointer.x - from.left) / from.width, y: (pointer.y - from.top) / from.height }
  const origin = prose.getBoundingClientRect()

  moved.set(photo, { x: 0, y: 0, width, height, home, grab })
  home.classList.add('emptied')
  photo.classList.add('free')
  photo.style.width = `${width}px`
  prose.append(photo)
  place(photo, pointer.x - origin.left - grab.x * width, pointer.y - origin.top - grab.y * height)
  layout()
  glide(photo, from)
}

function sendHome(photo) {
  const spot = moved.get(photo)
  if (!spot) return
  const from = photo.getBoundingClientRect()
  moved.delete(photo)
  photo.classList.remove('free', 'lifted', 'docked')
  photo.style.left = photo.style.top = photo.style.width = ''
  spot.home.append(photo)
  spot.home.classList.remove('emptied')
  layout()
  glide(photo, from)
}

// A reference follows the viewport within the article. Its position is still in prose coordinates,
// so the existing line breaker sees the same obstacle as it does during an ordinary drag.
function follow() {
  const origin = prose.getBoundingClientRect()
  for (const [photo, spot] of moved) {
    if (!spot.side) continue
    const x = spot.side === 'left' ? 0 : origin.width - spot.width
    place(photo, x, spot.top - origin.top)
  }
  relayout()
}
if (photos.length) addEventListener('scroll', () => {
  if ([...moved.values()].some(spot => spot.side)) follow()
}, { passive: true })

for (const photo of photos) {
  let dragged = false
  photo.addEventListener('click', event => {
    if (dragged && event.detail) event.stopImmediatePropagation()
  }, { capture: true })
  photo.draggable = false
  photo.addEventListener('pointerenter', loadPretext, { once: true })
  // While a photo is carried by touch, the page must not scroll under the finger, and a long press must not
  // open the image menu. These listeners have to exist before the touch starts for the browser to obey them.
  photo.addEventListener('touchmove', (event) => carrying === photo && event.preventDefault(), { passive: false })
  photo.addEventListener('contextmenu', (event) => carrying === photo && event.preventDefault())

  photo.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return
    const touch = down.pointerType === 'touch'
    if (!touch) {
      down.preventDefault()
      photo.setPointerCapture(down.pointerId)
    }
    loadPretext()
    let dragging = false
    let edge
    let holdTimer
    dragged = false

    const start = async (event) => {
      dragging = true
      dragged = true
      carrying = photo
      photo.setPointerCapture(down.pointerId)
      await loadPretext()
      if (!dragging) return
      photo.classList.add('lifted')
      if (!moved.has(photo)) free(photo, { x: event.clientX, y: event.clientY })
      // Moving the image into the prose removes its original pointer capture.
      photo.setPointerCapture(down.pointerId)
      const spot = moved.get(photo)
      spot.side = null
      photo.classList.remove('docked')
      const rect = photo.getBoundingClientRect()
      spot.grab = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
    }

    const move = (event) => {
      if (!dragging) {
        const distance = Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY)
        if (touch && distance > 8) return stop()
        if (!touch && distance > 5) start(event)
        return
      }
      const spot = moved.get(photo)
      if (!spot) return
      const origin = prose.getBoundingClientRect()
      edge = event.clientX < origin.left + 18 ? 'left' : event.clientX > origin.right - 18 ? 'right' : null
      photo.classList.toggle('docked', Boolean(edge))
      place(photo, event.clientX - origin.left - spot.grab.x * spot.width, event.clientY - origin.top - spot.grab.y * spot.height)
      relayout()
    }

    const stop = event => {
      clearTimeout(holdTimer)
      const spot = moved.get(photo)
      if (edge && spot && event?.type === 'pointerup') {
        for (const [other, position] of moved) {
          if (position.side && other !== photo) sendHome(other)
        }
        spot.side = edge
        spot.top = Math.max(55, Math.min(innerHeight - spot.height - 20, photo.getBoundingClientRect().top))
        follow()
      } else if (spot && !spot.side) photo.classList.remove('docked')
      photo.removeEventListener('pointerup', stop)
      photo.removeEventListener('pointercancel', stop)
      dragging = false
      carrying = null
      photo.classList.remove('lifted')
      photo.removeEventListener('pointermove', move)
    }

    if (touch) holdTimer = setTimeout(() => start(down), HOLD)
    photo.addEventListener('pointermove', move)
    photo.addEventListener('pointerup', stop, { once: true })
    photo.addEventListener('pointercancel', stop, { once: true })
  })

  photo.addEventListener('dblclick', () => sendHome(photo))
}

// A new text size or column width changes every line, so the photos go home rather than sit on stale layout.
if (photos.length) {
  let shape
  new ResizeObserver(() => {
    const style = getComputedStyle(prose)
    const now = `${prose.clientWidth}|${style.fontSize}|${style.fontFamily}`
    if (shape && now !== shape && moved.size) {
      for (const photo of [...moved.keys()]) sendHome(photo)
      blocks = null
    }
    shape = now
  }).observe(prose)
}

// The selected scope is explicit. A frame can come from another article in the archive,
// but "This article" always refers to the page underneath the dialog.
const illustrations = [...(prose?.querySelectorAll('img[id^="frame-"]') ?? [])]
if (illustrations.length) {
  const sheet = document.createElement('dialog')
  sheet.className = 'contact-sheet'
  sheet.setAttribute('aria-label', 'Photographs')
  sheet.innerHTML = `<header>
    <button data-show-photos="frame">Photo</button>
    <button data-show-photos="article">This article</button>
    <button data-show-photos="all">All photos</button>
    <button aria-label="Close photographs">Close</button>
  </header><section></section>`
  document.body.append(sheet)
  const controls = sheet.querySelectorAll('[data-show-photos]')
  const strip = sheet.querySelector('section')
  sheet.querySelector('button:last-child').onclick = () => sheet.close()
  sheet.addEventListener('click', event => {
    if (event.target !== sheet) return
    const box = sheet.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) sheet.close()
  })
  let frames
  let selected
  function show(frame, scope) {
    selected = frame
    sheet.dataset.scope = scope
    for (const control of controls) control.setAttribute('aria-pressed', String(control.dataset.showPhotos === scope))
    strip.replaceChildren()
    const single = scope === 'frame'
    const visible = single ? [frame] : frames.filter(item => scope === 'all' || item.path === location.pathname)
    let month
    for (const item of visible) {
      if (scope === 'all' && item.date.slice(0, 7) !== month) {
        month = item.date.slice(0, 7)
        const heading = document.createElement('h2')
        heading.textContent = new Date(month + '-01T12:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
        strip.append(heading)
      }
      const thumb = document.createElement('button')
      const img = new Image()
      img.alt = item.alt || item.title
      img.src = item.src
      img.loading = 'lazy'
      thumb.append(img)
      if (!single && item.path !== location.pathname) {
        const source = document.createElement('small')
        source.textContent = 'From ' + item.title
        thumb.append(source)
      }
      thumb.onclick = () => show(item, single ? 'article' : 'frame')
      strip.append(thumb)
      if (single) {
        const link = document.createElement('a')
        link.href = item.path + '#' + item.id
        link.textContent = item.title + ' · ' + item.date + ' ↗'
        link.onclick = () => sheet.close()
        strip.append(link)
      }
    }
    sheet.scrollTop = 0
  }
  for (const control of controls) control.onclick = () => show(selected, control.dataset.showPhotos)
  let distance
  const span = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  sheet.ontouchstart = event => { distance = event.touches.length === 2 ? span(event.touches) : 0 }
  sheet.addEventListener('touchmove', event => {
    if (!distance || event.touches.length !== 2) return
    event.preventDefault()
    if (span(event.touches) < distance * .7 && sheet.dataset.scope !== 'all') {
      distance = 0
      show(selected, sheet.dataset.scope === 'frame' ? 'article' : 'all')
    }
  }, { passive: false })

  for (const photo of illustrations) {
    if (photo.closest('a,button')) continue
    photo.tabIndex = 0
    photo.setAttribute('role', 'button')
    photo.onkeydown = event => {
      if (event.key === 'Enter') photo.click()
    }
    photo.onclick = async () => {
      if ((moved.has(photo) && !moved.get(photo).side) || carrying) return
      try {
        frames ??= await fetch('/frames.json').then(response => response.json())
        const frame = frames.find(item => item.path === location.pathname && item.id === photo.id)
        if (!frame) return
        show(frame, 'frame')
        sheet.showModal()
      } catch {
        location.assign(photo.currentSrc)
      }
    }
  }
}

// Print the complete article in reading order, with the original captions.
for (const photo of photos) {
  if (photo.alt) photo.parentElement.dataset.caption = photo.alt
}
addEventListener('beforeprint', () => {
  for (const photo of [...moved.keys()]) sendHome(photo)
})
