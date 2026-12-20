// Run with `pnpm test`. Builds a small fake site in a temporary folder and checks what lands in dist/.
import assert from 'node:assert/strict'
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'

import { build, parsePost, readingMinutes } from './build.js'
import { BACKGROUND_HEIGHTS, BACKGROUND_WIDTHS, TALL } from './images.js'
import { checkMarkdown } from './scripts/check-markdown.js'

const photo = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: '#777' } })
    .jpeg()
    .toBuffer()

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
  await writeFile(join(root, 'birds.js'), '')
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

test('a post becomes a page with its markdown rendered and its files next to it', async () => {
  const root = await site({
    wawtech: {
      'index.md': '---\ntitle: WAWTech 2026\ndate: 2026-11-20\n---\n\nHello **world**. [Slides](slides.pdf)\n',
      'slides.pdf': 'pdf',
    },
  })
  await build({ root })

  const page = await read(root, 'blog/wawtech/index.html')
  assert.match(page, /<title>WAWTech 2026 · Yevhenii Zhaivoronok<\/title>/)
  assert.match(page, /<strong>world<\/strong>/)
  assert.match(page, /<time datetime="2026-11-20">20 November 2026<\/time> · <span class="minutes" data-minutes="1">1 min read<\/span>/)
  assert.equal(await read(root, 'blog/wawtech/slides.pdf'), 'pdf')
  await assert.rejects(read(root, 'blog/wawtech/index.md'))
})

test('a photo in a post is resized, and the page asks for the size the screen needs', async () => {
  const root = await site({
    wawtech: {
      'index.md': '---\ntitle: WAWTech\ndate: 2026-11-20\n---\n\n![The "main" stage](stage.jpg)\n',
      'stage.jpg': await photo(3000, 1500),
    },
  })
  await build({ root })

  const page = await read(root, 'blog/wawtech/index.html')
  assert.match(page, /src="stage-1600.webp"/)
  assert.match(page, /srcset="stage-640.webp 640w, stage-1024.webp 1024w, stage-1600.webp 1600w"/)
  // The size is known before the photo loads, so the text below it doesn't jump.
  assert.match(page, /width="1600" height="800"/)
  assert.match(page, /alt="The &quot;main&quot; stage"/)
  const { width } = await sharp(join(root, 'dist/blog/wawtech/stage-640.webp')).metadata()
  assert.equal(width, 640)
})

test('a small photo is never enlarged', async () => {
  const root = await site({
    small: { 'index.md': '---\ntitle: Small\ndate: 2026-11-20\n---\n\n![Badge](badge.png)\n', 'badge.png': await photo(800, 600) },
  })
  await build({ root })
  const page = await read(root, 'blog/small/index.html')
  assert.match(page, /srcset="badge-640.webp 640w, badge-800.webp 800w"/)
  assert.match(page, /width="800" height="600"/)
})

