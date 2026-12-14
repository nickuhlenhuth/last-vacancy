import { slots } from './kit.js'

export const icons = [
  'M6 6h44l2 8H28l-3 7h-9l-2 8H5l5-15H6zm12 9-1 4h6l2-4z',
  'M1 21l10-6 4-5h21V7h27v5H49v4H25l-5 3-3 8h-6l2-8-10 9z',
  'M2 10h15l3-3h4V3h8v4h18v2h12v5H41l5 11-8 3-5-12h-8l-3 11h-6l3-11h-3L3 24z',
  'M3 15l17-3-1-6h4l2 5L63 5 53 15l-12 4-15 1 1 5-4 1-2-5-17 2z',
  'M25 8V3h14l5 6v8h-2l-3-7-1 1 3 7-1 6-6 5h-8l-6-6v-8zm0 8v2h12v-2z',
]
const el = id => document.getElementById(id)
const pad = n => String(n).padStart(2, '0')

export function dashboard(g, actions, actors, portrait) {
  if (portrait) el('team-photo').style.backgroundImage = 'url(' + portrait + ')'
  const tips = [
    'Precise single shots',
    'Wide spread with heavy damage up close',
    'Hold to fire. Short bursts stay accurate.',
    'Instant kill from behind',
    'Area damage strongest at the center',
  ]
  const cells = slots.map(({ name }, i) => {
    const b = document.createElement('button')
    b.title = (i+1) + ' · ' + name + ' · ' + tips[i]
    b.setAttribute('aria-label', b.title)
    b.innerHTML = '<b>' + (i+1) + '</b><svg viewBox="0 0 64 32" aria-hidden="true"><path fill-rule="evenodd" d="' + icons[i] + '"/></svg>'
    b.onclick = () => { actions.equip(i); b.blur() }
    el('slots').append(b)
    return b
  })
  const panel = el('scoreboard')
  function board(open) {
    panel.hidden = !open
    el('tally').setAttribute('aria-expanded', open)
    if (open) {
      update()
      tick()
    }
  }
  el('tally').onclick = () => {
    if (g.mode === 'playing') board(panel.hidden)
    el('tally').blur()
  }
  function actionLabel() {
    el('fire').textContent = g.mode === 'frame' ? 'Return' : (['Fire','Fire','Fire','Slash','Throw'][g.slot])
    el('aim').disabled = g.slot >= 3
  }
  function update() {
    const item = slots[g.slot]
    const remaining = g.stock[g.slot]
    const reserve = g.reserve[g.slot]
    const empty = remaining === 0 && reserve === 0
    actionLabel()
    el('weapon').textContent = empty ? 'Out of ammo · Switch' : item.name
    el('count').textContent = remaining === null ? '∞' : pad(remaining)
    el('reserve').textContent = item.reload ? pad(reserve) : ''
    const ammo = el('ammo')
    const exchange = g.slot === 2 && !!g.reload
    el('weapon').hidden = exchange
    el('reload').classList.toggle('exchange', exchange)
    ammo.classList.toggle('limited', !item.reload)
    ammo.classList.toggle('depleted', reserve === 0)
    ammo.classList.toggle('empty', empty)
    ammo.disabled = !reserve
    ammo.title = !item.reload ? item.name : reserve ? 'Reload (R)' : empty ? 'Out of ammo' : 'No reserve ammo'
    ammo.setAttribute('aria-label', item.reload
      ? item.name + ' · ' + remaining + ' loaded, ' + reserve + ' in reserve · ' + ammo.title
      : item.name)
    el('rounds').hidden = !item.size
    const meter = el('rounds')
    const bars = Math.min(8, item.size || 0)
    if (meter.childElementCount !== bars)
      meter.replaceChildren(...Array.from({length:bars}, () => document.createElement('i')))
    Array.from(meter.children).forEach((b,i) => b.classList.toggle('empty', i*item.size >= remaining*bars))
    cells.forEach((b, i) => {
      b.setAttribute('aria-pressed',i === g.slot)
      b.classList.toggle('spent',g.stock[i] === 0 && !g.reserve[i])
      b.disabled = (i === 4 && !g.stock[4]) || !!(g.run && !g.run.owned[i])
    })
    el('reload').hidden = !g.reload
    if (panel.hidden) return
    el('team-health').textContent = g.hp + ' HP'
    el('team-health').style.setProperty('--life',100 * g.hp/(g.run?.maxHp || 100) + '%')
    el('team-active').textContent = item.name
    el('team-kills').textContent = g.kills
    el('team-head').textContent = g.criticals
    el('team-accuracy').textContent = g.shots ? Math.round(100*g.hits/g.shots)+'%' : '—'
    el('team-left').textContent = g.run ? g.run.left + ' / ' + g.run.total : (actors.length-g.kills) + ' / ' + actors.length
    el('team-status').textContent = !g.hp ? 'Down' : g.hp <= 20 ? 'Critical' : g.hp < 60 ? 'Wounded' : 'Active'
  }
  function tick() {
    if (g.reload) el('reload').style.setProperty('--filled', 1 - g.reload/slots[g.slot].reload)
    if (!panel.hidden) {
      if (g.run?.team?.me.dead) el('team-status').textContent = 'Dead'
      else if (g.run?.rescue.target === 'player')
        el('team-status').textContent = 'Down · ' + Math.ceil(g.run.rescue.left) + 's'
      const time = pad(Math.floor(g.elapsed/60)) + ':' + pad(Math.floor(g.elapsed%60))
      if (el('team-time').textContent !== time) el('team-time').textContent = time
    }
  }
  return { board, update, tick, actionLabel }
}
