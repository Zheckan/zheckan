// Run with `pnpm test`. Builds a small fake site in a temporary folder and checks what lands in dist/.
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { build, parsePost, readingMinutes } from './build.js'

const HOMEPAGE = `<main>
  <!-- posts:start -->
  <p>Placeholder</p>
  <!-- posts:end -->
</main>`

async function site(posts) {
  const root = await mkdtemp(join(tmpdir(), 'zheckan-build-'))
  await writeFile(join(root, 'index.html'), HOMEPAGE)
  await writeFile(join(root, '404.html'), '404')
  await writeFile(join(root, 'style.css'), '')
  await writeFile(join(root, 'reader.js'), '')
  await writeFile(join(root, 'photos.js'), '')
  await writeFile(join(root, 'favicon.svg'), '<svg />')
  await mkdir(join(root, 'img'))
  await cp(new URL('template.html', import.meta.url), join(root, 'template.html'))
  for (const [slug, files] of Object.entries(posts)) {
    await mkdir(join(root, 'posts', slug), { recursive: true })
    for (const [name, content] of Object.entries(files)) await writeFile(join(root, 'posts', slug, name), content)
  }
  return root
}

const read = (root, path) => readFile(join(root, 'dist', path), 'utf8')

test('a post becomes a page with its markdown rendered and its images next to it', async () => {
  const root = await site({
    wawtech: {
      'index.md': '---\ntitle: WAWTech 2026\ndate: 2026-11-20\n---\n\nHello **world**. ![Stage](stage.jpg)\n',
      'stage.jpg': 'jpeg',
    },
  })
  await build({ root })

  const page = await read(root, 'blog/wawtech/index.html')
  assert.match(page, /<title>WAWTech 2026 · Yevhenii Zhaivoronok<\/title>/)
  assert.match(page, /<strong>world<\/strong>/)
  assert.match(page, /<time datetime="2026-11-20">20 November 2026<\/time> · <span class="minutes" data-minutes="1">1 min read<\/span>/)
  assert.equal(await read(root, 'blog/wawtech/stage.jpg'), 'jpeg')
  await assert.rejects(read(root, 'blog/wawtech/index.md'))
})

test('drafts are left out unless asked for', async () => {
  const draft = { 'index.md': '---\ntitle: Unfinished\ndate: 2026-11-21\ndraft: true\n---\n\nTODO' }
  const root = await site({ unfinished: draft })

  await build({ root })
  await assert.rejects(read(root, 'blog/unfinished/index.html'))
  assert.doesNotMatch(await read(root, 'rss.xml'), /Unfinished/)

  await build({ root, drafts: true })
  assert.match(await read(root, 'blog/unfinished/index.html'), /Unfinished/)
})

test('the homepage and the blog index list posts newest first', async () => {
  const root = await site({
    older: { 'index.md': '---\ntitle: Older\ndate: 2026-01-05\n---\n' },
    newer: { 'index.md': '---\ntitle: Newer\ndate: 2026-11-20\n---\n' },
  })
  await build({ root })

  for (const path of ['index.html', 'blog/index.html']) {
    const html = await read(root, path)
    assert.ok(html.indexOf('Newer') < html.indexOf('Older'), path)
    assert.match(html, /<a href="\/blog\/newer\/">Newer<\/a>/)
  }
  const homepage = await read(root, 'index.html')
  assert.doesNotMatch(homepage, /Placeholder/)
  assert.match(homepage, /<!-- posts:start -->/)
})

test('with nothing published the homepage keeps its placeholder', async () => {
  const root = await site({})
  await build({ root })
  assert.match(await read(root, 'index.html'), /Placeholder/)
})

test('the feed links each post by its full address', async () => {
  const root = await site({ wawtech: { 'index.md': '---\ntitle: WAWTech\ndate: 2026-11-20\n---\n' } })
  await build({ root, siteUrl: 'https://example.com' })

  const feed = await read(root, 'rss.xml')
  assert.match(feed, /<link>https:\/\/example.com\/blog\/wawtech\/<\/link>/)
  assert.match(feed, /<pubDate>Fri, 20 Nov 2026 00:00:00 GMT<\/pubDate>/)
})

test('titles are escaped, so a < or & in one cannot break the page', async () => {
  const root = await site({ tags: { 'index.md': '---\ntitle: "<div> & friends"\ndate: 2026-11-20\n---\n' } })
  await build({ root })
  assert.match(await read(root, 'blog/tags/index.html'), /<h1>&lt;div&gt; &amp; friends<\/h1>/)
})

test('a post without a title or a valid date is an error that names the file', () => {
  assert.throws(() => parsePost('---\ndate: 2026-11-20\n---\n', 'posts/a/index.md'), /posts\/a\/index.md.*title/)
  assert.throws(() => parsePost('---\ntitle: A\ndate: 20.11.2026\n---\n', 'posts/a/index.md'), /date/)
  assert.throws(() => parsePost('No frontmatter', 'posts/a/index.md'), /frontmatter/)
})

test('frontmatter reads quoted values and Windows line endings', () => {
  const post = parsePost('---\r\ntitle: "Hi: there"\r\ndate: 2026-11-20\r\ndraft: false\r\n---\r\nBody\r\n', 'x')
  assert.equal(post.title, 'Hi: there')
  assert.equal(post.draft, false)
  assert.equal(post.body.trim(), 'Body')
})

test('reading time rounds to whole minutes and is never zero', () => {
  assert.equal(readingMinutes(''), 1)
  assert.equal(readingMinutes('word '.repeat(1100)), 5)
})