test('every page has a link preview card, with its own photo framed or a homepage photo behind the text', async () => {
  const root = await site({
    withPhoto: {
      'index.md': '---\ntitle: With a photo\ndate: 2026-11-20\ndescription: Notes from the stage.\n---\n\n![Stage](stage.jpg)\n',
      'stage.jpg': await sharp({ create: { width: 2000, height: 1500, channels: 3, background: '#c00' } }).jpeg().toBuffer(),
    },
    plain: { 'index.md': '---\ntitle: Plain\ndate: 2026-11-19\n---\n\nWords.\n' },
  })
  await mkdir(join(root, 'img/bg'))
  await writeFile(join(root, 'img/bg/sky.jpg'), await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#36c' } }).jpeg().toBuffer())
  await build({ root, siteUrl: 'https://example.com' })

  const page = await read(root, 'blog/withPhoto/index.html')
  assert.match(page, /<link rel="canonical" href="https:\/\/example.com\/blog\/withPhoto\/" \/>/)
  assert.match(page, /<meta property="og:title" content="With a photo" \/>/)
  assert.match(page, /<meta property="og:description" content="Notes from the stage." \/>/)
  assert.match(page, /<meta property="og:type" content="article" \/>/)
  assert.match(page, /<meta property="og:image" content="https:\/\/example.com\/blog\/withPhoto\/preview.jpg" \/>/)
  assert.match(page, /<meta property="og:image:width" content="1200" \/>\s*<meta property="og:image:height" content="630" \/>/)
  assert.match(await read(root, 'blog/plain/index.html'), /<meta property="og:image" content="https:\/\/example.com\/blog\/plain\/preview.jpg" \/>/)
  assert.match(await read(root, 'blog/index.html'), /<meta property="og:image" content="https:\/\/example.com\/blog\/preview.jpg" \/>/)

  const pixel = async (path, left, top) => [...(await sharp(join(root, 'dist', path)).extract({ left, top, width: 1, height: 1 }).raw().toBuffer())]
  for (const path of ['blog/withPhoto/preview.jpg', 'blog/plain/preview.jpg', 'blog/preview.jpg', 'img/og.jpg']) {
    const { width, height } = await sharp(join(root, 'dist', path)).metadata()
    assert.deepEqual([width, height], [1200, 630], path)
  }
  // The post's own photo, in colour, in a frame on the right, with the dark card around it.
  const [red, green] = await pixel('blog/withPhoto/preview.jpg', 900, 315)
  assert.ok(red > 150 && green < 60, `framed photo is ${red}, ${green}`)
  assert.ok((await pixel('blog/withPhoto/preview.jpg', 1190, 10)).every((value) => value < 30))
  // A homepage photo behind the text, in black and white with a warm tone, like the homepage.
  const [r, g, b] = await pixel('blog/plain/preview.jpg', 1190, 10)
  assert.ok(r > 60 && r >= g && g >= b && r - b < 30, `backdrop is ${r}, ${g}, ${b}`)
})

test('a heading gets an id from its words, so a link can lead to its section', async () => {
  const root = await site({
    talk: {
      'index.md': `---
title: Talk
date: 2026-11-20
---

[Skip to the talks](#the-talks)

## The talks

## What I'm taking home

<div id="extras"></div>

## Extras

## The talks
`,
    },
  })
  await build({ root })
  const page = await read(root, 'blog/talk/index.html')
  assert.match(page, /<h2 id="the-talks">The talks<\/h2>/)
  assert.match(page, /<h2 id="what-im-taking-home">What I&#39;m taking home<\/h2>/)
  assert.match(page, /<h2 id="extras-2">Extras<\/h2>/)
  assert.match(page, /<h2 id="the-talks-2">The talks<\/h2>/)
  assert.deepEqual((await checkMarkdown(root)).errors, [])
})

test('search engines get a sitemap of every published page, and robots.txt points to it', async () => {
  const root = await site({
    post: { 'index.md': '---\ntitle: Post\ndate: 2026-11-20\n---\n' },
    draft: { 'index.md': '---\ntitle: Draft\ndate: 2026-11-21\ndraft: true\n---\n' },
  })
  await build({ root, siteUrl: 'https://example.com' })

  const sitemap = await read(root, 'sitemap.xml')
  assert.match(sitemap, /<loc>https:\/\/example.com\/<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/example.com\/blog\/<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/example.com\/blog\/post\/<\/loc>\s*<lastmod>2026-11-20<\/lastmod>/)
  assert.doesNotMatch(sitemap, /draft/)
  assert.match(await read(root, 'robots.txt'), /Sitemap: https:\/\/example.com\/sitemap.xml/)
})

test('the homepage lists every post, newest first', async () => {
  const posts = {}
  for (let day = 1; day <= 8; day++) {
    posts[`day-${day}`] = { 'index.md': `---\ntitle: Day ${day}\ndate: 2026-11-0${day}\n---\n\nText.\n` }
  }
  const root = await site(posts)
  await build({ root })
  const homepage = await read(root, 'index.html')
  const titles = [...homepage.matchAll(/<a href="\/blog\/day-\d\/">(Day \d)<\/a>/g)].map(([, title]) => title)
  assert.deepEqual(titles, ['Day 8', 'Day 7', 'Day 6', 'Day 5', 'Day 4', 'Day 3', 'Day 2', 'Day 1'])
  assert.doesNotMatch(homepage, /Placeholder/)
})

test('the writing page shows each description under its title, and the homepage only the titles', async () => {
  const root = await site({
    described: { 'index.md': '---\ntitle: Described\ndate: 2026-11-02\ndescription: One line & more.\n---\n\nText.\n' },
    plain: { 'index.md': '---\ntitle: Plain\ndate: 2026-11-01\n---\n\nText.\n' },
  })
  await build({ root })
  const page = await read(root, 'blog/index.html')
  assert.match(page, /<span><a href="\/blog\/described\/">Described<\/a><small>One line &amp; more.<\/small><\/span>/)
  assert.match(page, /<\/time><a href="\/blog\/plain\/">Plain<\/a><\/li>/)
  assert.doesNotMatch(await read(root, 'index.html'), /<small>/)
})

test('a project with a write-up gets a page; one without links straight out, in a new tab', async () => {
  const root = await site({})
  await writeFile(join(root, 'index.html'), '<main>\n<!-- projects:start -->\n<ul></ul>\n<!-- projects:end -->\n</main>')
  const project = (slug, frontmatter, body = '') => {
    const dir = join(root, 'projects', slug)
    return mkdir(dir, { recursive: true }).then(() => writeFile(join(dir, 'index.md'), `---\n${frontmatter}\n---\n${body}`))
  }
  await project('zrub', 'title: zrub\ndate: 2026-07-20\ndescription: Guides & prompts.\nlink: https://github.com/Zheckan/zrub', '\nWhy I built it.\n')
  await project('shvyd', 'title: shvyd\ndate: 2026-10-02\ndescription: Translates <selected> text.\nlink: https://github.com/Zheckan/shvyd')
  await project('draft', 'title: Half done\ndate: 2025-01-01\ndescription: Not yet.\nlink: https://example.com/\ndraft: true', '\nUnfinished.\n')
  await build({ root })

  const list = await read(root, 'projects/index.html')
  assert.match(list, /<h1>Projects<\/h1>/)
  assert.deepEqual([...list.matchAll(/<time datetime="[\d-]+">(\d{4})<\/time>/g)].map(([, year]) => year), ['2026', '2026', '2025'])
  assert.match(list, /<a href="\/projects\/zrub\/">zrub<\/a><small>Guides &amp; prompts.<\/small>/)
  assert.match(list, /<a href="https:\/\/github.com\/Zheckan\/shvyd" target="_blank" rel="noopener">shvyd<span class="out" aria-hidden="true">↗<\/span><\/a><small>Translates &lt;selected&gt; text.<\/small>/)
  assert.match(list, /<a href="https:\/\/example.com\/" target="_blank" rel="noopener">Half done<span class="out" aria-hidden="true">↗<\/span><\/a>/)
  assert.match(await read(root, 'index.html'), /<a href="\/projects\/zrub\/">zrub<\/a>/)
  assert.doesNotMatch(list, /zrub<span class="out"/)

  const page = await read(root, 'projects/zrub/index.html')
  assert.match(page, /<h1>zrub<\/h1>/)
  assert.match(page, /<time datetime="2026-07-20">2026<\/time> · <a href="https:\/\/github.com\/Zheckan\/zrub" target="_blank" rel="noopener">github.com\/Zheckan\/zrub ↗<\/a>/)
  assert.match(page, /Why I built it./)
  await assert.rejects(read(root, 'projects/shvyd/index.html'))
  await assert.rejects(read(root, 'projects/draft/index.html'))

  const sitemap = await read(root, 'sitemap.xml')
  assert.match(sitemap, /<loc>https:\/\/zheckan.com\/projects\/<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/zheckan.com\/projects\/zrub\/<\/loc>/)
  assert.doesNotMatch(sitemap, /projects\/shvyd/)
})

test('the website and GitHub links under the project title open in new tabs', async () => {
  const root = await site({})
  const dir = join(root, 'projects', 'calendar')
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'index.md'), `---
title: Calendar
date: 2026-02-17
link: https://example.com/
github: https://github.com/Zheckan/life-calendar
---
One dot a day.`)
  await build({ root })
  const page = await read(root, 'projects/calendar/index.html')
  assert.ok(page.includes(
    '</time> · <a href="https://example.com/" target="_blank" rel="noopener">Website ↗</a> · ' +
    '<a href="https://github.com/Zheckan/life-calendar" target="_blank" rel="noopener">GitHub ↗</a> · ' +
    '<span class="minutes"'
  ))
})

