// Check the same Markdown tokens the site renders, then resolve local references against
// disposable builds. A preview may link to another draft, but a published article may not.
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, FRONTMATTER, markdown, parsePost, SITE_URL } from '../build.js'

const dateIsValid = date => /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date

function checkHeader(header, project, report, reference) {
  const keys = new Set(['title', 'date', 'description', 'draft', ...(project ? ['link', 'github'] : ['soon'])])
  const seen = new Set()
  for (const [i, line] of header.split('\n').entries()) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue
    const warn = message => report(i + 2, message)
    const colon = line.indexOf(':')
    if (colon < 1) {
      warn('Expected a frontmatter field and a colon.')
      continue
    }
    const key = line.slice(0, colon).trim()
    const value = line.slice(colon + 1).trim().replace(/^(['"])(.*)\1$/, '$2')
    if (!keys.has(key)) warn(`Unknown field "${key}".`)
    if (seen.has(key)) warn(`Duplicate field "${key}".`)
    seen.add(key)
    if (value.includes('{{')) warn(`Unfilled template in ${key}.`)
    if (key === 'date' && !dateIsValid(value)) warn('Use a real date in YYYY-MM-DD format.')
    if (['draft', 'soon'].includes(key) && !['true', 'false'].includes(value)) warn(`${key} must be true or false.`)
    if (key === 'github' && !/^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/?$/.test(value)) warn('Expected a GitHub repository URL.')
    if (key === 'link' && value) reference(value, i + 2)
  }
}

function checkCode(token, line, report) {
  const fence = token.raw.match(/^ {0,3}(`{3,}|~{3,})/)?.[1]
  if (!fence) return
  const last = token.raw.trimEnd().split('\n').at(-1)
  if (!token.raw.trimEnd().includes('\n') || !new RegExp(`^ {0,3}${fence[0]}{${fence.length},}$`).test(last)) {
    report(line, 'Unclosed code fence.')
  }
  if (token.lang !== 'managers') return
  const names = new Set()
  for (const [i, command] of token.text.split('\n').entries()) {
    const name = command.match(/^(\S+) +\S/)?.[1]
    if (!name) report(line + i + 1, 'Expected one complete command per line in managers.')
    else if (names.has(name)) report(line + i + 1, `Duplicate package manager "${name}".`)
    else names.add(name)
  }
  if (names.size < 2) report(line, 'A managers block needs at least two alternatives.')
}

function checkBody(post, source, start, report, reference) {
  const parser = markdown()
  // Marked gives raw tokens without offsets. Locate them in source order so comments
  // stripped by parsePost still count towards the diagnostic line numbers.
  let cursor = start
  parser.walkTokens(parser.lexer(post.body), token => {
    if (!['text', 'aside', 'code', 'codespan', 'html', 'link', 'image'].includes(token.type)) return
    const at = source.indexOf(token.raw, cursor)
    if (at >= 0) cursor = at
    const line = source.slice(0, cursor).split('\n').length
    if (at >= 0 && !token.tokens) cursor += token.raw.length
    if (token.type === 'code') checkCode(token, line, report)
    if (token.type === 'aside' && /^\(\(\s*@\d/.test(token.raw) && !dateIsValid(token.date)) {
      report(line, 'Expected a dated note like ((@2026-12-11 More detail.)).')
    }
    if (token.type === 'text' && !token.tokens) {
      // A balanced expression like ((a) b) is ordinary prose, not a side note.
      const text = token.raw.replace(/\(\([^()\n]+\)[^()\n]+\)/g, part => ' '.repeat(part.length))
      for (const match of text.matchAll(/<!--|\(\(|\{\{\w+|!?\[[^\]\n]*\]\(/g)) {
        const problem = match[0] === '((' ? 'Malformed side note' : 'Unprocessed markup'
        report(line + token.raw.slice(0, match.index).split('\n').length - 1, `${problem} near "${match[0]}".`)
      }
    }
    if (token.type === 'link' || token.type === 'image') reference(token.href, line, token.type === 'image')
    if (token.type === 'html') {
      if (token.raw.trimStart().startsWith('<!--') && !token.raw.includes('-->')) report(line, 'Unclosed private comment.')
      for (const tag of token.raw.matchAll(/<(?:a|img|script|link|iframe|video|source|button)\b[^>]*>/gi)) {
        for (const attr of tag[0].matchAll(/\s(href|src|poster|data-clip)\s*=\s*(["'])(.*?)\2/gi)) {
          reference(attr[3], line + token.raw.slice(0, tag.index).split('\n').length - 1, /^<img\b/i.test(tag[0]))
        }
      }
    }
  })
}

function localReference(base, href, line, image, report) {
  const url = URL.parse(href, base)
  if (!href || !url || !['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) {
    return report(line, `Invalid URL "${href}".`)
  }
  if (url.origin !== base.origin) return
  let path, hash
  try {
    path = decodeURIComponent(url.pathname)
    hash = decodeURIComponent(url.hash.slice(1))
  } catch {
    return report(line, `Invalid URL encoding "${href}".`)
  }
  if (path.split('/').includes('..') || path.includes('\0')) return report(line, `Invalid path "${href}".`)
  return {
    path, hash, image,
    report: message => report(line, `${message} "${href}".`),
  }
}

async function checkTarget(out, { path, hash, image, report }) {
  let target = join(out, path)
  try {
    if ((await stat(target)).isDirectory()) target = join(target, 'index.html')
    if (!(await stat(target)).isFile()) return report('Expected a file')
    if (image && target.endsWith('.html')) return report('Expected an image')
    if (hash && target.endsWith('.html')) {
      const html = await readFile(target, 'utf8')
      if (!html.includes(`id="${hash}"`) && !html.includes(`id='${hash}'`)) report('Missing anchor')
    }
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error
    report(image ? 'Missing image' : 'Broken internal link')
  }
}

export async function checkMarkdown(root = '.') {
  const errors = []
  const references = []
  let count = 0
  let canBuild = true
  for (const folder of ['posts', 'projects']) {
    const project = folder === 'projects'
    const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(error => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    for (const entry of entries.filter(e => e.isDirectory())) {
      count++
      const file = join(folder, entry.name, 'index.md')
      const report = (line, message) => {
        errors.push(`${file}:${line}: ${message}`)
      }
      const base = new URL(`/${project ? 'projects' : 'blog'}/${entry.name}/`, SITE_URL)
      const source = await readFile(join(root, file), 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error
        canBuild = false
        report(1, 'Missing index.md.')
      })
      if (source == null) continue
      try {
        const text = source.replace(/\r\n/g, '\n')
        const post = parsePost(text, file)
        const header = text.match(FRONTMATTER)
        const reference = (href, line, image) => {
          const ref = localReference(base, href, line, image, report)
          if (ref) references.push({ ...ref, draft: post.draft || post.soon })
        }
        checkHeader(header[1], project, report, reference)
        if (project && (post.draft || !post.body.trim()) && !post.link) report(1, 'A project without a published page needs link:.')
        checkBody(post, text, header[0].length, report, reference)
      } catch (error) {
        canBuild = false
        report(1, error.message.replace(`${file}: `, ''))
      }
    }
  }

  if (canBuild) {
    const outputRoot = await mkdtemp(join(tmpdir(), 'zheckan-markdown-'))
    try {
      for (const drafts of [false, true]) {
        await build({ root, outputRoot, drafts })
        for (const ref of references) {
          if (ref.draft === drafts) await checkTarget(join(outputRoot, 'dist'), ref)
        }
      }
    } finally {
      await rm(outputRoot, { recursive: true, force: true })
    }
  }
  return { count, errors }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { count, errors } = await checkMarkdown()
  for (const error of errors) console.error(error)
  if (errors.length) process.exitCode = 1
  else console.log(`Checked ${count} Markdown files, including drafts.`)
}
