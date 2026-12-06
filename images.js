// Photos are resized when the site builds, so a phone never downloads a 3000px original. Each result is cached
// in node_modules/.cache/ by the photo's content, so `pnpm preview`, which rebuilds on every refresh, stays quick.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

// Widths of a post photo. The text column is at most about 1250px wide, and srcset lets the browser pick.
export const POST_WIDTHS = [640, 1024, 1600]
// The homepage background covers the screen. Wide screens get the whole photo by width; tall screens such as
// phones get a 3:4 crop from its middle by height, which is all a phone shows of a wide photo anyway.
// The script in index.html picks from these same sizes; a test checks the two agree.
export const BACKGROUND_WIDTHS = [1280, 1920, 2880]
export const BACKGROUND_HEIGHTS = [1000, 1600]
export const TALL = 0.75
// Link previews on LinkedIn, Messages and the like are 1200×630.
const PREVIEW = { width: 1200, height: 630 }

export const PHOTO = /\.(jpe?g|png|webp)$/i

async function cached(root, input, recipe, make) {
  const key = createHash('sha1').update(input).update(JSON.stringify(recipe)).update(sharp.versions.vips).digest('hex')
  const file = join(root, 'node_modules', '.cache', 'zheckan-images', key)
  try {
    return await readFile(file)
  } catch {}
  const output = await make()
  await mkdir(join(file, '..'), { recursive: true })
  await writeFile(file, output)
  return output
}

// Resized copies of one post photo, next to it as name-640.webp and so on, plus what the <img> needs.
export async function postPhoto(root, source, outDir, name) {
  const input = await readFile(source)
  const { width, height } = await sharp(input).rotate().metadata().then(upright)
  const base = name.replace(PHOTO, '')
  const sizes = POST_WIDTHS.filter((w) => w < width).concat(Math.min(width, POST_WIDTHS.at(-1)))
  const files = []
  for (const w of [...new Set(sizes)]) {
    const file = `${base}-${w}.webp`
    const output = await cached(root, input, { w, kind: 'post' }, () =>
      sharp(input).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
    )
    await writeFile(join(outDir, file), output)
    files.push({ file, width: w })
  }
  const largest = files.at(-1)
  return {
    src: largest.file,
    srcset: files.map(({ file, width: w }) => `${file} ${w}w`).join(', '),
    width: largest.width,
    height: Math.round((largest.width * height) / width),
  }
}

// The link preview image for a post: its first photo, cropped to 1200×630.
export async function previewImage(root, source, outFile) {
  const input = await readFile(source)
  const output = await cached(root, input, { kind: 'preview' }, () =>
    sharp(input).rotate().resize({ ...PREVIEW, fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
  )
  await writeFile(outFile, output)
}

// Every size of one homepage photo that index.html may ask for. Lower quality than post photos, because these
// sit darkened under film grain, where compression doesn't show.
export async function backgroundPhoto(root, source, outDir, name) {
  const input = await readFile(source)
  const { width, height } = await sharp(input).rotate().metadata().then(upright)
  const base = name.replace(PHOTO, '')
  const jobs = BACKGROUND_WIDTHS.map((w) => [
    `${base}-${w}.webp`,
    { w, kind: 'background' },
    () => sharp(input).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 68 }).toBuffer(),
  ])
  if (width / height > TALL) {
    for (const h of BACKGROUND_HEIGHTS) {
      jobs.push([
        `${base}-tall-${h}.webp`,
        { h, kind: 'background-tall' },
        () => {
          const tall = Math.min(h, height)
          return sharp(input).rotate().resize({ width: Math.round(tall * TALL), height: tall, fit: 'cover' }).webp({ quality: 68 }).toBuffer()
        },
      ])
    }
  }
  for (const [file, recipe, make] of jobs) await writeFile(join(outDir, file), await cached(root, input, recipe, make))
}

// Phone photos often store their rotation separately; sizes are about the photo the right way up.
const upright = ({ width, height, orientation }) => (orientation >= 5 ? { width: height, height: width } : { width, height })