test('the homepage asks only for photo sizes the build makes', async () => {
  const homepage = await readFile(new URL('index.html', import.meta.url), 'utf8')
  assert.ok(homepage.includes(`fit([${BACKGROUND_HEIGHTS.join(', ')}]`))
  assert.ok(homepage.includes(`fit([${BACKGROUND_WIDTHS.join(', ')}]`))
  assert.ok(homepage.includes(`screenRatio < ${TALL} && ratio > ${TALL}`))
})

test('each homepage photo comes in sizes for wide screens and a middle crop for phones', async () => {
  const root = await site({})
  await mkdir(join(root, 'img', 'bg'))
  await writeFile(join(root, 'img', 'bg', 'wide.jpg'), await photo(2880, 1620))
  await writeFile(join(root, 'img', 'bg', 'tall.jpg'), await photo(1500, 2000))
  await build({ root })

  const size = async (file) => {
    const { width, height } = await sharp(join(root, 'dist/img/bg', file)).metadata()
    return [width, height]
  }
  assert.deepEqual(await size('wide-1280.webp'), [1280, 720])
  assert.deepEqual(await size('wide-2880.webp'), [2880, 1620])
  assert.deepEqual(await size('wide-tall-1000.webp'), [750, 1000])
  assert.deepEqual(await size('wide-tall-1600.webp'), [1200, 1600])
  // A photo only 1620px tall can't fill the largest phone crop, so it stops at its own height.
  assert.deepEqual(await size('wide-tall-2400.webp'), [1215, 1620])
  // A photo that's already tall needs no crop for phones, and a small one is not enlarged.
  assert.deepEqual(await size('tall-2880.webp'), [1500, 2000])
  await assert.rejects(size('tall-tall-1000.webp'))
})

