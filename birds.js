// Birds that feed on a page. A skylark sits on top of the element marked data-perch. Click or tap anywhere that
// isn't a link, and a handful of seeds falls from there onto the first ledge below: the top of the letters of
// any element marked data-ledge, or the ground at the bottom of the page. Birds fly in to eat them, hop from
// seed to seed, and fly off when they're done. They startle when a pointer moves close or a tap lands beside
// them, and come back once it's quiet. With reduced motion the skylark only sits there.
//
//   <h1 data-ledge data-perch="0.85">404</h1>   the skylark's home, 85% of the way along the letters
//
// Everything is in page coordinates, in a layer over the whole page that ignores the pointer.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

const flock = document.createElement('div')
flock.className = 'flock'
flock.setAttribute('aria-hidden', 'true')
document.body.append(flock)

// A sitting skylark facing right, in the angular style of the logo, with its feet at (22.5, 30).
const SITTING = `<svg viewBox="0 0 40 30"><path fill-rule="evenodd" d="M1 20 12 14 19 10 25 8 23.5 2.5 27 6.2 28.5 1.8 29.6 6 32 6.5 38.5 9 32.5 10.3 31 13 29 18 24.5 21.2 14 20.6 2 22.5ZM30.2 7.6a.9.9 0 1 0 .01 0Z"/><path fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" d="M21.5 21 20.5 29.4M24.5 20.8 25 29.4M18.5 29.4h3.6M23.4 29.4h3.6"/></svg>`
const BEAK = 11.5 // px from a sitting bird's feet to its beak; the bird is 30px wide
const MOST_BIRDS = 4
const MOST_SEEDS = 48
const STARTLE = 70 // px: a pointer moving this close sends a bird off
const QUIET = 2500 // ms after a fright before birds come back
const GRAVITY = 1500 // px/s², for falling seeds

const rand = (low, high) => low + Math.random() * (high - low)
const clamp = (value, low, high) => Math.min(Math.max(value, low), high)
const lerp = (a, b, t) => a + (b - a) * t

// Ledges are horizontal edges a seed can land on and a bird can stand on. For a line of text that's the top of
// its tallest letters, which canvas metrics place; for capitals and figures that edge is flat.
const metrics = document.createElement('canvas').getContext('2d')
function letterTops(element, key) {
  const range = document.createRange()
  range.selectNodeContents(element)
  const line = range.getClientRects()[0]
  if (!line) return null
  const style = getComputedStyle(element)
  const text = style.textTransform === 'uppercase' ? element.textContent.toUpperCase() : element.textContent
  metrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const { fontBoundingBoxAscent, actualBoundingBoxAscent } = metrics.measureText(text.trim())
  // A text range spans the font's ascent and descent, so the baseline is the ascent below its top. Letter
  // spacing also follows the last letter, where there's nothing to stand on.
  return {
    key,
    left: line.left + scrollX,
    right: line.right - (parseFloat(style.letterSpacing) || 0) + scrollX,
    y: line.top + fontBoundingBoxAscent - actualBoundingBoxAscent + scrollY,
  }
}

const home = document.querySelector('[data-perch]')
function ledges() {
  const found = [...document.querySelectorAll('[data-ledge]')].map((element, index) =>
    letterTops(element, element === home ? 'perch' : `ledge-${index}`),
  )
  found.push({ key: 'ground', left: 0, right: flock.clientWidth, y: flock.clientHeight - 6 })
  return found.filter((ledge) => ledge && ledge.right - ledge.left > 20)
}
const ledgeOf = (key) => ledges().find((ledge) => ledge.key === key)

// Seeds fall with a little toss and one small bounce, and lie where they land until a bird eats them.
const seeds = new Set()
function scatter(x, y) {
  const all = ledges()
  for (let i = 0; i < 7; i++) {
    const el = document.createElement('span')
    el.className = 'seed'
    flock.append(el)
    seeds.add({ el, x, y, vx: rand(-110, 110), vy: rand(-260, -60), ledge: null, eater: null, bounced: false, all })
  }
  for (const seed of seeds) {
    if (seeds.size <= MOST_SEEDS) break
    eat(seed)
  }
}

