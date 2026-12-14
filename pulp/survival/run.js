import { play, playArrival } from '../../src/audio.js'
import { badges, record, save, el, names, survivors, pad } from './book.js'
import { lot, station } from './lot.js'
import { waves, waveSize } from './waves.js'
import { arrivals } from './arrivals.js'
import { store } from './store.js'
import { rescue } from './rescue.js'
import { partner } from './partner.js'
import { survivorBody } from './avatar.js'
import { dialogue } from './dialogue.js'

function label(id, value) {
  const node = el(id)
  if (node.textContent !== String(value)) node.textContent = value
}
export async function survival(options) {
  const { g, player, scene, actors, survivor, nav, actions, hud } = options
  const run = (g.run = { role: 0, choice: 0 })
  const avatars = await Promise.all(survivors.map(variant =>
    survivorBody(survivor.print, scene, player, variant)))
  const rigs = avatars.map(avatar => avatar.model)
  const ally = await partner(scene, survivor.print, player, actors, nav, actions, rigs)
  const pickups = await lot({ ...options, run, ally, notify })
  const aid = run.rescue = rescue({ ...options, run, ally, notify })
  run.arrivals = arrivals({ ...options, run, ally, sound:playArrival })
  const director = waves({ ...options, run, ally })
  run.dialogue = dialogue({ ...options, run, names })
  const counter = store({ ...options, run })
  const recent = [],
    awards = []
  const timers = {}
  function flash(id, time) {
    timers[id] = time
    el(id).hidden = false
  }
  function notify(message, duration = 1.35) {
    label('pickup', message)
    flash('pickup', duration)
  }
  function earn(key) {
    if (!record.earned.includes(key)) {
      record.earned.push(key)
      save()
    }
    if (key !== 'triple' && run.badges.has(key)) return
    run.badges.add(key)
    awards.push(key)
  }
  function kill(a, assist, head) {
    a.died = g.clock
    run.left--
    pickups.drop(a)
    if (head) run.dialogue.critical(a.body, assist)
    if (assist) (run.team ? assist.hero : ally.state).kills++
    else credit()
  }
  function credit() {
    recent.push(g.clock)
    while (recent[0] < g.clock - 4) recent.shift()
    if (recent.length >= 3) {
      earn('triple')
      recent.length = 0
    }
    if (g.criticals === 5) earn('marksman')
  }
  function choose(role) {
    if (!avatars[role]) return
    if (run.avatar !== avatars[role]) run.avatar?.hide()
    run.choice = run.role = role
    run.avatar = avatars[role]
    options.voice.select(names[role])
    // The main arm, support hand and throwing hand share this print setting.
    survivor.print.uniforms.zackSleeves.value = role === 1
    survivor.print.uniforms.maxSleeves.value = role === 2
    const { maxHp, pace, quick, partner } = survivors[role]
    Object.assign(run, { maxHp, pace, quick, partner })
    g.hp = maxHp
    ally.reset(partner)
    run.dialogue.reset()
    for (const [i, name] of names.entries()) {
      const id = name.toLowerCase()
      document.body.classList.toggle(id, i === role)
      el(id+'-card').ariaPressed = String(i === role)
    }
    label('team-name', names[role])
    el('team-name').previousElementSibling.textContent = 'Survivor 0' + (role + 1) + ' · You'
    hud()
  }
  function reset() {
    run.team?.dispose()
    run.team = null
    aid.reset()
    run.loss = ''
    director.reset()
    pickups.reset()
    Object.assign(run, {
      wave: 0,
      phase: 'countdown',
      left: waveSize(1),
      total: waveSize(1),
      wait: 5,
      cash: 0,
      collected: 0,
      armor: false,
      magnet: false,
      power: 0,
      barrier: 0,
      badges: new Set(),
      owned: [true, false, false, true, false],
      near: false,
    })
    g.slot = 0
    g.stock[4] = 0
    g.pitch = -0.059
    player.set(0, 0, 6.9)
    recent.length = awards.length = 0
    for (const id of ['pow', 'pickup', 'banner']) {
      timers[id] = 0
      el(id).hidden = true
    }
    choose(run.choice)
    display()
  }
  function begin() {
    run.wait = 0
    if (!run.team) ally.provision()
    director.begin()
    pickups.restock()
    waveBanner()
  }
  function waveBanner() {
    label('banner', 'Wave ' + pad(run.wave))
    flash('banner', 1.48)
    hud()
  }
  function clear() {
    run.phase = 'break'
    run.wait = 15
    record.best = Math.max(record.best, run.wave)
    save()
    if (run.unhurt) earn('spotless')
    if (run.wave === 5) earn('night')
    label('banner', 'Wave clear!')
    flash('banner', 1.74)
    play('win')
  }
  function display() {
    const seconds = Math.max(1, Math.ceil(run.wait - 1e-8))
    label('wave-number', pad(run.wave || 1))
    label('next-wave', run.phase === 'countdown' ? 'In ' + seconds + 's' :
      run.phase === 'break' ? 'Next in ' + seconds + 's' : '')
    label('cash', '$' + run.cash)
    label('kills', run.total - run.left)
    label('kill-total', run.total)
    if (run.team) run.team.display()
    else label(
      'partner',
      names[run.partner] +
        ' · AI   /   ' +
        (ally.state.dead ? 'Dead' : !ally.state.hp ? 'Down · '+Math.ceil(aid.left)+'s' :
          (aid.target === 'player' ? (aid.near ? 'Reviving you' : 'On the way') : ally.state.hp+' HP')) +
        '   /   ' +
        ally.state.kills +
        ' kills   /   $' +
        ally.state.cash +
        (ally.state.quick ? '   /   Quick hands' : '') +
        (ally.state.armor ? ' + Armor' : ''),
    )
    aid.display()
    el('interact').hidden = !run.near || !!aid.target || !g.hp
    const boost = el('boost')
    const active = run.power > 0 || run.barrier > 0
    if (boost.hidden === active) boost.hidden = !active
    boost.classList.toggle('shield', run.barrier > 0)
    if (!boost.hidden) label('boost', [
      run.power && '2× damage  ' + Math.ceil(run.power) + 's',
      run.barrier && 'Shield  ' + Math.ceil(run.barrier) + 's',
    ].filter(Boolean).join('   ·   '))
    if (document.body.dataset.phase !== run.phase) document.body.dataset.phase = run.phase
  }
  function tick(dt) {
    const authority = !run.team || run.team.host
    if (authority && run.phase === 'horde') director.tick(dt)
    if (run.team) run.team.tick(dt)
    else {
      aid.tick(dt)
      if (g.mode !== 'playing') return
      ally.tick(dt, run.phase, g.yaw, run.wait > 3 ? pickups.drops : null, aid)
    }
    if (g.mode === 'lost') return
    if (run.phase === 'break' && run.wave === 1 && run.wait > 13 && run.wait - dt <= 13) {
      notify('★  Search both floors for starred rooms', 3.25)
    }
    if (authority) {
      if (!run.left && run.phase === 'horde') clear()
      else if (run.phase === 'countdown' || run.phase === 'break') {
        run.wait -= dt
        if (run.wait <= 1e-8) begin()
      }
    }
    pickups.loot(dt)
    run.arrivals.update(dt, authority)
    run.team?.publish(dt)
    run.near = run.wave > 0 && station.distanceTo(player) < 3.18
    for (const id in timers) if (timers[id] > 0 && (timers[id] -= dt) <= 0) el(id).hidden = true
    if (awards.length && el('pow').hidden) {
      const [title, detail] = badges[awards.shift()]
      el('pow').firstElementChild.textContent = title
      el('pow').lastElementChild.textContent = detail
      flash('pow', 2.3)
      play('coin')
    }
    display()
  }
  Object.assign(run, {
    reset,
    choose,
    kill,
    display,
    tick,
    draw: pickups.draw,
    counter,
    rigs,
    carry: ally.model.attachment,
    hideAI: ally.hide,
    notify, credit, waveBanner, clear,
    ally: ally.state,
    pickups,
  })
  return run
}
