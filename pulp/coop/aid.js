import { windowSeconds, reviveSeconds, reach } from '../survival/rescue.js'
import { advance } from '../traversal.js'

// Every downed member has an independent deadline. Pin a hold to one seat
// so the progress cannot jump to another teammate halfway through a rescue.
export function rescues({ team, g, run, nav, actions, hud, mode, room }) {
  const { members, me } = team
  const aid = run.rescue
  const near = (a,b) => a.body.distanceTo(b.body) <= reach && nav.clear(a.body, b.body, .72)
  const byId = id => members.find(p => p.id === id)
  function help(holding) {
    me.help = holding ? aid.seat : null
    if (!room.host) room.send({ type:'help', id:me.help })
  }
  function sync() {
    const down = members.filter(p => p.down > 0)
    // Prefer an accessible teammate over one behind a wall or on a stair.
    const distance = p => me.body.distanceTo(p.body) + (near(me,p) ? 0 : reach)
    const target = me.dead ? null : !g.hp ? me : down.find(p => p.id === me.help && near(me,p)) ??
      down.sort((a,b) => distance(a) - distance(b))[0]
    if (!target) {
      if (aid.target) {
        aid.release()
        aid.reset()
        hud()
      }
      return
    }
    const mine = me === target
    const rescuer = byId(target.helper)
    if (aid.seat !== target.id || !near(me,target)) aid.release()
    if (mine && aid.target !== 'player') {
      actions.interrupt()
      g.height = g.lift = g.shove = g.thrust = g.focus = g.sprint = g.duck = 0
      g.zoom = 1
      g.crouched = false
    }
    if (g.mode === 'store') mode('playing')
    aid.target = document.body.dataset.rescue = mine ? 'player' : 'ally'
    aid.seat = target.id
    aid.near = mine ? !!rescuer : near(me,target)
    aid.name = mine ? rescuer?.name : target.name
    aid.left = target.down
    aid.progress = target.progress
  }
  function update(dt) {
    for (const p of members) {
      p.shield = Math.max(0, p.shield - dt)
      if (!p.hero.hp && !p.down && !p.dead) {
        p.down = windowSeconds
        p.help = null
      }
    }
    if (!members.some(p => p.hero.hp)) return team.end()
    for (const p of members) {
      if (!p.down) continue
      if (p !== me && p.hero.traversal) advance(p.hero,p.body,dt)
      const helper = members.find(other => other.help === p.id && other.hero.hp && near(other,p))
      if (!helper || helper.id !== p.helper) p.progress = 0
      p.helper = helper?.id
      if (helper && reviveSeconds - p.progress <= Math.min(dt,p.down) + 1e-8) {
        p.hero.hp = 60
        p.shield = 2
        p.down = p.progress = 0
        helper.help = p.helper = null
        team.announce(helper.name + ' saved ' + p.name)
        hud()
      } else {
        if (helper) p.progress += dt
        p.down -= dt
        if (p.down <= 1e-8) {
          p.dead = true
          p.down = p.progress = 0
          team.announce(p.name + ' died')
        }
      }
    }
  }
  return { help, sync, update }
}