function fall(seed, dt) {
  const before = seed.y
  seed.vy += GRAVITY * dt
  seed.x = clamp(seed.x + seed.vx * dt, 2, flock.clientWidth - 2)
  seed.y += seed.vy * dt
  if (seed.vy > 0) {
    const ledge = seed.all
      .filter((l) => l.left <= seed.x && seed.x <= l.right && before <= l.y && l.y <= seed.y)
      .sort((a, b) => a.y - b.y)[0]
    if (ledge) {
      seed.y = ledge.y
      if (seed.vy > 380 && !seed.bounced) {
        seed.vy *= -0.3
        seed.vx *= 0.5
        seed.bounced = true
      } else {
        seed.vx = seed.vy = 0
        seed.ledge = ledge.key
      }
    }
  }
  seed.el.style.transform = `translate(${seed.x}px, ${seed.y}px)`
}

function eat(seed) {
  seed.el.remove()
  seeds.delete(seed)
}

// Birds. One lives here: it sits on its perch, joins in when there are seeds, and comes home afterwards.
// Others come only for seeds, and leave a few seconds after the last one.
const birds = new Set()
function makeBird(home) {
  const el = document.createElement('div')
  el.className = 'bird'
  el.innerHTML = `${SITTING}<span class="wings"></span>`
  flock.append(el)
  const bird = { el, home, x: 0, y: 0, facing: 1, ledge: null, move: null, next: 0, away: false, fed: 0, patience: 0 }
  birds.add(bird)
  return bird
}

function draw(bird, tilt = 0, lift = 0) {
  bird.el.style.transform = `translate(${bird.x}px, ${bird.y - lift}px) scale(${bird.facing}, 1)`
  bird.el.style.setProperty('--tilt', `${tilt}deg`)
}

function hop(bird, x, now) {
  bird.move = { kind: 'hop', from: bird.x, to: x, start: now, end: now + 170 }
}

function peck(bird, seed, now) {
  if (seed) seed.eater = bird
  bird.move = { kind: 'peck', seed, start: now, end: now + 280 }
}

// Flight follows a curve that rises between the two points: birds swoop in from above and climb away.
function fly(bird, x, y, now, { ledge = null, leaving = false, fast = false } = {}) {
  const distance = Math.hypot(x - bird.x, y - bird.y)
  bird.facing = x >= bird.x ? 1 : -1
  bird.ledge = null
  bird.el.classList.add('flying')
  bird.move = {
    kind: 'fly',
    from: { x: bird.x, y: bird.y },
    via: { x: (bird.x + x) / 2, y: Math.min(bird.y, y) - Math.min(140, distance * 0.35) },
    to: { x, y },
    start: now,
    end: now + clamp(distance / (fast ? 800 : 480), 0.45, 2.4) * 1000,
    ledge,
    leaving,
  }
}

// Where the other birds on a ledge stand, or are about to land.
function neighbours(bird, key) {
  return [...birds]
    .filter((other) => other !== bird && !other.away && (other.ledge === key || other.move?.ledge === key))
    .map((other) => (other.move?.ledge === key ? other.move.to.x : other.x))
}
const SPACE = 26 // px birds keep between them
const roomAt = (x, others) => others.every((other) => Math.abs(other - x) >= SPACE)

// A spot beside a seed, on whichever side has room; failing that, the one farthest from the other birds.
function spotBeside(bird, seed) {
  const ledge = ledgeOf(seed.ledge)
  if (!ledge) return null
  const others = neighbours(bird, ledge.key)
  const side = bird.x < seed.x ? -1 : 1
  const spots = [rand(18, 34), rand(40, 60), rand(66, 90)]
    .flatMap((gap) => [seed.x + side * gap, seed.x - side * gap])
    .map((x) => clamp(x, ledge.left + 6, ledge.right - 6))
  const space = (x) => Math.min(Infinity, ...others.map((other) => Math.abs(other - x)))
  const x = spots.find((spot) => space(spot) >= SPACE) ?? spots.reduce((a, b) => (space(b) > space(a) ? b : a))
  return { ledge, x, room: space(x) >= SPACE }
}

// Flies to the nearest seed with room beside it, or else the nearest seed.
function land(bird, food, now) {
  const byDistance = [...food].sort((a, b) => Math.hypot(a.x - bird.x, a.y - bird.y) - Math.hypot(b.x - bird.x, b.y - bird.y))
  const spots = byDistance.map((seed) => spotBeside(bird, seed)).filter(Boolean)
  const spot = spots.find((s) => s.room) ?? spots[0]
  if (!spot) return leave(bird, now)
  fly(bird, spot.x, spot.ledge.y, now, { ledge: spot.ledge.key })
}

const perchX = (ledge) => lerp(ledge.left, ledge.right, parseFloat(home.dataset.perch) || 0.62)

