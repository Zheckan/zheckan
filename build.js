// Builds the site into dist/, which is what gets deployed.
//
// To write a post, run `pnpm new "Post title"`. It makes posts/<slug>/index.md from posts/template.md,
// and <slug> becomes the address /blog/<slug>/. A post looks like this:
//
//   ---
//   title: What I took home from WAWTech
//   date: 2026-11-20
//   description: One line for search results and the feed. Optional.
//   draft: true
//   ---
//
//   The text, in markdown. ![The main stage](stage.jpg)
//
//   The keynote ((I nearly missed it: the tram broke down at Rondo ONZ)) was the best talk of the day.
//
// <!-- HTML comments --> are notes to self and are left out. Text in double brackets is a side note: background the reader can skip. It shows as a small number to tap
// on a phone, and in the margin beside its line on a wide screen (reader.js).
//
// Dated follow-ups use ((@2026-12-11 A later observation.)) and leave the original sentence intact.
//
// Images and other files go in the same folder as the post. Photos (JPEG, PNG or WebP) are resized for each
// screen by images.js, and the post's first photo goes on its link preview card (cards.js). A post with
// `draft: true` is left out of the build. One with `soon: true` is announced instead: listed first, as "Soon" and
// without a link, while its page stays unpublished. `pnpm preview` serves the site with drafts, and soon posts'
// pages, and rebuilds it on every refresh.
//
// A project is projects/<slug>/index.md, written like a post: its title is the project's name, its date is when
// it started (the lists show the year, newest first), its description is the one line about it, and `link:` is
// where it lives. Add `github:` for a repository link beside the live site on the project page.
// With text under the frontmatter it gets a page of its own at
// /projects/<slug>/, with photos and side notes like a post; without, the lists link straight to `link:`, in a new
// tab. `draft: true` keeps the page out of the build, but still lists the project. Projects fill the homepage's
// corner and the /projects/ page.
import { createHash } from 'node:crypto'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Marked, Renderer } from 'marked'
import { previewCard } from './cards.js'
import { backgroundPhoto, PHOTO, postPhoto } from './images.js'

// The address the site lives at. The feed, the sitemap and link previews need full links, because they're
// opened outside the site. index.html has it too, in its link preview tags.
export const SITE_URL = 'https://zheckan.com'
// The homepage's link preview card, which index.html's tags point to at /img/og.jpg.
const HOME_CARD = { photo: 'fog.jpg', label: 'Zheckan', title: 'Yevhenii Zhaivoronok', description: 'Full-stack Software Engineer' }
const STATIC_FILES = ['index.html', '404.html', 'style.css', 'reader.js', 'photos.js', 'birds.js', 'favicon.svg', 'img']
// Pretext lays text out around moved photos (photos.js). Its browser modules are served as they are.
const PRETEXT = dirname(fileURLToPath(import.meta.resolve('@chenglou/pretext')))
const WORDS_PER_MINUTE = 220
const LIST_MARKERS = /(<!-- posts:start -->)[\s\S]*?(<!-- posts:end -->)/
const PROJECT_MARKERS = /(<!-- projects:start -->)[\s\S]*?(<!-- projects:end -->)/

export const FRONTMATTER = /^---\n([\s\S]*?)\n---(?:\n|$)/

