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
  return runInNewContext(script + '\n;({ makeBird, seeds, decide, step, leave })', {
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
