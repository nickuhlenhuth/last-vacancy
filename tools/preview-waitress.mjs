// Capture the exported models with the same offline shader and artwork as the study.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'

const browser = await chromium.launch({
  ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1800, height: 920 } })
  await page.goto(pathToFileURL('Infected Study.html').href + '#waitress-tripo')
  await page.waitForSelector('body[data-loaded=tripo][data-character=waitress]')
  await page.evaluate(async () => {
    const el = (id) => document.getElementById(id)
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const draw = async (id) => {
      await frame()
      const canvas = document.createElement('canvas')
      const source = el(id)
      canvas.width = source.width
      canvas.height = source.height
      canvas.getContext('2d').drawImage(source, 0, 0)
      return canvas
    }
    const drawing = await draw('painting')
    el('reset').click()
    const master = await draw('rig')
    el('motion').click()
    while (document.body.dataset.loaded !== 'motion') await frame()
    el('moves').lastElementChild.click()
    el('scrub').value = 0.437
    el('scrub').dispatchEvent(new Event('input'))
    const lunge = await draw('rig')
    el('portrait').click()
    const portrait = await draw('rig')
    document.body.innerHTML = `
      <style>
        body {display:grid;grid-template-rows:96px 1fr;gap:24px;padding:0 32px 32px}
        header {display:flex;align-items:center;gap:32px;justify-content:flex-start}
        header strong {font:32px Brush;color:var(--yellow)}
        header b {font:38px Digits;letter-spacing:1px}
        header small {margin-left:auto;color:var(--cyan);font:23px Digits;letter-spacing:2px}
        .plate {display:grid;grid-template-columns:365px 365px 495px 1fr;gap:8px;min-height:0}
        article {display:grid;grid-template-rows:66px 1fr;background:#1b323e;overflow:hidden}
        article p {margin:0;display:flex;gap:14px;align-items:center;font:24px Digits;padding:0 20px}
        article i {color:var(--yellow);font-style:normal}
        article span {margin-left:auto;color:var(--muted);font:23px Type,sans-serif;font-weight:bold}
        article div {position:relative;overflow:hidden;background:radial-gradient(#fff1cd,#b49775)}
        article canvas {position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:100%;width:auto}
        article:first-child canvas {height:93%}
        article:last-child canvas {height:102%}
      </style>
      <header><strong>Last Vacancy</strong><b>The Waitress</b><small>Infected &nbsp; / &nbsp; Motion Study</small></header>
      <div class="plate"></div>`
    const shots = [
      ['Standing', '', drawing],
      ['Tripo H3.5', '1.96M', master],
      ['Lunge', '61K', lunge],
      ['Snarl', '', portrait],
    ]
    for (const [i, [title, note, canvas]] of shots.entries()) {
      const panel = document.createElement('article')
      panel.innerHTML = '<p><i>0' + (i+1) + '</i>' + title + '<span>' + note + '</span></p><div></div>'
      panel.lastElementChild.appendChild(canvas)
      document.querySelector('.plate').appendChild(panel)
    }
    await document.fonts.ready
  })
  await page.screenshot({path:'docs/art/waitress-comparison.jpg',quality:96})
  await page.close()
} finally {
  await browser.close()
}
