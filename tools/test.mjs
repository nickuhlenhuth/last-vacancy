import { chromium } from 'playwright'
import { mkdirSync, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

mkdirSync('.test', { recursive: true })
const url = pathToFileURL(process.cwd() + '/Last Vacancy.html').href
const options = existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}
const browser = await chromium.launch(options)
try {
  const errors = []
  const makePage = async (width, height, touch = false) => {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      offline: true,
    })
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('request', (req) => {
      if (req.url().startsWith('http')) errors.push('Network request')
    })
    await p.goto(url)
    await p.waitForSelector('body[data-mode=ready]', { timeout: 6500 })
    return p
  }
  const page = await makePage(1440, 900)
  const mode = (m) => page.waitForSelector('body[data-mode=' + m + ']', { timeout: 13000 })
  const snap = async (name, p = page) => {
    await p.waitForTimeout(90)
    await p.screenshot({ path: '.test/' + name + '.jpg', quality: 94 })
  }
  const key = (k) => page.keyboard.press(k)
  const value = async (id, n) => assert.equal(await page.textContent('#' + id), String(n))
  await snap('main')
  await key('h')
  await mode('frame')
  await key('2')
  await snap('pulp')
  await key('3')
  await snap('noir')
  await key('1')
  await key('h')
  await page.locator('#sound').click()
  assert.ok(await page.locator('#sound.muted').count())
  await key('m')
  await page.mouse.click(489, 425)
  await value('kills', 1)
  await value('count', '07')
  await page.waitForTimeout(230)
  await page.mouse.click(913, 453)
  await value('kills', 2)
  await mode('won')
  await snap('won')
  await page.locator('#again').click()
  await value('kills', 0)
  await value('count', '08')
  await page.mouse.click(480, 525)
  await value('count', '07')
  await value('kills', 0)
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(185)
    await page.mouse.click(478, 523)
  }
  await value('kills', 1)
  await value('count', '05')
  await key('r')
  await page.waitForSelector('#reload:not([hidden])', { timeout: 800 })
  await page.waitForSelector('#reload[hidden]', { state: 'attached', timeout: 2300 })
  await value('count', '08')
  await page.keyboard.down('a')
  await page.waitForTimeout(180)
  await page.keyboard.up('a')
  await key('Escape')
  await mode('paused')
  await page.locator('[data-color="1"]').click()
  await snap('pause')
  await page.locator('#freeze').click()
  await mode('frame')
  await page.mouse.click(470, 340)
  await mode('playing')
  await key('t')
  await mode('ready')
  await key('1')
  for (let i = 0; i < 8; i++) {
    await page.mouse.click(717, 200)
    await page.waitForTimeout(200)
  }
  await value('kills', 0)
  await value('count', '00')
  await page.waitForFunction(() => document.getElementById('count').textContent === '08', null, {
    timeout: 2300,
  })
  await key('t')
  await page.locator('#trigger').click()
  await mode('playing')
  await page.waitForTimeout(1470)
  await snap('run')
  await page.waitForTimeout(1440)
  await snap('rush')
  await mode('lost')
  await value('hp', 0)
  await snap('lose')
  await key('Enter')
  await mode('ready')
  await page.setViewportSize({ width: 1720, height: 720 })
  await snap('wide')
  const phone = await makePage(390, 844, true)
  await snap('mobile', phone)
  await phone.touchscreen.tap(119, 398)
  assert.equal(await phone.textContent('#count'), '07')
  await phone.locator('#pause').tap()
  await snap('mobile-pause', phone)
  assert.equal(await phone.getAttribute('body', 'data-mode'), 'paused')
  assert.deepEqual(errors, [])
  console.log(
    'Passed offline startup, two kills, replay, health, ammo, reload, freeze, palettes, pause, touch input and defeat.',
  )
} finally {
  await browser.close()
}
