// Asks Cloudflare's Clef decision models questions about some text. Clef answers each question with
// probabilities: a yes-or-no question (`noul`) gets the chance of yes, and a `score` question the level its
// rubric fits best. It never writes text. See https://developers.cloudflare.com/workers-ai/models/clef-omni/
//
// Needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN. Without them, `clefCredentials()` is null and callers
// skip Clef.

// clef-omni costs $0.15 per million input tokens and reads up to 64,000 tokens, so a whole post fits.
export const MODEL = 'clef-omni'

// Clef rejects the whole request if a question id has anything but letters, digits, `_`, `.`, or `-`.
export const questionId = (text) => text.replace(/[^A-Za-z0-9_.-]/g, '_')

export function clefCredentials(env = process.env) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_AI_TOKEN: token } = env
  return account && token ? { account, token } : null
}

/** Sends `state` (a string or an object) and up to 64 questions, and returns Clef's answers by question id. */
export async function askClef({ account, token }, state, questions) {
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/cloudflare/${MODEL}`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, state, questions }),
    },
  )
  if (!response.ok) throw new Error(`Clef answered ${response.status}: ${await response.text()}`)

  const { result } = await response.json()
  return result.answers
}
