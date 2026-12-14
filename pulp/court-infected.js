import { modelBuffer } from './model-buffer.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import clerk from '../comparisons/tripo/clerk-motion.glb'
import waitress from '../comparisons/tripo/waitress-motion.glb'
import male from '../comparisons/tripo/male-motion.glb'
import female from '../comparisons/tripo/female-motion.glb'
import garage from '../comparisons/tripo/garage-motion.glb'
import varsity from '../comparisons/tripo/varsity-motion.glb'
import tourist from '../comparisons/tripo/tourist-motion.glb'
import rosie from '../comparisons/tripo/rosie-motion.glb'
import punk from '../comparisons/tripo/punk-motion.glb'
import jogger from '../comparisons/tripo/jogger-motion.glb'
import { u } from './render.js'
import { surfaceIndex } from './survival/surface.js'
import { strideLayer } from './survival/stride.js'
import { traversalPose } from './traversal-pose.js'
import { pursue } from './pursuit.js'
import { infectedStats } from './infected-stats.js'
import { wounds, woundInk } from './wounds.js'
import { handWeights, printVertex, printFragment } from './tripo-print.js'

const V = T.Vector3
const ease = (v) => T.MathUtils.smoothstep(v, 0, 1)
const modelScale = 1.7
// Keep the face pivot, scale and planted stride paired with the source rig.
const maleFit = {
  ...infectedStats.male, base: true, faceOrigin: [0, 1.46, 0.015], plantTravel: 0.216, voice: 0,
}
const femaleFit = {
  ...infectedStats.female, base: true, faceOrigin: [0, 1.447, -0.005], plantTravel: 0.194, voice: 1,
}
const profiles = [
  {
    source: clerk,
    spawn: [-1.16, 0, 1.66],
    yaw: 0.32,
    ...infectedStats.clerk,
    delay: 0.81,
    time: 0,
    faceOrigin: [-0.032, 1.325, 0.227],
    plantTravel: 0.2,
    speed: 1.04,
    voice: 0,
    accessories: { tie: 'Tie', tip: 'TieEnd' },
  },
  {
    source: waitress,
    spawn: [0.839, 0, 0.93],
    yaw: -0.298,
    ...infectedStats.waitress,
    delay: 1.85,
    time: 1.1,
    faceOrigin: [0.045, 1.21, 0.305],
    plantTravel: 0.176,
    speed: 1.21,
    voice: 1,
    accessories: {
      ponytail: 'Ponytail',
      curls: 'LooseCurls',
      scarf: 'Ribbon',
      apron: 'ApronTie',
      hem: 'Hem',
    },
  },
  {
    ...maleFit,
    source: male,
    spawn: [-3.74, 0, 0.29],
    yaw: 0.63,
    delay: 2.7,
    time: 2.25,
    speed: 1.13,
  },
  {
    ...femaleFit,
    source: female,
    spawn: [3.86, 0, 0.08],
    yaw: -0.63,
    delay: 3.55,
    time: 0.47,
    speed: 1.27,
  },
  {
    ...maleFit,
    source: garage,
    spawn: [-3.36, 0, -1.32],
    yaw: 0.46,
    delay: 4.25,
    time: 0.88,
    speed: 1.25,
  },
  {
    ...femaleFit,
    source: varsity,
    spawn: [3.02, 0, -1.18],
    yaw: -0.43,
    delay: 4.8,
    time: 2.87,
    speed: 1.38,
  },
  // Leave space between the rear figures and stagger their first steps.
  {
    ...maleFit,
    source: tourist,
    spawn: [-4.99, 0, -2.84],
    yaw: 0.54,
    delay: 6.25,
    time: 1.48,
    speed: 1.22,
  },
  {
    ...femaleFit,
    source: rosie,
    spawn: [-1.15, 0, -2.99],
    yaw: 0.14,
    delay: 6.8,
    time: 2.01,
    speed: 1.06,
  },
  {
    ...maleFit,
    source: punk,
    spawn: [5.37, 0, -3.85],
    yaw: -0.53,
    delay: 7.15,
    time: 3.08,
    speed: 1.37,
  },
  {
    ...femaleFit,
    source: jogger,
    spawn: [0.36, 0, -3.64],
    yaw: -0.04,
    delay: 7.62,
    time: 0.17,
    speed: 1.31,
  },
]

export function courtCast(scene) {
  u.shadowPositions.value = profiles.map(() => new V())
  return Promise.all(profiles.map((profile, id) => actor(scene, profile, id)))
}