function goHome(bird, now) {
  const ledge = ledgeOf('perch')
  if (ledge) fly(bird, perchX(ledge), ledge.y, now, { ledge: 'perch' })
}

// Off the nearer side, away from what frightened it, and up past the top of the screen.
function leave(bird, now, from = null) {
  const right = from === null ? bird.facing > 0 : bird.x > from
  fly(bird, right ? flock.clientWidth + 60 : -60, scrollY - 60, now, { leaving: true, fast: from !== null })
}

// A bird arriving from off screen, high up on one side.
function enter(bird, now) {
  bird.away = false
  bird.el.hidden = false
  bird.x = Math.random() < 0.5 ? -40 : flock.clientWidth + 40
  bird.y = scrollY + rand(-40, innerHeight * 0.3)
  bird.fed = now
  bird.patience = rand(3000, 8000)
}

function step(bird, now) {
  const move = bird.move
  const t = clamp((now - move.start) / (move.end - move.start), 0, 1)
  if (move.kind === 'hop') {
    bird.x = lerp(move.from, move.to, t)
    draw(bird, 0, Math.sin(t * Math.PI) * 5)
  } else if (move.kind === 'peck') {
    draw(bird, Math.sin(t * Math.PI) * 40)
    if (t >= 0.5 && move.seed && seeds.has(move.seed)) {
      eat(move.seed)
      bird.fed = now
    }
  } else {
    // Arriving birds slow down to land and glide the last stretch; leaving birds speed up.
    const e = move.leaving ? t * t : 1 - (1 - t) * (1 - t)
    const { from, via, to } = move
    bird.x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * via.x + e * e * to.x
    bird.y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * via.y + e * e * to.y
    bird.el.classList.toggle('gliding', !move.leaving && t > 0.75)
    draw(bird)
  }
  if (t < 1) return
  bird.move = null
  if (move.kind !== 'fly') {
    draw(bird)
    bird.next = now + (move.kind === 'peck' ? rand(120, 450) : rand(60, 260))
  } else if (move.leaving) {
    bird.el.classList.remove('flying', 'gliding')
    if (bird.home) {
      bird.away = true
      bird.el.hidden = true
      bird.next = now + rand(12000, 25000)
    } else {
      bird.el.remove()
      birds.delete(bird)
    }
  } else {
    bird.el.classList.remove('flying', 'gliding')
    bird.ledge = move.ledge
    bird.fed = now
    draw(bird)
    bird.next = now + rand(200, 600)
  }
}

const nearest = (list, x, y) => list.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a))

// What a sitting bird does next: eat a seed on its ledge, fly to seeds elsewhere, go home, leave, or idle.
function decide(bird, now) {
  const food = [...seeds].filter((seed) => seed.ledge && (!seed.eater || seed.eater === bird))
  // A seed nearer another bird on this ledge is that bird's.
  const others = neighbours(bird, bird.ledge)
  const here = food.filter(
    (seed) => seed.ledge === bird.ledge && others.every((other) => Math.abs(other - seed.x) >= Math.abs(bird.x - seed.x)),
  )
  if (here.length > 0) {
    const seed = nearest(here, bird.x, bird.y)
    const facing = Math.sign(seed.x - bird.x) || bird.facing
    if (Math.abs(seed.x - (bird.x + bird.facing * BEAK)) <= 5) return peck(bird, seed, now)
    if (facing !== bird.facing) {
      bird.facing = facing
      draw(bird)
      bird.next = now + rand(80, 200)
      return
    }
    const ledge = ledgeOf(bird.ledge)
    if (!ledge) return leave(bird, now)
    const x = clamp(bird.x + clamp(seed.x - facing * BEAK - bird.x, -16, 16), ledge.left + 6, ledge.right - 6)
    // Out of reach at the end of a ledge, or with another bird in the way: close enough.
    return Math.abs(x - bird.x) < 0.5 || !roomAt(x, others) ? peck(bird, seed, now) : hop(bird, x, now)
  }
  if (food.length > 0) return land(bird, food, now)
  if (bird.home && bird.ledge !== 'perch') return goHome(bird, now)
  if (!bird.home && now - bird.fed > bird.patience) return leave(bird, now)
  idle(bird, now)
}

