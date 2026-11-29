import { readFileSync } from 'node:fs'

// Same request and answers as clef, cheaper, and about 30% faster here. On 10 sample issues it matched clef's labels on 6.
const MODEL = 'clef-omni'
// Tested with clef on 14 issues: every vague one scored 0.15 or lower on every label, and real second labels scored 0.66 to 0.76.
// clef-omni kept that gap: a vague issue scored 0.02 or lower, and every expected label scored 0.57 or higher.
export const THRESHOLD = 0.5

// Clef rejects the whole request if a question id has anything but letters, digits, `_`, `.`, or `-`.
const questionId = (label) => label.replace(/[^A-Za-z0-9_.-]/g, '_')

/** One `noul` question per label, so an issue that is both a bug and a security hole can get both. */
export function questionsFor(groups) {
  return Object.fromEntries(
    Object.values(groups).flatMap((labels) =>
      Object.entries(labels).map(([label, meaning]) => [
        questionId(label),
        {
          type: 'noul',
          instructions: `Does the ${label} label fit this GitHub issue or pull request? ${label}: ${meaning}`,
        },
      ]),
    ),
  )
}

export function labelsFrom(answers, groups, threshold = THRESHOLD) {
  // GitHub creates any label it does not know, so an answer outside the config adds nothing.
  const labels = Object.values(groups).flatMap(Object.keys)

  return labels.filter((label) => {
    const answer = answers[questionId(label)]
    return answer?.type === 'noul' && answer.noul >= threshold
  })
}

// Smallest first. Each is the size for fewer changed lines (additions plus deletions) than its limit.
const SIZES = [
  ['XS', 10],
  ['S', 30],
  ['M', 100],
  ['L', 500],
  ['XL', 1000],
]

export function sizeLabel(changedLines) {
  return `size:${SIZES.find(([, limit]) => changedLines < limit)?.[0] ?? 'XXL'}`
}

export function splitKnown(labels, defined) {
  const names = new Set(defined)

  return { known: labels.filter((l) => names.has(l)), missing: labels.filter((l) => !names.has(l)) }
}

const readConfig = (name) => JSON.parse(readFileSync(new URL(`../.github/${name}`, import.meta.url), 'utf8'))

async function typeLabels(event, item) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_AI_TOKEN: token } = process.env
  if (!account || !token) {
    console.log('No Cloudflare credentials, so no type label.')
    return []
  }

  const groups = readConfig('clef-labels.json')
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/cloudflare/${MODEL}`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        state: { kind: event.issue ? 'issue' : 'pull request', title: item.title, description: item.body ?? '' },
        questions: questionsFor(groups),
      }),
    },
  )
  if (!response.ok) throw new Error(`Clef answered ${response.status}: ${await response.text()}`)

  const { result } = await response.json()
  console.log(`Clef answers: ${JSON.stringify(result.answers)}`)
  return labelsFrom(result.answers, groups)
}

async function everyPage(github, path) {
  const items = []
  for (let page = 1; ; page++) {
    const batch = await github(`${path}?per_page=100&page=${page}`)
    items.push(...batch)
    if (batch.length < 100) return items
  }
}

async function main() {
  const { GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GH_TOKEN } = process.env
  const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8'))
  const item = event.issue ?? event.pull_request
  const github = async (path, init) => {
    const response = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/${path}`, {
      ...init,
      headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}: ${await response.text()}`)
    return response.json()
  }

  // A Clef failure still lets the other labels land, then fails the job.
  const clef = async () => {
    try {
      return await typeLabels(event, item)
    } catch (error) {
      console.error(error)
      process.exitCode = 1
      return []
    }
  }

  // Clef reads the text once, when it is new. The size changes with every push.
  const size = event.pull_request && sizeLabel(item.additions + item.deletions)
  const labels = [...(event.action === 'opened' ? ['needs-triage', ...(await clef())] : []), ...(size ? [size] : [])]

  for (const { name } of size ? item.labels : []) {
    if (name.startsWith('size:') && name !== size)
      await github(`issues/${item.number}/labels/${encodeURIComponent(name)}`, { method: 'DELETE' })
  }

  // GitHub creates a label it does not know, gray and without a description, so only the repo's own are added.
  const defined = await everyPage(github, 'labels')
  const { known, missing } = splitKnown(
    labels,
    defined.map((label) => label.name),
  )
  if (missing.length > 0) console.warn(`Not in the repo's labels, so skipped: ${missing.join(', ')}`)
  if (known.length === 0) return

  // POST adds to the labels already there, so a label someone added by hand stays.
  await github(`issues/${item.number}/labels`, { method: 'POST', body: JSON.stringify({ labels: known }) })
  console.log(`Added: ${known.join(', ')}`)
}

if (process.argv[1] === new URL(import.meta.url).pathname) await main()
