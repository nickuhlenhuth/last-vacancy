// Export both covers offline. Masters and small review images stay separate.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const edit = new URL('./', import.meta.url)
const review = new URL('../../.test/thumbnail/', edit)
await mkdir(review, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
})
try {
  const page = await browser.newPage({ offline: true })
  for (const [name, ext, mime, width] of [
    ['last-vacancy', 'svg', 'svg+xml', 1920],
    ['last-vacancy-comic', 'png', 'png', 1600],
  ]) {
    const source = await readFile(new URL(name + '.' + ext, edit), 'base64')
    const src = 'data:image/' + mime + ';base64,' + source
    const { full, small } = await page.evaluate(async ({ src, width }) => {
      const image = new Image()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      async function render(url, w) {
        image.src = url
        await image.decode()
        canvas.width = w
        canvas.height = w * 9 / 16
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/jpeg', 0.93)
      }
      const full = await render(src, width)
      return { full, small: await render(full, 384) }
    }, { src, width })
    for (const [directory, url] of [[edit, full], [review, small]]) {
      await writeFile(new URL(name + '.jpg', directory), Buffer.from(url.split(',')[1], 'base64'))
    }
  }
} finally {
  await browser.close()
}
