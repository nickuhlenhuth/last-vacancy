import * as T from 'three'
import { deck, openRooms } from '../motel/layout.js'
import { slots, worldProp } from '../loadout/kit.js'
import { ammoPack, addAmmo } from '../loadout/ammo.js'
import { flare } from '../pickups/flare.js'
import { pickupModels, floatItem } from '../pickups/model.js'
import { u } from '../render.js'
import { play } from '../../src/audio.js'
import { names } from './book.js'
import { drawMic } from '../coop/microphone.js'

const V = T.Vector3
const mint = '#74ffdc',
  gold = '#ffcb42',
  ink = '#091220'
export const station = new V(-1.24, 0, 4.3)
export const counterWall = [station.x, station.z, 0.735, 0.44, 0.34, 1.29, 0, 'counter']

export async function lot({ scene, g, run, player, actors, survivor, counter, cam, ally, hud, notify, shield, signs, nav }) {
  counter.position.copy(station)
  counter.rotation.y = counterWall[4]
  scene.add(counter)
  u.shadowPositions.value.push(station.clone(), new V(-1.74, 0, 4.48), new V(-0.74, 0, 4.12))
  const models = await pickupModels(survivor.print, true)
  models.shield = shield
  const accents = { shield: flare(mint), cash: flare(mint), aid: flare('#ff5841'),
    ammo: flare('#57baff'), power: flare(gold), gear: flare(gold,true) }
  function prize(kind) {
    const group = new T.Group()
    const art = models[kind].clone()
    const rays = new T.Sprite(accents[kind])
    rays.scale.set(1.08,.90,1)
    rays.position.z = -.27
    group.add(art,rays)
    if (kind === 'cash') group.scale.setScalar(.74)
    else group.scale.setScalar(1.16)
    return group
  }
  function pose(group, time) {
    group.lookAt(cam.position)
    floatItem(group.children[0], time)
    group.children[1].position.y = group.children[0].position.y
  }
  const drops = [], ammoDrops = []
  // Tuck supplies behind cars, along the walks and at reception.
  const finds = [
    [-8.67, 0.5, 1],
    [-4.66, -12, 2],
    [6.5, 9.85, 4],
    [-6, 9.14, 'aid'],
    [6.57, -9.4, 'power'],
    [0.84, -11.65, 'aid'],
    [-3.7, 5.2, 'ammo'],
    [4.6, 1.25, 'ammo'],
    [-5.68, -5.25, 'ammo'],
    [2.8, -9.2, 'ammo'],
    [4.25, 9.75, 'ammo', deck],
    [-5.2, -10.8, 'ammo', deck],
    ...openRooms.map(r => [r.x + r.side*2.12, r.door, r.kind, r.y, r.number]),
  ].map(([x, z, kind, y = 0, room]) => {
    const group = models[kind] ? prize(kind) : new T.Group()
    const pos = new V(x, y, z)
    group.position.copy(pos)
    if (typeof kind === 'number') {
      const prop = worldProp(survivor.props[kind])
      prop.position.setScalar(0)
      prop.scale.setScalar(kind === 4 ? 0.055 : 0.035)
      prop.rotation.set(0, Math.PI / 2, 0.21)
      prop.visible = true
      group.add(prop)
      const center = new T.Box3().setFromObject(prop).getCenter(new V())
      prop.position.sub(center)
      const token = new T.Sprite(accents.gear)
      token.scale.set(.48,.4,1)
      token.position.y = .36
      group.add(token)
    }
    scene.add(group)
    // A previously unlocked room item becomes a power. Share geometry
    // with the regular drops and keep only the available prize visible.
    const fallback = room && typeof kind === 'number' ? prize('power') : null
    if (fallback) {
      fallback.position.copy(pos)
      scene.add(fallback)
    }
    return { group, pos, kind, room, fallback, sign: signs.get(room) }
  })
  function reset() {
    for (const list of [drops, ammoDrops]) {
      for (const { sprite } of list) scene.remove(sprite)
      list.length = 0
    }
    for (const f of finds) {
      f.taken = f.preview = false
      f.group.visible = !!f.room
      f.sign?.(true)
      if (f.fallback) f.fallback.visible = false
    }
  }
  function restock() {
    for (const f of finds) {
      if (f.room) {
        if (run.wave % 2 === 1) {
          f.group.visible = true
          f.sign(true)
        }
      } else if (typeof f.kind === 'string' || f.kind === 4) {
        f.group.visible = run.wave % 2 === 1 || f.group.visible
      } else f.group.visible = !f.taken && (run.team ? run.team.needs(f.kind) : !run.owned[f.kind])
    }
  }
  function loose(list, kind, a) {
    const sprite = prize(kind)
    if (kind === 'ammo') sprite.scale.setScalar(.72)
    sprite.visible = false
    scene.add(sprite)
    // A fall behind a locked door, outside the gate or on a roof must
    // leave the reward on the playable side of the crossing.
    const landing = a?.entry?.to
    if (landing) sprite.position.copy(landing)
    list.push({ a: landing ? null : a, sprite, base: landing?.y ?? a?.body?.y ?? 0, born: g.clock })
  }
  function drop(a, ammoRoll = Math.random(), cashRoll = Math.random()) {
    if (cashRoll < 1 / 3) {
      if (!run.collected && !drops.length) notify('Walk over cash · $15 each', 3)
      loose(drops, 'cash', a)
    }
    if (ammoRoll < .10) loose(ammoDrops, 'ammo', a)
    if (drops.length > 48) scene.remove(drops.shift().sprite)
    if (ammoDrops.length > 16) scene.remove(ammoDrops.shift().sprite)
  }
  // Guests mirror both lists without rolling for loot a second time.
  function syncLoose(list, kind, positions) {
    while (list.length > positions.length) scene.remove(list.pop().sprite)
    positions.forEach((position, i) => {
      if (!list[i]) loose(list, kind)
      const { sprite } = list[i]
      sprite.visible = !!position
      if (position) sprite.position.fromArray(position)
    })
  }
  function sync(bills, stock, ammo = []) {
    syncLoose(drops, 'cash', bills)
    syncLoose(ammoDrops, 'ammo', ammo)
    finds.forEach((f, i) => {
      f.group.visible = stock[i] === 1
      if (f.fallback) f.fallback.visible = stock[i] === 2
      f.sign?.(!!stock[i])
    })
  }
  function track(d, i, lift, guest) {
    const age = g.clock - d.born, p = d.sprite.position
    if (!guest) {
      if (d.a) {
        d.a.joints.hips.child.getWorldPosition(p)
        d.base = nav.floor(p.x, p.z, p.y)
        if (age > 3.5) d.a = null
      }
      p.y = d.base + lift + .055 * Math.sin(g.clock * 4 + i)
      d.sprite.visible = age > .34
    }
    if (d.sprite.visible) pose(d.sprite, age)
    return !guest && age > .18
  }
  const ground = new V()
  function loot(dt) {
    const team = run.team, guest = team && !team.host
    // A supply break is longer than a shield. Save both timers for combat.
    const players = team?.members ?? [{ hero:g, bag:run, body:player }]
    if (!guest && run.phase === 'horde') {
      for (const { bag } of players) {
        bag.power = Math.max(0, bag.power - dt)
        bag.barrier = Math.max(0, bag.barrier - dt)
      }
    }
    let bills = 0, rounds = 0
    function collectAmmo(pos, small) {
      for (const who of players) {
        const { hero, bag, body } = who
        if (!hero.hp || body.distanceTo(pos) > 1.23 || !nav.clear(body, pos)) continue
        const gain = addAmmo(hero, ammoPack(hero, bag, small))
        if (!gain) continue
        if (team) team.tell(who, '+' + gain + ' ammo')
        else rounds += gain
        hud()
        play('select')
        return true
      }
      return false
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], p = d.sprite.position
      if (!track(d, i, .54, guest)) continue
      const value = 15
      if (team) {
        const who = players.find(({ hero, bag, body }) => hero.hp && Math.abs(body.y-d.base) < 1.25 &&
          Math.hypot(p.x-body.x,p.z-body.z) < (bag.magnet ? 2.64 : 1.32))
        if (who) {
          team.collect(who, value)
          scene.remove(d.sprite)
          drops.splice(i,1)
        }
        continue
      }
      const bot = ally.state
      const mine = g.hp > 0 && Math.abs(player.y-d.base) < 1.25 && Math.hypot(p.x - player.x, p.z - player.z) < (run.magnet ? 2.64 : 1.32)
      const theirs = bot.hp && Math.abs(bot.body.y-d.base) < 1.25 && Math.hypot(p.x - bot.body.x, p.z - bot.body.z) < 1.32
      if (mine || theirs) {
        if (!bot.dead) bot.cash += value
        if (!mine) bot.scooped += value
        run.cash += value
        run.collected += value
        bills += value
        scene.remove(d.sprite)
        drops.splice(i, 1)
        notify((mine ? 'You' : names[run.partner]) + ' picked up  /  +$' + bills + (bot.dead ? '' : ' each'))
        play('coin')
      }
    }
    for (let i = ammoDrops.length - 1; i >= 0; i--) {
      const d = ammoDrops[i]
      if (!track(d, i, 1.12, guest)) continue
      if (!collectAmmo(ground.copy(d.sprite.position).setY(d.base), true)) continue
      scene.remove(d.sprite)
      ammoDrops.splice(i, 1)
    }
    for (const f of finds) {
      const { pos, room, fallback } = f
      let { kind, group } = f
      if (!guest && fallback && group.visible && (team ? !team.needs(kind) : run.owned[kind])) {
        group.visible = false
        fallback.visible = true
      }
      if (fallback?.visible) {
        group = fallback
        kind = 'power'
      }
      if (!group.visible) continue
      if (!guest && !room && kind < 4 && (team ? !team.needs(kind) : run.owned[kind])) {
        group.visible = false
        continue
      }
      group.position.y = pos.y + (room ? .98 : .67) + .08 * Math.sin(g.clock * 3 + pos.x)
      if (models[kind]) pose(group, g.clock + pos.x)
      else if (room) {
        // Let the silhouette turn slightly without ever vanishing edge-on.
        const facing = Math.atan2(cam.position.x-pos.x, cam.position.z-pos.z)
        group.rotation.y = facing + .36*Math.sin(1.7*g.clock)
      } else group.rotation.y += dt * 1.6
      if (guest) continue
      if (kind === 'ammo') {
        if (run.wave && collectAmmo(pos, false)) group.visible = false
        continue
      }
      const who = players.find(({ body, hero, bag }) => hero.hp && body.distanceTo(pos) <= 1.23 &&
        nav.clear(body, pos) && !(kind === 'aid' && hero.hp >= bag.maxHp) &&
        !(kind === 4 && hero.stock[4] >= 4) && !(kind < 4 && bag.owned[kind]))
      if (!who) continue
      if (!run.wave) {
        if (!f.preview && !team) notify('Room supplies unlock at wave 1')
        f.preview = true
        continue
      }
      const { hero, bag } = who
      const tell = team ? message => team.tell(who, message) : notify
      if (kind === 'shield') {
        bag.barrier = 12
        tell('Shield up!  /  12s')
      } else if (kind === 'aid') {
        const gain = Math.min(40, bag.maxHp - hero.hp)
        hero.hp += gain
        tell('First aid  /  +' + gain + ' HP')
      } else if (kind === 'power') {
        bag.power = 15
        tell('Double damage!  /  15s')
      } else {
        if (kind === 4) {
          hero.stock[4]++
        } else f.taken = true
        bag.owned[kind] = true
        tell('Found ' + slots[kind].name + '  /  ' + (kind + 1))
      }
      group.visible = false
      f.sign?.(false)
      play('select')
      hud()
    }
    if (rounds) notify((bills ? '+$' + bills + '  /  ' : '') + '+' + rounds + ' ammo')
  }
  // A broken red wedge points toward the closest off-screen threat.
  function warning(ctx) {
    let closest = 4.3,
      angle
    for (const a of actors) {
      if (!a.hp || a.delay > 0 || Math.abs(a.body.y-player.y) > 1.45) continue
      const dx = a.body.x - player.x,
        dz = a.body.z - player.z
      const range = Math.hypot(dx, dz)
      const side = Math.atan2(
        dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw),
        -dx * Math.sin(g.yaw) - dz * Math.cos(g.yaw),
      )
      if (
        range >= closest ||
        Math.abs(side) < Math.atan((Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) / cam.zoom)
      )
        continue
      closest = range
      angle = side
    }
    if (angle === undefined) return
    ctx.save()
    ctx.translate(g.w * 0.5, g.h * 0.5)
    ctx.rotate(angle)
    ctx.translate(0, -Math.min(g.w, g.h) * 0.18)
    ctx.scale(g.h / 800, g.h / 800)
    ctx.globalAlpha = Math.min(1, 0.4 + (4.3 - closest) * 0.3)
    ctx.beginPath()
    for (const [x, y] of [
      [-33, 9],
      [0, -14],
      [33, 9],
      [12, 4],
      [17, 12],
      [0, 4],
      [-26, 15],
      [-16, 5],
    ])
      ctx.lineTo(x, y)
    ctx.closePath()
    ctx.lineWidth = 5
    ctx.strokeStyle = ink
    ctx.stroke()
    ctx.fillStyle = '#ff4c24'
    ctx.fill()
    ctx.restore()
  }
  const point = new V()
  function draw(ctx) {
    const { w, h } = g
    const unit = T.MathUtils.clamp(h / 740, 0.77, 1.45)
    function tag(p, y, label, color, edge = false, mic) {
      const v = point.copy(p).setY(y).project(cam)
      let x = ((1 + v.x) * w) / 2,
        top = ((1 - v.y) * h) / 2
      const behind = v.z > 1 || v.z < -1
      if (behind || x < 56 || x > w - 56 || top < 0 || top > h) {
        if (!edge) return
        const left = behind ? x > w / 2 : x < w / 2
        label = left ? '◀  ' + label : label + '  ▶'
        x = left ? 75 * unit : w - 75 * unit
        top = h * 0.44
      }
      ctx.save()
      ctx.translate(x, top)
      ctx.scale(unit, unit)
      ctx.rotate(-0.035)
      ctx.font = '17px Type'
      ctx.textAlign = 'center'
      const shift = mic === undefined ? 0 : 10
      const radius = ctx.measureText(label).width / 2 + 9 + shift
      ctx.fillStyle = ink
      ctx.fillRect(-radius, -28, 2 * radius, 23)
      ctx.fillStyle = color
      ctx.fillText(label, -shift, -11)
      if (shift) drawMic(ctx, radius - 23, -25, mic)
      ctx.beginPath()
      ctx.moveTo(-6, -4)
      ctx.lineTo(6, -4)
      ctx.lineTo(0, 2)
      ctx.fill()
      ctx.restore()
    }
    if (run.phase === 'horde') warning(ctx)
    const bot = ally.state
    if (run.team) {
      for (const p of run.team.others) {
        if (p.dead || p.body.distanceTo(player) < .8) continue
        const status = p.down ? 'DOWN · ' + Math.ceil(p.down) + 's' : p.hero.hp + ' HP'
        tag(p.body, p.body.y + (p.down ? 1.3 : 1.94 + p.hero.height - .45*p.hero.duck),
          p.name.toUpperCase() + ' / ' + status, p.down ? '#ff7451' : mint, !!p.down, run.team.audio.enabled(p.id))
      }
    } else if (!bot.dead && bot.body.distanceTo(player) > .8 && !run.rescue.near) {
      const status = bot.hp ? 'AI' : 'DOWN · ' + Math.ceil(run.rescue.left) + 's'
      tag(bot.body, bot.body.y + (bot.hp ? 1.94 : 1.3),
        names[run.partner].toUpperCase() + '  /  ' + status,
        bot.hp ? mint : '#ff7451', !bot.hp)
    }
    if (!run.rescue.target && (run.phase === 'break' || run.near))
      tag(station, 1.45, 'SHOP', gold, true)
    if (!run.rescue.target && run.phase === 'horde' && run.left <= 2)
      for (const a of actors) if (a.hp) tag(a.body, a.body.y + 2 * a.root.scale.y, '!', '#ff6342', true)
  }
  return { reset, restock, drop, loot, draw, drops, ammoDrops, finds, sync }
}
