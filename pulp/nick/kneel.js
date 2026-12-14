import { Vector3, Quaternion, MathUtils } from 'three'

// An additive pose over the existing idle clip. Solve in rig space so the
// same feet meet the ground in the metre-scale lot and the 5x character study.
export function kneeling(asset) {
  const bone = name => asset.getObjectByName(name)
  const root = bone('Hips')
  const parts = ['Spine','Spine1','Spine2','Neck','Head','RightUpLeg','RightLeg','RightFoot',
    'LeftUpLeg','LeftLeg','LeftFoot','RightArm','RightForeArm','LeftArm','LeftForeArm']
    .map(name => ({b:bone(name), q:new Quaternion()}))
  const axis = new Vector3(), delta = new Quaternion()
  const inverse = new Quaternion(), initial = new Vector3(), goal = new Vector3()
  const X = new Vector3(1,0,0)
  let changed = false
  function restore() {
    if (!changed) return
    root.position.copy(initial)
    for (const {b,q} of parts) b.quaternion.copy(q)
    changed = false
  }
  function local(b) {
    b.parent.getWorldQuaternion(inverse).invert().multiply(asset.quaternion)
  }
  function tilt(name, amount) {
    const b = bone(name)
    local(b)
    axis.copy(X).applyQuaternion(inverse)
    b.quaternion.premultiply(delta.setFromAxisAngle(axis,amount))
  }
  function point(name, tip, x, y, z) {
    const b = bone(name)
    local(b)
    goal.set(x,y,z).normalize().applyQuaternion(inverse)
    axis.copy(bone(tip).position).normalize().applyQuaternion(b.quaternion)
    b.quaternion.premultiply(delta.setFromUnitVectors(axis,goal))
  }
  function apply(t, helping=false) {
    if (!t) return
    changed = true
    initial.copy(root.position)
    for (const {b,q} of parts) q.copy(b.quaternion)
    const amount = MathUtils.smoothstep(t,0,1)
    root.position.y = .455
    // Fold the right shin back, support the left side on a planted boot.
    point('RightUpLeg','RightLeg',-.075,-.410,.174)
    point('RightLeg','RightFoot',-.052,.23,-.332)
    point('RightFoot','RightToeBase',-.04,-.158,-.035)
    point('LeftUpLeg','LeftLeg',.169,.09,.399)
    point('LeftLeg','LeftFoot',.045,-.391,-.155)
    point('LeftFoot','LeftToeBase',.035,-.104,.121)
    tilt('Spine',.26)
    tilt('Spine1',.23)
    tilt('Spine2',helping ? .15 : .26)
    tilt('Neck',.10)
    tilt('Head',-.075)
    point('LeftArm','LeftForeArm',.16,-.205,-.075)
    point('LeftForeArm','LeftHand',-.068,-.082,.30)
    point('RightArm','RightForeArm',-.15,-.225,.01)
    if (helping) point('RightForeArm','RightHand',.08,-.17,.26)
    else point('RightForeArm','RightHand',.28,-.075,.082)
    root.position.lerp(initial,1-amount**1.65)
    for (const {b,q} of parts) b.quaternion.slerp(q,1-amount)
    asset.updateMatrixWorld(true)
  }
  return {restore,apply}
}