// Pecks at nothing, looks the other way, or shuffles along.
function idle(bird, now) {
  const roll = Math.random()
  const ledge = ledgeOf(bird.ledge)
  if (roll < 0.4) peck(bird, null, now)
  else if (roll < 0.7 || !ledge) {
    bird.facing *= -1
    draw(bird)
  } else {
    const x = clamp(bird.x + rand(-10, 10), ledge.left + 6, ledge.right - 6)
    if (roomAt(x, neighbours(bird, bird.ledge))) hop(bird, x, now)
  }
  bird.next = now + rand(1200, 3500)
}

let quietUntil = 0
let nextArrival = 0
function arrivals(now) {
  if (now < quietUntil) return
  const food = [...seeds].filter((seed) => seed.ledge && !seed.eater)
  const resident = [...birds].find((bird) => bird.home)
  if (food.length === 0) {
    if (resident?.away && now >= resident.next) {
      enter(resident, now)
      goHome(resident, now)
    }
    return
  }
  const present = [...birds].filter((bird) => !bird.away && !bird.move?.leaving)
  if (now < nextArrival || present.length >= Math.min(MOST_BIRDS, Math.ceil(food.length / 3))) return
  nextArrival = now + rand(600, 1500)
  const bird = resident?.away ? resident : makeBird(false)
  enter(bird, now)
  land(bird, food, now)
}

// A fright sends every bird near it off, and the birds near those with them.
function startle(x, y, now, radius) {
  const fleeing = [...birds].filter(
    (bird) => !bird.away && !bird.move?.leaving && Math.hypot(x - bird.x, y - (bird.y - 10)) < radius,
  )
  if (fleeing.length === 0) return
  for (const bird of birds) {
    if (bird.away || bird.move?.leaving) continue
    if (fleeing.includes(bird) || fleeing.some((other) => Math.hypot(other.x - bird.x, other.y - bird.y) < 120)) {
      leave(bird, now, x)
    }
  }
  quietUntil = now + QUIET
  wake()
}

// One animation loop, running only while something moves. Between moves it sleeps until the next decision.
let frame = null
let timer = null
let last = 0
function wake() {
  clearTimeout(timer)
  frame ??= requestAnimationFrame(tick)
}

function tick(now) {
  frame = null
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
  last = now
  let busy = false
  for (const seed of seeds) {
    if (seed.ledge) continue
    fall(seed, dt)
    busy = true
  }
  arrivals(now)
  let soonest = Infinity
  for (const bird of birds) {
    if (!bird.move && !bird.away && now >= bird.next) decide(bird, now)
    if (bird.move) {
      step(bird, now)
      busy = true
    }
    if (!bird.move) soonest = Math.min(soonest, bird.next)
  }
  if ([...seeds].some((seed) => seed.ledge && !seed.eater)) soonest = Math.min(soonest, Math.max(nextArrival, quietUntil))
  if (busy) frame = requestAnimationFrame(tick)
  else {
    last = 0
    if (soonest < Infinity) timer = setTimeout(wake, Math.max(0, soonest - performance.now()))
  }
}

// The skylark, on pages with a perch for it.
const resident = home ? makeBird(true) : null
function perch() {
  const ledge = resident && ledgeOf('perch')
  if (!ledge) return
  resident.x = perchX(ledge)
  resident.y = ledge.y
  resident.ledge = 'perch'
  draw(resident)
}
document.fonts.ready.then(() => {
  perch()
  if (resident && !reduceMotion) {
    resident.next = performance.now() + rand(1500, 4000)
    wake()
  }
})

// A new width moves every ledge: the skylark goes straight back to its perch, seeds are swept away, and visitors
// leave.
let width = innerWidth
addEventListener('resize', () => {
  if (innerWidth === width) return
  width = innerWidth
  for (const seed of seeds) eat(seed)
  const now = performance.now()
  for (const bird of birds) {
    if (bird.away) continue
    if (bird.home) {
      bird.move = null
      bird.el.classList.remove('flying', 'gliding')
      perch()
    } else if (!bird.move?.leaving) leave(bird, now)
  }
  wake()
})

if (!reduceMotion) {
  addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'touch') startle(event.pageX, event.pageY, performance.now(), STARTLE)
    },
    { passive: true },
  )
  addEventListener('click', (event) => {
    if (event.button !== 0 || event.target.closest('a, button, input, label, select, textarea')) return
    if (String(getSelection()).length > 0) return
    const now = performance.now()
    startle(event.pageX, event.pageY, now, 110)
    scatter(event.pageX, event.pageY)
    nextArrival = Math.max(nextArrival, now + rand(600, 1400))
    wake()
  })
}
