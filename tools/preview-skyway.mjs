// Capture an uninterrupted first wave at a fixed frame rate, using movement
// keys and the game's QA camera steering. No actor placement or staged loot.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const dir = '.test/skyway/movie'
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
  async function play(n, yaw, pitch = 0, moving = false) {
    const [start, tilt] = await page.evaluate(() => [inspectLot().yaw, inspectLot().pitch])
    if (moving) await page.keyboard.down('w')
    for (let i=1; i<=n; i++) {
      const f = i/n
      const s = f*f*(3-2*f)
      await page.evaluate(([angle,pitch,dt])=>{
        const {x,y,z}=profileLot.player
        stepRun(dt, [x-Math.sin(angle), y+1.51+Math.tan(pitch), z-Math.cos(angle)])
      }, [start+Math.atan2(Math.sin(yaw-start),Math.cos(yaw-start))*s, tilt+(pitch-tilt)*s, 1/fps])
      await capture()
    }
    if (moving) await page.keyboard.up('w')
  }
  for (const k of ['Enter','Enter','Enter']) await key(k)
  const east = -Math.PI/2, south = -Math.PI, approach = Math.atan2(-8.2,6.9+.525)
  await play(18, -.4, .04)
  await play(21, approach, -.04)
  await play(87, approach, .035, true)
  // Turn right between the two flights and climb toward the office.
  await play(27, south, .41)
  await play(60, south, .04, true)
  if (!(await page.evaluate(()=>profileLot.player.y>3))) throw Error('Missed the office landing')
  await play(20, east, -.12)
  await play(16, east, -.045, true)
  await play(21, 0, -.05)
  await play(10, 0, -.14, true)
  await play(22, east, -.13)
  await play(14, east, -.22, true)
  await play(22, east-.39, -.17)
  await play(18, east, -.22)
  await play(11, east, -.23, true)
  if (!(await page.evaluate(()=>inspectRun().barrier>0))) throw Error('Missed the shield')
  await play(12,east-.67,-.19)
  await play(37,-Math.PI*1.5,-.17)
  await play(31,-Math.PI*1.5,-.24,true)
  await play(33,-Math.PI*1.5-.76,-.21)
  console.log('Captured',index,'frames',await page.evaluate(()=>inspectRun().wave))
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
  '22',
  '-maxrate',
  '6800k',
  '-bufsize',
  '10500k',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  'docs/art/skyway.mp4',
])
