// Birds that feed on a page. A skylark sits on top of the element marked data-perch. Click or tap anywhere that
// isn't a link, and a handful of seeds falls from there onto the first ledge below: the top of the letters of
// any element marked data-ledge, or the ground at the bottom of the page. Birds fly in to eat them, hop from
// seed to seed, and fly off when they're done. They startle when a pointer moves close or a tap lands beside
// them, and come back once it's quiet. With reduced motion the skylark only sits there.
//
// A page can also have a power line with swallows on it, hung clear of the element marked data-wire: across the
// top right corner when there's room beside it, or across the page below it. The wire sags and sways under the
// birds' weight, and a tap on it plucks it. Swallows don't eat seeds. They sit, look round, preen and shuffle
// along, edge away when the skylark drops in, and come back after a fright.
//
//   <main data-wire>                             the wire keeps clear of the main text
//   <h1 data-ledge data-perch="0.85">404</h1>   the skylark's home: the level spot nearest 85% along the letters
//
// Everything is in page coordinates, in a layer over the whole page that ignores the pointer.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

const flock = document.createElement('div')
flock.className = 'flock'
flock.setAttribute('aria-hidden', 'true')
document.body.append(flock)

// Stop-frame poses, drawn with an image generator in the style of the logo (design/bird-frames/ and
// design/wire-birds/), in the order of the sprite sheets scripts/bird-sprites.js makes. Each kind has a sheet of
// poses standing or perched, and one of poses in flight, in the same order for both. `weight` is how much a bird
// pulls the wire down.
const KINDS = {
  skylark: { ground: ['sit', 'look', 'peck-1', 'peck-2', 'hop-crouch', 'hop-air', 'takeoff'], rest: 'sit', weight: 4 },
  swallow: { ground: ['perch', 'look', 'preen', 'fluff', 'step', 'crouch', 'takeoff'], rest: 'perch', weight: 1 },
}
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
const MOST_SEEDS = 84 // twelve taps; past that the oldest seeds go
const STARTLE = 70 // px: a pointer moving this close sends a bird off
const QUIET = 2500 // ms after a fright before birds come back
const GRAVITY = 1500 // px/s², for falling seeds

const rand = (low, high) => low + Math.random() * (high - low)
const clamp = (value, low, high) => Math.min(Math.max(value, low), high)
const lerp = (a, b, t) => a + (b - a) * t

// Ledges are what a seed can land on and a bird can stand on: the tops of the letters on the first line of any
// element marked data-ledge, and the ground. Letters aren't flat on top: a 4 slopes, an 0 is round, lowercase
// letters are lower than capitals, and there are gaps between them. So each letter is drawn on a canvas, and
// the first ink in every pixel column gives the ledge's height there. Seeds land on that edge or fall through a
// gap, and birds stand only where it's level under both feet.
const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
const SHARP = 2 // canvas pixels per CSS pixel
const shapes = new WeakMap() // element → its first line's letter tops, until its text, font or place changes

function letterTops(element) {
  const range = document.createRange()
  range.selectNodeContents(element)
  const line = range.getClientRects()[0]
  if (!line) return null
  const style = getComputedStyle(element)
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  const sign = [font, style.textTransform, element.textContent, line.left, line.top, line.width].join('|')
  const known = shapes.get(element)
  if (known?.sign === sign) return known

  canvas.font = font
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = canvas.measureText('0')
  const size = parseFloat(style.fontSize)
  const tops = new Float32Array(Math.ceil(line.width) + 1).fill(Infinity)
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < node.length; i++) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const box = range.getClientRects()[0]
      let letter = node.data[i]
      if (!box || letter.trim() === '' || Math.abs(box.top - line.top) > 1) continue
      if (style.textTransform === 'uppercase') letter = letter.toUpperCase()
      // The letter's pen position is the left of its box, and its box's top is the font's ascent above the
      // baseline. Drawn with a margin all round, for strokes that reach past the box.
      const pad = size / 2
      const width = Math.ceil((box.width + size) * SHARP)
      const height = Math.ceil((ascent + descent + size) * SHARP)
      canvas.canvas.width = width
      canvas.canvas.height = height
      canvas.font = font
      canvas.scale(SHARP, SHARP)
      canvas.fillText(letter, pad, pad + ascent)
      const alpha = canvas.getImageData(0, 0, width, height).data
      for (let x = 0; x < width; x++) {
        const column = Math.floor(box.left - line.left + x / SHARP - pad)
        if (column < 0 || column >= tops.length) continue
        for (let y = 0; y < height; y++) {
          if (alpha[(y * width + x) * 4 + 3] < 128) continue
          tops[column] = Math.min(tops[column], y / SHARP - pad)
          break
        }
      }
    }
  }
  const shape = { sign, left: line.left, top: line.top, tops }
  shapes.set(element, shape)
  return shape
}

