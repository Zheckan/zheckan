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

// Stop-frame poses, drawn with an image generator in the style of the logo (design/bird-frames/), in the order
// of the two sprite sheets scripts/bird-sprites.js makes: img/birds-ground.png and img/birds-flight.png.
const GROUND = ['sit', 'look', 'peck-1', 'peck-2', 'hop-crouch', 'hop-air', 'takeoff']
const FLIGHT = ['flap-1', 'flap-2', 'flap-3', 'flap-4', 'glide', 'land']
const FLAP = 70 // ms per frame of a wingbeat
const BEAK = 12 // px from a bird's feet to the tip of its beak when it pecks the ground

// Seeds, from design/bird-frames/seeds/: mostly wheat, which skylarks like best, and the knotgrass and chickweed
// seeds they turn to once the grain is gone. Each is [how often, viewBox, path].
const SEEDS = [
  [12, '0 0 220 117', 'M0 55 11 26 32 9 50 4 84 0 115 4 155 17 194 38 220 66 200 85 173 101 151 108 105 116 86 117 47 113 21 105 4 85Z M41 53 77 48 130 50 188 60 109 57Z'], // wheat-1
  [12, '0 0 186 180', 'M186 0 176 38 171 82 144 132 97 169 56 180 23 175 6 157 0 129 13 91 56 47 114 20Z M23 150 43 118 76 86 155 30 88 100 48 127Z'], // wheat-2
  [12, '0 0 160 91', 'M0 49 24 29 47 12 74 3 98 0 126 2 146 13Q159 25 160 42V55Q159 74 145 82L124 89 98 91H62L36 79Z'], // wheat-3
  [12, '0 0 160 69', 'M0 29 10 20 24 10 43 0 81 0 104 6 127 14 142 12 160 4 150 20 139 32 126 44 115 52 101 60 81 66 64 69 37 69 21 64 9 59 2 52 0 43Z M48 38 62 32 97 28 116 27 109 30 88 33 60 36Z'], // wheat-4
  [11, '0 0 160 85', 'M0 15 13 8 35 0 65 0 97 8 123 18 135 28 148 40 158 56 160 63 156 68 138 76 126 80 111 85 79 85 65 80 43 72 32 64 19 52 9 36 0 20Z M26 24 44 28 63 33 90 40 120 52 129 54 108 52 82 48 59 40 42 32Z'], // wheat-5
  [11, '0 0 160 72', 'M0 24 8 16 17 8 37 0 51 0 81 8 102 16 121 28 136 40 151 55 160 63 145 69 116 72 63 68 20 64 9 53 4 44 0 32Z'], // wheat-6
  [7, '0 0 133 180', 'M133 0 119 67Q116 85 120 108L126 140Q119 158 109 170 88 180 60 180 23 180 3 166L0 159 14 122 34 94Z'], // knotgrass-1
  [7, '0 0 152 160', 'M5 0 64 59 105 100 152 149 147 160 123 155Q55 142 6 160L0 153 26 84Z'], // knotgrass-2
  [6, '0 0 160 136', 'M43 0 83 16 111 33 160 68 119 86 82 104 26 136 0 103 4 58 16 34Z'], // knotgrass-3
  [4, '0 0 183 180', 'M43 25Q65 0 109 0L156 18 168 45 183 64 177 94 180 119 159 137 148 161 123 166 98 180 60 177 25 154Q9 140 0 119V99L10 73Q14 62 27 65 43 68 50 53 53 48 43 25Z'], // chickweed-1
  [3, '0 0 160 139', 'M0 71 9 54 15 34 29 18 55 14 67 4 82 0 101 10 126 12 141 24 146 40 158 54 160 74 153 94 143 109 132 114 111 115 102 121 97 135 80 139 58 137 37 130 18 116 6 99 0 85Z'], // chickweed-2
  [3, '0 0 118 160', 'M66 0 84 1 101 9 111 19 118 29V44L112 52 103 58 93 73Q83 90 99 108L113 121 116 133 111 143 96 154 77 160 59 159 38 153 23 140 10 119 2 103 3 81 0 69 4 53 14 40 22 24 31 16Z'], // chickweed-3
].map(([weight, viewBox, d]) => {
  const [, , width, height] = viewBox.split(' ').map(Number)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path fill-rule="evenodd" d="${d}"/></svg>`
  return { weight, ratio: width / height, mask: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` }
})
const SEED_WEIGHTS = SEEDS.reduce((sum, seed) => sum + seed.weight, 0)
function pickSeed() {
  let roll = Math.random() * SEED_WEIGHTS
  return SEEDS.find((seed) => (roll -= seed.weight) < 0) ?? SEEDS[0]
}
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
// Where a bird can stand on a ledge: its feet on the letters, or on the ground far enough from the edge of the
// page for its tail and beak to show.
const onLedge = (x, ledge) => {
  const margin = ledge.key === 'ground' ? 15 : 6
  return clamp(x, ledge.left + margin, ledge.right - margin)
}

