// `pnpm preview`: serves the site with drafts at http://localhost:2442 and rebuilds it each time a
// page loads, so saving a post and refreshing the browser shows the change. For writing only, not for hosting.
// `pnpm preview:phone` also lets other devices on the same Wi-Fi open it, to try the site on a real phone.
import { networkInterfaces } from 'node:os'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const PORT = Number(process.env.PORT) || 2442
const PHONE = process.argv.includes('--phone')
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

// Each build loads build.js fresh, so changes to the build itself show up without restarting.
// Builds run one at a time, and files are served only after the latest one finishes,
// because each build empties dist/ first.
async function rebuild() {
  const { build } = await import(`../build.js?${Date.now()}`)
  await build({ drafts: true })
}

let building = rebuild()
// Browsers would otherwise keep old copies, Safari especially of style.css, and show a stale site.
const FRESH = { 'cache-control': 'no-store' }

createServer(async (request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
  if (path.endsWith('/')) path += 'index.html'
  // A page, or a path with no extension, which may be a missing page that gets the fresh 404.
  if (path.endsWith('.html') || !extname(path)) building = building.catch(() => {}).then(rebuild)

  try {
    await building
  } catch (error) {
    response.writeHead(500, { ...FRESH, 'content-type': 'text/plain; charset=utf-8' }).end(`The build failed:\n\n${error.message}`)
    return
  }

  try {
    const body = await readFile(join('dist', path))
    response.writeHead(200, { ...FRESH, 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body)
  } catch {
    response.writeHead(404, { ...FRESH, 'content-type': 'text/html; charset=utf-8' }).end(await readFile('dist/404.html'))
  }
}).listen(PORT, PHONE ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Preview with drafts at http://localhost:${PORT}`)
  if (!PHONE) return
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((net) => net.family === 'IPv4' && !net.internal)
  for (const { address } of addresses) console.log(`On your phone, on the same Wi-Fi: http://${address}:${PORT}`)
})
