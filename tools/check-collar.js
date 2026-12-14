import * as T from 'three'
import { falls } from '../pulp/falls.js'
import { cast } from '../pulp/cast.js'

// Compare actual skinned triangles, including the backs of the collars.
// Adjacent edges may touch. A segment piercing a face is an intersection.
const ray = new T.Ray(),
  hit = new T.Vector3()
function pierces(p, q, tri) {
  if (
    p.equals(tri.a) ||
    p.equals(tri.b) ||
    p.equals(tri.c) ||
    q.equals(tri.a) ||
    q.equals(tri.b) ||
    q.equals(tri.c)
  )
    return false
  ray.origin.copy(p)
  const length = ray.direction.subVectors(q, p).length()
  if (length < 0.00001) return false
  ray.direction.divideScalar(length)
  if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) return false
  const d = hit.distanceTo(p)
  return d > 0.00001 && d < length - 0.00001
}
function crosses(a, b) {
  return pierces(a.a, a.b, b) || pierces(a.b, a.c, b) || pierces(a.c, a.a, b)
}
function patch(actor, art) {
  const tris = [],
    vertices = []
  actor.root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || mesh.material.defines.ART !== art) return
    const {
      index,
      attributes: { position },
    } = mesh.geometry
    const points = new Map()
    function sample(i) {
      if (!points.has(i)) {
        const v = new T.Vector3()
        points.set(i, v)
        vertices.push({ mesh, i, v })
      }
      return points.get(i)
    }
    for (let j = 0; j < index.count; j += 3) {
      const ids = [index.getX(j), index.getX(j + 1), index.getX(j + 2)]
      if (
        !ids.some(
          (i) =>
            Math.abs(position.getX(i)) < 0.135 &&
            position.getY(i) > 1.39 &&
            position.getY(i) < 1.65,
        )
      )
        continue
      tris.push({ tri: new T.Triangle(...ids.map(sample)), box: new T.Box3() })
    }
  })
  if (!tris.length) throw Error('Missing collar or neck surface')
  return () => {
    for (const { mesh, i, v } of vertices)
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
    for (const { tri, box } of tris)
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
    return tris
  }
}
export async function check() {
  const results = []
  const physics = await falls()
  physics.build([])
  for (const id of [0, 1]) {
    const a = await cast(new T.Scene(), id)
    const skin = patch(a, 8),
      cloth = patch(a, 2)
    let worst = 0,
      failed = 0,
      first,
      poses = 0
    function test(label) {
      poses++
      const neck = skin(),
        shirt = cloth()
      let count = 0
      for (const x of neck)
        for (const y of shirt) {
          if (x.box.intersectsBox(y.box) && (crosses(x.tri, y.tri) || crosses(y.tri, x.tri))) {
            count++
            if (!first) first = { pose: label, location: hit.toArray() }
          }
        }
      if (count) failed++
      worst = Math.max(count, worst)
    }
    test('idle')
    for (const full of [false, true]) {
      for (let i = 0; i <= 90; i++) {
        a.inspect(0.05, i * 0.05, full)
        test((full ? 'body' : 'face') + i)
      }
    }
    for (const side of [-1, 1]) {
      a.hitSide = side
      for (let i = 0; i <= 10; i++) {
        a.stun = 0.036 * i
        a.inspect(0)
        test('recoil' + side + ':' + i)
      }
    }
    for (const time of [0.2, 1.7, 3.7]) {
      a.reset()
      a.inspect(0.05, time, true)
      const aim = a.joints.head.child.getWorldPosition(new T.Vector3())
      const direction = new T.Vector3(0, 0, -1).applyQuaternion(a.root.quaternion)
      physics.start(a, { head: true, point: aim }, direction)
      for (let i = 0; i < 45; i++) {
        physics.tick(1 / 30, () => {})
        test('fall' + time + '-' + i)
      }
      physics.reset()
    }
    results.push({ id, failed, poses, worst, first })
  }
  return results
}
