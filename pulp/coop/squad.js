import * as T from 'three'
import { play, playShot, playArrival } from '../../src/audio.js'
import { el, names, survivors } from '../survival/book.js'
import { station } from '../survival/lot.js'
import { catalog } from '../survival/store.js'
import { pushBack, shove } from '../movement.js'
import { rescues } from './aid.js'
import { badge } from './microphone.js'
import { move, pose, vector, world, xyz } from './world.js'

// The host runs a single director, resolves claims and owns all balances,
// health and inventory grants. Each device controls its own movement,
// camera, ammo use and contact tests on the exact pose it rendered.
export function squad(options) {
  const { room, g, run, player, actors, actions, models, nav, hud, mode, hurt } = options
  const { host, send } = room
  const members = room.roster.map(({ id, choice }) => {
    const local = room.id === id
    const body = local ? player : new T.Vector3()
    body.set([0, -2.75, .64][id], 0, [6.9, 3.55, 3.55][id])
    nav.constrain(body)
    const { maxHp, quick } = survivors[choice]
    const hero = local ? g : { hp:maxHp, kills:0, criticals:0, slot:g.slot, yaw:0, pitch:g.pitch,
      height:0, lift:0, sprint:0, duck:0, shove:0, mode:'playing',
      stock:[...g.stock], reserve:[...g.reserve] }
    const bag = local ? run : { maxHp, cash:0, quick, armor:false, magnet:false,
      barrier:0, power:0, owned:[...run.owned] }
    return { id, name:'P'+(id+1)+' '+names[choice], choice, body, hero, bag, flash:0,
      dead:false, down:0, progress:0, help:null, shield:0, spent:[0,0,0,0,0] }
  })
  const seat = id => members.find(p => p.id === id)
  const me = seat(room.id)
  g.yaw = Math.atan2(player.x, player.z + 2)
  const others = members.filter(p => p !== me)
  const team = { host, members, me, others, audio:room.audio, tick, publish, receive, display, attack, hit, impact,
    // One reliable event per contact, independent of the replaceable movement snapshots.
    sendArrival: (cue,at) => send({ type:'arrival', cue, at:xyz(at) }),
    target, harm, collect, tell, announce, buy, needs, spent, blast, remove, end,
    dispose:models.hide, push: () => { if (!host) send({ type:'push', pose:pose(me) }) } }
  const aid = rescues({ ...options, team })
  team.help = aid.help
  const map = world(options)
  run.hideAI()
  models.assign(others)
  el('team-name').previousElementSibling.textContent = 'P' + (me.id+1) + ' · You'
  el('team-name').append(badge(room.audio, me.id))
  let elapsed = 0, pending = false, lastUpdate = performance.now()
  function remove(id) {
    const p = seat(id)
    if (!p || p === me) return
    members.splice(members.indexOf(p),1)
    others.splice(others.indexOf(p),1)
    models.assign(others)
    run.notify(p.name + ' left')
  }
  function end() {
    if (host) send({ type:'end', frame:snapshot() })
    run.loss = 'Squad down'
    mode('lost')
  }
  function target(a) {
    let best = Infinity, chosen
    for (const p of members) {
      if (!p.hero.hp) continue
      if (a.swing && a.victim === p.body) return p
      const score = p.body.distanceToSquared(a.body) * (a.victim === p.body ? .88 : 1)
      if (score < best) { best = score; chosen = p }
    }
    return chosen
  }
  function harm(body, damage = 20) {
    const p = members.find(p => p.body === body)
    if (!p || p.shield || !p.hero.hp || p.bag.barrier) return
    if (p === me) hurt(damage)
    else p.hero.hp = Math.max(0, p.hero.hp - damage)
    p.shield = .44
  }
  function tell(p, message) {
    if (p === me) run.notify(message)
    else send({ type:'notice', message }, p.id)
  }
  function announce(message) {
    for (const p of members) tell(p,message)
  }
  function collect(p, value) {
    for (const member of members) if (!member.dead) member.bag.cash += value
    run.collected += value
    announce(p.name + ' picked up  /  +$' + value + ' each')
    play('coin')
  }
  function needs(i) { return members.some(p => !p.dead && !p.bag.owned[i]) }
  function buy(index) {
    if (host) purchase(me,index)
    else if (!pending) {
      pending = true
      send({ type:'buy', index, pose:pose(me) })
    }
  }
  function purchase(p, i) {
    const { hero, bag } = p
    const item = Number.isInteger(i) && catalog(hero,bag)[i]
    if (!run.wave || !item || item.locked || bag.cash < item.price || !hero.hp ||
        members.some(other => other.down) || station.distanceTo(p.body) >= 3.18) {
      if (p !== me) send({ type:'declined' }, p.id)
      return
    }
    bag.cash -= item.price
    item.apply()
    if (p === me) run.counter.receipt(item.title)
    else send({ type:'receipt', state:status(p), title:item.title }, p.id)
  }
  // Report spend only on release or reload completion. Cumulative grants
  // make an older frame harmless while the client's spend is in flight.
  function spent(i, n) {
    if (host) return
    me.spent[i] += n
    send({ type:'spent', i, n })
  }
  function status(p) {
    const { hero, bag } = p
    return {
      id:p.id, pose:pose(p), footfalls:hero.footfalls, hp:hero.hp, kills:hero.kills, criticals:hero.criticals,
      cash:bag.cash, owned:bag.owned, quick:bag.quick, armor:bag.armor, magnet:bag.magnet,
      maxHp:bag.maxHp, power:bag.power, barrier:bag.barrier, down:p.down, dead:p.dead,
      help:p.help, helper:p.helper, progress:p.progress,
      grants:[0,1,2,4].map(i => p.spent[i] + (i === 4 ? hero.stock[4] : hero.reserve[i])),
    }
  }
  function readStatus(s) {
    const p = seat(s.id)
    if (!p) return
    const { hero, bag } = p
    const was = hero.hp, kills = hero.kills
    for (const key of ['cash','owned','quick','armor','magnet','maxHp','power','barrier']) bag[key] = s[key]
    for (const key of ['down','dead','helper','progress']) p[key] = s[key]
    for (const key of ['hp','kills','criticals']) hero[key] = s[key]
    if (p !== me) {
      p.help = s.help
      move(p,s.pose,s.footfalls)
      return
    }
    if (was > s.hp) {
      run.unhurt = false
      g.damage = 1
      play('ouch')
      if (s.hp) options.voice.hurt()
    }
    for (let i = kills; i < hero.kills; i++) run.credit()
    for (let i=0; i<3; i++) hero.reserve[i] = s.grants[i] - me.spent[i]
    // A throw still winding up has reserved a charge locally.
    if (!g.toss) hero.stock[4] = s.grants[3] - me.spent[4]
    if (!hero.hp) {
      me.body.fromArray(s.pose[0])
      if (!s.pose[8]) hero.traversal = null
    }
  }
  function snapshot() {
    return { ...map.frame(), players:members.map(status), elapsed:g.elapsed, exchange:run.dialogue.cue }
  }
  function apply(data) {
    lastUpdate = performance.now()
    g.elapsed = data.elapsed
    map.read(data)
    for (const s of data.players) readStatus(s)
    aid.sync()
    run.dialogue.receive(data.exchange)
    hud()
  }
  function publish(dt) {
    run.counter.refresh()
    elapsed += dt
    if (elapsed < 1/24) return
    elapsed %= 1/24
    send(host ? snapshot() : { type:'move', pose:pose(me), footfalls:g.footfalls }, undefined, true)
  }
  function tick(dt) {
    if (host) {
      for (const p of others) if (p.hero.shove) pushBack(p.hero,dt,nav)
      aid.update(dt)
      aid.sync()
    } else map.animate(dt)
    team.watching = me.dead && others.find(p => p.hero.hp)
    for (const p of others) {
      p.flash = Math.max(0, p.flash - dt)
      p.draw(dt, team.watching === p)
    }
  }
  function display() {
    const waiting = el('waiting')
    const text = !host && performance.now() - lastUpdate > 2500 ? 'Waiting for the host…'
      : team.watching ? 'Watching ' + team.watching.name : ''
    waiting.hidden = !text
    if (waiting.textContent !== text) waiting.textContent = text
    const rows = others.map(p => {
      const health = p.dead ? 'Dead' : p.down ? 'Down · '+Math.ceil(p.down)+'s' : p.hero.hp+' HP'
      return [p.name,health,p.hero.kills+' kills','$'+p.bag.cash,p.bag.quick && 'Quick hands',
        p.bag.armor && 'Armor',p.bag.magnet && 'Magnet'].filter(Boolean).join('  /  ')
    }).join('\n') || 'No teammates connected'
    const partner = el('partner')
    if (partner.textContent !== rows) {
      partner.replaceChildren()
      rows.split('\n').forEach((row, i) => {
        if (i) partner.append('\n')
        if (others[i]) partner.append(badge(room.audio, others[i].id))
        partner.append(row)
      })
    }
  }
  function attack(slot) {
    // Carry the sound origin on the event. The last movement snapshot
    // might still be on the other side of a balcony or below a jump.
    const at = xyz(me.body)
    at[1] += 1.35+g.height-.51*g.duck
    send({ type:'attack', id:me.id, slot, at })
  }
  function blast(point) {
    send({ type:'blast', id:me.id, at:xyz(point) })
  }
  function contact(hit, dir) {
    return { actor:hit.a.id, life:hit.a.life, point:xyz(hit.point), dir:xyz(dir),
      head:!!hit.head, side:hit.side }
  }
  function hit(hit, amount, dir) {
    send({ type:'hit', ...contact(hit,dir), amount, slot:g.slot })
    g.mark = .17
  }
  function impact(hit, dir, p) {
    if (!hit.a.hp && hit.head && p !== me) p.hero.criticals++
    send({ type:'impact', ...contact(hit,dir), hp:hit.a.hp, id:p.id })
  }
  function resolve(p, data) {
    const a = actors[data.actor]
    if (!a?.hp || a.life !== data.life || !vector(data.point) || !vector(data.dir)) return
    const point = new T.Vector3().fromArray(data.point)
    const dir = new T.Vector3().fromArray(data.dir).normalize()
    const hit = { a, point, head:!!data.head, side:Math.sign(data.side) || 1, slot:data.slot }
    if (host) {
      if (run.phase !== 'horde' || !p.bag.owned[data.slot] || !Number.isInteger(data.amount) ||
          data.amount < 1 || point.distanceToSquared(a.body) > 10) return
      const limit = hit.head || data.slot === 3 ? a.hp : [1,5,1,2,6][data.slot]
      actions.damage(hit, Math.min(data.amount, limit), dir, p)
      hud()
    } else {
      a.hp = data.hp
      actions.feedback(hit,dir,p === me,true)
      if (p === me) options.voice.shot({ hit:true, kill:!a.hp, critical:!a.hp && hit.head })
    }
  }
  function receive(id, data) {
    if (g.mode === 'lost') return
    const { type, i, n } = data
    const p = seat(host ? id : data.id)
    if (type === 'attack' || type === 'blast') {
      if (!p || p === me) return
      if (type === 'attack') {
        if (![0,1,2,3,4].includes(data.slot) || (host && !p.bag.owned[data.slot])) return
        p.hero.slot = data.slot
        p.flash = .11
        if (data.slot < 3) {
          if (vector(data.at)) playShot(data.slot, new T.Vector3().fromArray(data.at), 0)
          else playShot(data.slot, p.body, 1.35+p.hero.height-.51*p.hero.duck)
        }
        else play(data.slot === 3 ? 'slice' : 'cast', T.MathUtils.clamp((p.body.x-player.x)*.2,-.7,.7))
      } else if (vector(data.at)) actions.remoteBlast(data.at)
      else return
      if (host) send({ type, id:p.id, slot:data.slot, at:data.at })
      return
    }
    if (host) {
      if (!p || p === me) return
      if (data.pose && p.hero.hp) move(p,data.pose,data.footfalls)
      if (type === 'buy') purchase(p,data.index)
      if (type === 'hit' && (p.hero.hp || data.slot === 4)) resolve(p,data)
      if (type === 'push' && p.hero.hp) shove(p.hero,p.body,actors,nav,play)
      if (type === 'help') p.help = seat(data.id)?.down && p.hero.hp ? data.id : null
      if (type === 'spent' && [0,1,2,4].includes(i) && Number.isInteger(n) && n > 0) {
        const pool = i === 4 ? p.hero.stock : p.hero.reserve
        if (pool[i] >= n) {
          pool[i] -= n
          p.spent[i] += n
        }
      }
    } else if (type === 'world') apply(data)
    else if (type === 'arrival' && vector(data.at)) playArrival(data.cue,new T.Vector3().fromArray(data.at))
    else if (type === 'impact') resolve(p,data)
    else if (type === 'end') { apply(data.frame); end() }
    else if (type === 'receipt') {
      pending = false
      readStatus(data.state)
      run.counter.receipt(data.title)
    } else if (type === 'declined') {
      pending = false
      el('receipt').textContent = 'No longer available'
    } else if (type === 'notice') {
      run.notify(data.message)
      play('coin')
    }
  }
  return team
}
