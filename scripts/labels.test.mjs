// Run with `node --test scripts/`. Uses Node's built-in test runner, so there is nothing to install.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { labelsFrom, questionsFor, sizeLabel, splitKnown } from './labels.mjs'

const groups = { type: { bug: 'Broken.', security: 'A leak.' } }
const VALID_ID = /^[A-Za-z0-9_.-]{1,100}$/

test('each label becomes one yes-or-no question with its meaning', () => {
  const questions = questionsFor(groups)
  assert.deepEqual(Object.keys(questions), ['bug', 'security'])
  assert.equal(questions.bug.type, 'noul')
  assert.ok(questions.bug.instructions.includes('Broken.'))
})

test('every label Clef says yes to is added, and an unsure one is not', () => {
  const answers = {
    bug: { type: 'noul', noul: 0.67 },
    security: { type: 'noul', noul: 0.84 },
  }
  assert.deepEqual(labelsFrom(answers, groups), ['bug', 'security'])
  assert.deepEqual(labelsFrom({ bug: { type: 'noul', noul: 0.4 } }, groups), [])
})

test('a label with a space gets a question id Clef accepts, and its answer maps back to the label', () => {
  const spaced = { type: { 'tech debt': 'Cleanup.' } }
  const [id] = Object.keys(questionsFor(spaced))

  assert.match(id, VALID_ID)
  assert.deepEqual(labelsFrom({ [id]: { type: 'noul', noul: 0.8 } }, spaced), ['tech debt'])
})

test('every configured label has its own valid question id', () => {
  const config = JSON.parse(readFileSync(new URL('../.github/clef-labels.json', import.meta.url), 'utf8'))
  const ids = Object.keys(questionsFor(config))

  assert.equal(ids.length, Object.values(config).flatMap(Object.keys).length)
  for (const id of ids) assert.match(id, VALID_ID)
})

test('an answer outside the configured labels adds nothing', () => {
  assert.deepEqual(labelsFrom({ Bug: { type: 'noul', noul: 0.95 } }, groups), [])
})

test('only labels the repo defines are added', () => {
  assert.deepEqual(splitKnown(['bug', 'size:M'], ['bug', 'needs-triage']), { known: ['bug'], missing: ['size:M'] })
})

test('a pull request gets its size from its changed lines', () => {
  assert.deepEqual([0, 9, 10, 99, 100, 999, 1000].map(sizeLabel), [
    'size:XS',
    'size:XS',
    'size:S',
    'size:M',
    'size:L',
    'size:XL',
    'size:XXL',
  ])
})
