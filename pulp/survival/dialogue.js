// A T number is one recording per survivor. Index each pair by the role
// that speaks first, regardless of which survivor the listener controls.
export const exchanges = {
  praise: [['T1','T2'], ['T3','T4']],
  swarm:  [['T5','T6'], ['T7','T8']],
  down:   [['T9','T10'], ['T11','T12']],
  saved:  [['T13','T14'], ['T15','T16']],
  break:  [['T18','T20'], ['T17','T19']],
}

// Max uses Nick's recordings with Zack. Only use takes where neither
// speaker calls him Nick. Two characters sharing a voice skip the exchange.
const voiceRole = p => p.choice === 2 ? 0 : p.choice
const forMax = new Set(['T1','T2','T6','T9','T13','T14','T16','T17','T19','T20'])
function takes(kind, a, b) {
  if (!Object.hasOwn(exchanges,kind) || voiceRole(a) === voiceRole(b)) return []
  const pool = exchanges[kind][voiceRole(a)] ?? []
  return a.choice === 2 || b.choice === 2 ? pool.filter(id => forMax.has(id)) : pool
}

export function dialogue({ g, run, player, actors, nav, voice, names }) {
  const counts = {}
  let opener = 1
  let solo, previous, sequence, cue, expires, nextChat, nextHelp, intermission, longShot
  const members = () => run.team?.members ?? solo
  const alive = p => p.hero.hp > 0 && !p.dead
  function reset() {
    solo = [
      { id:0, choice:run.role, hero:g, body:player },
      { id:1, choice:run.partner, hero:run.ally, body:run.ally.body, get dead() { return this.hero.dead } },
    ]
    previous = new WeakMap()
    longShot = null
    sequence = nextChat = nextHelp = expires = 0
    cue = null
    intermission = false
  }
  function critical(target, assist) {
    const shooter = run.team ? (assist || run.team.me) : solo[0]
    if (shooter.body.distanceTo(target) >= 9) longShot = shooter
  }
  function partner(p) {
    let best, distance = Infinity
    for (const other of members()) {
      if (voiceRole(other) === voiceRole(p) || !alive(other)) continue
      const d = p.body.distanceToSquared(other.body)
      if (d < distance) { best = other; distance = d }
    }
    return best
  }
  function speaker(p) {
    const name = names[p.choice]
    if (p.hero === g) return { name }
    const side = (p.body.x - player.x) * Math.cos(g.yaw) - (p.body.z - player.z) * Math.sin(g.yaw)
    // Calls for help still have to carry across the motel.
    return { name, spatial:{
      pan:Math.max(-.8, Math.min(.8, side / 3)),
      gain:Math.max(.6, .92 - player.distanceTo(p.body) * .025),
    } }
  }
  function play({ kind, id, first, second }) {
    const a = members().find(p => p.id === first)
    const b = members().find(p => p.id === second)
    if (!a || !b || !takes(kind,a,b).includes(id)) return
    const valid = () => g.mode === 'playing' && members().includes(a) && members().includes(b) &&
      !a.dead && alive(b) && (kind === 'down' ? !a.hero.hp : alive(a)) &&
      (kind !== 'break' || run.phase === 'break')
    voice.exchange(id, turn => speaker(turn ? b : a), valid, kind === 'down' || kind === 'swarm')
  }
  // Repeat the short cue on ordered world frames for one second. A skipped
  // packet, a muted host or a third listener cannot change the chosen pair.
  function receive(packet) {
    if (!packet || !Number.isInteger(packet.seq) || packet.seq <= sequence) return
    sequence = packet.seq
    play(packet)
  }
  function start(kind, a, b) {
    const pool = takes(kind,a,b)
    if (!pool.length) return
    const key = kind + a.choice
    const index = counts[key] ?? 0
    counts[key] = index + 1
    cue = { seq:++sequence, kind, id:pool[index % pool.length], first:a.id, second:b.id }
    expires = g.clock + 1
    nextChat = g.clock + 22
    if (kind !== 'praise' && kind !== 'break') nextHelp = g.clock + 14
    play(cue)
  }
  function surrounded(p) {
    let count = 0
    for (const a of actors) {
      if (!a.hp || a.delay > 0 || a.body.distanceToSquared(p.body) > 2.8 ** 2) continue
      if (nav.clear(p.body,a.body,1) && ++count === 3) return true
    }
    return false
  }
  function direct() {
    let down, saved, rescuer, swarm
    let impressive = longShot
    longShot = null
    const group = members()
    for (const p of group) {
      let last = previous.get(p)
      if (!last) {
        last = { up:true, kills:0, at:-Infinity, crowded:false }
        previous.set(p,last)
      }
      const up = alive(p)
      const crowded = up && run.phase === 'horde' && surrounded(p)
      const kills = p.hero.kills
      if (!up && last.up && !p.dead) down ??= p
      if (up && !last.up) {
        saved = p
        rescuer = run.team ? group.find(other => other.id === last.helper) : partner(p)
      }
      if (crowded && !last.crowded) swarm ??= p
      if (kills > last.kills) {
        if (up && (kills - last.kills >= 2 || g.clock - last.at <= 4)) impressive ??= p
        last.at = g.clock
      }
      if (!up || run.phase !== 'horde') last.at = -Infinity
      last.up = up
      last.helper = p.helper
      last.crowded = crowded
      last.kills = kills
    }
    const resting = run.phase === 'break'
    const waveClear = resting && !intermission
    intermission = resting
    if (down) {
      const other = partner(down)
      if (other) start('down',down,other)
      return
    }
    if (group.some(p => !p.dead && !p.hero.hp)) return
    if (saved) {
      if (rescuer && alive(rescuer) && rescuer.choice !== saved.choice) start('saved',saved,rescuer)
      return
    }
    if (swarm && g.clock >= nextHelp) {
      const other = partner(swarm)
      if (other) start('swarm',swarm,other)
      return
    }
    if (g.clock < nextChat) return
    if (impressive && alive(impressive) && group.includes(impressive)) {
      const witness = partner(impressive)
      if (witness && witness.body.distanceTo(impressive.body) <= 12 &&
          nav.clear(witness.body,impressive.body,1.2)) start('praise',witness,impressive)
    } else if (waveClear) {
      const first = group.find(p => voiceRole(p) === opener && alive(p))
      const other = first && partner(first)
      if (other) {
        start('break',first,other)
        opener = 1 - opener
      }
    }
  }
  function tick(dt) {
    if (!run.team || run.team.host) direct()
    voice.advance(dt)
  }
  return { reset, tick, critical, receive, get cue() { return g.clock < expires ? cue : undefined } }
}
