import { Vector3, Quaternion, MathUtils, Float32BufferAttribute } from 'three'
import { headroom, phase } from './traversal.js'

const { clamp, lerp, smoothstep } = MathUtils
const V = Vector3, Q = Quaternion

// An additive layer over the live rig, shared by both brothers and the
// differently proportioned infected. Work in world metres so a planted
// wrist doesn't move with the hips, and undo the layer before mixer update.
export function traversalPose(root, prefix = '') {
  const saved = []
  const bone = name => {
    const b = root.getObjectByName(prefix + name)
    saved.push({b, q:new Q()})
    return b
  }
  const hips = bone('Hips'), spine = bone('Spine'), chest = bone('Spine1'), neck = bone('Neck')
  const limbs = ['Left','Right'].map(side => ({
    arm: [bone(side+'Arm'), bone(side+'ForeArm'), bone(side+'Hand')],
    leg: [bone(side+'UpLeg'), bone(side+'Leg'), bone(side+'Foot')],
    tip: bone(side+'HandMiddle1'), toe: bone(side+'ToeBase'),
    index: root.getObjectByName(prefix+side+'HandIndex1'),
    pinky: root.getObjectByName(prefix+side+'HandPinky1'),
  }))
  const rest = new V(), target = new V(), direction = new V(), pole = new V(), joint = new V()
  const origin = new V(), knee = new V(), end = new V(), before = new V()
  const forward = new V(), across = new V(), up = new V(0,1,0)
  const inverse = new Q(), rotation = new Q(), delta = new Q()
  let applied = false
  function restore() {
    if (!applied) return
    hips.position.copy(rest)
    for (const {b,q} of saved) b.quaternion.copy(q)
    applied = false
  }
  function rotate(b, worldTurn) {
    b.parent.getWorldQuaternion(inverse).invert()
    rotation.copy(inverse).multiply(worldTurn).multiply(inverse.invert())
    b.quaternion.premultiply(rotation)
  }
  function align(b, from, to) {
    rotate(b, delta.setFromUnitVectors(from.normalize(),to.normalize()))
  }
  function vector(out, x, y, z) {
    return out.copy(across).multiplyScalar(x).addScaledVector(up,y).addScaledVector(forward,z)
  }
  // Two-link IK in the plane defined by the desired elbow or knee.
  function solve([a,b,c], point, bend) {
    a.getWorldPosition(origin)
    b.getWorldPosition(knee)
    c.getWorldPosition(end)
    const l1=origin.distanceTo(knee), l2=knee.distanceTo(end)
    direction.subVectors(point,origin)
    const reach=clamp(direction.length(),Math.abs(l1-l2)+.0001,l1+l2-.0001)
    direction.normalize()
    const along = (l1*l1-l2*l2+reach*reach)/(2*reach)
    bend.addScaledVector(direction,-bend.dot(direction)).normalize()
    joint.copy(direction).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)))
    align(a,before.subVectors(knee,origin),joint)
    b.getWorldPosition(knee)
    c.getWorldPosition(end)
    align(b,before.subVectors(end,knee),direction.multiplyScalar(reach).add(origin).sub(knee))
  }
  function point(b,tip,x,y,z) {
    tip.getWorldPosition(end)
    b.getWorldPosition(origin)
    align(b,end.sub(origin),vector(direction,x,y,z))
  }
  // Aim the thumb inward as weight goes onto the palm. Pointing just
  // the middle finger leaves the hand balanced on its outside edge.
  function plantPalm({arm,index,pinky},side,weight) {
    if (!index || !pinky) return
    index.getWorldPosition(joint)
    pinky.getWorldPosition(end)
    joint.sub(end).projectOnPlane(direction).normalize()
    pole.copy(across).multiplyScalar(-side).projectOnPlane(direction).normalize()
    const angle = Math.atan2(direction.dot(end.crossVectors(joint,pole)),joint.dot(pole))
    rotate(arm[2], delta.setFromAxisAngle(direction,angle*weight))
  }
  function apply(m, low = headroom(root.position)) {
    if (!m && !low) return
    const {up:lift,down,plant,tuck,impact,blend} = m ? phase(m) :
      {up:1,down:1,plant:0,tuck:0,impact:0,blend:0}
    const weight = Math.max(blend,low)
    if (!weight) return
    applied = true
    rest.copy(hips.position)
    for (const {b,q} of saved) q.copy(b.quaternion)
    const base = root.position
    const yaw = m?.yaw ?? root.rotation.y
    forward.set(Math.sin(yaw),0,Math.cos(yaw))
    across.set(forward.z,0,-forward.x)
    const scale = root.scale.x
    const vault = m?.kind === 'vault'
    const high = m ? smoothstep(m.edge.y-m.from.y,1.05,1.5) : 0
    const compress = Math.max((.23-.14*high)*plant+.32*tuck, .24*impact, .41*low)
    const lean = Math.max((.61-.3*high)*plant+.55*tuck+.34*impact,.69*low)
    hips.getWorldPosition(target)
    target.y -= compress*scale
    target.addScaledVector(forward,-.1*lean*scale)
    hips.position.copy(hips.parent.worldToLocal(target))
    rotate(spine,delta.setFromAxisAngle(across,lean*.68))
    rotate(chest,delta.setFromAxisAngle(across,lean*.32))
    rotate(neck,delta.setFromAxisAngle(across,-lean*.61))
    for (let i=0;i<2;i++) {
      const side = i ? -1 : 1
      const {arm,leg,tip,toe} = limbs[i]
      // One knee leads over the lip, the other trails under the body.
      const step = i ? -.22 : .23
      const fold = tuck*(vault ? .32 : .24)
      const toeHeight = (.1 + fold*(i ? .8 : 1) + plant*(i ? 0 : .14))*scale
      vector(target,side*(.16+.04*tuck)*scale,toeHeight,(-.06+step*tuck-.15*plant)*scale).add(base)
      const lead = m?.kind==='climb' && !i
      const clear = lead ? smoothstep(lift,.37,.54)*(1-smoothstep(lift,.65,.78)) : 0
      if (lead) {
        // Tuck the boot back until the sole clears the lip, then plant
        // it on the roof while the other knee comes through.
        target.addScaledVector(forward,-.20*scale*clear)
        target.y = lerp(target.y,m.to.y+.18*scale,smoothstep(lift,.52,.70))
        vector(joint,.16*scale,.1*scale,-.18*scale).add(m.to)
        target.lerp(joint,smoothstep(lift,.66,.93))
      }
      solve(leg,target,vector(pole,side*(.12+.26*tuck),.12,1))
      point(leg[2],toe,side*.12,-.38-.68*(lead ? clear : tuck)-(i ? .5*plant : 0),1)
      if (!m) continue
      // Spread the arms for the descent, then bend to absorb the landing.
      const reach = m && m.kind!=='drop' ? smoothstep(lift,0,.22)*(1-smoothstep(lift,i ? .51 : .59,.91)) : 0
      const spread = vault ? Math.max(tuck,.52*smoothstep(lift,.72,1)*(1-smoothstep(down,.57,.97))) : .56*tuck
      const rear = i && !prefix
      vector(target,side*(.32+(rear ? .09 : .26)*spread),.92+(rear ? -.21 : .23)*spread-.24*impact-.34*low,
        .18+(rear ? -.45 : .27)*spread+.2*impact).multiplyScalar(scale).add(base)
      if (reach) {
        vector(joint,side*.215*scale,.054,m.kind==='climb' ? .075 : -.025).add(m.edge)
        target.lerp(joint,reach)
      }
      solve(arm,target,vector(pole,side*.85,-.38,-.8))
      point(arm[2],tip,side*(.08+.36*spread),lerp(prefix ? -.62 : -.35,-.16,reach),.56+.44*reach)
      if (reach) plantPalm(limbs[i],side,reach)
    }
    hips.position.lerp(rest,1-weight)
    for (const {b,q} of saved) b.quaternion.slerp(q,1-weight)
    root.updateMatrixWorld(true)
  }
  return {restore,apply}
}

