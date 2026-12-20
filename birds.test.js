import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

const script = readFileSync(new URL('./birds.js', import.meta.url), 'utf8')

// Run the page script on flat ground with no wire, advancing one decision at a time.
function flock() {
  const document = {
    body: { append() {} },
    createElement: () => ({
      clientWidth: 400, clientHeight: 300, setAttribute() {}, append() {}, getContext() {},
      classList: { toggle() {} }, style: { setProperty() {} },
    }),
    querySelector: () => null,
    querySelectorAll: () => [],
    fonts: { ready: Promise.resolve() },
  }
  return runInNewContext(script + '\n;({ makeBird, seeds, decide, step, leave, fall })', {
    document, innerWidth: 400, scrollY: 0, matchMedia: () => ({ matches: true }), addEventListener() {},
  })
}

function seed(x) {
  return { ledge: 'ground', x, y: 294, el: { remove() {} } }
}

test('a bird finishes its approach even when it hops closer to a second seed', () => {
  const { makeBird, seeds, decide, step } = flock()
  const bird = Object.assign(makeBird(false), { ledge: 'ground', x: 102, y: 294, facing: -1 })
  seeds.add(seed(100))
  seeds.add(seed(114))
  for (let i = 0; i < 10 && seeds.size; i++) {
    decide(bird, bird.next)
    if (bird.move) step(bird, bird.move.end)
  }
  assert.equal(seeds.size, 0)
})

test('scaring a bird away mid-peck leaves its seed available to another bird', () => {
  const { makeBird, seeds, decide, leave } = flock()
  const food = seed(100)
  seeds.add(food)
  const arrive = () => Object.assign(makeBird(false), { ledge: 'ground', x: 88, y: 294 })
  const first = arrive()
  decide(first, 0)
  assert.equal(first.move.seed, food)
  leave(first, 50)
  const next = arrive()
  decide(next, 100)
  assert.equal(next.move?.seed, food)
})

test('a visitor leaves instead of landing again beside a closer bird on the same ledge', () => {
  const { makeBird, seeds, decide } = flock()
  const visitor = Object.assign(makeBird(false), { ledge: 'ground', x: 150, y: 294, patience: 3000 })
  Object.assign(makeBird(false), { ledge: 'ground', x: 88, y: 294 })
  seeds.add(seed(100))
  decide(visitor, 4000)
  assert.equal(visitor.move.leaving, true)
})

test('a seed directly below the beak on a lower stroke is out of reach', () => {
  const { makeBird, seeds, decide } = flock()
  const bird = Object.assign(makeBird(false), { ledge: 'ground', x: 88, y: 254 })
  seeds.add(seed(100))
  decide(bird, 0)
  assert.notEqual(bird.move?.kind, 'peck')
})

test('a blocked hop cannot turn into a long-distance peck', () => {
  const { makeBird, seeds, decide, step } = flock()
  const bird = Object.assign(makeBird(false), { ledge: 'ground', x: 50, y: 294 })
  const food = seed(150)
  seeds.add(food)
  decide(bird, 0)
  step(bird, bird.move.end)
  Object.assign(makeBird(false), { ledge: 'ground', x: 85, y: 294 })
  decide(bird, 500)
  assert.notEqual(bird.move?.kind, 'peck')
  assert.ok(seeds.has(food))
})

test('a seed falls past a stroke with no reachable foothold and settles on the ground', () => {
  const { fall } = flock()
  const stroke = { key: 'perch', at: () => 290, stand: (x) => ({ x, y: 250 }) }
  const ground = { key: 'ground', at: () => 294, stand: (x) => ({ x, y: 294 }) }
  const grain = {
    x: 100, y: 288, vx: 0, vy: 100, spin: 0, flat: 0, angle: 0, rest: 1,
    all: [stroke, ground], el: { style: {} },
  }
  fall(grain, 0.05)
  assert.equal(grain.ledge, 'ground')
})
