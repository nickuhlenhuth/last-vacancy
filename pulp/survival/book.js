import cover from '../art/issue-one.webp'
import desk from '../art/desk.webp'
import panel from '../art/survival.webp'
import lastBus from '../art/brothers-last-bus.webp'
import twoSeats from '../art/brothers-two-seats.webp'
import holdTheLine from '../art/brothers-hold-the-line.webp'
import nickFace from '../art/nick-portrait.png'
import zackFace from '../art/zack-portrait.png'
import maxFace from '../art/max-portrait.png'
import { nickV2, zack, max } from '../nick/v2.js'
import { play, wake } from '../../src/audio.js'

export const el = (id) => document.getElementById(id)
export const survivors = [
  { ...nickV2, maxHp:120, pace:1, quick:false, partner:1 },
  { ...zack, maxHp:100, pace:1.15, quick:false, partner:0 },
  { ...max, maxHp:100, pace:1, quick:true, partner:1 },
]
export const names = survivors.map(survivor => survivor.name)
export const pad = (n) => String(n).padStart(2, '0')
export const badges = {
  triple: ['Triple kill!', '3 kills in 4 seconds'],
  marksman: ['Dead eye!', '5 headshots in a run'],
  spotless: ['Clean sweep!', 'Clear a wave unhurt'],
  night: ['Night shift!', 'Survive 5 waves'],
}
export const record = { best: 0, earned: [] }
try {
  const saved = JSON.parse(localStorage.getItem('last-vacancy-1'))
  if (Number.isInteger(saved?.best) && Array.isArray(saved?.earned)) Object.assign(record, saved)
} catch {}
export function save() {
  try {
    localStorage.setItem('last-vacancy-1', JSON.stringify(record))
  } catch {}
}

// The inside cover is the reverse of the turning sheet. The menu stays on
// the right-hand page, leaving it legible on a one-page phone viewport too.
export function book() {
  const deskView = el('desk')
  document.body.classList.add('survival')
  const art = { cover, desk, panel, lastBus, twoSeats, holdTheLine, nickFace, zackFace, maxFace }
  for (const [key, url] of Object.entries(art))
    document.body.style.setProperty('--' + key, 'url(' + url + ')')
  el('stamps').innerHTML = Object.entries(badges)
    .map(
      ([key, [title, rule]]) =>
        '<div id="stamp-' + key + '"><b>' + title + '</b><span>' + rule + '</span></div>',
    )
    .join('')
  const singlePage = matchMedia('(max-aspect-ratio: 11/10)')
  const comicToggle = el('comic-toggle')
  function showComic(reading) {
    const opened = deskView.classList.contains('opened')
    deskView.classList.toggle('reading', reading)
    el('open-book').inert = !opened || reading
    el('story').inert = !opened || (singlePage.matches && !reading)
    comicToggle.textContent = reading ? 'Menu →' : '← Read comic'
    comicToggle.setAttribute('aria-expanded', String(reading))
  }
  singlePage.onchange = () => showComic(false)
  comicToggle.onclick = () => {
    play('page')
    showComic(!deskView.classList.contains('reading'))
  }
  function open(show) {
    wake()
    play('page')
    deskView.classList.toggle('opened', show)
    showComic(false)
    el('front-cover').inert = show
    document.activeElement?.blur()
    el('guide').hidden = true
    el('contents').inert = false
  }
  el('front-cover').onclick = () => open(true)
  el('shut').onclick = () => open(false)
  el('rules').onclick = el('return-page').onclick = () => {
    play('page')
    el('guide').hidden = !el('guide').hidden
    el('contents').inert = !el('guide').hidden
    document.activeElement?.blur()
  }
  function show() {
    el('best').textContent = record.best ? 'Best wave  /  ' + pad(record.best) : 'No waves cleared'
    for (const key of Object.keys(badges))
      el('stamp-' + key).classList.toggle('earned', record.earned.includes(key))
    el('contents').inert = false
    el('guide').hidden = true
    deskView.hidden = false
  }
  function key(k) {
    if (deskView.classList.contains('reading') && ['Escape', 'Enter', 'Space'].includes(k))
      return comicToggle.click()
    if (k === 'Escape') {
      if (!el('guide').hidden) el('return-page').click()
      else open(false)
    } else if (k === 'Enter' || k === 'Space') {
      if (!deskView.classList.contains('opened')) open(true)
      else if (!el('guide').hidden) el('return-page').click()
      else el('survival').click()
    }
  }
  show()
  return { show, key, open }
}
