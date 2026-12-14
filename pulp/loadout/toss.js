import * as T from 'three'

// All offsets are in Nick's foreground camera. The prop origin is above
// the centre of the tiles, so both phases of the toss use the same pivot.
export const duration = 0.76, release = 0.295
const scale = new T.Vector3(0.012, 0.016, 0.014)
const centre = new T.Vector3(-0.021, 0.014, -0.060)
const pivot = new T.Vector3(0, -0.93, -0.91).multiply(scale)
export function seat(prop) {
  prop.scale.copy(scale)
  prop.position.copy(centre).sub(pivot)
}

// Wrist path through anticipation, acceleration, release, follow-through,
// then a dip below frame before the next item comes up.
const path = [
  [0,     .175, -.162, -.37,   .10, .75, -.40],
  [.065,  .199, -.178, -.355,  .18, .7,  -.58],
  [.166,  .236, -.053, -.292,  .95, .36, -.95],
  [.218,  .228,  .037, -.305,  .88, .34, -.91],
  [.261,  .168,  .058, -.393,  .54, .41, -.83],
  [release,.092, .028, -.497,  .18, .55, -.83],
  [.363,  .008, -.064, -.543, -.25, .71, -.87],
  [.438, -.016, -.132, -.502, -.54, .77,-1.05],
  [.555,  .046, -.329, -.401, -.41, .76, -.78],
  [.624,  .154, -.354, -.351,  .04, .66, -.59],
  [duration,.175,-.162,-.37,   .10, .75, -.40],
]
export function wrist(target, t, aspect) {
  const i = Math.max(1, path.findIndex(k => k[0] >= t))
  const b = path[i-1], c = path[i], a = path[Math.max(0,i-2)], d = path[Math.min(i+1,path.length-1)]
  const f = (t-b[0])/(c[0]-b[0])
  const sample = (j) => {
    const start = (c[j]-a[j])*(c[0]-b[0])/(c[0]-a[0])
    const end = (d[j]-b[j])*(c[0]-b[0])/(d[0]-b[0])
    return b[j]+f*(start+f*(3*(c[j]-b[j])-2*start-end+f*(2*(b[j]-c[j])+start+end)))
  }
  target.position.set(sample(1)*Math.min(1,aspect*.94),sample(2),sample(3))
  target.rotation.set(sample(4),sample(5),sample(6),'YXZ')
}

export function openFingers(mesh,t) {
  const smooth = T.MathUtils.smoothstep
  const open = smooth(t,.254,.307) - smooth(t,.501,.584)
  const spread = smooth(t,.298,.371) - smooth(t,.448,.55)
  const weights = mesh.morphTargetInfluences
  weights[mesh.morphTargetDictionary.Uncurl] = open*(1-spread)
  weights[mesh.morphTargetDictionary.Spread] = spread
}

const joint = new T.Object3D()
const axis = new T.Vector3(.86,.19,-.46).normalize()
// Match the projected centre and size when switching between cameras.
export function departure(prop,aspect,fovScale = 1) {
  wrist(joint,release,aspect)
  prop.quaternion.copy(joint.quaternion)
  prop.position.copy(centre).applyQuaternion(joint.quaternion).add(joint.position)
  prop.position.z /= fovScale
  prop.scale.copy(scale)
}
const offset = new T.Vector3()
export function tumble(prop,centre,spin) {
  prop.quaternion.copy(spin)
  prop.position.copy(centre).sub(offset.copy(pivot).applyQuaternion(spin))
}
export function spinBy(spin,dt) {
  return spin.multiply(rot.setFromAxisAngle(axis,-dt*10.6))
}
const rot = new T.Quaternion()