export function parsePost(source, file) {
  source = source.replace(/\r\n/g, '\n')
  const match = source.match(FRONTMATTER)
  if (!match) throw new Error(`${file}: start the file with frontmatter between two --- lines`)

  const meta = {}
  for (const line of match[1].split('\n')) {
    const colon = line.indexOf(':')
    if (colon === -1) continue
    meta[line.slice(0, colon).trim()] = line
      .slice(colon + 1)
      .trim()
      .replace(/^(['"])(.*)\1$/, '$2')
  }

  if (!meta.title) throw new Error(`${file}: the frontmatter needs a title`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? '')) {
    throw new Error(`${file}: the frontmatter needs a date written as YYYY-MM-DD`)
  }
  // HTML comments are notes to self: they never reach the page, the feed or the reading time. Fenced code is
  // left as written, since a comment there is part of the example.
  const body = source.slice(match[0].length)
    .split(/^(```[\s\S]*?^```|~~~[\s\S]*?^~~~)/m)
    .map((part, index) => (index % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, '')))
    .join('')
  return {
    title: meta.title, date: meta.date, description: meta.description ?? '',
    link: meta.link ?? '', github: meta.github ?? '',
    draft: meta.draft === 'true', soon: meta.soon === 'true', body,
  }
}

export async function build({ root = '.', drafts = false, siteUrl = SITE_URL, outputRoot = root } = {}) {
  const out = join(outputRoot, 'dist')
  await rm(out, { recursive: true, force: true })
  await mkdir(out)
  for (const file of STATIC_FILES) await cp(join(root, file), join(out, file), { recursive: true })
  await cp(PRETEXT, join(out, 'vendor', 'pretext'), { recursive: true, filter: (path) => !/\.(ts|map)$/.test(path) })
  const backgrounds = (await readdir(join(root, 'img', 'bg')).catch(() => [])).filter((file) => PHOTO.test(file)).sort()
  const focus = photoFocus(await readFile(join(root, 'index.html'), 'utf8'))
  for (const name of backgrounds) {
    await backgroundPhoto(root, join(root, 'img', 'bg', name), join(out, 'img', 'bg'), name, { focus: focus[name] })
  }
  // A page without a photo of its own has its link preview card set over a homepage photo, picked by its address.
  const backdrop = (path) => {
    if (backgrounds.length === 0) return
    const pick = createHash('sha1').update(path).digest().readUInt32BE() % backgrounds.length
    return join(root, 'img', 'bg', backgrounds[pick])
  }
  const { photo: homePhoto, ...homeCard } = HOME_CARD
  const home = backgrounds.includes(homePhoto) ? join(root, 'img', 'bg', homePhoto) : backdrop('/')
  await previewCard(root, { ...homeCard, backdrop: home }, join(out, 'img', 'og.jpg'))

  const template = await readFile(join(root, 'template.html'), 'utf8')
  // Soon posts come first; the preview builds their pages too, so they can be read while they're written.
  const posts = (await readPosts(join(root, 'posts')))
    .filter((post) => drafts || !post.draft)
    .map((post) => ({ ...post, published: drafts || !post.soon }))
    .sort((a, b) => b.soon - a.soon || b.date.localeCompare(a.date))
  const live = posts.filter((post) => !post.soon)

  const frames = []
  const page = (section, entry, meta, label) =>
    article({ root, out, siteUrl, template, section, entry, meta, label, backdrop, frames })
  for (const post of posts.filter((post) => post.published)) {
    await page('blog', post, `<time datetime="${post.date}">${longDate(post.date)}</time>`, `Writing · ${longDate(post.date)}`)
  }

  // A project whose write-up is a draft is still listed; it just links out instead of to its page.
  const projects = (await readPosts(join(root, 'projects')))
    .map((project) => (project.draft && !drafts ? { ...project, body: '' } : project))
    .sort((a, b) => b.date.localeCompare(a.date))
  for (const project of projects.filter(hasPage)) {
    const meta = [`<time datetime="${project.date}">${project.date.slice(0, 4)}</time>`]
    if (project.link) {
      const label = project.github ? 'Website' : project.link.replace(/^https?:\/\//, '')
      meta.push(`<a href="${escape(project.link)}" target="_blank" rel="noopener">${escape(label)} ↗</a>`)
    }
    if (project.github) meta.push(`<a href="${escape(project.github)}" target="_blank" rel="noopener">GitHub ↗</a>`)
    await page('projects', project, meta.join(' · '), `Project · ${project.date.slice(0, 4)}`)
  }

  const listing = async (section, title, content) => {
    const description = `${title} by Yevhenii Zhaivoronok.`
    await mkdir(join(out, section), { recursive: true })
    const card = { backdrop: backdrop(`/${section}/`), label: 'Zheckan', title, description }
    await previewCard(root, card, join(out, section, 'preview.jpg'))
    const url = `${siteUrl}/${section}/`
    const html = fill(template, { title, description, url, type: 'website', image: `${url}preview.jpg`, meta: '', content })
    await writeFile(join(out, section, 'index.html'), html)
  }
  await listing('blog', 'Writing', list(posts, { descriptions: true }))

  if (projects.length > 0) await listing('projects', 'Projects', projectList(projects))

  // The homepage lists every post and project, in a box that scrolls in its corner.
  let homepage = await readFile(join(out, 'index.html'), 'utf8')
  homepage = homepage.replace(LIST_MARKERS, (_, start, end) => `${start}\n${list(posts)}\n${end}`)
  homepage = homepage.replace(PROJECT_MARKERS, (_, start, end) => `${start}\n${projectList(projects)}\n${end}`)
  await writeFile(join(out, 'index.html'), homepage)

  await writeFile(join(out, 'frames.json'), JSON.stringify(frames.sort((a, b) => b.date.localeCompare(a.date))))
  await writeFile(join(out, 'rss.xml'), feed(live, siteUrl))
  await writeFile(join(out, 'sitemap.xml'), sitemap(live, projects, siteUrl))
  await writeFile(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`)
  return posts
}

// Markdown with the post's photos drawn at the size each screen needs, external links opening in a new tab,
// and side notes. Other images and internal links render as written.
export function markdown(photos = new Map(), indexPhoto = () => {}, siteUrl = SITE_URL) {
  let notes = 0
  const ids = new Set()
  const siteOrigin = new URL(siteUrl).origin
  const defaultLink = Renderer.prototype.link
  return new Marked({
    extensions: [
      {
        name: 'aside',
        level: 'inline',
        start: (src) => src.indexOf('(('),
        tokenizer(src) {
          const end = closingBrackets(src)
          if (end === -1) return
          const text = src.slice(2, end).trim()
          const dated = text.match(/^@(\d{4}-\d{2}-\d{2})\s+([\s\S]+)/)
          if (text) return {
            type: 'aside', raw: src.slice(0, end + 2), date: dated?.[1],
            tokens: this.lexer.inlineTokens(dated?.[2] ?? text),
          }
        },
        renderer(token) {
          const n = ++notes
          const label = token.date ? longDate(token.date) : n
          const stamp = token.date ? `<time datetime="${token.date}">${label}</time> ` : ''
          return (
            `<span class="aside"><button class="aside-mark" type="button" aria-expanded="false" aria-controls="note-${n}" aria-label="Side note ${label}">${label}</button>` +
            `<span class="aside-note" id="note-${n}" role="note"><span class="aside-body"><span class="aside-number">${n}</span>${stamp}${this.parser.parseInline(token.tokens)}</span></span></span>`
          )
        },
      },
    ],
    hooks: {
      // Ids already in the post's own HTML, which a heading's id mustn't repeat.
      preprocess(source) {
        for (const [, id] of source.matchAll(/\bid=["']([^"']+)/g)) ids.add(id)
        return source
      },
    },
    renderer: {
      // A heading gets an id from its words, so a link can lead to its section: /blog/wawtech-2026/#the-talks.
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens)
        return `<h${depth} id="${anchor(html, ids)}">${html}</h${depth}>\n`
      },
      link(token) {
        const url = URL.parse(token.href, siteUrl)
        if (!url || !['http:', 'https:'].includes(url.protocol) || url.origin === siteOrigin) return false
        return defaultLink.call(this, token).replace(/^<a\b([^>]*)>/, '<a$1 target="_blank" rel="noopener">')
      },
      image({ href, title, text }) {
        const photo = photos.get(decodeURI(href))
        const src = photo?.src ?? href
        const id = indexPhoto(src, text)
        if (!photo) {
          if (!id) return false
          return `<img id="${id}" src="${escape(href)}" alt="${escape(text)}"` +
            (title ? ` title="${escape(title)}"` : '') + ' decoding="async" />'
        }
        return (
          `<img id="${id}" src="${photo.src}" srcset="${photo.srcset}" sizes="(max-width: 40rem) 100vw, 48rem" ` +
          `width="${photo.width}" height="${photo.height}" alt="${escape(text)}"` +
          (title ? ` title="${escape(title)}"` : '') +
          ' loading="lazy" decoding="async" />'
        )
      },
    },
  })
}

// "What I'm taking home" becomes what-im-taking-home. One that's taken, by an earlier heading, an id in the
// post's HTML or a side note's or photo's id, gets -2, -3 and so on.
function anchor(html, taken) {
  const words = html.replace(/<[^>]*>|&[#\w]+;|['’]/g, '').toLowerCase()
  const base = words.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section'
  let id = base
  for (let n = 2; taken.has(id) || /^(note|frame)-\d+$/.test(id); n++) id = `${base}-${n}`
  taken.add(id)
  return id
}

// Where the "))" that closes a side note starting at "((" is, or -1. Brackets inside the note may nest, so
// "((one (two) three))" is one note, and "((a) b)" is not a note at all.
function closingBrackets(src) {
  if (!src.startsWith('((')) return -1
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\\') i++
    else if (src[i] === '(') depth++
    else if (src[i] === ')' && --depth === 1) return src[i + 1] === ')' ? i : -1
  }
  return -1
}

function sitemap(posts, projects, siteUrl) {
  const pages = [
    { loc: `${siteUrl}/`, lastmod: posts[0]?.date },
    { loc: `${siteUrl}/blog/`, lastmod: posts[0]?.date },
    ...(projects.length > 0 ? [{ loc: `${siteUrl}/projects/` }] : []),
    ...projects.filter(hasPage).map((project) => ({ loc: `${siteUrl}/projects/${project.slug}/` })),
    ...posts.map((post) => ({ loc: `${siteUrl}/blog/${post.slug}/`, lastmod: post.date })),
  ]
  const urls = pages.map(({ loc, lastmod }) => `  <url>\n    <loc>${loc}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`)
  return `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

async function readPosts(dir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  return Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async ({ name }) => {
        const file = join(dir, name, 'index.md')
        return { ...parsePost(await readFile(file, 'utf8'), file), slug: name, dir: join(dir, name) }
      }),
  )
}

// The writing page also shows each post's description under its title, as the projects page does.
// A soon post says "Soon" for its date, and its title links nowhere until its page is published.
function list(posts, { descriptions = false } = {}) {
  const items = posts.map((post) => {
    const title = escape(post.title)
    const link = post.published === false ? `<span>${title}</span>` : `<a href="/blog/${post.slug}/">${title}</a>`
    const about = descriptions && post.description ? `<span>${link}<small>${escape(post.description)}</small></span>` : link
    const when = post.soon ? '<time>Soon</time>' : `<time datetime="${post.date}">${post.date}</time>`
    return `  <li>${when}${about}</li>`
  })
  return `<ul class="posts">\n${items.join('\n')}\n</ul>`
}

// Where each homepage photo's subject sits, from the `focus` in index.html's list of photos, so the phone crop
// is made around it.
function photoFocus(homepage) {
  const focus = {}
  for (const [, file, value] of homepage.matchAll(/file: '([^']+)'[^}]*?focus: ([\d.]+)/g)) focus[file] = Number(value)
  return focus
}

const hasPage = (project) => project.body.trim() !== ''

// A project with a write-up links to its page; one without links straight out, in a new tab, marked ↗ so the
// two can be told apart.
function projectList(projects) {
  const items = projects.map((project) => {
    const name = escape(project.title)
    const link = hasPage(project)
      ? `<a href="/projects/${project.slug}/">${name}</a>`
      : `<a href="${escape(project.link)}" target="_blank" rel="noopener">${name}<span class="out" aria-hidden="true">↗</span></a>`
    return `  <li><time datetime="${project.date}">${project.date.slice(0, 4)}</time><span>${link}<small>${escape(project.description)}</small></span></li>`
  })
  return `<ul class="posts projects">\n${items.join('\n')}\n</ul>`
}

// A post or project page: the markdown with its photos resized, side notes, and a link preview card with the
// first photo. `meta` is the line under the title, before the reading time; `label` goes above the title on the card.
async function article({ root, out, siteUrl, template, section, entry, meta, label, backdrop, frames }) {
  const dir = join(out, section, entry.slug)
  const path = `/${section}/${entry.slug}/`
  const url = siteUrl + path
  await cp(entry.dir, dir, { recursive: true, filter: (path) => !path.endsWith('.md') })

  const photos = new Map()
  for (const name of (await readdir(entry.dir)).filter((file) => PHOTO.test(file))) {
    photos.set(name, await postPhoto(root, join(entry.dir, name), dir, name))
  }
  const first = [...entry.body.matchAll(/!\[[^\]]*\]\(<?([^)\s>]+)/g)].map(([, href]) => decodeURI(href)).find((href) => photos.has(href))
  const picture = first && join(entry.dir, first)
  const card = { label, title: entry.title, description: entry.description }
  await previewCard(root, { ...card, picture, backdrop: !picture && backdrop(path) }, join(dir, 'preview.jpg'))

  // Index Markdown occurrences as they render, including photos sharing a paragraph.
  // Leave remote media and raw HTML controls out of the collection.
  let number = 0
  const body = markdown(photos, (src, alt) => {
    const image = new URL(src, siteUrl + path)
    if (image.origin !== new URL(siteUrl).origin || !PHOTO.test(image.pathname)) return
    const id = 'frame-' + ++number
    frames.push({ path, id, src: image.pathname, title: entry.title, date: entry.date, alt })
    return id
  }, siteUrl).parse(entry.body)
  const html = fill(template, {
    title: escape(entry.title),
    description: escape(entry.description || entry.title),
    url,
    type: 'article',
    image: `${url}preview.jpg`,
    meta: `<p class="date">${meta} · ${readingTime(entry.body)}</p>`,
    content: `<div class="prose">${body}</div>`,
  })
  await writeFile(join(dir, 'index.html'), html)
}

function feed(posts, siteUrl) {
  const items = posts.map((post) => {
    const url = `${siteUrl}/blog/${post.slug}/`
    return `    <item>
      <title>${escape(post.title)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${escape(post.description)}</description>
    </item>`
  })
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
  <channel>
    <title>Yevhenii Zhaivoronok</title>
    <link>${siteUrl}/</link>
    <description>Writing by Yevhenii Zhaivoronok.</description>
${items.join('\n')}
  </channel>
</rss>
`
}

// A function replacement, so a $ in a post is not read as a replacement pattern.
const fill = (template, values) => template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '')

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function readingMinutes(markdown) {
  const words = markdown.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

// reader.js counts the minutes down as the post is read, starting from data-minutes.
function readingTime(markdown) {
  const minutes = readingMinutes(markdown)
  return `<span class="minutes" data-minutes="${minutes}">${minutes} min read</span>`
}

const longDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

// Run directly, as `pnpm build`, rather than imported by the tests or the preview.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const posts = await build({ drafts: process.argv.includes('--drafts') })
  console.log(`Built dist/ with ${posts.length} post${posts.length === 1 ? '' : 's'}.`)
}
