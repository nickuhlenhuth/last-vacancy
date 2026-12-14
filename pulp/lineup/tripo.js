import * as T from 'three'
import { handWeights, printVertex, printFragment } from '../tripo-print.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import clerk from '../../comparisons/tripo/clerk-tripo.glb'
import clerkMotion from '../../comparisons/tripo/clerk-motion.glb'
import waitress from '../../comparisons/tripo/waitress-tripo.glb'
import waitressMotion from '../../comparisons/tripo/waitress-motion.glb'
import male from '../../comparisons/tripo/male-tripo.glb'
import maleMotion from '../../comparisons/tripo/male-motion.glb'
import female from '../../comparisons/tripo/female-tripo.glb'
import femaleMotion from '../../comparisons/tripo/female-motion.glb'
import garageMotion from '../../comparisons/tripo/garage-motion.glb'
import varsityMotion from '../../comparisons/tripo/varsity-motion.glb'
import touristMotion from '../../comparisons/tripo/tourist-motion.glb'
import rosieMotion from '../../comparisons/tripo/rosie-motion.glb'
import punkMotion from '../../comparisons/tripo/punk-motion.glb'
import joggerMotion from '../../comparisons/tripo/jogger-motion.glb'

const studies = {
  clerk: {
    source: clerk, animated: clerkMotion,
    face: [-0.055, 1.46, 0.299], hand: [-0.33, 0.5, 0.11],
  },
  waitress: {
    source: waitress, animated: waitressMotion,
    face: [0.045, 1.355, 0.34], hand: [-0.228, 0.496, 0.161],
  },
  male: {
    source: male, animated: maleMotion, base: true,
    face: [0, 1.57, 0.045], hand: [-0.38, 0.84, -0.03],
  },
  female: {
    source: female, animated: femaleMotion, base: true,
    face: [0, 1.56, 0.028], hand: [-0.38, 0.84, -0.062],
  },
}
studies.garage = { ...studies.male, animated: garageMotion }
studies.varsity = { ...studies.female, animated: varsityMotion }
studies.tourist = { ...studies.male, animated: touristMotion }
studies.rosie = { ...studies.female, animated: rosieMotion }
studies.punk = { ...studies.male, animated: punkMotion }
studies.jogger = { ...studies.female, animated: joggerMotion }

