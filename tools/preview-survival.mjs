// Render a silent input replay from the offline game. Hold static pages and
// sample the actual page turn at film speed, independent of capture latency.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const dir = '.test/survival/movie'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
let index = 0
const fps = 24
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 720 } })
  page.on('pageerror', console.error)
  const time = Date.now()
  await page.clock.install({ time })
  await page.clock.pauseAt(time + 10000)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href + '#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  const key = (k) => page.keyboard.press(k)
  async function capture(count = 1) {
    const bytes = await page.screenshot({ type: 'jpeg', quality: 95 })
    for (let n = 0; n < count; n++)
      writeFileSync(dir + '/' + String(index++).padStart(4, '0') + '.jpg', bytes)
  }
  async function frames(count) {
    for (let n = 0; n < count; n++) {
      await page.evaluate((dt) => stepRun(dt), 1 / fps)
      await capture()
    }
  }
  await capture(29)
  await page.evaluate(() => {
    document.querySelector('#front-cover').click()
    window.turn = document.getAnimations()
    for (const anim of turn) {
      anim.pause()
      anim.currentTime = 0
    }
  })
  for (let i = 1; i <= 22; i++) {
    await page.evaluate((t) => turn.forEach((a) => (a.currentTime = t)), (i * 1000) / fps)
    await capture()
  }
  await capture(36)
  await key('Enter')
  await frames(32)
  await key('Enter')
  await frames(5 * fps)
  await frames(60)
  // Follow the next live character as the partner clears the lot.
  for (let pass = 0; pass < 24; pass++) {
    const run = await page.evaluate(() => inspectRun())
    if (run.phase === 'break') break
    const id = await page.evaluate(() => {
      const { cast, controls } = inspectLot()
      return controls.reload ? -1 : [1, 2, 3, 4, 5, 0].find(i => cast[i].hp) ?? -1
    })
    if (id < 0) {
      await frames(6)
      continue
    }
    const start = await page.evaluate(() => {
      const { yaw, pitch } = inspectLot()
      return { yaw, pitch }
    })
    for (let n = 1; n <= 11; n++) {
      await page.evaluate(
        ([id, start, u, fps]) => {
          const info = inspectLot()
          const dst = info.cast[id]
          const k = u * u * (3 - 2 * u)
          const yaw = start.yaw + k * (dst.yaw - start.yaw)
          const pitch = start.pitch + k * (dst.pitch - start.pitch)
          const [x, y, z] = info.position
          stepRun(1 / fps, [x - Math.sin(yaw), y + Math.tan(pitch), z - Math.cos(yaw)])
        },
        [id, start, n / 11, fps],
      )
      await capture()
    }
    await key('Enter')
    await frames(7)
  }
  await frames(48)
  if (!(await page.evaluate(() => inspectRun().phase === 'break')))
    throw new Error('Incomplete wave in capture')
  console.log(
    'Captured',
    index,
    'frames. Final status',
    await page.evaluate(() => inspectRun().phase),
  )
} finally {
  await browser.close()
}
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-y',
  '-framerate',
  String(fps),
  '-i',
  dir + '/%04d.jpg',
  '-frames:v',
  String(index),
  '-c:v',
  'libx264',
  '-preset',
  'fast',
  '-crf',
  '17',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  'docs/art/survival.mp4',
])
