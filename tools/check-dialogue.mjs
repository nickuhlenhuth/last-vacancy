import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { dialogue, exchanges } from '../pulp/survival/dialogue.js'
import { readVoice } from './audio-bank.mjs'

const names = ['Nick', 'Zack', 'Max']
const { lines } = await readVoice()
const team = Object.keys(lines).filter(id => lines[id].category === 'team')
const reached = new Set()
const hero = () => ({ hp:100, kills:0 })
function trial(role = 0) {
  const g = { ...hero(), clock:0, mode:'playing', yaw:0 }
  const player = new Vector3()
  const ally = { ...hero(), body:new Vector3(2,0,0) }
  const run = { role, partner:role === 1 ? 0 : 1, phase:'horde', ally }
  const nav = { clear:() => true }
  const actors = [-1,0,1].map(z => ({ hp:1, body:new Vector3(-2,0,z), delay:1 }))
  const calls = []
  const voice = {
    exchange(id, speaker, valid, urgent) {
      assert(valid())
      const first = speaker(0), second = speaker(1)
      assert.notEqual(first.name,second.name)
      assert.equal(Boolean(first.spatial),first.name !== names[role])
      assert.equal(Boolean(second.spatial),second.name !== names[role])
      reached.add(id)
      calls.push({ id, first:first.name, valid, urgent })
    },
    advance() {},
  }
  const director = dialogue({ run, g, names, nav, actors, player, voice })
  director.reset()
  function step(seconds = .05) {
    g.clock += seconds
    director.tick(seconds)
  }
  step()
  return { g, player, ally, nav, actors, run, step, director, calls }
}

for (const role of [0,1]) {
  const { g, ally, nav, run, actors, step, director, calls } = trial(role)
  const ids = () => calls.map(line => line.id)
  const partner = 1 - role
  director.critical(new Vector3(0,0,8.99))
  step()
  assert.equal(calls.length,0)
  director.critical(new Vector3(0,0,9))
  step()
  assert.equal(calls[0].first,names[partner])
  g.kills += 2
  step(2)
  assert.equal(calls.length,1)
  g.kills++
  step(21)
  g.kills++
  step(3.99)
  assert.deepEqual(ids(),exchanges.praise[partner])

  // Delayed enemies, a wall and one floor of separation all block a swarm.
  for (const a of actors) a.delay = 0
  actors[0].body.y = 3
  step()
  actors[0].body.y = 0
  actors[0].delay = 1
  step()
  actors[0].delay = 0
  nav.clear = (_, body) => body !== actors[0].body
  step()
  assert.equal(calls.length,2)
  nav.clear = () => true
  step()
  assert(calls.at(-1).urgent)
  step(15)
  assert.equal(calls.length,3)
  actors[0].delay = 1
  step()
  actors[0].delay = 0
  step()
  assert.deepEqual(ids().slice(-2),exchanges.swarm[role])

  for (let i=0; i<2; i++) {
    g.hp = 0
    step()
    const help = calls.at(-1)
    assert.equal(help.id,exchanges.down[role][i])
    assert(help.urgent)
    g.hp = 60
    step(2)
    assert(!help.valid())
    assert.equal(calls.at(-1).id,exchanges.saved[role][i])
    g.hp = 100
    step()
    assert.equal(ids().length,6 + 2*i)
  }
  // Last survivor is alone. No one answers, even when the wave clears.
  ally.hp = 0
  ally.dead = true
  run.phase = 'break'
  step(25)
  assert.equal(calls.length,8)
  assert(!calls.at(-1).valid())
}

{
  const { run, calls, step } = trial()
  for (let i=0; i<4; i++) {
    run.phase = 'break'
    step(23)
    step(1)
    assert.equal(calls.length,i+1)
    run.phase = 'horde'
    step()
    assert(!calls.at(-1).valid())
  }
  assert.deepEqual(calls.map(call => call.id),['T17','T18','T19','T20'])
}

{
  const { run, g, player, ally, director, step, calls } = trial()
  const me = { id:0, choice:0, hero:g, body:player }
  const other = { id:1, choice:0, hero:ally, body:ally.body }
  run.team = { me, members:[me,other], host:true }
  g.kills += 2
  step()
  assert.equal(calls.length,0)
  other.choice = 1
  g.hp = 0
  step()
  const packet = director.cue
  assert.equal(packet.first,me.id)
  assert.equal(packet.second,other.id)
  step(1.1)
  assert(!director.cue)
  run.team.members.pop()
  assert(!calls[0].valid())
  // A guest ignores duplicates, direction mismatches and invalid IDs.
  run.team.members.push(other)
  run.team.host = false
  director.reset()
  director.receive(packet)
  director.receive(packet)
  director.receive({ ...packet, seq:2, id:'T12' })
  director.receive({ ...packet, seq:3, id:'H1' })
  director.receive({ ...packet, seq:4, second:5 })
  assert.equal(calls.length,2)
}
{
  const { g, ally, run, step, calls, director } = trial(2)
  g.hp = 0
  step()
  assert.equal(calls.at(-1).first,'Max')
  assert.equal(calls.at(-1).id,'T9')
  g.hp = 60
  step()
  assert.equal(calls.at(-1).id,'T13')
  ally.hp = 0
  step()
  assert.equal(calls.length,2, 'Zack has no downed take without Nick’s name')
  ally.hp = 60
  step()
  assert.equal(calls.at(-1).id,'T16')
  run.phase = 'break'
  step(24)
  assert.equal(calls.at(-1).id,'T17')
  director.receive({ seq:100, kind:'praise', id:'T3', first:1, second:0 })
  assert.equal(calls.length,4, 'Reject a teammate cue that calls Max Nick')
}
assert.deepEqual(reached,new Set(team))
console.log('Verified all', reached.size, 'exchanges, roles, timing, rescue priority and co-op cue validation.')