// Keep the painted shadows. Dynamic courtyard light and the same screen-space
// ink as the rest of the lot are layered over the original illustration.
function paper(skin, damage, base, marks) {
  const art = skin.material.map
  art.anisotropy = 6
  const masked = !!skin.geometry.attributes.uv1
  if (masked) handWeights(skin)
  return new T.ShaderMaterial({
    defines: masked ? { PRINT_MASKS: 1, BASE_RIG: !!base } : {},
    uniforms: { ...u, ...marks.uniforms, art: { value: art }, damage },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
      #include <common>
      #ifdef PRINT_MASKS
        ${printVertex}
      #endif
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      varying vec2 st;
      varying vec3 P,N,tint,bindPoint;
      void main(){
        bindPoint=position;
        st=uv;
        tint=color.rgb;
        #ifdef BASE_RIG
          tint=vec3(color.r);
        #endif
        #ifdef PRINT_MASKS
          capturePrint();
        #endif
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        P=(modelMatrix*vec4(transformed,1.)).xyz;
        N=mat3(modelMatrix)*objectNormal;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec3 P,N,tint;
      uniform sampler2D art;
      uniform vec3 lamp;
      uniform float damage,flash,strike;
      ${woundInk}
      #ifdef PRINT_MASKS
        ${printFragment}
      #endif
      void main(){
        vec3 c=sRGBTransferOETF(texture2D(art,st)*vec4(tint,1.)).rgb;
        vec3 n=normalize(N), v=normalize(cameraPosition-P);
        float key=dot(n,normalize(vec3(-.54,.71,.5)));
        #ifdef PRINT_MASKS
          c=inkSurface(c,n,key);
        #endif
        if(woundCount>0) c=stains(c);
        float rim=smoothstep(.45,.92,1.-abs(dot(n,v)));
        vec3 blue=vec3(.11,.72,.96), warm=vec3(1.,.45,.16);
        c*=mix(vec3(.72,.83,.98),vec3(1.05,1.,.94),smoothstep(-.6,.65,key));
        c+=mix(blue,warm,smoothstep(-.4,.48,n.x))*rim*.32;
        c+=flash*warm*max(.08,dot(n,normalize(lamp-P)))*min(1.,3./(.4+dot(lamp-P,lamp-P)));
        c+=strike*blue*max(.12,n.y);
        c=mix(c,vec3(.06,.19,.25),smoothstep(6.,54.,distance(P,cameraPosition))*.75);
        gl_FragColor=vec4(mix(c,vec3(1.,.61,.38),.56*damage),1.);
      }`,
  })
}

async function actor(scene, profile, id) {
  const { source, spawn, yaw, scale, delay, time, faceOrigin, plantTravel, accessories = {} } =
    profile
  const shadow = u.shadowPositions.value[id]
  const { scene: asset, animations } = await new GLTFLoader().parseAsync(await modelBuffer(source), '')
  const root = new T.Group()
  const damage = { value: 0 }
  scene.add(root)
  asset.scale.setScalar(modelScale)
  asset.rotation.y = -Math.PI / 2
  root.add(asset)
  const skin = asset.getObjectByProperty('isSkinnedMesh', true)
  const marks = wounds(skin)
  skin.material = paper(skin, damage, profile.base, marks)
  const bone = (name) => skin.skeleton.bones.find((b) => b.name === 'mixamorig' + name)
  const joints = {}
  function link(name, child) {
    joints[name] = { child, base: child.quaternion.clone() }
  }
  for (const [alias, key] of Object.entries({
    hips: 'Hips',
    chest: 'Spine1',
    neck: 'Neck',
    head: 'Head',
    ...accessories,
  }))
    link(alias, bone(key))
  for (const [label, side] of [
    ['L', 'Left'],
    ['R', 'Right'],
  ]) {
    for (const [alias, key] of Object.entries({
      clavicle: 'Shoulder',
      arm: 'Arm',
      elbow: 'ForeArm',
      palm: 'Hand',
      leg: 'UpLeg',
      knee: 'Leg',
      boot: 'Foot',
      toe: 'ToeBase',
    }))
      link(alias + label, bone(side + key))
    link('talon' + label + '1', bone(side + 'HandMiddle1'))
  }
  // A frame in metres attached in bind space lets the face camera and
  // physics sample the tilted head independently of Mixamo bone roll.
  const face = new T.Object3D()
  face.position.fromArray(faceOrigin)
  root.add(face)
  root.updateMatrixWorld(true)
  bone('Head').attach(face)
  link('faceFrame', face)
  const mixer = new T.AnimationMixer(asset)
  const clips = ['Idle', 'Shamble', 'Lunge'].map((name) => {
    const track = mixer.clipAction(T.AnimationClip.findByName(animations, name)).play()
    track.paused = true
    return track
  })
  const phase = (i, t, weight) => {
    const clip = clips[i]
    clip.time = (t % 1) * clip.getClip().duration
    clip.setEffectiveWeight(weight)
  }
  const body = root.position,
    local = new V()
  const chest = joints.chest.child
  const chestPose = chest.quaternion.clone()
  const turn = new T.Quaternion()
  const right = new V(1, 0, 0).applyQuaternion(
    chest.getWorldQuaternion(new T.Quaternion()).invert(),
  )
  const roll = new V(0, 0, 1).applyQuaternion(chest.getWorldQuaternion(new T.Quaternion()).invert())
  const morph = skin.morphTargetDictionary
  const weights = skin.morphTargetInfluences
  const traceSurface = surfaceIndex(skin)
  // A conservative sphere follows the torso through pursuit and falls.
  // Three's default skinned bounds otherwise require posing every vertex.
  skin.frustumCulled = true
  skin.boundingSphere = new T.Sphere()
  const inverse = new T.Matrix4()
  let stale = true
  function sync(center, drop) {
    stale = true
    damage.value = a.flash
    root.updateMatrixWorld(true)
    skin.skeleton.update()
    const bounds = skin.boundingSphere
    bounds.center.copy(center)
    if (center === body) bounds.center.y += 0.89 * scale
    bounds.center.applyMatrix4(inverse.copy(skin.matrixWorld).invert())
    bounds.radius = 1.52 * scale / skin.matrixWorld.getMaxScaleOnAxis()
    shadow.set(center.x, body.y + drop, center.z)
  }
  const stride = strideLayer(joints)
  const crossing = traversalPose(root,'mixamorig')
  function animate(clock, full = false) {
    crossing.restore()
    stride.restore()
    const study = clock !== undefined
    const time = study ? clock : a.time
    const demo = full ? time % 4.6 : 0
    const attack = study
      ? full
        ? Math.max(0, (demo - 3) / 1.6)
        : (time % 3.7) / 3.7
      : a.swing > 0
        ? 1 - a.swing / 1.25
        : 0
    const lunge = ease(attack * 6) * ease((1 - attack) * 6)
    const walk = study ? (full ? 1 - lunge : 0) : a.walk * (1 - lunge)
    chest.quaternion.copy(chestPose)
    phase(0, time / 3.6, 1 - walk - lunge)
    phase(1, study ? time / 1.25 : a.step / (2 * Math.PI), walk)
    phase(2, attack, lunge)
    mixer.update(0)
    chestPose.copy(chest.quaternion)
    if (!study && a.stun > 0) {
      const flinch = Math.sin((Math.PI * a.stun) / 0.36)
      chest.quaternion.multiply(turn.setFromAxisAngle(right, -0.24 * flinch))
      chest.quaternion.multiply(turn.setFromAxisAngle(roll, a.hitSide * 0.23 * flinch))
    }
    if (!study && !a.traversal) stride.apply(a, walk)
    if (!study) crossing.apply(a.traversal)
    sync(body, 0)
  }
  const bind = skin.skeleton.bones.map((b) => ({
    b,
    p: b.position.clone(),
    q: b.quaternion.clone(),
    s: b.scale.clone(),
  }))
  function reset(wave = 1) {
    crossing.restore()
    a.traversal = null
    a.entry = null
    stride.restore()
    marks.reset()
    for (const clip of clips) clip.stop()
    for (const { b, p, q, s } of bind) {
      b.position.copy(p)
      b.quaternion.copy(q)
      b.scale.copy(s)
    }
    chestPose.copy(chest.quaternion)
    weights.fill(0)
    for (const clip of clips) {
      clip.reset().play()
      clip.paused = true
    }
    body.fromArray(spawn)
    root.scale.setScalar(scale)
    root.rotation.set(0, yaw, 0)
    const maxHp = (3 + Math.floor((wave - 1) / 4)) * profile.headshots
    Object.assign(a, {
      maxHp,
      hp: maxHp,
      delay,
      stun: 0,
      walk: 0,
      step: 0,
      fall: 0,
      swing: 0,
      hitSide: 0,
      time,
      flash: 0,
      roared: false,
      footfalls: 0,
      calls: 0,
    })
    animate()
  }
  function tick(dt, player, sim, move, play, harm) {
    if (!a.hp) return
    a.time += dt
    pursue(a, dt, player, sim, move, play, harm)
    animate()
  }
  function hit(ray) {
    if (!a.hp) return
    // Skip the full skinned bounds pass for actors well away from the ray.
    // Allow enough room for the longest reach as well as the planted feet.
    local.copy(body)
    local.y += scale * 0.9
    if (ray.ray.distanceSqToPoint(local) > (1.8 * scale) ** 2) return
    const p = traceSurface(ray, stale)
    stale = false
    if (!p) return
    face.worldToLocal(local.copy(p.point))
    const head =
      local.y > 0.006 && local.y < 0.39 && Math.abs(local.x) < 0.19 && Math.abs(local.z) < 0.19
    const side = T.MathUtils.clamp(root.worldToLocal(local.copy(p.point)).x / 0.175, -1, 1)
    return { a, head, side, point: p.point, distance: p.distance, surface: p }
  }
  function settle(elapsed, center) {
    a.fall = elapsed
    a.flash = Math.max(0, 1 - 8 * elapsed)
    const close = ease(elapsed / 0.35)
    weights[morph.BlinkL] = weights[morph.BlinkR] = close
    weights[morph.Snarl] *= 1 - close
    sync(center, ease(elapsed / 0.82))
  }
  const a = {
    id,
    headshots: profile.headshots,
    attackDamage: profile.attackDamage,
    wounds: marks,
    speed: profile.speed,
    voice: profile.voice,
    root,
    body,
    joints,
    reset,
    tick,
    hit,
    settle,
    animate,
    inspect: (_, clock, full) => animate(clock, full),
    // Each planted foot travels backward for 54% of the authored cycle.
    stride: (plantTravel * modelScale) / 0.54,
    mixamo: true,
    skin,
    accessories: Object.keys(accessories),
    expressions: weights,
  }
  reset()
  return a
}