// Reuse the actual animated arms for the near view during hand contact.
// The torso and face remain reflection-only. No independent sliding hands.
export function firstPersonArms(skin) {
  const geo = skin.geometry
  const arms = skin.skeleton.bones.map(b=>/^(Left|Right)(Hand|ForeArm|Arm)/.test(b.name))
  const upper = skin.skeleton.bones.map(b=>/^(Left|Right)Arm$/.test(b.name))
  const {skinIndex,skinWeight} = geo.attributes
  const keep = new Uint8Array(skinIndex.count)
  const sleeve = new Float32Array(skinIndex.count)
  for (let i=0;i<keep.length;i++) {
    let weight=0
    for (let j=0;j<4;j++) {
      const index=skinIndex.getComponent(i,j), w=skinWeight.getComponent(i,j)
      if (arms[index]) weight+=w
      if (upper[index]) sleeve[i]+=w
    }
    keep[i]=+(weight>.8)
  }
  const ids = geo.index.array, subset = []
  for (let i=0;i<ids.length;i+=3)
    if (keep[ids[i]] && keep[ids[i+1]] && keep[ids[i+2]]) subset.push(ids[i],ids[i+1],ids[i+2])
  const mesh = skin.clone(false)
  mesh.name = 'Traversal sleeves'
  mesh.geometry = new geo.constructor()
  mesh.geometry.attributes = {...geo.attributes}
  mesh.geometry.setAttribute('sleeve',new Float32BufferAttribute(sleeve,1))
  mesh.geometry.morphAttributes = geo.morphAttributes
  mesh.geometry.morphTargetsRelative = geo.morphTargetsRelative
  mesh.geometry.setIndex(subset)
  // Extend the cut at each shoulder past the near plane. The wrists and
  // hands retain their exact world positions on the obstacle.
  mesh.material = skin.material.clone()
  mesh.material.uniforms = skin.material.uniforms
  mesh.material.vertexShader = 'attribute float sleeve;\n' + mesh.material.vertexShader
    .replace('gl_Position=projectionMatrix', 'P.z += .58*sleeve; P.y -= .20*sleeve; gl_Position=projectionMatrix')
  mesh.layers.set(1)
  skin.parent.add(mesh)
  return mesh
}
