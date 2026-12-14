import * as T from 'three'

// Pose corrective for Nick’s palm. Retain the soft web between thumb and palm.
// The four new fingers have independent lofts and targets in the same mesh.
// Solve once in wrist space, then take the displacement back through each
// vertex's skinning matrix. Both cameras use the same pair of position buffers.
export function fitHand(mesh, frame) {
  const { geometry, skeleton, bindMatrix, bindMatrixInverse } = mesh
  const { position, normal, skinIndex, skinWeight, _carry: target } = geometry.attributes
  const closed = position.clone()
  const closedNormal = normal.clone()
  const posed = []
  const local = frame.matrixWorld
    .clone()
    .invert()
    .multiply(mesh.matrixWorld)
    .multiply(bindMatrixInverse)
  // Store print coordinates before the corrective changes the skin.
  const rest = frame.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
  const handSpace = position
    .clone()
    .applyMatrix4(rest)
    .applyMatrix4(new T.Matrix4().makeScale(1000, 1000, 1000))
  geometry.setAttribute('handSpace', handSpace)
  const matrices = skeleton.bones.map((b, i) =>
    local.clone().multiply(b.matrixWorld).multiply(skeleton.boneInverses[i]).multiply(bindMatrix),
  )
  const relevant = skeleton.bones.map((b) => /^Right(Hand|ForeArm)/.test(b.name))
  const unique = new Map()
  const digits = new Map()
  const points = []
  const transform = new T.Matrix4()
  for (let i = 0; i < position.count; i++) {
    if (!relevant[skinIndex.getX(i)]) continue
    const original = new T.Vector3().fromBufferAttribute(position, i)
    const key = original.toArray().join('/')
    const digit = target.getZ(i) < 0
    const cache = digit ? digits : unique
    let point = cache.get(key)
    if (!point) {
      transform.elements.fill(0)
      for (let j = 0; j < 4; j++) {
        const weight = skinWeight.getComponent(i, j)
        if (!weight) continue
        const m = matrices[skinIndex.getComponent(i, j)].elements
        for (let k = 0; k < 16; k++) transform.elements[k] += weight * m[k]
      }
      const p = original.applyMatrix4(transform).multiplyScalar(1000)
      if (digit) {
        const q = new T.Vector3().fromBufferAttribute(target, i)
        // Keep the pad slightly flattened along the inside of each curl.
        if (q.y < 45 || q.x > 0) {
          const w = T.MathUtils.smoothstep(q.z, -87, -75)
          q.x += w * (q.x > 0 ? Math.max(0, 15.3 - q.x) : Math.min(0, -22.3 - q.x))
        }
        point = { p: q }
      } else {
        if (p.z > 6 || p.y > 78 || p.y < -57) continue
        point = { p, delta: new T.Vector3(), next: new T.Vector3(), links: new Set() }
      }
      point.inv = transform.clone().invert()
      point.n = new T.Vector3()
      cache.set(key, point)
    }
    if (!digit) points[i] = point
    posed[i] = point
  }
  for (let j = 0; j < geometry.index.count; j += 3) {
    for (let k = 0; k < 3; k++) {
      const a = points[geometry.index.getX(j + k)],
        b = points[geometry.index.getX(j + ((k + 1) % 3))]
      if (a && b) {
        a.links.add(b)
        b.links.add(a)
      }
    }
  }
  // Relax pinches on the skinned web before fitting it to the contact volume.
  for (const pt of unique.values()) {
    const average = new T.Vector3()
    for (const adjacent of pt.links) average.add(adjacent.p)
    pt.bend = average.multiplyScalar(1 / Math.max(1, pt.links.size)).sub(pt.p)
    pt.bend.multiplyScalar(
      T.MathUtils.smoothstep(-pt.p.z, 8, 20) * T.MathUtils.smoothstep(pt.p.y, 27, 42) * 0.69,
    )
  }
  // A rounded contact volume in the pose's local coordinates (mm).
  // Diffuse pressure along mesh edges, keeping unrelated nearby fingers apart.
  // Project gradually so adjacent points follow the same side of the volume.
  for (let pass = 0; pass < 60; pass++) {
    const amount = Math.min(1, (pass + 2) / 26)
    for (const { p, delta, next, links, bend } of unique.values()) {
      next.set(0, 0, 0)
      for (const other of links) next.add(other.delta)
      next
        .multiplyScalar(0.95 / Math.max(1, links.size))
        .addScaledVector(delta, 0.025)
        .add(bend)
      const upper = T.MathUtils.smoothstep(p.y, 23, 43)
      const width = (19.3 + 2 * T.MathUtils.smoothstep(p.y, 5, 26)) * amount
      const x = p.x + next.x + 3.5 + (9 - 7.5 * upper) * Math.max(0, 1 - pass / 34)
      const z = p.z + next.z + 50 + p.y * 0.13 + (20 + 11 * upper) * Math.max(0, 1 - pass / 42)
      const u = x - T.MathUtils.clamp(x, -0.62 * width, 0.62 * width)
      const v = z - T.MathUtils.clamp(z, -1.16 * width, 1.16 * width)
      const length = Math.hypot(u, v)
      if (length < 0.38 * width && p.y > -36) {
        if (length < 0.01) {
          if (0.62 * width - Math.abs(x) < 1.16 * width - Math.abs(z))
            next.x += Math.sign(x) * width - x
          else next.z += Math.sign(z) * 1.54 * width - z
        } else {
          const distance = (0.38 * width - length) / length
          next.x += distance * u
          next.z += distance * v
        }
      }
    }
    for (const pt of unique.values()) pt.delta.copy(pt.next)
  }
  // Rebuild the smooth normals on the posed surface. UV seams share the
  // same normal. Undo skinning for both buffers so the wrist can still move.
  for (const pt of unique.values()) pt.p.add(pt.delta)
  const edge = new T.Vector3(),
    face = new T.Vector3()
  const ids = geometry.index.array
  for (let i = 0; i < ids.length; i += 3) {
    const a = posed[ids[i]],
      b = posed[ids[i + 1]],
      c = posed[ids[i + 2]]
    if (!a || !b || !c) continue
    edge.subVectors(b.p, a.p)
    face.subVectors(c.p, a.p)
    edge.cross(face)
    a.n.add(edge)
    b.n.add(edge)
    c.n.add(edge)
  }
  posed.forEach(({ p, n, inv }, i) => {
    const q = edge.copy(p).multiplyScalar(0.001).applyMatrix4(inv)
    closed.setXYZ(i, q.x, q.y, q.z)
    if (n.lengthSq() > 1e-8 && p.z < -5) {
      face.copy(n).transformDirection(inv)
      closedNormal.setXYZ(i, face.x, face.y, face.z)
    }
  })
  return (enabled) => {
    geometry.setAttribute('position', enabled ? closed : position)
    geometry.setAttribute('normal', enabled ? closedNormal : normal)
  }
}