test("a photo's focus moves its phone crop towards its subject", async () => {
  const root = await site({})
  await writeFile(join(root, 'index.html'), `${HOMEPAGE}<script>const photos = [{ file: 'half.jpg', ratio: 1.78, focus: 0.9 }]</script>`)
  await mkdir(join(root, 'img', 'bg'))
  // Black on the left half, white on the right.
  const half = await sharp({ create: { width: 2880, height: 1620, channels: 3, background: '#000' } })
    .composite([{ input: await photo(1440, 1620).then((jpeg) => sharp(jpeg).linear(0, 255).toBuffer()), left: 1440, top: 0 }])
    .jpeg()
    .toBuffer()
  await writeFile(join(root, 'img', 'bg', 'half.jpg'), half)
  await writeFile(join(root, 'img', 'bg', 'middle.jpg'), half)
  await build({ root })

  const brightness = async (file) => (await sharp(join(root, 'dist/img/bg', file)).stats()).channels[0].mean
  // Cut at the right edge, the crop is all white; without a focus it's cut from the middle, half and half.
  assert.ok((await brightness('half-tall-1600.webp')) > 240)
  const middle = await brightness('middle-tall-1600.webp')
  assert.ok(middle > 100 && middle < 155, String(middle))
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

test('a soon post is listed first as Soon, without a page until the preview asks for one', async () => {
  const root = await site({
    out: { 'index.md': '---\ntitle: Out\ndate: 2026-11-20\n---\n' },
    coming: { 'index.md': '---\ntitle: Coming\ndate: 2026-01-01\nsoon: true\n---\n\nHalf written.' },
  })
  await build({ root, siteUrl: 'https://example.com' })

  for (const path of ['index.html', 'blog/index.html']) {
    const html = await read(root, path)
    assert.match(html, /<li><time>Soon<\/time><span>Coming<\/span><\/li>/, path)
    assert.ok(html.indexOf('Coming') < html.indexOf('Out'), path)
  }
  await assert.rejects(read(root, 'blog/coming/index.html'))
  assert.doesNotMatch(await read(root, 'rss.xml'), /Coming/)
  assert.doesNotMatch(await read(root, 'sitemap.xml'), /coming/)

  await build({ root, drafts: true })
  assert.match(await read(root, 'index.html'), /<time>Soon<\/time><a href="\/blog\/coming\/">Coming<\/a>/)
  assert.match(await read(root, 'blog/coming/index.html'), /Half written/)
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

const prose = async (markdown) => {
  const root = await site({ post: { 'index.md': `---\ntitle: Post\ndate: 2026-11-20\n---\n\n${markdown}\n` } })
  await build({ root })
  const page = await read(root, 'blog/post/index.html')
  return page.slice(page.indexOf('<div class="prose">'))
}

test('text in double brackets becomes a numbered side note, with its markdown', async () => {
  const html = await prose('The talk ((I nearly missed it, the **tram** broke down)) was the best one. Later ((see [the slides](s.pdf))).')
  assert.match(
    html,
    /The talk <span class="aside"><button class="aside-mark" type="button" aria-expanded="false" aria-controls="note-1" aria-label="Side note 1">1<\/button><span class="aside-note" id="note-1" role="note"><span class="aside-body"><span class="aside-number">1<\/span>I nearly missed it, the <strong>tram<\/strong> broke down<\/span><\/span><\/span> was the best one\./,
  )
  assert.match(html, /aria-label="Side note 2">2<\/button><span class="aside-note" id="note-2" role="note"><span class="aside-body"><span class="aside-number">2<\/span>see <a href="s.pdf">the slides<\/a><\/span><\/span><\/span>\./)
})

test('brackets inside a side note stay part of it', async () => {
  const html = await prose('Before ((one (two) three)) after.')
  assert.match(html, /<span class="aside-number">1<\/span>one \(two\) three<\/span><\/span><\/span> after\./)
})

test('ordinary brackets and code are left alone', async () => {
  const html = await prose('A (single) aside, `f((x))` in code, and ((a) b) stay as written.')
  assert.doesNotMatch(html, /aside-note/)
  assert.match(html, /<code>f\(\(x\)\)<\/code>/)
  assert.match(html, /\(\(a\) b\)/)
})

test('HTML comments in a post are notes to self, left out of the page and the reading time', async () => {
  const html = await prose(`<!-- TODO: ${'word '.repeat(500)} -->\nPublished text.\n\nMore <!-- inline --> text.`)
  assert.doesNotMatch(html, /TODO|inline|<!--/)
  assert.match(html, /Published text\./)
  assert.match(html, /More\s+text\./)
})

test('a comment inside a code block is code, and stays', async () => {
  const html = await prose('```html\n<!-- keep me -->\n<p>Hi</p>\n```')
  assert.match(html, /&lt;!-- keep me --&gt;/)
})

test('a later note keeps its date and inline formatting beside the original sentence', async () => {
  const root = await site({
    later: { 'index.md': '---\ntitle: Later\ndate: 2026-03-01\n---\n\nOriginal. ((@2026-12-11 Still **here**.))' },
  })
  await build({ root })
  const html = await read(root, 'blog/later/index.html')
  assert.match(html, /Original\./)
  assert.match(html, /<time datetime="2026-12-11">11 December 2026<\/time> Still <strong>here<\/strong>/)
})

test('the contact sheet links only published local photos to their own paragraphs', async () => {
  const root = await site({
    row: { 'index.md': '---\ntitle: Row\ndate: 2026-03-01\n---\n\n![A](/img/bg/a.jpg)\n\n![Remote](https://example.org/a.jpg)' },
    secret: { 'index.md': '---\ntitle: Draft\ndate: 2026-03-02\ndraft: true\n---\n\n![B](b.jpg)' },
  })
  await build({ root })
  assert.deepEqual(JSON.parse(await read(root, 'frames.json')), [
    { path: '/blog/row/', id: 'frame-1', src: '/img/bg/a.jpg', title: 'Row', date: '2026-03-01', alt: 'A' },
  ])
  assert.match(await read(root, 'blog/row/index.html'), /id="frame-1"/)
})

test('the gallery includes inline and adjacent photos across articles, with a link for each occurrence', async () => {
  const root = await site({
    winter: { 'index.md': '---\ntitle: Snow\ndate: 2026-01-02\n---\n\nHere ![Ice](ice.jpg) and ![Snow](snow.jpg).\n\n![Again](ice.jpg)' },
    summer: { 'index.md': '---\ntitle: Sea\ndate: 2026-07-01\n---\n\n![Sea](sea.jpg)' },
  })
  await build({ root })
  const frames = JSON.parse(await read(root, 'frames.json'))
  assert.deepEqual(frames.map(f => [f.title, f.id, f.alt]), [
    ['Sea', 'frame-1', 'Sea'], ['Snow', 'frame-1', 'Ice'], ['Snow', 'frame-2', 'Snow'], ['Snow', 'frame-3', 'Again'],
  ])
  // Shared assets have no intrinsic size in the markup. Lazy loading would leave a zero-size target.
  assert.doesNotMatch(await read(root, 'blog/winter/index.html'), /<img[^>]+loading="lazy"/)
  for (const { path, id } of frames) assert.ok((await read(root, path.slice(1) + 'index.html')).includes('id="' + id + '"'))
})

test('Markdown checks use the reader syntax, ignore examples and preserve the working build', async () => {
  const root = await site({
    notes: {
      'index.md': `---
title: Notes
date: 2024-02-29
---

Text((one (two) three)) ((@2026-03-01 Read [my slides](my%20slides.pdf).)) Ordinary ((a) b) stays.

[Jump to the note](#note-1) and [visit the blog](/blog/?from=test).

<!-- ![private](todo.jpg) ((unfinished -->
\`((example\` and \`[link](missing)\`

~~~md
((unfinished
![no](missing.jpg)
~~~

\`\`\`managers
npm install sharp
pnpm add sharp
\`\`\`
`,
      'my slides.pdf': 'slides',
    },
  })
  await mkdir(join(root, 'dist'))
  await writeFile(join(root, 'dist/keep.txt'), 'existing preview')
  assert.deepEqual(await checkMarkdown(root), { count: 1, errors: [] })
  assert.equal(await read(root, 'keep.txt'), 'existing preview')
})

test('Markdown checks flag invalid metadata, unfinished markup and unusable command switches in drafts', async () => {
  const root = await site({
    draft: {
      'index.md': `---
title: Draft
date: 2026-02-30
draft: true
draft: yes
descripton: Typo
---

<!-- an author reminder -->
Unclosed ((note

((@2025-02-29 Invalid date))

{{title}} and [unfinished](

\`\`\`managers
pnpm add sharp
pnpm add marked
\`\`\`

~~~js
unfinished
`,
    },
    broken: { 'index.md': 'No frontmatter' },
  })
  const { errors } = await checkMarkdown(root)
  const messages = errors.join('\n')
  assert.match(messages, /broken\/index.md:1: .*frontmatter/)
  assert.match(messages, /draft\/index.md:3: .*real date/)
  assert.match(messages, /:5: Duplicate field/)
  assert.match(messages, /:5: draft must be/)
  assert.match(messages, /:6: Unknown field/)
  assert.match(messages, /:10: Malformed side note/)
  assert.match(messages, /:12: Expected a dated note/)
  assert.match(messages, /:14: Unprocessed markup/)
  assert.match(messages, /:18: Duplicate package manager/)
  assert.match(messages, /:21: Unclosed code fence/)
})

test('Markdown checks resolve local links, anchors and images against preview and published routes', async () => {
  const root = await site({
    public: {
      'index.md': `---
title: Published
date: 2026-04-04
---

[Private](/blog/private/) [Missing](https://zheckan.com/unknown)
![Missing](missing.jpg)
[Bad fragment](#nowhere)
[Working](/projects/demo/#target)
[Remote](https://example.invalid/no-network)
[Bad URL](http://)
Unfinished ((note
`,
    },
    private: { 'index.md': '---\ntitle: Private\ndate: 2026-04-04\ndraft: true\n---\n\n[Self](/blog/private/)\n\n![Oops](draft.png)' },
  })
  await mkdir(join(root, 'projects/demo'), { recursive: true })
  await writeFile(join(root, 'projects/demo/index.md'), `---
title: Demo
date: 2026-04-01
github: https://github.com/Zheckan/demo
---

<div id="target"><img src="absent.webp"></div>
`)
  const { errors } = await checkMarkdown(root)
  assert.deepEqual(errors.sort(), [
    'posts/private/index.md:9: Missing image "draft.png".',
    'posts/public/index.md:6: Broken internal link "/blog/private/".',
    'posts/public/index.md:6: Broken internal link "https://zheckan.com/unknown".',
    'posts/public/index.md:7: Missing image "missing.jpg".',
    'posts/public/index.md:8: Missing anchor "#nowhere".',
    'posts/public/index.md:11: Invalid URL "http://".',
    'posts/public/index.md:12: Malformed side note near "((".',
    'projects/demo/index.md:7: Missing image "absent.webp".',
  ].sort())
})

test('external links in Markdown open in a new tab while internal links stay in the same tab', async () => {
  const root = await site({
    links: {
      'index.md': `---
title: Links
date: 2026-12-20
---

[GitHub](https://github.com/Zheckan/shvyd "Repo") and [Home](/blog/) and [Here](#top) and [Same](https://example.com/projects/).

Note. ((See [Docs](https://developer.apple.com/) and [Slides](slides.pdf).))

[How were these timings collected?](https://github.com/Zheckan/shvyd/blob/e12eafa/docs/translation-options.md#L28-L46)
`,
    },
  })
  await build({ root, siteUrl: 'https://example.com' })

  const page = await read(root, 'blog/links/index.html')
  assert.match(page, /<a href="https:\/\/github\.com\/Zheckan\/shvyd" title="Repo" target="_blank" rel="noopener">GitHub<\/a>/)
  assert.match(page, /<a href="https:\/\/developer\.apple\.com\/" target="_blank" rel="noopener">Docs<\/a>/)
  assert.match(page, /<a href="https:\/\/github\.com\/Zheckan\/shvyd\/blob\/e12eafa\/docs\/translation-options\.md#L28-L46" target="_blank" rel="noopener">How were these timings collected\?<\/a>/)
  assert.match(page, /<a href="\/blog\/">Home<\/a>/)
  assert.match(page, /<a href="#top">Here<\/a>/)
  assert.match(page, /<a href="https:\/\/example\.com\/projects\/">Same<\/a>/)
  assert.match(page, /<a href="slides\.pdf">Slides<\/a>/)
})

test('external links on the homepage open in a new tab', async () => {
  const homepage = await readFile(new URL('index.html', import.meta.url), 'utf8')
  const external = [...homepage.matchAll(/<a\b[^>]*href="https?:\/\/[^"]+"[^>]*>/g)].map(([tag]) => tag)
  assert.ok(external.length > 0)
  for (const tag of external) {
    assert.match(tag, /\btarget="_blank"/)
    assert.match(tag, /\brel="noopener"/)
  }
})
