// Link preview cards: the picture LinkedIn, Messages, Slack and the like show when a page's link is pasted.
// Each is 1200×630, with the skylark, a small label, the title and the description on the left. A page with
// a photo of its own shows it beside the text, in a rounded frame. A page without one is set over a homepage
// photo, darkened and warmed as the homepage shows it. The homepage's own card, /img/og.jpg, is one of those.
//
// satori lays the text out like CSS and draws it as shapes, with the Inter fonts in fonts/ (SIL Open Font
// License), so a card comes out the same on every machine that builds it. sharp does the photos and the JPEG.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import satori from 'satori'
import sharp from 'sharp'
import { cached } from './images.js'

export const CARD = { width: 1200, height: 630 }
// The site's dark background, and style.css's --tone and --toning, which warm the homepage photo.
const DARK = '#0c0a09'
const LIGHT = '#fafaf9'
const MUTED = 'rgba(250, 250, 249, 0.88)'
const TONE = '#b4875a'
const TONING = 0.12
// Apps that show a small thumbnail beside the title, as many chat apps do, cut the card's sides to about 1.6:1,
// so the text keeps this far from the left edge. The framed photo may lose a little of its right side there.
const SAFE = 128
// The framed photo, at most this big. A wide one is cut to 4:3 at most, a tall one to 4:5.
const FRAME = 460

const file = (path) => readFile(new URL(path, import.meta.url))
let assets
const load = () =>
  (assets ??= Promise.all(['fonts/InterDisplay-Bold.woff2', 'fonts/Inter-Regular.woff2', 'img/logo.svg', 'cards.js'].map(file)).then(
    ([bold, regular, logo, source]) => ({
      fonts: [
        { name: 'Inter Display', data: bold, weight: 700, style: 'normal' },
        { name: 'Inter', data: regular, weight: 400, style: 'normal' },
      ],
      logo: dataUrl('svg+xml', Buffer.from(String(logo).replace('currentColor', LIGHT))),
      // A change to this file, the fonts or the logo makes every card again instead of reusing cached ones.
      version: createHash('sha1').update(source).update(bold).update(regular).update(logo).digest('hex'),
    }),
  ))

// Writes one page's card to outFile. `picture` is the page's own photo, `backdrop` a homepage photo to set the
// text over; with neither, the card is plain dark.
export async function previewCard(root, { picture, backdrop, label, title, description = '' }, outFile) {
  const { fonts, logo, version } = await load()
  const kind = picture ? 'framed' : backdrop ? 'backdrop' : 'plain'
  const input = picture || backdrop ? await readFile(picture || backdrop) : Buffer.alloc(0)
  const text = { label, title, description: description === title ? '' : description }
  const output = await cached(root, input, { kind: `card-${kind}`, ...text, version }, async () => {
    const frame = picture ? await framed(input) : undefined
    const svg = await satori(layout({ logo, frame, ...text }), { ...CARD, fonts })
    const base = kind === 'backdrop' ? await toned(input) : { create: { ...CARD, channels: 3, background: DARK } }
    return sharp(base)
      .composite([{ input: Buffer.from(svg) }])
      .jpeg({ quality: 84, mozjpeg: true })
      .toBuffer()
  })
  await writeFile(outFile, output)
}

// The page's photo cut to fit the frame around its most striking part, and how big the frame is.
async function framed(input) {
  const { width, height } = await sharp(input).rotate().metadata()
  const ratio = Math.min(Math.max(width / height, 0.8), 4 / 3)
  const size = ratio >= 1 ? { width: FRAME, height: Math.round(FRAME / ratio) } : { width: Math.round(FRAME * ratio), height: FRAME }
  const photo = await sharp(input).rotate().resize({ ...size, fit: 'cover', position: 'attention' }).jpeg({ quality: 90 }).toBuffer()
  return { ...size, src: dataUrl('jpeg', photo) }
}

// A homepage photo in black and white with the warm tone over it, as the homepage shows it.
async function toned(input) {
  const grey = await sharp(input).rotate().resize({ ...CARD, fit: 'cover' }).grayscale().toColourspace('srgb').png().toBuffer()
  const warm = await sharp(grey).tint(TONE).ensureAlpha(TONING).png().toBuffer()
  return sharp(grey).composite([{ input: warm }]).png().toBuffer()
}

const dataUrl = (type, buffer) => `data:image/${type};base64,${buffer.toString('base64')}`
const h = (type, style, ...children) => ({ type, props: { style, children: children.filter(Boolean) } })
const img = (src, width, height, style) => ({ type: 'img', props: { src, width, height, style } })

// The text sits in the bottom-left corner. Over a backdrop it gets the homepage's gradients and text shadow;
// beside a framed photo it has the left half to itself. A title is set at 84 or 72px if it fits on one line,
// roughly, at 62 or 54px if it fits on two, and otherwise at 48px. Anything past three lines ends in an ellipsis.
function layout({ logo, frame, label, title, description }) {
  const column = frame ? CARD.width - SAFE - 72 - 56 - frame.width : CARD.width - 2 * SAFE
  const fits = (size, lines) => title.length * size * 0.55 <= column * lines
  const size = [84, 72].find((size) => fits(size, 1)) ?? [62, 54].find((size) => fits(size, 2)) ?? 48
  const text = h(
    'div',
    { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', width: column },
    img(logo, 52, 60, { marginBottom: 30 }),
    h('div', { fontSize: 26, letterSpacing: '0.06em', color: MUTED }, label),
    h(
      'div',
      {
        display: 'block',
        lineClamp: 3,
        maxWidth: '100%',
        marginTop: 12,
        fontFamily: 'Inter Display',
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1.1,
        letterSpacing: '-0.01em',
        textWrap: 'balance',
      },
      title,
    ),
    description &&
      h(
        'div',
        { display: 'block', lineClamp: 3, maxWidth: '100%', marginTop: 22, fontSize: 30, lineHeight: 1.35, color: MUTED, textWrap: 'balance' },
        description,
      ),
  )
  return h(
    'div',
    {
      width: '100%',
      height: '100%',
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      padding: frame ? `${(CARD.height - FRAME) / 2}px 72px ${(CARD.height - FRAME) / 2}px ${SAFE}px` : `0 ${SAFE}px 72px`,
      color: LIGHT,
      fontFamily: 'Inter',
      ...(!frame && {
        backgroundImage:
          'radial-gradient(80% 90% at 0% 100%, rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0) 75%), ' +
          'linear-gradient(to top, rgba(0, 0, 0, 0.8), rgba(0, 0, 0, 0.35) 55%, rgba(0, 0, 0, 0.05))',
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.35)',
      }),
    },
    text,
    frame && img(frame.src, frame.width, frame.height, { alignSelf: 'center', borderRadius: 20, border: '1px solid rgba(250, 250, 249, 0.18)' }),
  )
}
