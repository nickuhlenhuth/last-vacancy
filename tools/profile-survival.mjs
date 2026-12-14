import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const file = 'Last Vacancy 3D.html'
const browser = await chromium.launch({
  channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => console.log(e.message))
  await page.goto(pathToFileURL(file).href + '#survival-qa')
  await page.waitForSelector('body[data-mode=book]')
  const results = await page.evaluate(() => {
    let seed = 354
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const { tick, draw, actors, run, cam, player, ray, actions } = profileLot
    const click = (id) => document.querySelector(id).click()
    click('#front-cover')
    click('#survival')
    click('#trigger')
    run.owned[2] = true
    actions.equip(2)
    // Hold the crowd size constant across revisions of the AI.
    actions.assist = () => {}
    run.wave = 5
    run.wait = 0
    stepRun(2.45, [0, 1, 0])
    const steps = [],
      hits = [],
      renders = [],
      counts = []
    const gl = document.getElementById('scene').getContext('webgl2')
    let tris = 0
    const old = gl.drawElements.bind(gl)
    gl.drawElements = (mode, count, ...args) => {
      tris += count / 3
      return old(mode, count, ...args)
    }
    const pixel = new Uint8Array(4)
    const live = actors.filter((a) => a.hp)
    const a = live.slice().sort((a, b) => a.body.distanceTo(player) - b.body.distanceTo(player))[0]
    const aim = player.clone()
    let checks = 0
    for (let i = 0; i < 85; i++) {
      let start = performance.now()
      tick(1 / 300)
      if (i > 9) steps.push(performance.now() - start)
      a.joints.chest.child.getWorldPosition(aim)
      ray.ray.origin.copy(cam.position)
      ray.ray.direction.copy(aim).sub(ray.ray.origin).normalize()
      start = performance.now()
      for (const b of actors) if (b.hit(ray)) checks++
      if (i > 9) hits.push(performance.now() - start)
      if (i % 4 === 0) {
        tris = 0
        start = performance.now()
        draw()
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (i > 9) {
          renders.push(performance.now() - start)
          counts.push(tris)
        }
      }
    }
    function stats(a) {
      a.sort((a, b) => a - b)
      return [0.5, 0.95].map((q) => +a[Math.floor(q * a.length)].toFixed(2))
    }
    // Compare the fast path to Three's full deformed-mesh raycast on
    // three distinct poses. Include fingers, face, torso and misses.
    // Include the main-camera-only layer used to skip distant reflections.
    ray.layers.enableAll()
    let rays = 0,
      mismatches = 0
    for (let phase = 0; phase < 3; phase++) {
      for (let j = 0; j < 23; j++) tick(1 / 60)
      for (const member of live) {
        for (const joint of ['head', 'neck', 'chest', 'kneeL', 'palmR', 'bootR', 'hips']) {
          member.joints[joint].child.getWorldPosition(aim)
          if (joint === 'head') aim.y += 0.1
          if (joint === 'hips') aim.x += 0.45
          ray.ray.direction.copy(aim).sub(ray.ray.origin).normalize()
          const hit = member.hit(ray)
          const exact = ray.intersectObject(member.skin, false)[0]
          rays++
          if (!!hit !== !!exact || (hit && hit.point.distanceTo(exact.point) > 0.0002)) mismatches++
        }
      }
    }
    return {
      alive: live.length,
      checks,
      triangles: stats(counts),
      tick: stats(steps),
      trace: stats(hits),
      render: stats(renders),
      rays,
      mismatches,
    }
  })
  console.log('Wave 6. Median and p95, times in ms', results)
  assert.equal(results.alive, 10)
  assert(results.checks >= 85)
  assert.equal(results.mismatches, 0)
} finally {
  await browser.close()
}
