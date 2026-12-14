// Capture the four real posed GLBs through the same offline study used for review.
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 520, height: 890 } })
  const out = '.test/night/'
  mkdirSync(out, { recursive: true })
  const images = []
  const frames = () => page.evaluate(() => new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r())))))
  await page.goto(pathToFileURL('Infected Study.html').href + '#tourist-motion')
  for (const [id, phase, rotation] of [
    ['tourist', .12, -37], ['rosie', .66, 26], ['punk', .31, -67], ['jogger', .83, 41],
  ]) {
    await page.evaluate((id) => document.getElementById(id).click(), id)
    await page.waitForSelector('body[data-character=' + id + '][data-loaded=motion]')
    await page.evaluate((phase) => {
      document.querySelector('#moves').children[2].click()
      const bar = document.querySelector('#scrub')
      bar.value = phase
      bar.dispatchEvent(new Event('input'))
      document.querySelector('#expand').click()
    }, phase)
    await frames()
    await page.mouse.move(260,440)
    await page.mouse.down()
    await page.mouse.move(260+rotation,465)
    await page.mouse.up()
    await page.mouse.move(4,800)
    await frames()
    const shot = await page.screenshot({ path: out + id + '-clean.png' })
    images.push([id,'data:image/png;base64,' + shot.toString('base64')])
    await page.keyboard.press('h')
  }

  // Reuse the embedded lettering from the game. Give the figures the same
  // ground line and keep each title outside its silhouette.
  await page.setViewportSize({ width: 2080, height: 980 })
  await page.evaluate(async (images) => {
    const css = document.createElement('style')
    css.textContent = `
      body {display:flex; margin:0; padding:0; width:2080px; height:980px;
            background:#08151e; align-items:flex-start; justify-content:center;}
      figure {height:100%; width:520px; margin:0; display:flex; flex-direction:column;
              align-items:center; position:relative; background:#071620;}
      figure+figure::before {content:""; position:absolute; width:3px; left:0;
                             top:0; bottom:0; background:#041018;}
      figure img {display:block; width:520px; height:890px;}
      figcaption {font: 400 52px/1 Digits; color:#08151e; background:#f5bc41;
                  text-transform:uppercase; letter-spacing:.045em; padding:10px 32px;
                  transform:skew(-7deg); margin-top:-18px; box-shadow:5px 5px 0 #02090c;}
    `
    document.head.append(css)
    document.body.replaceChildren()
    for (const [name,src] of images) {
      const figure = document.createElement('figure')
      const picture = new Image()
      picture.src = src
      const title = document.createElement('figcaption')
      title.textContent = name
      figure.append(picture,title)
      document.body.append(figure)
      await picture.decode()
    }
    await document.fonts.ready
  },images)
  await page.screenshot({ path: 'docs/art/infected-four-looks.jpg', quality: 96 })
} finally {
  await browser.close()
}
