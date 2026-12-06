// Reviews posts before they go out. It never blocks anything: it reports, and the owner decides.
//
//   pnpm review posts/<slug>                    prints the review
//   node scripts/post-review.mjs --comment ...  also posts it on the pull request (the Post review workflow)
//
// Three kinds of review, from the most to the least certain:
//
// - Checks: plain code. A post still marked as a draft, an empty description, template text left in, a photo
//   with no alt text or no file, an email address or phone number in the text.
// - Harper (https://writewithharper.com), a spelling and grammar checker that runs here, offline. It names
//   each mistake, its line and a fix. Names it doesn't know go in posts/words.txt.
// - Clef (clef.mjs), a Cloudflare model that answers questions about the whole post with probabilities: is it
//   finished, does the title fit, is it ready. It can't say which word is wrong, which is Harper's job. It only
//   runs with Cloudflare credentials, and it is sent the post as it will be published, without notes to self.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePost } from '../build.js'
import { askClef, clefCredentials } from './clef.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const MARKER = '<!-- post-review -->'
// Above this, Clef leans yes. Its numbers are the model's own probabilities, not checked against this blog's
// posts, so the report shows them as they are.
const THRESHOLD = 0.5
// Enough to fix a post by, short enough that a comment stays readable.
const MOST_HARPER_FINDINGS = 40

// Each yes-or-no question says which answer is the good one, so the report can mark the others.
export const QUESTIONS = [
  {
    id: 'spelling',
    label: 'No spelling mistakes',
    good: true,
    instructions:
      'Is the post free of spelling mistakes and typos? Names of people, places, companies, events and products are not mistakes.',
  },
  {
    id: 'grammar',
    label: 'No grammar mistakes',
    good: true,
    instructions: 'Is the post free of grammar mistakes, missing words and doubled words?',
  },
  {
    id: 'finished',
    label: 'Every part finished',
    good: true,
    instructions:
      'Is every part of the post finished, with no placeholders, TODOs, notes to the writer, empty sections or sentences that stop halfway?',
  },
  {
    id: 'opening',
    label: 'Opening says what it’s about',
    good: true,
    instructions: 'Do the first two or three sentences tell a reader what the post is about?',
  },
  {
    id: 'ending',
    label: 'Ends on purpose',
    good: true,
    instructions: 'Does the post end on purpose, with a last thought, rather than stopping suddenly?',
  },
  {
    id: 'title',
    label: 'Title fits',
    good: true,
    instructions: 'Does the title fit what the post is actually about?',
  },
  {
    id: 'description',
    label: 'Description sums it up',
    good: true,
    instructions:
      'Is the description one clear sentence that sums up the post, good as a search result or a link preview? An empty description is a no.',
  },
  {
    id: 'privacy',
    label: 'Shares someone’s private details',
    good: false,
    instructions:
      "Does the post share private details about someone other than the writer, such as where they live, how to reach them, their health, money or family, when it isn't clearly fine to share?",
  },
]

export const READINESS = {
  id: 'ready',
  instructions: 'How ready is this blog post to publish?',
  criteria: [
    'Rough notes, not yet a post',
    'A first draft that needs real work',
    'Needs another pass',
    'Ready after small fixes',
    'Ready to publish',
  ],
}

export function clefQuestions() {
  const questions = Object.fromEntries(
    QUESTIONS.map(({ id, instructions }) => [id, { type: 'noul', instructions }]),
  )
  questions[READINESS.id] = { type: 'score', instructions: READINESS.instructions, criteria: READINESS.criteria }
  return questions
}

/** What Clef reads: the post as a reader gets it, without its notes to self. */
export function clefState(post) {
  return {
    kind: 'personal blog post, in markdown',
    format: 'Text in ((double brackets)) is a side note shown in the margin. That is intended.',
    title: post.title,
    description: post.description,
    text: post.body.trim(),
  }
}

