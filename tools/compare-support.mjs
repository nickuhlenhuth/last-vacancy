// Rebuild the offline study first. Pass the previous grips.glb from grip-history.
// Swap just the embedded mesh so both columns use the same camera, artwork and ink.
import { strict as assert } from 'node:assert'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const out = '.test/left-pose'
mkdirSync(out, { recursive: true })
const study = 'Loadout Study.html'
const source = readFileSync(study, 'utf8')
const current = readFileSync('pulp/models/grips.glb').toString('base64')
const previous = readFileSync(process.argv[2]).toString('base64')
assert(source.includes(current), 'Run npm run build:loadout after exporting the updated hand')
assert.notEqual(previous, current, 'Supply the earlier hand export')
const before = out + '/previous.html'
writeFileSync(before, source.replace(current, previous))

const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const width = 848, height = 495
  const page = await browser.newPage({ offline: true, viewport: { width, height } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const views = [
    ['profile', [-1.85, .13, 5.65]],
    ['player', null],
    ['angle', [-2.48, .52, 5.3]],
    ['detail', null],
  ]
  for (const [column, file] of [before, study].entries()) {
    await page.setViewportSize({ width, height })
    await page.goto(pathToFileURL(file).href + '#qa')
    await page.waitForSelector('body[data-ready]')
    await page.evaluate(() => document.body.classList.add('clean'))
    await page.addStyleTag({ content: `
      #version { position:fixed; left:26px; top:22px; transform:skew(-7deg);
        display:flex; background:#07131df7; color:#fff1cd; text-transform:uppercase;
        font:23px Type,sans-serif; letter-spacing:1.3px; box-shadow:2px 3px #020b1255 }
      #version span { padding:6px 14px }
      #version span:first-child { color:#08151d; background:${column ? '#61e1cc' : '#ffbe48'} }
    ` })
    await page.evaluate(column => {
      const label = document.createElement('div')
      label.id = 'version'
      label.innerHTML = '<span>' + (column ? 'After' : 'Before') + '</span><span></span>'
      document.body.appendChild(label)
    }, column)
    for (const [name, angle] of views) {
      // The close-up uses exactly the player projection, rendered at 3×.
      // Crop identical pixels from each column without moving the camera.
      const clip = name === 'detail' ? { x: 1068, y: 740, width, height } : undefined
      if (clip) {
        await page.setViewportSize({ width: width * 3, height: height * 3 })
        await page.evaluate(async ({ x, y }) => {
          document.querySelector('#version').style.translate = x + 'px ' + y + 'px'
          // Let the study finish its resize and camera reset before posing.
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
        }, clip)
      }
      for (const slot of [2, 1]) {
        await page.evaluate(async ([slot, angle]) => {
          document.querySelector('#version span:last-child').textContent = slot === 2 ? 'Rifle' : 'Shotgun'
          window.poseGrip(slot, {}, angle)
          await document.fonts.ready
          for (let f = 0; f < 5; f++) await new Promise(requestAnimationFrame)
        }, [slot, angle])
        await page.screenshot({ path: `${out}/${name}-${slot}-${column}.png`, clip })
        assert.deepEqual(errors, [])
      }
    }
  }
  await page.setViewportSize({ width: 2*width+8, height: 2*height+8 })
  for (const [name] of views) {
    const images = [2, 1].flatMap(slot => [0, 1].map(column =>
      `<img src="${name}-${slot}-${column}.png">`))
    writeFileSync(out + '/index.html', `<!doctype html><style>
      body{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#050f18}
      </style>${images.join('')}`)
    await page.goto(pathToFileURL(out + '/index.html').href)
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 96 })
  }
} finally {
  await browser.close()
}
