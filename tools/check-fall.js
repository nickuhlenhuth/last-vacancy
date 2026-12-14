import * as T from 'three'
import { courtCast } from '../pulp/court-infected.js'
import { falls } from '../pulp/falls.js'

// Verify real falls from the stride, crouch and fully extended lunge,
// including a second round on the same skeleton after physics retirement.
export async function check() {
  const physics = await falls()
  physics.build([])
  const results = []
  for (const actor of await courtCast(new T.Scene())) {
    const pos = (name) => actor.joints[name].child.getWorldPosition(new T.Vector3())
    const standing = pos('head')
    for (const [time, side] of [
      [0.4, -0.63],
      [1.07, 0.65],
      [3.69, 0.1],
      [4.03, -0.4],
    ]) {
      physics.reset()
      actor.reset()
      actor.inspect(0, time, true)
      const origin = pos('hips')
      const length = pos('kneeL').distanceTo(pos('legL'))
      const dir = new T.Vector3(side, 0, -1).normalize()
      const before = pos('head')
      actor.hp = 0
      physics.start(actor, { head: true, point: before.clone() }, dir)
      let landings = 0
      const play = (key) => {
        if (key === 'fall') landings++
      }
      physics.tick(0, play)
      if (before.distanceTo(pos('head')) > 0.00001) throw Error('Pose jumped on handoff')
      let yMin = Infinity
      for (let i = 0; i < 216; i++) {
        physics.tick(1 / 60, play)
        if (Math.abs(length - pos('kneeL').distanceTo(pos('legL'))) > 0.001)
          throw Error('Knee separated')
        for (const name of ['hips', 'chest', 'head', 'bootL', 'bootR', 'palmL', 'palmR']) {
          const p = pos(name)
          if (!Number.isFinite(p.length())) throw Error('Invalid transform ' + name)
          yMin = Math.min(yMin, p.y)
        }
      }
      const headY = pos('head').y,
        hipsY = pos('hips').y
      results.push({
        model: actor.skin.name, time, landings, headY, hipsY, yMin,
        shift: pos('hips').distanceTo(origin),
      })
      actor.reset()
      if (standing.distanceTo(pos('head')) > 0.00001) throw Error('Failed to restore bind transforms')
    }
  }
  return results
}