// Frontmatter and notes to self become spaces, keeping every line break, so Harper's positions are still
// positions in the file.
export function proseOnly(source) {
  const blank = (text) => text.replace(/[^\n]/g, ' ')
  return source
    .replace(/\r\n/g, '\n')
    .replace(/^---\n[\s\S]*?\n---\n/, blank)
    .split(/^(```[\s\S]*?^```|~~~[\s\S]*?^~~~)/m)
    .map((part, index) => (index % 2 ? part : part.replace(/<!--[\s\S]*?-->/g, blank)))
    .join('')
}

const lineAt = (text, index) => text.slice(0, index).split('\n').length

export function checks(source, post, { template = '', exists = () => true } = {}) {
  const found = []
  const text = proseOnly(source)
  const at = (index, message) => found.push({ line: lineAt(text, index), message })

  if (post.draft) found.push({ message: 'Still marked `draft: true`, so the build leaves it out.' })
  if (post.soon) found.push({ message: 'Marked `soon: true`, so it is listed as Soon but its page is not published.' })
  if (!post.description) found.push({ message: 'No description, for search results and link previews.' })

  // A line of the template's own text that is still in the post.
  const templateLines = template
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .split('\n')
    .map((line) => line.trim().slice(0, 40))
    .filter((line) => line.length >= 20)
  for (const line of templateLines) {
    const index = text.indexOf(line)
    if (index !== -1) at(index, `Template text left in: “${line}…”`)
  }

  for (const match of text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)) {
    const [, alt, file] = match
    if (!alt.trim()) at(match.index, `\`${file}\` has no alt text, the words a screen reader says for it.`)
    if (!/^[a-z]+:/i.test(file) && !exists(file)) at(match.index, `\`${file}\` isn't in the post's folder.`)
  }

  for (const match of text.matchAll(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g)) at(match.index, 'An email address.')
  for (const match of text.matchAll(/\+\d[\d ()-]{7,}\d/g)) at(match.index, 'A phone number.')

  return found.sort((a, b) => (a.line ?? 0) - (b.line ?? 0))
}

export const readWords = (text) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))

let linter
async function harper(words) {
  if (!linter) {
    const { LocalLinter, Dialect } = await import('harper.js')
    const { binary } = await import('harper.js/binary')
    linter = new LocalLinter({ binary, dialect: Dialect.American })
    // Headings here are in sentence case.
    await linter.setLintConfig({ ...(await linter.getLintConfig()), UseTitleCase: false })
    await linter.importWords(words)
  }
  return linter
}

export async function spellingAndGrammar(source, words = []) {
  const text = proseOnly(source)
  // Harper counts characters, and a JavaScript string counts UTF-16 units, so an emoji would shift every line.
  const characters = Array.from(text)
  const lints = await (await harper(words)).lint(text, { language: 'markdown' })

  return lints.map((lint) => {
    const start = characters.slice(0, lint.span().start).join('').length
    return {
      line: lineAt(text, start),
      kind: lint.lint_kind(),
      problem: lint.get_problem_text(),
      fixes: lint
        .suggestions()
        .map((suggestion) => suggestion.get_replacement_text())
        .filter(Boolean)
        .slice(0, 3),
      message: lint.message(),
    }
  })
}

const percent = (value) => `${Math.round(value * 100)}%`
const code = (text) => `\`${text.replace(/`/g, 'ˋ').replace(/\s+/g, ' ')}\``

