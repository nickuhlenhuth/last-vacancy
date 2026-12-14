import * as T from 'three'

// Group nearby triangles once in the undeformed model. A patch can straddle
// a joint, so bound it under *every* contributing bone. The blended vertices
// lie inside that union's bounding box, including at the peak of a lunge.
export function surfaceIndex(skin) {
  const { geometry, skeleton } = skin
  const { position, skinIndex, skinWeight } = geometry.attributes
  const indices = geometry.index.array
  const patches = new Map()
  const delta = new T.Vector3()
  const extent = new Float32Array(position.count)
  for (const attr of geometry.morphAttributes.position) {
    for (let i = 0; i < position.count; i++)
      extent[i] += delta.fromBufferAttribute(attr, i).length()
  }
  const center = new T.Vector3()
  const side = 0.03
  for (let i = 0; i < indices.length; i += 3) {
    center.fromBufferAttribute(position, indices[i]).divideScalar(side).floor()
    const key = center.x * 65536 + center.y * 256 + center.z
    let patch = patches.get(key)
    if (!patch) {
      patch = {
        center: center.clone().addScalar(0.5).multiplyScalar(side),
        radius: 0,
        bones: new Set(),
        triangles: [],
        box: new T.Box3(),
      }
      patches.set(key, patch)
    }
    patch.triangles.push(i)
    for (let j = i; j < i + 3; j++) {
      const v = indices[j]
      const reach = delta.fromBufferAttribute(position, v).distanceTo(patch.center) + extent[v]
      patch.radius = Math.max(patch.radius, reach)
      for (let k = 0; k < 4; k++)
        if (skinWeight.getComponent(v, k)) patch.bones.add(skinIndex.getComponent(v, k))
    }
  }
  const cells = Array.from(patches.values())
  for (const cell of cells) {
    cell.bones = Array.from(cell.bones)
    cell.triangles = new Uint32Array(cell.triangles)
  }
  const matrices = skeleton.bones.map(() => new T.Matrix4())
  const scales = new Float32Array(matrices.length)
  const world = new T.Matrix4()
  const poses = new Uint32Array(position.count)
  const points = new Float32Array(position.count * 3)
  let pose = 0
  function update() {
    pose++
    world.multiplyMatrices(skin.matrixWorld, skin.bindMatrixInverse)
    for (let i = 0; i < matrices.length; i++) {
      const matrix = matrices[i].fromArray(skeleton.boneMatrices, i * 16)
      matrix.multiply(skin.bindMatrix).premultiply(world)
      scales[i] = matrix.getMaxScaleOnAxis()
    }
    for (const cell of cells) {
      const box = cell.box.makeEmpty()
      let scale = 0
      for (const i of cell.bones) {
        box.expandByPoint(center.copy(cell.center).applyMatrix4(matrices[i]))
        scale = Math.max(scale, scales[i])
      }
      box.expandByScalar(cell.radius * scale + 0.0001)
    }
  }
  function vertex(index, out) {
    if (poses[index] === pose) return out.fromArray(points, 3 * index)
    poses[index] = pose
    skin.getVertexPosition(index, out).applyMatrix4(skin.matrixWorld)
    out.toArray(points, 3 * index)
    return out
  }
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const contact = new T.Vector3()
  return function intersect({ ray, near, far }, stale) {
    if (stale) update()
    let hit,
      distance = far
    for (const cell of cells) {
      if (!ray.intersectsBox(cell.box)) continue
      for (const i of cell.triangles) {
        const ia = indices[i],
          ib = indices[i + 1],
          ic = indices[i + 2]
        if (!ray.intersectTriangle(vertex(ia, a), vertex(ib, b), vertex(ic, c), false, contact))
          continue
        const d = ray.origin.distanceTo(contact)
        if (d < near || d >= distance) continue
        distance = d
        hit = {
          distance,
          point: contact.clone(),
          face: { a: ia, b: ib, c: ic },
          barycoord: T.Triangle.getBarycoord(contact, a, b, c, new T.Vector3()),
        }
      }
    }
    return hit
  }
}
