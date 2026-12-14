import { Box3, Ray, Vector3 } from 'three'

// Count intersecting skin triangles on the actual, skinned GLB including
// its morph. Coarse bounds reject distant pieces before the edge tests.
export function contacts({hand,art}) {
  const ray = new Ray(), hit = new Vector3()
  function triangles(p) {
    const out = []
    for (let i=0;i<p.length;i+=9) {
      const tri = [0,3,6].map(j=>new Vector3().fromArray(p,i+j))
      out.push({tri,bounds:new Box3().setFromPoints(tri)})
    }
    return out
  }
  function edgeTest(a,b) {
    for (let i=0;i<3;i++) {
      ray.origin.copy(a[i])
      const length = ray.direction.subVectors(a[(i+1)%3],a[i]).lengthSq()
      ray.direction.normalize()
      if (ray.intersectTriangle(...b,false,hit) && hit.distanceToSquared(a[i])<=length) return true
    }
    return false
  }
  const surfaces = triangles(art).sort((a,b)=>a.bounds.min.z-b.bounds.min.z)
  const broad = new Box3()
  for (const {bounds} of surfaces) broad.union(bounds)
  let overlaps=0
  for (const {bounds,tri} of triangles(hand)) {
    if (!broad.intersectsBox(bounds)) continue
    for (const b of surfaces) {
      if (b.bounds.min.z>bounds.max.z) break
      if (bounds.intersectsBox(b.bounds) && (edgeTest(tri,b.tri)||edgeTest(b.tri,tri))) {
        overlaps++
        break
      }
    }
  }
  return overlaps
}