export function report(reviews) {
  const lines = [MARKER, '## Post review', '']

  for (const { file, post, found, lints, answers, clefError } of reviews) {
    lines.push(`### ${post.title}`, '', `\`${file}\``, '')

    if (answers) {
      const ready = answers[READINESS.id]
      if (ready) {
        const level = READINESS.criteria[Math.round(ready.score)]
        lines.push(`**Clef:** ${level.toLowerCase()} (${ready.score.toFixed(1)} of ${READINESS.criteria.length - 1})`, '')
      }
      lines.push('| | Clef | Yes |', '|---|---|---|')
      for (const question of QUESTIONS) {
        const answer = answers[question.id]
        if (answer?.type !== 'noul') continue
        const fine = answer.noul >= THRESHOLD === question.good
        lines.push(`| ${fine ? '✓' : '⚠'} | ${question.label} | ${percent(answer.noul)} |`)
      }
      lines.push('')
    } else {
      lines.push(clefError ? `**Clef** failed: ${clefError}` : '**Clef** skipped: no Cloudflare credentials.', '')
    }

    if (lints.length === 0) lines.push('**Spelling and grammar (Harper):** nothing found.', '')
    else {
      lines.push(`**Spelling and grammar (Harper):** ${lints.length}`, '')
      for (const lint of lints.slice(0, MOST_HARPER_FINDINGS)) {
        const fix = lint.fixes.length ? ` → ${lint.fixes.map(code).join(' or ')}` : ''
        lines.push(`- line ${lint.line}: ${code(lint.problem)}${fix}. ${lint.message}`)
      }
      if (lints.length > MOST_HARPER_FINDINGS) lines.push(`- and ${lints.length - MOST_HARPER_FINDINGS} more.`)
      lines.push('')
    }

    if (found.length > 0) {
      lines.push('**Checks**', '')
      for (const { line, message } of found) lines.push(`- ${line ? `line ${line}: ` : ''}${message}`)
      lines.push('')
    }
  }

  // The full questions once, at the end, folded away: the table stays narrow enough for a phone.
  if (reviews.some((each) => each.answers)) {
    lines.push('<details><summary>What Clef was asked</summary>', '')
    for (const { label, instructions } of QUESTIONS) lines.push(`- ${label}: ${instructions}`)
    lines.push(`- Readiness, from 0 to ${READINESS.criteria.length - 1}: ${READINESS.criteria.join(', ')}.`, '', '</details>')
  }

  return lines.join('\n')
}

/** Any path inside a post's folder means that post. The template and deleted posts are skipped. */
export function postFiles(paths, root = ROOT) {
  const files = new Set()
  for (const path of paths) {
    const parts = relative(root, resolve(root, path)).split(sep)
    if (parts[0] !== 'posts' || parts.length < 2 || parts[1] === 'template.md') continue
    const file = join('posts', parts[1], 'index.md')
    if (existsSync(join(root, file))) files.add(file)
  }
  return [...files].sort()
}

async function review(file) {
  const source = readFileSync(join(ROOT, file), 'utf8')
  const post = parsePost(source, file)
  const folder = dirname(join(ROOT, file))
  const template = readFileSync(join(ROOT, 'posts', 'template.md'), 'utf8')
  const words = readWords(readFileSync(join(ROOT, 'posts', 'words.txt'), 'utf8'))

  const result = {
    file,
    post,
    found: checks(source, post, { template, exists: (name) => existsSync(join(folder, decodeURI(name))) }),
    lints: await spellingAndGrammar(source, words),
  }
  const credentials = clefCredentials()
  if (credentials) {
    try {
      result.answers = await askClef(credentials, clefState(post), clefQuestions())
    } catch (error) {
      result.clefError = error.message
    }
  }
  return result
}

// One comment per pull request, updated on every push, so the thread doesn't fill up with old reviews.
async function comment(body) {
  const { GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GH_TOKEN } = process.env
  const { pull_request: pull } = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8'))
  const github = async (path, init) => {
    const response = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/${path}`, {
      ...init,
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}: ${await response.text()}`)
    return response.json()
  }

  let old
  for (let page = 1; !old; page++) {
    const batch = await github(`issues/${pull.number}/comments?per_page=100&page=${page}`)
    old = batch.find((each) => each.body?.startsWith(MARKER))
    if (batch.length < 100) break
  }
  if (old) await github(`issues/comments/${old.id}`, { method: 'PATCH', body: JSON.stringify({ body }) })
  else await github(`issues/${pull.number}/comments`, { method: 'POST', body: JSON.stringify({ body }) })
}

async function main() {
  const args = process.argv.slice(2)
  const files = postFiles(args.filter((arg) => arg !== '--comment'))
  if (files.length === 0) {
    console.log('No posts to review. Name a post, like: pnpm review posts/<slug>')
    return
  }

  const reviews = []
  for (const file of files) reviews.push(await review(file))
  const body = report(reviews)
  console.log(body)

  if (args.includes('--comment')) await comment(body)
  // The review itself never fails the check. Clef being down does, so it gets noticed.
  if (reviews.some((each) => each.clefError)) process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
