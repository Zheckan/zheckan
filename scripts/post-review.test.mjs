import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { parsePost } from '../build.js'
import {
  checks,
  clefQuestions,
  MARKER,
  postFiles,
  proseOnly,
  READINESS,
  readWords,
  report,
  spellingAndGrammar,
} from './post-review.mjs'

const VALID_ID = /^[A-Za-z0-9_.-]{1,100}$/
const source = (body, front = 'title: A walk\ndate: 2026-11-20\ndescription: Along the river.') =>
  `---\n${front}\n---\n\n${body}\n`

test('notes to self and frontmatter are blanked without moving any line', () => {
  const text = source('One.\n\n<!-- a note\nover two lines -->\n\nTwo.')
  const prose = proseOnly(text)
  assert.equal(prose.split('\n').length, text.split('\n').length)
  assert.ok(!prose.includes('note'))
  assert.ok(!prose.includes('title'))
  assert.equal(prose.split('\n').indexOf('Two.'), text.split('\n').indexOf('Two.'))
})

test('a comment inside fenced code is part of the example and stays', () => {
  assert.ok(proseOnly(source('```html\n<!-- kept -->\n```')).includes('<!-- kept -->'))
})

test('checks find a draft, template text, missing alt text and files, and contact details', () => {
  const template = source('Start writing here. Put images in this folder and add them like this.', 'title: {{title}}')
  const text = source(
    'Start writing here. Put images in this folder and add them like this.\n\n![](river.jpg)\n\n![The bridge](bridge.jpg)\n\nWrite to someone@example.com or call +48 123 456 789.',
    'title: A walk\ndate: 2026-11-20\ndraft: true',
  )
  const found = checks(text, parsePost(text, 'x'), { template, exists: (name) => name === 'river.jpg' })
  const messages = found.map((each) => each.message).join('\n')
  assert.match(messages, /draft: true/)
  assert.match(messages, /No description/)
  assert.match(messages, /Template text left in/)
  assert.match(messages, /`river.jpg` has no alt text/)
  assert.match(messages, /`bridge.jpg` isn't in the post's folder/)
  assert.match(messages, /email address/)
  assert.match(messages, /phone number/)
  assert.equal(found.find((each) => each.message.includes('email')).line, 13)
})

test('a finished post with a date in it passes every check', () => {
  const text = source('On 2026-11-20 we walked. ![The river](river.jpg)')
  assert.deepEqual(checks(text, parsePost(text, 'x')), [])
})

test('Harper names a misspelling and its line, and accepts words from the list', async () => {
  const text = source('A fine day.\n\nWe saw a sentance about Zheckan.')
  const lints = await spellingAndGrammar(text, ['Zheckan'])
  assert.equal(lints.length, 1)
  assert.equal(lints[0].problem, 'sentance')
  assert.equal(lints[0].line, 9)
  assert.ok(lints[0].fixes.includes('sentence'))
})

test('Harper leaves sentence-case headings alone', async () => {
  assert.deepEqual(await spellingAndGrammar(source('## The people we met\n\nThey were kind.')), [])
})

test('the word list skips comments and blank lines', () => {
  assert.deepEqual(readWords('# names\nDOU\n\n  WAWTech \n'), ['DOU', 'WAWTech'])
})

test('Clef gets valid question ids, and the readiness rubric goes lowest first', () => {
  const questions = clefQuestions()
  assert.ok(Object.keys(questions).every((id) => VALID_ID.test(id)))
  assert.ok(Object.keys(questions).length <= 64)
  assert.equal(questions[READINESS.id].type, 'score')
  assert.match(questions[READINESS.id].criteria[0], /Rough/)
})

test('the report marks answers by which one is good, and starts with the marker', () => {
  const text = source('Body.')
  const body = report([
    {
      file: 'posts/walk/index.md',
      post: parsePost(text, 'x'),
      found: [],
      lints: [],
      answers: {
        spelling: { type: 'noul', noul: 0.9 },
        privacy: { type: 'noul', noul: 0.8 },
        ready: { type: 'score', score: 3.2 },
      },
    },
  ])
  assert.ok(body.startsWith(MARKER))
  assert.match(body, /\*\*Clef:\*\* ready after small fixes \(3\.2 of 4\)/)
  assert.match(body, /\| ✓ \| No spelling mistakes \| 90% \|/)
  assert.match(body, /<details><summary>What Clef was asked/)
  assert.match(body, /\| ⚠ \| Shares someone’s private details \| 80% \|/)
})

test('any file in a post folder means its post, and the template and deleted posts are skipped', () => {
  const root = mkdtempSync(join(tmpdir(), 'post-review-'))
  mkdirSync(join(root, 'posts', 'walk'), { recursive: true })
  writeFileSync(join(root, 'posts', 'walk', 'index.md'), '')
  writeFileSync(join(root, 'posts', 'template.md'), '')
  const paths = ['posts/walk/river.jpg', 'posts/walk', 'posts/template.md', 'posts/gone/index.md', 'style.css']
  assert.deepEqual(postFiles(paths, root), [join('posts', 'walk', 'index.md')])
})
