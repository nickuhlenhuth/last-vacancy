// Capture each playable GLB under the same study light, camera and idle frame.
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const width = 540
const names = ['Nick', 'Zack', 'Max']
const font = readFileSync('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2').toString('base64')
try {
  for (const portrait of [true, false]) {
    const height = portrait ? 560 : 1060
    const images = []
    for (const name of names) {
      const page = await browser.newPage({ offline:true, viewport:{ width, height } })
      const study = name === 'Nick' ? 'Nick-v2' : name
      await page.goto(pathToFileURL(study + ' Study.html').href + '#qa')
      await page.waitForSelector('body[data-ready=yes]')
      for (const key of ['p','h']) await page.keyboard.press(key)
      await page.evaluate(portrait => {
        Object.assign(window.study.view, { portrait, pitch:.018, yaw:.34, x:portrait ? .009 : 0,
          y:portrait ? .005 : -.034, zoom:portrait ? .181 : .824 })
        window.study.model.seek(.14)
        window.study.draw(0)
        return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
      }, portrait)
      images.push('data:image/png;base64,' + (await page.screenshot()).toString('base64'))
      await page.close()
    }
    const sheet = await browser.newPage({ offline:true, viewport:{ width:3*width+8, height } })
    await sheet.addStyleTag({ content:`
      @font-face{font-family:Title;src:url(data:font/woff2;base64,${font})}
      body{margin:0;display:flex;gap:4px;background:#070e19}
      figure{position:relative;margin:0}
      figcaption{position:absolute;left:28px;bottom:24px;transform:skew(-7deg);
        background:#081322;color:#fff7df;padding:7px 18px 7px 14px;border-left:7px solid #ffbc32;
        font:34px/1.12 Title;letter-spacing:.04em;text-transform:uppercase}
      small{color:#7cf6e1;font-size:21px;margin-right:11px;vertical-align:4px}
    ` })
    await sheet.evaluate(async ({ images, names }) => {
      for (const [i,src] of images.entries()) {
        const frame = document.createElement('figure')
        const img = new Image()
        img.src = src
        const label = document.createElement('figcaption')
        label.innerHTML = '<small>0' + (i+1) + '</small>' + names[i]
        frame.append(img,label)
        document.body.append(frame)
        await img.decode()
      }
      await document.fonts.ready
    }, { images, names })
    await sheet.screenshot({ path:'docs/art/survivors-' + (portrait ? 'portraits' : 'lineup') + '.jpg', quality:97 })
    await sheet.close()
  }
} finally {
  await browser.close()
}