// Seeds fall with a little toss, spinning, and one small bounce, and lie flat where they land until a bird eats
// them. Each is a random seed 6–7.5px long.
const seeds = new Set()
function scatter(x, y) {
  const all = ledges()
  for (let i = 0; i < 7; i++) {
    const kind = pickSeed()
    const long = rand(6, 7.5)
    const [width, height] = kind.ratio >= 1 ? [long, long / kind.ratio] : [long * kind.ratio, long]
    const el = document.createElement('span')
    el.className = 'seed'
    Object.assign(el.style, { width: `${width}px`, height: `${height}px`, margin: `${-height / 2}px 0 0 ${-width / 2}px` })
    el.style.maskImage = kind.mask
    flock.append(el)
    seeds.add({
      el,
      x,
      y,
      vx: rand(-110, 110),
      vy: rand(-260, -60),
      angle: rand(0, 360),
      spin: rand(-720, 720),
      // Lying down, a seed's long side is level, so its middle sits half its short side above the ledge.
      flat: (kind.ratio >= 1 ? 0 : 90) + (Math.random() < 0.5 ? 0 : 180),
      rest: Math.min(width, height) / 2,
      ledge: null,
      eater: null,
      bounced: false,
      all,
    })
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
  seed.angle += seed.spin * dt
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
        seed.angle = seed.flat + rand(-15, 15)
        seed.ledge = ledge.key
      }
    }
  }
  seed.el.style.transform = `translate(${seed.x}px, ${seed.y - seed.rest}px) rotate(${seed.angle}deg)`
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
  el.innerHTML = '<span class="pose"></span><span class="wings"></span>'
  flock.append(el)
  const bird = { el, home, x: 0, y: 0, facing: 1, ledge: null, move: null, next: 0, away: false, fed: 0, patience: 0 }
  birds.add(bird)
  pose(bird, 'sit')
  return bird
}

function draw(bird, lift = 0) {
  bird.el.style.transform = `translate(${bird.x}px, ${bird.y - lift}px) scale(${bird.facing}, 1)`
}

// Shows one frame: a ground pose, or a flight pose on the other sheet.
function pose(bird, name) {
  if (bird.pose === name) return
  bird.pose = name
  const ground = GROUND.indexOf(name)
  bird.el.classList.toggle('flying', ground < 0)
  bird.el.style.setProperty('--frame', ground < 0 ? FLIGHT.indexOf(name) : ground)
}

// Every move ends standing, and `rest` is how long the bird then stays still.
function hop(bird, x, now, rest = rand(60, 260)) {
  bird.move = { kind: 'hop', from: bird.x, to: x, start: now, end: now + 300, rest }
}

function peck(bird, seed, now, rest = rand(120, 450)) {
  if (seed) seed.eater = bird
  bird.move = { kind: 'peck', seed, start: now, end: now + 340, rest }
}

function look(bird, now, rest) {
  bird.move = { kind: 'look', start: now, end: now + rand(500, 1300), rest }
}

