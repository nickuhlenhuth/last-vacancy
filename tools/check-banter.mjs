import assert from 'node:assert/strict'
import { banter } from '../src/banter.js'
import { audioBank, readVoice } from './audio-bank.mjs'

const { lines } = await readVoice()
const zack = await readVoice('zack')
const clips = await audioBank()
assert.equal(zack.voice, 'Zayhawk')
assert.deepEqual(Object.keys(zack.lines).sort(), Object.keys(lines).sort())
for (const [id, line] of Object.entries(lines)) {
  assert.equal(clips[id]?.length, 1, id)
  assert.equal(zack.lines[id].category, line.category)
  assert.equal(clips['zack/' + id]?.length, 1, id)
  assert.notEqual(clips['zack/' + id][0], clips[id][0], id)
}
const callbacks = new Set()
const hit = { hit: true }, brag = { ...hit, critical: true }, kill = { ...hit, kill: true }
const misses = (n, count = 3) => {
  for (let i = 0; i < count; i++) n.shot({ hit: false })
}
const sprint = n => {
  n.tick(6.1, { running: true })
  n.tick(0.1, {})
}

// One-second stand-in takes let us assert both order and silence between lines.
function trial(expected, draws, run) {
  const played = []
  const n = banter(id => {
    assert(lines[id], 'Unknown line ' + id)
    played.push(id)
    if (id.startsWith('B')) callbacks.add(id)
    return 1
  }, () => {}, () => draws.shift() ?? 0.5)
  n.reset()
  run(n)
  n.tick(1.4, {})
  assert.deepEqual(played, expected.split(' '))
}

trial('A1 B1 B15', [], n => {
  n.shot(brag)
  misses(n)
  n.shot(hit)
  n.tick(1.2, {})
  assert.equal(n.line, 'A1')
  n.tick(0.2, {})
  assert.equal(n.line, 'B1')
})
trial('A1', [], n => { n.shot(brag); misses(n, 2); n.shot(hit); misses(n, 2) })
trial('A1', [], n => { n.shot(brag); misses(n); n.interrupt(); n.shot(hit) })
trial('A1 M1', [0.5, 0], n => { n.shot(brag); n.tick(16, {}); misses(n) })
trial('A1 A5 B6', [0.5, 0.7], n => { n.shot(brag); n.tick(10, {}); n.shot(brag); misses(n, 1) })
trial('A1 A4 B12', [0.5, 0.5], n => { n.shot(brag); n.tick(10, {}); n.shot(brag); n.hurt() })
trial('M2 B2', [0.5, 0.3], n => { misses(n); n.shot(hit) })
trial('M1 B11', [0.5, 0], n => misses(n, 4))
trial('M3', [], n => n.shot({ sign: true }))
trial('R1 B10', [0.5, 0.6], n => { n.reload(true, false); n.shot(hit) })
trial('R1', [0.5, 0.6], n => { n.reload(true, false); misses(n, 1); n.shot(hit) })
trial('R3', [0.5, 0.99], n => n.reload(false, true))
trial('R5', [0.5, 0.99], n => n.reload(true, true))
trial('H2 B8', [0.5, 0.2], n => { n.hurt(); n.hurt() })
trial('H4 B16', [0.5, 0.55], n => { n.hurt(); n.shove() })
trial('S6 B9', [0.5, 0.95], n => { sprint(n); sprint(n) })
trial('C4 B3', [0.5, 0, 0.55], n => { n.tick(1, { count: 4 }); n.hurt() })
trial('C1 B13', [0.5, 0, 0], n => { n.tick(1, { count: 5 }); n.hurt() })
trial('C3 B17', [0.5, 0, 0.38], n => {
  n.tick(1, { count: 6 })
  n.tick(1.5, { count: 7 })
  assert.equal(n.line, 'C3')
  n.tick(0.61, { count: 6 })
})
trial('D1 B4', [0, 0], n => { n.tick(4.6, { safe: true }); n.tick(1, { inView: 1 }) })
trial('D1 B5', [0, 0], n => { n.tick(4.6, { safe: true }); n.tick(3, { safe: true }) })
trial('D1 H1', [0, 0, 0], n => { n.tick(4.6, { safe: true }); n.hurt() })
trial('K6 B7', [0.5, 0.99], n => { n.shot(kill); n.tick(1, { inView: 1 }) })
trial('K1 B14', [0.5, 0], n => { n.shot(kill); n.tick(1, { inView: 2 }) })
assert.deepEqual(callbacks, new Set(Object.keys(lines).filter(id => id.startsWith('B'))))
console.log('Verified', Object.keys(lines).length, 'recordings per survivor and', callbacks.size, 'situational callbacks.')
