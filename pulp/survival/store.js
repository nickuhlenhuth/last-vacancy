import { stamps } from '../pickups/stamps.js'
import { icons } from '../loadout/hud.js'
import { ammoPack, addAmmo } from '../loadout/ammo.js'
import { slots } from '../loadout/kit.js'
import { play } from '../../src/audio.js'
import { el } from './book.js'

const icon = (i) =>
  '<svg aria-hidden="true" viewBox="0 0 64 32"><path fill-rule="evenodd" d="' +
  icons[i] +
  '"/></svg>'
const load = (g, i) => g.stock[i] + ' loaded + ' + g.reserve[i] + ' spare'
// The host checks purchases against the same catalog the buyer sees.
export function catalog(g, run) {
  const pack = ammoPack(g, run)
  return [
    ...[40, 90, 120].map((price, i) => ({
      title: slots[i].name,
      detail: load(g, i),
      icon: icon(i),
      price,
      locked: run.owned[i] ? 'Owned' : '',
      apply() {
        run.owned[i] = true
      },
    })),
    {
      title: 'Grenade',
      detail: 'One charge  /  Carry up to 4',
      icon: icon(4),
      price: 35,
      locked: g.stock[4] >= 4 ? 'Full' : '',
      apply() {
        run.owned[4] = true
        g.stock[4]++
      },
    },
    {
      title: 'First aid',
      detail: 'Restore up to 40 HP',
      icon: stamps.aid,
      price: 30,
      locked: g.hp >= run.maxHp ? 'Full' : '',
      apply() {
        g.hp = Math.min(g.hp + 40, run.maxHp)
      },
    },
    {
      title: 'Quick hands',
      detail: 'Reload 50% faster',
      icon: stamps.quick,
      price: 80,
      locked: run.quick ? 'Owned' : '',
      apply() {
        run.quick = true
      },
    },
    {
      title: 'Thick skin',
      detail: '+40 health and max HP',
      icon: stamps.armor,
      price: 100,
      locked: run.armor ? 'Owned' : '',
      apply() {
        run.armor = true
        run.maxHp += 40
        g.hp += 40
      },
    },
    {
      title: 'Cash magnet',
      detail: 'Double cash pickup range',
      icon: stamps.magnet,
      price: 60,
      locked: run.magnet ? 'Owned' : '',
      apply() {
        run.magnet = true
      },
    },
    {
      title: 'Ammo case',
      detail: pack.map(({ i, rounds }) => '+' + rounds + ' ' + ['pistol', 'shotgun', 'rifle'][i]).join('  /  ') || 'All reserves full',
      icon: stamps.ammo,
      price: 15,
      locked: pack.length ? '' : 'Full',
      apply() {
        addAmmo(g, pack)
      },
    },
  ]
}

export function store({ g, run, mode, resume, hud }) {
  let selection, last
  function receipt(title) {
    if (g.mode === 'store') {
      play('coin')
      render(title + ' purchased')
    }
    hud()
  }
  function balance() {
    return [g.hp, run.cash, ...g.stock, ...g.reserve, ...run.owned].join('/')
  }
  function refresh() {
    if (g.mode === 'store' && last !== balance()) render(el('receipt').textContent)
  }
  function render(message) {
    el('wallet').textContent = '$' + run.cash
    el('receipt').textContent = message
    last = balance()
    selection = catalog(g, run).map((item, i) => {
      const b = document.createElement('button')
      b.innerHTML =
        '<kbd>' +
        (i + 1) +
        '</kbd><i>' +
        item.icon +
        '</i><span>' +
        item.title +
        '<small>' +
        item.detail +
        '</small></span><b>' +
        (item.locked || '$' + item.price) +
        '</b>'
      b.disabled = !!item.locked || item.price > run.cash
      b.onclick = () => {
        if (g.mode !== 'store' || b.disabled) return
        if (run.team) return run.team.buy(i)
        run.cash -= item.price
        item.apply()
        receipt(item.title)
      }
      return b
    })
    el('items').replaceChildren(...selection)
  }
  el('leave').onclick = resume
  function open() {
    if (g.mode !== 'playing' || !g.hp || run.rescue.target || !run.near) return
    play('select')
    mode('store')
    render(run.team ? 'Live · Stay alert' : 'Game paused')
  }
  el('interact').onclick = open
  function key(k) {
    if (['KeyE', 'KeyP'].includes(k)) resume()
    if (/^(Digit|Numpad)[1-9]$/.test(k)) selection[+k.at(-1) - 1]?.click()
  }
  return { open, key, receipt, refresh }
}
