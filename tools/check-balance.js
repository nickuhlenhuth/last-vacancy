import * as T from 'three'
import { courtCast } from '../pulp/court-infected.js'
import { combat } from '../pulp/loadout/combat.js'

// Measure hits against the game's posed meshes without movement or frame timing.
export async function check() {
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(59, 16/9, .035, 125)
  cam.position.set(0, 1.51, 0)
  const cast = await courtCast(scene)
  const actors = cast.slice(2, 6)
  const g = { mode: 'playing', h: 720, w: 1280, aim: { x: 640, y: 360 }, clock: 0, yaw: 0 }
  const noop = () => {}
  let cover, reaction
  const actions = combat({
    scene, cam, g, actors, camera: noop, nav: { cover: () => cover },
    physics: { start: noop }, spray: { add: noop }, hud: noop,
    voice: { shot: value => reaction = value }, grenade: new T.Group(),
  })
  function stage(slot, distance, { yaw = 0, hp = 9, head = false, wall = Infinity, others = [], wave = 1 } = {}) {
    cover = wall
    reaction = null
    actions.reset()
    Object.assign(g, { cool: 0, reload: 0, finish: 0, focus: 0, kills: 0, criticals: 0, shots: 0, effects: [], words: [] })
    actors.forEach((a, i) => {
      a.reset(wave)
      if (i > others.length) {
        a.hp = 0
        return
      }
      const [x, d] = i ? others[i - 1] : [0, distance]
      a.body.set(x, 0, -d)
      a.root.rotation.y = i ? 0 : yaw
      a.hp = hp ?? a.maxHp
      a.tick(0, cam.position, false)
    })
    const joints = actors[0].joints
    const point = head
      ? joints.faceFrame.child.localToWorld(new T.Vector3(0, .145, .035))
      : joints.chest.child.getWorldPosition(new T.Vector3())
    cam.lookAt(point)
    actions.equip(slot)
  }
  function shot(slot, distance, options) {
    stage(slot, distance, options)
    actions.shoot()
    return (options?.hp ?? 9) - actors[0].hp
  }
  const shotgun = [2, 4.5, 6.5, 9, 12].map(d => shot(1, d))
  const farHead = shot(1, 9, { head: true })
  const headshots = g.criticals
  shot(1, 5, { others: [[.74, 5]] })
  const group = { hp: actors.map(a => a.hp).slice(0, 2), hits: g.hits, shots: g.shots }
  const pistol = [shot(0, 12), shot(0, 12, { head: true })]
  const rifle = [shot(2, 12), shot(2, 12, { head: true })]
  stage(2, 12)
  for (let i = 0; i < 6; i++) {
    actions.shoot()
    actions.tick(g.cool)
    g.cool = 0
  }
  const wide = actions.reticleSpread().radius
  g.focus = 1
  const aimed = actions.reticleSpread().radius
  actions.tick(.7)
  const settled = actions.reticleSpread().radius
  const knife = [0, 90, 110, 130, 180, 230, 270].map(angle =>
    shot(3, 1.3, { yaw: angle * Math.PI / 180 }))
  shot(3, 1.3, { yaw: Math.PI })
  const backstab = [g.words.at(-1)?.text, g.kills, g.criticals, g.shots, reaction?.kill]
  shot(3, 1.3)
  const slash = [g.words.at(-1)?.text, reaction?.kill]
  const blocked = [0, 1, 2, 3].map(slot => shot(slot, 1.3, { wall: .4, yaw: Math.PI }))
  stage(4, 4, { others: [[2.2, 4], [3.1, 4], [4, 4]] })
  actions.shoot()
  for (let i = 0; i < 120 && !g.blast; i++) actions.tick(1/60)
  const grenade = actors.map(a => 9 - a.hp)

  const strikes = [], strong = []
  for (const a of cast) {
    a.reset()
    a.body.set(0, 0, -1)
    a.root.rotation.y = 0
    a.swing = .8
    a.tick(.02, new T.Vector3(), true, { clear: () => true }, noop, damage => strikes.push(damage))
  }
  for (const target of cast.slice(0, 2)) {
    actors[0] = target
    for (const wave of [1, 5]) for (const slot of [0, 1, 2]) {
      stage(slot, slot === 1 ? 2 : 8, { head: true, hp: null, wave })
      g.hp = 100
      g.run = { power: wave === 5 ? 15 : 0, kill: noop }
      const health = [target.hp]
      for (let i = 0; i < 3; i++) {
        actions.shoot()
        health.push(target.hp)
        actions.tick(1)
        g.cool = 0
      }
      strong.push({ model: target.skin.name, wave, slot, health, kills: g.kills, criticals: g.criticals })
      g.run = null
    }
  }
  return { shotgun, farHead, headshots, group, pistol, rifle, wide, aimed, settled, knife, backstab, slash, blocked, grenade, strikes, strong }
}
