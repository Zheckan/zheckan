// Makes the bird sprite sheets the site uses from the keyframes in design/bird-frames/ (the skylark) and
// design/wire-birds/ (the swallows), which were drawn with an image generator (PROMPTS.md in each). Run
// `node scripts/bird-sprites.js` after changing a frame.
//
// Each sheet is one row of frames at half size, in the order birds.js expects. Only the alpha channel matters:
// birds.js shows the sheets as CSS masks in the text colour.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

export const GROUND = ['sit', 'look', 'peck-1', 'peck-2', 'hop-crouch', 'hop-air', 'takeoff']
export const PERCH = ['perch', 'look', 'preen', 'fluff', 'step', 'crouch', 'takeoff']
export const FLIGHT = ['flap-1', 'flap-2', 'flap-3', 'flap-4', 'glide', 'land']

async function sheet(source, names, out) {
  const { frames } = JSON.parse(await readFile(join(source, 'frames.json'), 'utf8'))
  const { width, height } = frames[names[0]].canvas
  const cell = { width: width / 2, height: height / 2 }
  const cells = await Promise.all(
    names.map((name) => sharp(join(source, frames[name].file)).resize(cell.width, cell.height).toBuffer()),
  )
  await sharp({ create: { width: cell.width * names.length, height: cell.height, channels: 4, background: '#0000' } })
    .composite(cells.map((input, index) => ({ input, left: index * cell.width, top: 0 })))
    .png({ palette: true, compressionLevel: 9 })
    .toFile(out)
  console.log(out, `${names.length} frames of ${cell.width}×${cell.height}`)
}

await sheet('design/bird-frames', GROUND, 'img/birds-ground.png')
await sheet('design/bird-frames', FLIGHT, 'img/birds-flight.png')
await sheet('design/wire-birds', PERCH, 'img/swallows-perch.png')
await sheet('design/wire-birds', FLIGHT, 'img/swallows-flight.png')