// A ledge on the letters, in page coordinates. `at(x)` is the height of the letters' edge at x, or null over a
// gap. `stand(x)` is the nearest place where the letters are level for 3px either side of a bird's feet, and
// `middle(x)` the middle of the level stretch nearest x, such as the flat top of a 4.
function letterLedge(element, key) {
  const shape = letterTops(element)
  if (!shape) return null
  const { tops } = shape
  const left = shape.left + scrollX
  const top = shape.top + scrollY
  const level = []
  for (let i = 3; i < tops.length - 3; i++) {
    const feet = tops.slice(i - 3, i + 4)
    const high = Math.min(...feet)
    if (!Number.isFinite(Math.max(...feet)) || Math.max(...feet) - high > 1) continue
    const spot = { x: left + i + 0.5, y: top + high, from: left + i + 0.5 }
    const before = level.at(-1)
    if (before && before.x === spot.x - 1 && Math.abs(before.y - spot.y) <= 1) spot.from = before.from
    level.push(spot)
  }
  if (level.length === 0) return null
  return {
    key,
    left,
    right: left + tops.length,
    y: top + Math.min(...tops),
    at(x) {
      const edge = tops[Math.floor(x - left)]
      return edge === undefined || !Number.isFinite(edge) ? null : top + edge
    },
    stand: (x) => level.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)),
    middle(x) {
      const { from } = this.stand(x)
      const stretch = level.filter((spot) => spot.from === from)
      return stretch[Math.floor(stretch.length / 2)]
    },
  }
}

// The ground at the bottom of the page, flat, with room at each end for a bird's tail and beak to show.
function groundLedge() {
  const right = flock.clientWidth
  const y = flock.clientHeight - 6
  const stand = (x) => ({ x: clamp(x, 15, right - 15), y })
  return { key: 'ground', left: 0, right, y, at: () => y, stand, middle: stand }
}

const home = document.querySelector('[data-perch]')
function ledges() {
  const found = [...document.querySelectorAll('[data-ledge]')].map((element, index) =>
    letterLedge(element, element === home ? 'perch' : `ledge-${index}`),
  )
  found.push(groundLedge())
  return found.filter((ledge) => ledge && ledge.right - ledge.left > 20)
}
const ledgeOf = (key) => ledges().find((ledge) => ledge.key === key)

// A seed can sit on a slope if the bird can reach it from a level spot on either side.
function canPeck(spot, facing, seed) {
  return Math.hypot(seed.x - (spot.x + facing * BEAK), seed.y - spot.y) <= 4
}

function feedingSpots(ledge, seed, facing) {
  return [facing, -facing].flatMap((direction) => {
    const spot = ledge.stand(seed.x - direction * BEAK)
    return canPeck(spot, direction, seed) ? [spot] : []
  })
}

