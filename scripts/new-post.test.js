// Run with `pnpm test`.
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { parsePost } from '../build.js'
import { newPost, slugify } from './new-post.js'

async function site() {
  const root = await mkdtemp(join(tmpdir(), 'zheckan-new-'))
  await mkdir(join(root, 'posts'))
  await cp(new URL('../posts/template.md', import.meta.url), join(root, 'posts', 'template.md'))
  return root
}

test('a title becomes a short address', () => {
  assert.equal(slugify('WAWTech 2026: What I took home!'), 'wawtech-2026-what-i-took-home')
  assert.equal(slugify('  Łódź & Kraków  '), 'lodz-krakow')
})

test('a new post is a draft dated today, filled in from the template', async () => {
  const root = await site()
  const file = await newPost('WAWTech 2026', { root, today: '2026-11-29' })

  assert.equal(file, join(root, 'posts', 'wawtech-2026', 'index.md'))
  const post = parsePost(await readFile(file, 'utf8'), file)
  assert.equal(post.title, 'WAWTech 2026')
  assert.equal(post.date, '2026-11-29')
  assert.equal(post.draft, true)
})

test('a title with a colon or quote still makes valid frontmatter', async () => {
  const root = await site()
  const file = await newPost('WAWTech: "the good parts"', { root, today: '2026-11-29' })
  assert.equal(parsePost(await readFile(file, 'utf8'), file).title, 'WAWTech: "the good parts"')
})

test('an existing post is never overwritten', async () => {
  const root = await site()
  await newPost('WAWTech', { root, today: '2026-11-29' })
  await assert.rejects(newPost('WAWTech', { root, today: '2026-11-30' }), /already exists/)
})

test('a title with no letters or digits is refused', async () => {
  await assert.rejects(newPost('!!!', { root: await site() }), /title/)
})