// Both views share the camera, baked color and clay shader. Only the motion
// copy has a skeleton, cavity tint, and corrective shape keys.
export async function tripoModel(silhouette, rigged, actor, scale = 1) {
  const { source, animated, base, face: focus, hand: palm } = studies[actor]
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene, animations } = await loader.parseAsync((rigged ? animated : source).buffer, '')
  const clay = { value: false }
  scene.scale.setScalar(1.7 * scale)
  scene.rotation.y = -Math.PI / 2
  let skin, triangles = 0
  scene.traverse((o) => {
    if (!o.isMesh) return
    triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3
    if (o.isSkinnedMesh) {
      skin = o
      handWeights(o)
      o.frustumCulled = false
    }
    const texture = o.material.map
    texture.anisotropy = 4
    o.material = new T.ShaderMaterial({
      defines: o.geometry.attributes.uv1 ? { PRINT_MASKS: 1, BASE_RIG: !!base } : {},
      side: T.DoubleSide,
      vertexColors: !!o.geometry.attributes.color,
      uniforms: { art: { value: texture }, clay, silhouette },
      vertexShader: `
        #include <common>
        ${printVertex}
        #include <morphtarget_pars_vertex>
        #include <skinning_pars_vertex>
        varying vec2 st;
        varying vec3 N, tint;
        varying float depth;
        void main(){
          st=uv;
          capturePrint();
          tint=vec3(1.);
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            tint=color.rgb;
          #endif
          #ifdef BASE_RIG
            tint=vec3(color.r);
          #endif
          #include <beginnormal_vertex>
          #include <morphnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <morphtarget_vertex>
          #include <skinning_vertex>
          N=normalMatrix*objectNormal;
          vec4 P=modelViewMatrix*vec4(transformed,1.);
          depth=-P.z;
          gl_Position=projectionMatrix*P;
        }`,
      fragmentShader: `
        varying vec2 st;
        varying vec3 N, tint;
        varying float depth;
        uniform sampler2D art;
        uniform bool clay,silhouette;
        ${printFragment}
        layout(location=1) out vec4 contour;
        void main(){
          vec3 normal=normalize(N);
          float key=dot(normal,normalize(vec3(-.48,.78,.59)));
          vec3 pigment=sRGBTransferOETF(vec4(tint,1.)*texture2D(art,st)).rgb;
          pigment=inkSurface(pigment,normal,key);
          if(clay) pigment=vec3(.90,.79,.67)*(.22+.75*max(0.,key)) + vec3(.12,.22,.29)*max(0.,normal.x);
          if(silhouette) pigment=vec3(.98,.94,.83);
          gl_FragColor=vec4(pigment,1.);
          contour=vec4(normal*.5+.5,depth/6.);
        }`,
    })
  })
  const model = {
    scene,
    clay,
    triangles,
    center: new T.Vector3(0, 0.85 * scale, 0),
    face: new T.Vector3(...focus).multiplyScalar(scale),
    hand: new T.Vector3(...palm).multiplyScalar(scale),
  }
  if (!rigged) return model
  const bone = (key) => skin.skeleton.bones.find((b) => b.name.endsWith('mixamorig' + key))
  scene.updateMatrixWorld(true)
  const head = bone('Head'),
    wrist = bone('RightHand')
  const face = head.worldToLocal(model.face.clone()),
    hand = wrist.worldToLocal(model.hand.clone())
  // Keep finger curl independent of the body action. Map a palm-relative
  // flexion axis through each joint's own rest rotation on both hands.
  const fingers = []
  for (const [side, sign] of [
    ['Right', -1],
    ['Left', 1],
  ]) {
    for (const [index, digit] of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].entries()) {
      for (let i = 1; i <= 3; i++) {
        const joint = bone(side + 'Hand' + digit + i)
        const axis =
          base
            ? new T.Vector3(-1, 0, 0)
            : index === 0
            ? new T.Vector3(0.8, 0.35 * sign, sign)
            : new T.Vector3(0.45, 0.06 * sign, -sign)
        axis.normalize().applyQuaternion(joint.getWorldQuaternion(new T.Quaternion()).invert())
        fingers.push({
          joint,
          axis,
          rest: joint.quaternion.clone(),
          sample: joint.quaternion.clone(),
          splay: i === 1 ? [-0.33, -0.19, -0.032, 0.09, 0.23][index] : 0,
          lateral: new T.Vector3(1, 0, 0).applyQuaternion(
            joint.getWorldQuaternion(new T.Quaternion()).invert(),
          ),
          angle: (index === 0 ? 0.42 : 1) * [0, 0.58, 0.66, 0.38][i],
        })
      }
    }
  }
  const mixer = new T.AnimationMixer(scene)
  let active
  const q = new T.Quaternion()
  const smooth = T.MathUtils.smoothstep
  const weights = skin.morphTargetInfluences
  const auto = weights.slice()
  const keys = skin.morphTargetDictionary
  const clips = [
    null,
    ...['Idle', 'Shamble', 'Lunge'].map((name) => T.AnimationClip.findByName(animations, name)),
  ]
  model.duration = (mode) => clips[mode]?.duration ?? 0
  model.pose = ({ mode, clock, mouth, eyes, grip }) => {
    // Put the previous clip sample back before Three evaluates any
    // unchanged tracks. A paused manual adjustment must never leak into Auto.
    weights.splice(0, auto.length, ...auto)
    for (const f of fingers) f.joint.quaternion.copy(f.sample)
    const clip = clips[mode]
    if (clip !== (active?.getClip() ?? null)) {
      active?.stop()
      active = clip ? mixer.clipAction(clip).play() : null
    }
    const t = clip ? (clock % clip.duration) / clip.duration : 0
    if (active) mixer.setTime(clock)
    for (const f of fingers) f.sample.copy(f.joint.quaternion)
    auto.splice(0, weights.length, ...weights)
    const thrust = mode === 3 ? smooth(t, 0.235, 0.42) * (1 - smooth(t, 0.53, 0.86)) : 0
    const beat = Math.sin(t * Math.PI * 2)
    const open = mouth ?? (1 + weights[keys.Snarl] - weights[keys.Clench]) * 0.5
    const animatedCurl = mode ? 0.46 + 0.18 * beat - 0.31 * thrust : 0.36
    const curl = grip ?? animatedCurl
    if (mouth != null) {
      weights[keys.Clench] = Math.max(0, 1 - 2 * open)
      weights[keys.Snarl] = Math.max(0, 2 * open - 1)
    }
    if (eyes != null) weights[keys.BlinkR] = weights[keys.BlinkL] = eyes
    if (grip != null)
      for (const f of fingers) {
        if (actor === 'waitress' || base) {
          // Retain the individual splay targets baked into the reach.
          f.joint.quaternion.multiply(q.setFromAxisAngle(f.axis, (curl - animatedCurl) * f.angle))
          continue
        }
        f.joint.quaternion
          .copy(f.rest)
          .multiply(q.setFromAxisAngle(f.axis, (curl - 0.36) * f.angle))
        if (f.splay)
          f.joint.quaternion.multiply(q.setFromAxisAngle(f.lateral, f.splay * thrust * (1 - curl)))
      }
    head.localToWorld(model.face.copy(face))
    wrist.localToWorld(model.hand.copy(hand))
    return { open, curl, t }
  }
  return model
}