// Flight follows a curve that rises between the two points: birds swoop in from above and climb away.
function fly(bird, x, y, now, { ledge = null, leaving = false, fast = false } = {}) {
  const distance = Math.hypot(x - bird.x, y - bird.y)
  const takeoff = bird.ledge !== null
  bird.facing = x >= bird.x ? 1 : -1
  bird.ledge = null
  bird.move = {
    takeoff,
    kind: 'fly',
    from: { x: bird.x, y: bird.y },
    via: { x: (bird.x + x) / 2, y: Math.min(bird.y, y) - Math.min(140, distance * 0.35) },
    to: { x, y },
    start: now,
    end: now + clamp(distance / (fast ? 800 : 480), 0.45, 2.4) * 1000,
    ledge,
    leaving,
    fast,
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
    .map((x) => onLedge(x, ledge))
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
    // Crouch, spring, and land on bent legs.
    const air = clamp((t - 0.2) / 0.6, 0, 1)
    bird.x = lerp(move.from, move.to, air)
    pose(bird, t < 0.2 || t >= 0.8 ? 'hop-crouch' : 'hop-air')
    draw(bird, Math.sin(air * Math.PI) * 4)
  } else if (move.kind === 'peck') {
    pose(bird, t < 0.2 || (t >= 0.6 && t < 0.8) ? 'peck-1' : t < 0.6 ? 'peck-2' : 'sit')
    if (t >= 0.3 && move.seed && seeds.has(move.seed)) {
      eat(move.seed)
      bird.fed = now
    }
  } else if (move.kind === 'look') {
    pose(bird, 'look')
  } else {
    // Arriving birds slow down, glide the last stretch and brake to land; leaving birds speed up.
    const e = move.leaving ? t * t : 1 - (1 - t) * (1 - t)
    const { from, via, to } = move
    bird.x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * via.x + e * e * to.x
    bird.y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * via.y + e * e * to.y
    const elapsed = now - move.start
    if (move.takeoff && elapsed < 110) pose(bird, 'takeoff')
    else if (!move.leaving && t > 0.88) pose(bird, 'land')
    else if (!move.leaving && t > 0.7) pose(bird, 'glide')
    else pose(bird, FLIGHT[Math.floor(elapsed / (move.fast ? FLAP * 0.75 : FLAP)) % 4])
    draw(bird)
  }
  if (t < 1) return
  bird.move = null
  pose(bird, 'sit')
  if (move.kind !== 'fly') {
    draw(bird)
    bird.next = now + move.rest
  } else if (move.leaving) {
    if (bird.home) {
      bird.away = true
      bird.el.hidden = true
      bird.next = now + rand(12000, 25000)
    } else {
      bird.el.remove()
      birds.delete(bird)
    }
  } else {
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
    const x = onLedge(bird.x + clamp(seed.x - facing * BEAK - bird.x, -16, 16), ledge)
    // Out of reach at the end of a ledge, or with another bird in the way: close enough.
    return Math.abs(x - bird.x) < 0.5 || !roomAt(x, others) ? peck(bird, seed, now) : hop(bird, x, now)
  }
  if (food.length > 0) return land(bird, food, now)
  if (bird.home && bird.ledge !== 'perch') return goHome(bird, now)
  if (!bird.home && now - bird.fed > bird.patience) return leave(bird, now)
  idle(bird, now)
}

// Pecks at nothing, looks back over its shoulder, turns round, or shuffles along.
function idle(bird, now) {
  const roll = Math.random()
  const rest = rand(1200, 3500)
  const ledge = ledgeOf(bird.ledge)
  const x = ledge && onLedge(bird.x + rand(-10, 10), ledge)
  if (roll < 0.35) peck(bird, null, now, rest)
  else if (roll < 0.6) look(bird, now, rest)
  else if (roll < 0.8 || !ledge || !roomAt(x, neighbours(bird, bird.ledge))) {
    bird.facing *= -1
    draw(bird)
    bird.next = now + rest
  } else hop(bird, x, now, rest)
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
      pose(bird, 'sit')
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
