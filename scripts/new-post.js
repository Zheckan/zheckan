// Starts a new post from posts/template.md: `pnpm new "WAWTech 2026"` makes
// posts/wawtech-2026/index.md, a draft dated today. Edit posts/template.md to change what new posts start with.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

export const slugify = (title) =>
  title
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export async function newPost(title, { root = '.', today = new Date().toLocaleDateString('sv-SE') } = {}) {
  title = title.replace(/\s+/g, ' ').trim()
  const slug = slugify(title)
  if (!slug) throw new Error('Give the post a title with at least one letter or digit, e.g. pnpm new "WAWTech 2026"')

  const dir = join(root, 'posts', slug)
  await mkdir(dir).catch((error) => {
    throw error.code === 'EEXIST' ? new Error(`posts/${slug} already exists`) : error
  })

  // The build strips one pair of quotes around a value, so a title that is itself quoted gets an extra pair.
  const value = /^(['"]).*\1$/.test(title) ? `"${title}"` : title
  const template = await readFile(join(root, 'posts', 'template.md'), 'utf8')
  const file = join(dir, 'index.md')
  await writeFile(file, template.replace('{{title}}', () => value).replace('{{date}}', today))
  return file
}

if (import.meta.main) {
  try {
    const file = await newPost(process.argv.slice(2).join(' '))
    console.log(`Created ${relative('.', file)}. Run pnpm preview to see it as you write.`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