// Seeds fall with a little toss, spinning, and one small bounce, and lie flat where they land until a bird eats
// them. Each is a random seed 4–5px long, about an eighth of a skylark.
const seeds = new Set()
function scatter(x, y) {
  const all = ledges()
  for (let i = 0; i < 7; i++) {
    const kind = pickSeed()
    const long = rand(4, 5)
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
    const [ledge, y] = seed.all
      .map((l) => [l, l.at(seed.x)])
      .filter(([, y]) => y !== null && before <= y && y <= seed.y)
      .sort((a, b) => a[1] - b[1])
      .find(([l, y]) => feedingSpots(l, { x: seed.x, y }, 1).length) ?? []
    if (ledge) {
      seed.y = y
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
function makeBird(home, kind = 'skylark') {
  const el = document.createElement('div')
  el.className = `bird ${kind}`
  el.innerHTML = '<span class="pose"></span><span class="wings"></span>'
  flock.append(el)
  const bird = { el, home, kind, x: 0, y: 0, facing: 1, ledge: null, move: null, next: 0, away: false, fed: 0, patience: 0 }
  birds.add(bird)
  pose(bird, KINDS[kind].rest)
  return bird
}

function draw(bird, lift = 0) {
  bird.el.style.transform = `translate(${bird.x}px, ${bird.y - lift}px) scale(${bird.facing}, 1)`
}

// Shows one frame: a ground pose, or a flight pose on the other sheet.
function pose(bird, name) {
  if (bird.pose === name) return
  bird.pose = name
  const ground = KINDS[bird.kind].ground.indexOf(name)
  bird.el.classList.toggle('flying', ground < 0)
  bird.el.style.setProperty('--frame', ground < 0 ? FLIGHT.indexOf(name) : ground)
}
const rest = (bird) => pose(bird, KINDS[bird.kind].rest)

// Every move ends standing, and `rest` is how long the bird then stays still.
function hop(bird, { x, y }, now, rest = rand(60, 260)) {
  bird.move = { kind: 'hop', from: { x: bird.x, y: bird.y }, to: { x, y }, start: now, end: now + 300, rest }
}

function peck(bird, seed, now, rest = rand(120, 450)) {
  bird.move = { kind: 'peck', seed, start: now, end: now + 340, rest }
}

function look(bird, now, rest) {
  bird.move = { kind: 'look', start: now, end: now + rand(500, 1300), rest }
}

// Flight follows a curve that rises between the two points: birds swoop in from above and climb away.
// A flutter rises straight up and drops back to the same spot.
function fly(bird, x, y, now, { ledge = null, leaving = false, fast = false, rise = 0 } = {}) {
  // A fright can interrupt a hop or a peck before the seed is eaten.
  for (const seed of seeds) {
    if (seed.eater === bird) seed.eater = null
  }
  const distance = Math.hypot(x - bird.x, y - bird.y)
  const takeoff = bird.ledge !== null
  if (Math.abs(x - bird.x) > 1) bird.facing = x >= bird.x ? 1 : -1
  bird.ledge = null
  if (takeoff) wakeWire()
  bird.move = {
    takeoff,
    kind: 'fly',
    from: { x: bird.x, y: bird.y },
    via: { x: (bird.x + x) / 2, y: Math.min(bird.y, y) - (rise || Math.min(140, distance * 0.35)) },
    to: { x, y },
    start: now,
    end: now + (rise ? rand(450, 650) : clamp(distance / (fast ? 800 : 480), 0.45, 2.4) * 1000),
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
    .map((x) => ledge.stand(x))
  const space = ({ x }) => Math.min(Infinity, ...others.map((other) => Math.abs(other - x)))
  const spot = spots.find((s) => space(s) >= SPACE) ?? spots.reduce((a, b) => (space(b) > space(a) ? b : a))
  return { ledge, ...spot, room: space(spot) >= SPACE }
}

// Flies to the nearest seed with room beside it, or else the nearest seed.
function land(bird, food, now) {
  const byDistance = [...food].sort((a, b) => Math.hypot(a.x - bird.x, a.y - bird.y) - Math.hypot(b.x - bird.x, b.y - bird.y))
  const spots = byDistance.map((seed) => spotBeside(bird, seed)).filter(Boolean)
  const spot = spots.find((s) => s.room) ?? spots[0]
  if (!spot) return leave(bird, now)
  fly(bird, spot.x, spot.y, now, { ledge: spot.ledge.key })
}

// The middle of the level stretch nearest the share of the way along the letters that data-perch gives.
const perchAt = (ledge) => ledge.middle(lerp(ledge.left, ledge.right, parseFloat(home.dataset.perch) || 0.62))

function goHome(bird, now) {
  const ledge = ledgeOf('perch')
  if (!ledge) return
  const { x, y } = perchAt(ledge)
  fly(bird, x, y, now, { ledge: 'perch' })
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
  if (bird.ledge === 'wire') {
    bird.y = wireY(bird.x)
    draw(bird)
  }
  if (move.kind === 'shuffle') {
    // A swallow's sidestep along the wire: two small steps.
    bird.x = lerp(move.from, move.to, t)
    bird.y = wireY(bird.x)
    pose(bird, t < 0.25 || (t >= 0.5 && t < 0.75) ? 'step' : 'perch')
    draw(bird)
  } else if (move.kind === 'still') {
    pose(bird, move.pose)
  } else if (move.kind === 'hop') {
    // Crouch, spring, and land on bent legs.
    const air = clamp((t - 0.2) / 0.6, 0, 1)
    bird.x = lerp(move.from.x, move.to.x, air)
    bird.y = lerp(move.from.y, move.to.y, air)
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
    // Arriving birds slow down, glide the last stretch and brake to land; leaving birds speed up. The wire
    // moves, so a bird landing on it aims for where it is now.
    const e = move.leaving ? t * t : 1 - (1 - t) * (1 - t)
    const { from, via, to } = move
    if (move.ledge === 'wire') to.y = wireY(to.x)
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
  rest(bird)
  if (move.kind !== 'fly') {
    draw(bird)
    bird.next = now + move.rest
  } else if (move.leaving) {
    // The skylark and the swallows live here, and come back.
    if (bird.home || bird.kind === 'swallow') {
      bird.away = true
      bird.el.hidden = true
      bird.next = now + (bird.home ? rand(12000, 25000) : rand(3500, 11000))
    } else {
      bird.el.remove()
      birds.delete(bird)
    }
  } else {
    bird.ledge = move.ledge
    bird.fed = now
    if (bird.ledge === 'wire') {
      bird.y = wireY(bird.x)
      // A landing tugs the wire down.
      tug(bird.x, KINDS[bird.kind].weight * 40)
    }
    draw(bird)
    bird.next = now + rand(200, 600)
  }
}

const nearest = (list, x, y) => list.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a))

// What a sitting bird does next: eat a seed on its ledge, fly to seeds elsewhere, go home, leave, or idle.
function decide(bird, now) {
  if (bird.kind === 'swallow') return perched(bird, now)
  if (bird.ledge === 'wire' && now < bird.stay && seeds.size === 0) return sitOnWire(bird, now)
  const food = [...seeds].filter((seed) => seed.ledge && !seed.eater)
  // A seed nearer another bird on this ledge is that bird's.
  const others = neighbours(bird, bird.ledge)
  const here = food.filter(
    (seed) => seed.ledge === bird.ledge && others.every((other) => Math.abs(other - seed.x) >= Math.abs(bird.x - seed.x)),
  )
  // Keep the same seed through turns and hops. Backing up to peck can put the bird's
  // feet closer to a second seed, sending it straight back if it picks again.
  const target = [...seeds].find((seed) => seed.eater === bird)
  if (target || here.length > 0) {
    const seed = target ?? nearest(here, bird.x, bird.y)
    seed.eater = bird
    const facing = Math.sign(seed.x - bird.x) || bird.facing
    if (canPeck(bird, bird.facing, seed)) return peck(bird, seed, now)
    if (facing !== bird.facing) {
      bird.facing = facing
      draw(bird)
      bird.next = now + rand(80, 200)
      return
    }
    const ledge = ledgeOf(bird.ledge)
    if (!ledge) return leave(bird, now)
    const goal = feedingSpots(ledge, seed, facing).find((spot) => roomAt(spot.x, others))
    if (!goal) return leave(bird, now)
    const spot = ledge.stand(bird.x + clamp(goal.x - bird.x, -16, 16))
    // Fly across gaps between letters instead of pecking from the wrong edge.
    if (Math.hypot(spot.x - bird.x, spot.y - bird.y) > 20 ||
        Math.abs(spot.x - goal.x) >= Math.abs(bird.x - goal.x) || !roomAt(spot.x, others)) {
      return fly(bird, goal.x, goal.y, now, { ledge: bird.ledge })
    }
    return hop(bird, spot, now)
  }
  const elsewhere = food.filter((seed) => seed.ledge !== bird.ledge)
  if (elsewhere.length > 0) return land(bird, elsewhere, now)
  if (bird.home && bird.ledge !== 'perch') return goHome(bird, now)
  if (!bird.home && now - bird.fed > bird.patience) return leave(bird, now)
  idle(bird, now)
}

// Pecks at nothing, looks back over its shoulder, turns round, or shuffles along. Now and then the skylark
// drops in on the wire.
function idle(bird, now) {
  const roll = Math.random()
  const rest = rand(1200, 3500)
  const ledge = ledgeOf(bird.ledge)
  const spot = ledge?.stand(bird.x + rand(-10, 10))
  if (bird.home && wire && Math.random() < 0.12) visitWire(bird, now)
  else if (roll < 0.35) peck(bird, null, now, rest)
  else if (roll < 0.6) look(bird, now, rest)
  else if (roll < 0.8 || !spot || !roomAt(spot.x, neighbours(bird, bird.ledge))) {
    bird.facing *= -1
    draw(bird)
    bird.next = now + rest
  } else hop(bird, spot, now, rest)
}

let quietUntil = 0
let nextArrival = 0
function arrivals(now) {
  if (now < quietUntil) return
  for (const bird of birds) {
    if (bird.kind === 'swallow' && bird.away && now >= bird.next) {
      const x = wireSpot(bird)
      if (x === null) bird.next = now + rand(2000, 5000)
      else {
        enter(bird, now)
        fly(bird, x, wireY(x), now, { ledge: 'wire' })
      }
    }
  }
  const food = [...seeds].filter((seed) => seed.ledge && !seed.eater)
  const resident = [...birds].find((bird) => bird.home)
  if (food.length === 0) {
    if (resident?.away && now >= resident.next) {
      enter(resident, now)
      goHome(resident, now)
    }
    return
  }
  const present = [...birds].filter((bird) => bird.kind === 'skylark' && !bird.away && !bird.move?.leaving)
  if (now < nextArrival || present.length >= Math.min(MOST_BIRDS, Math.ceil(food.length / 3))) return
  nextArrival = now + rand(600, 1500)
  const bird = resident?.away ? resident : makeBird(false)
  enter(bird, now)
  land(bird, food, now)
}

// A fright sends every bird near it off, and the birds near those with them. Swallows on the wire let a
// pointer come closer, and only their nearest neighbours go with them, so a wire rarely empties at once.
const NERVE = { skylark: { near: 1, spread: 120 }, swallow: { near: 0.55, spread: 40 } }
function startle(x, y, now, radius) {
  const fleeing = [...birds].filter(
    (bird) =>
      !bird.away && !bird.move?.leaving && Math.hypot(x - bird.x, y - (bird.y - 10)) < radius * NERVE[bird.kind].near,
  )
  if (fleeing.length === 0) return
  for (const bird of birds) {
    if (bird.away || bird.move?.leaving) continue
    const spread = NERVE[bird.kind].spread
    if (fleeing.includes(bird) || fleeing.some((other) => Math.hypot(other.x - bird.x, other.y - bird.y) < spread)) {
      leave(bird, now, x)
    }
  }
  quietUntil = now + QUIET
  wake()
}

// The wire: a rope of points that gravity and the birds pull down, held at both ends, a little longer than the
// gap between them so it sags. Verlet steps move the points and a few passes pull each pair back to its
// length, which lets it stretch a little under a heavy bird. It sleeps once it's still.
const SVG = 'http://www.w3.org/2000/svg'
const ROPE = 32 // points
const PULL = 900 // px/s², gravity on the wire and each unit of a bird's weight
const DAMP = 0.985 // of a point's speed kept each step
const STEP = 1 / 120 // s per physics step
const GAP = { swallow: 7.5, skylark: 18 } // px from a bird's feet to its neighbour's, on each side
const wireHost = document.querySelector('[data-wire]')
const wire = wireHost && {
  svg: document.createElementNS(SVG, 'svg'),
  path: document.createElementNS(SVG, 'path'),
  points: [],
  length: 0,
  awake: false,
  calm: 0,
  spare: 0,
}
if (wire) {
  wire.svg.classList.add('power-line')
  wire.svg.append(wire.path)
  flock.prepend(wire.svg)
}

// Beside the text when there's room for a corner, and otherwise across the page below it. Both ends are just
// off the page, so the wire comes from somewhere. `slack` is how much longer than the gap the wire is.
function anchors() {
  const box = wireHost.getBoundingClientRect()
  const width = flock.clientWidth
  const right = box.right + scrollX
  const bottom = box.bottom + scrollY
  if (width - right >= 380) {
    return {
      ends: [
        { x: right + 70, y: -4 },
        { x: width + 4, y: clamp(innerHeight * 0.24, 150, 230) },
      ],
      slack: 1.06,
    }
  }
  return {
    ends: [
      { x: -4, y: bottom + 125 },
      { x: width + 4, y: bottom + 80 },
    ],
    slack: 1.025,
  }
}

function stringWire() {
  const { ends: [a, b], slack } = anchors()
  wire.length = (Math.hypot(b.x - a.x, b.y - a.y) * slack) / (ROPE - 1)
  wire.points = Array.from({ length: ROPE }, (_, i) => {
    const t = i / (ROPE - 1)
    const x = lerp(a.x, b.x, t)
    const y = lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * 30
    return { x, y, px: x, py: y }
  })
  // Settle it before anyone sees it.
  for (let i = 0; i < 600; i++) swing()
  drawWire()
}

// Each bird on the wire hangs its weight on the two points either side of its feet.
function loads() {
  const load = new Float32Array(ROPE)
  for (const bird of birds) {
    if (bird.ledge !== 'wire' || bird.away) continue
    const i = segmentAt(bird.x)
    const { x: x0 } = wire.points[i]
    const { x: x1 } = wire.points[i + 1]
    const t = clamp((bird.x - x0) / (x1 - x0 || 1), 0, 1)
    const weight = KINDS[bird.kind].weight
    load[i] += weight * (1 - t)
    load[i + 1] += weight * t
  }
  return load
}

// One step. Returns how far the farthest point moved.
function swing(load = null) {
  const points = wire.points
  let most = 0
  for (let i = 1; i < ROPE - 1; i++) {
    const p = points[i]
    const vx = (p.x - p.px) * DAMP
    const vy = (p.y - p.py) * DAMP
    p.px = p.x
    p.py = p.y
    p.x += vx
    p.y += vy + PULL * (1 + (load ? load[i] : 0)) * STEP * STEP
  }
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < ROPE - 1; i++) {
      const a = points[i]
      const b = points[i + 1]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.hypot(dx, dy) || 1
      // Pulled back most of the way, not all: the wire gives a little.
      const fix = ((distance - wire.length) / distance) * 0.45
      const ends = (i === 0) + (i + 1 === ROPE - 1)
      const share = ends === 0 ? 0.5 : 1
      if (i > 0) {
        a.x += dx * fix * share
        a.y += dy * fix * share
      }
      if (i + 1 < ROPE - 1) {
        b.x -= dx * fix * share
        b.y -= dy * fix * share
      }
    }
  }
  for (let i = 1; i < ROPE - 1; i++) {
    const p = points[i]
    most = Math.max(most, Math.abs(p.x - p.px), Math.abs(p.y - p.py))
  }
  return most
}

function drawWire() {
  const points = wire.points
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 1; i < ROPE - 1; i++) {
    const p = points[i]
    const q = points[i + 1]
    d += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2).toFixed(1)}`
  }
  const end = points[ROPE - 1]
  wire.path.setAttribute('d', `${d}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`)
}

function segmentAt(x) {
  const points = wire.points
  let i = 0
  while (i < ROPE - 2 && points[i + 1].x < x) i++
  return i
}

function wireY(x) {
  if (!wire) return 0
  const i = segmentAt(x)
  const a = wire.points[i]
  const b = wire.points[i + 1]
  return lerp(a.y, b.y, clamp((x - a.x) / (b.x - a.x || 1), 0, 1))
}

function wakeWire() {
  if (!wire || reduceMotion) return
  wire.awake = true
  wire.calm = 0
  wake()
}

// Pushes the wire down at x, most there and less farther along, as a landing or a tap does.
function tug(x, speed) {
  if (!wire || reduceMotion) return
  for (const p of wire.points) {
    const near = Math.max(0, 1 - Math.abs(p.x - x) / 70)
    p.py -= speed * near * STEP
  }
  wakeWire()
}

// Runs the wire for one animation frame, in fixed steps, and moves the birds on it with it.
function moveWire(dt) {
  wire.spare += dt
  const load = loads()
  let most = 0
  while (wire.spare >= STEP) {
    most = Math.max(most, swing(load))
    wire.spare -= STEP
  }
  drawWire()
  for (const bird of birds) {
    if (bird.ledge !== 'wire' || bird.move || bird.away) continue
    bird.y = wireY(bird.x)
    draw(bird)
  }
  wire.calm = most < 0.01 ? wire.calm + 1 : 0
  if (wire.calm > 30) wire.awake = false
}

// Where a bird can sit on the wire: on screen, where it's fairly level, and away from the ends.
function wireRange() {
  const points = wire.points
  const left = Math.max(points[0].x, 0) + 24
  const right = Math.min(points[ROPE - 1].x, flock.clientWidth) - 24
  const level = []
  for (let x = left; x <= right; x += 4) {
    if (Math.abs(wireY(x + 4) - wireY(x - 4)) / 8 < 0.45 && wireY(x) > scrollY + 30) level.push(x)
  }
  return level.length ? { left: level[0], right: level[level.length - 1] } : null
}

// How close each other bird on the wire may come to this one at x.
const wireOthers = (bird) =>
  [...birds]
    .filter((other) => other !== bird && !other.away && (other.ledge === 'wire' || other.move?.ledge === 'wire'))
    .map((other) => ({
      x: other.move?.ledge === 'wire' ? other.move.to.x : other.x,
      gap: GAP[bird.kind] + GAP[other.kind] + 1,
    }))
const fits = (x, others) => others.every((other) => Math.abs(other.x - x) >= other.gap)

// A free spot on the wire, picked at random among the places it fits.
function wireSpot(bird) {
  const range = wireRange()
  if (!range) return null
  const others = wireOthers(bird)
  const free = []
  for (let x = range.left; x <= range.right; x += 3) if (fits(x, others)) free.push(x)
  return free.length ? free[Math.floor(Math.random() * free.length)] : null
}

// The skylark drops in, and sits for a while. It's big, so it goes for the middle and the swallows make room.
function visitWire(bird, now) {
  const range = wireRange()
  if (!range) return
  const x = rand(lerp(range.left, range.right, 0.3), lerp(range.left, range.right, 0.7))
  bird.stay = now + rand(5000, 11000)
  fly(bird, x, wireY(x), now, { ledge: 'wire' })
}

function sitOnWire(bird, now) {
  if (Math.random() < 0.5) look(bird, now, rand(800, 2500))
  else {
    bird.facing *= -1
    draw(bird)
    bird.next = now + rand(1200, 3000)
  }
}

function shuffle(bird, x, now, rest = rand(150, 400)) {
  bird.move = { kind: 'shuffle', from: bird.x, to: x, start: now, end: now + 90 * Math.max(2, Math.abs(x - bird.x) / 3), rest }
}

const still = (bird, name, now, time, rest = rand(300, 900)) => {
  bird.move = { kind: 'still', pose: name, start: now, end: now + time, rest }
}

// What a swallow on the wire does next. Crowded, it edges away from whoever is too close, or flies off to a
// free spot. Otherwise it looks round, preens, fluffs up, sidesteps, turns, or just sits.
function perched(bird, now) {
  const others = wireOthers(bird)
  const range = wireRange()
  const crowd = others.find((other) => Math.abs(other.x - bird.x) < other.gap)
  if (crowd && range) {
    const away = Math.sign(bird.x - crowd.x) || (Math.random() < 0.5 ? -1 : 1)
    const x = clamp(bird.x + away * Math.min(8, crowd.gap - Math.abs(crowd.x - bird.x) + 1), range.left, range.right)
    if (Math.abs(x - bird.x) > 0.5 && fits(x, others.filter((other) => other !== crowd))) return shuffle(bird, x, now, rand(60, 200))
    const spot = wireSpot(bird)
    return spot === null ? leave(bird, now) : fly(bird, spot, wireY(spot), now, { ledge: 'wire' })
  }
  const roll = Math.random()
  const x = bird.x + (Math.random() < 0.5 ? -6 : 6)
  if (roll < 0.3) look(bird, now, rand(1500, 4000))
  else if (roll < 0.45) still(bird, 'preen', now, rand(900, 2200))
  else if (roll < 0.55) still(bird, 'fluff', now, rand(1500, 3500))
  else if (roll < 0.7 && range && x >= range.left && x <= range.right && fits(x, others)) shuffle(bird, x, now, rand(1500, 4000))
  else if (roll < 0.78) {
    bird.facing *= -1
    draw(bird)
    bird.next = now + rand(2000, 5000)
  } else bird.next = now + rand(2000, 6000)
}

// A tap on the wire plucks it. The swallows near it flutter up and settle again.
function pluck(x, now) {
  tug(x, 260)
  for (const bird of birds) {
    if (bird.ledge !== 'wire' || bird.move || bird.away || Math.abs(bird.x - x) > 60) continue
    if (bird.kind === 'swallow' && Math.random() < 0.8) fly(bird, bird.x, bird.y, now, { ledge: 'wire', rise: rand(12, 22) })
  }
  wake()
}

const nearWire = (x, y) => wire && Math.abs(wireY(x) - y) < 14 && x > wire.points[0].x && x < wire.points[ROPE - 1].x

// Swallows already on the wire when the page opens, spaced a little unevenly, most facing the same way.
function seatSwallows() {
  const range = wireRange()
  if (!range) return
  const count = clamp(Math.floor((range.right - range.left) / 34), 3, 7)
  const facing = Math.random() < 0.5 ? -1 : 1
  for (let i = 0; i < count; i++) {
    const bird = makeBird(false, 'swallow')
    const x = wireSpot(bird)
    if (x === null) {
      bird.el.remove()
      birds.delete(bird)
      break
    }
    bird.x = x
    bird.ledge = 'wire'
    bird.facing = Math.random() < 0.8 ? facing : -facing
    bird.y = wireY(x)
    draw(bird)
    bird.next = performance.now() + rand(800, 5000)
  }
}

if (wire) {
  stringWire()
  seatSwallows()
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
  if (wire?.awake) {
    moveWire(dt)
    busy = true
  }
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
  const { x, y } = perchAt(ledge)
  resident.x = x
  resident.y = y
  resident.ledge = 'perch'
  draw(resident)
}
document.fonts.ready.then(() => {
  perch()
  // The text's final size moves the wire.
  if (wire) {
    stringWire()
    for (const bird of birds) {
      if (bird.ledge !== 'wire') continue
      bird.y = wireY(bird.x)
      draw(bird)
    }
  }
  if (resident && !reduceMotion) resident.next = performance.now() + rand(1500, 4000)
  if (!reduceMotion) wake()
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
    if (bird.kind === 'swallow') {
      bird.el.remove()
      birds.delete(bird)
    } else if (bird.away) continue
    else if (bird.home) {
      bird.move = null
      bird.ledge = 'perch'
      rest(bird)
      perch()
    } else if (!bird.move?.leaving) leave(bird, now)
  }
  if (wire) {
    stringWire()
    seatSwallows()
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
    if (nearWire(event.pageX, event.pageY)) return pluck(event.pageX, now)
    startle(event.pageX, event.pageY, now, 110)
    scatter(event.pageX, event.pageY)
    nextArrival = Math.max(nextArrival, now + rand(600, 1400))
    wake()
  })
}
