import * as T from 'three'
import { createPrint, inks } from './study/print.js'
import { loadNick } from './nick/model.js'
import { rack, slots, arc } from './loadout/kit.js'
import { accents } from './loadout/firing.js'
import { grips } from './loadout/grips.js'
import { seat, duration, wrist, release } from './loadout/toss.js'
import backdrop from '../art/motel.webp'
import { phase } from './traversal.js'

// Both cameras render the same skeleton, skin buffers and jacket material.
// For the near camera only, restrict the index list to the posed sleeve and
// hand. The support and throwing poses use separate sculpts of this sleeve.
function sleeve(mesh) {
  const geo = mesh.geometry
  const { skinIndex, skinWeight } = geo.attributes
  const matching = mesh.skeleton.bones.map((b) => /^Right(Hand|ForeArm|Arm)/.test(b.name))
  const retain = new Uint8Array(skinIndex.count)
  for (let i = 0; i < retain.length; i++) {
    let w = 0
    for (let j = 0; j < 4; j++)
      if (matching[skinIndex.getComponent(i, j)]) w += skinWeight.getComponent(i, j)
    retain[i] = Number(w > 0.7)
  }
  const ids = geo.index.array,
    keep = []
  for (let i = 0; i < ids.length; i += 3)
    if (retain[ids[i]] && retain[ids[i + 1]] && retain[ids[i + 2]])
      keep.push(ids[i], ids[i + 1], ids[i + 2])
  return new T.BufferAttribute(new ids.constructor(keep), 1)
}

export async function playerModel(hand, study = false) {
  const config = {
    ...inks,
    grain: 0.15,
    wear: 0.31,
    cool: 0.63,
    warm: 0.73,
    hatch: 0.36,
    dots: 0.24,
  }
  const print = createPrint(config)
  const [model, image] = await Promise.all([
    loadNick(print),
    new T.TextureLoader().loadAsync(backdrop),
  ])
  const { asset, attachment } = model
  const ages = new Float64Array(4)
  const impulse = new T.Vector3(), twist = new T.Quaternion()
  const registration = attachment.accessory.position.clone()
  const props = await rack(print, attachment.accessory)
  for (const p of props) {
    p.position.copy(registration)
    p.scale.copy(attachment.accessory.scale)
    attachment.shell.add(p)
  }
  const effects = accents(print, hand, study, slots, props.pack.cell, props.rifle)
  seat(props[4])
  const mesh = asset.getObjectByProperty('isSkinnedMesh', true)
  const full = mesh.geometry.index
  const arm = sleeve(mesh)
  const hands = await grips(attachment.shell,mesh,print,props.rifle)
  if (!study) asset.traverse((o) => {
    if (!o.isMesh) return
    // The courtyard renderer composites from a single color attachment.
    o.material.fragmentShader = o.material.fragmentShader.replace(
      'layout(location=1) out vec4 surface;',
      'vec4 surface;',
    )
  })
  const scene = model.scene
  const camera = new T.PerspectiveCamera(27, 1, 0.1, 100)
  const ratio = { value: 1 },
    origin = { value: new T.Vector2() },
    feet = { value: [new T.Vector2(), new T.Vector2()] }
  const sheet = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { image: { value: image }, ratio, origin, feet },
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;
      uniform sampler2D image;
      uniform float ratio;
      uniform vec2 origin,feet[2];
      float shadow(vec2 q,vec2 foot) {
        vec2 v=(q-foot)*vec2(ratio,1.);
        return exp(-dot(v*vec2(10.,62.),v*vec2(10.,62.)));
      }
      void main(){
        vec2 uv=st-.5;
        uv*=min(vec2(1.),vec2(ratio/1.7778,1.7778/ratio));
        uv+=vec2(.5,.5);
        vec3 c=texture2D(image,uv).rgb;
        vec2 d=(st-origin)*vec2(ratio,1.);
        float spot=exp(-dot(d,d)*3.6);
        float vignette=smoothstep(.16,.96,length(d));
        c=c*vec3(.55,.69,.75)*(.47+.53*spot);
        c+=vec3(.02,.14,.15)*spot*(.55+st.y*.45);
        c=mix(c,vec3(.012,.031,.055),.57*vignette);
        c*=1.-.87*max(shadow(st,feet[0]),shadow(st,feet[1]));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  sheet.renderOrder = -100
  sheet.frustumCulled = false
  scene.add(sheet)
  const projected = new T.Vector3()
  const target = new T.Object3D()
  const carryInverse = new T.Matrix4()
  const marker = new T.Vector3()
  let selecting,
    previous = 0,
    angle = 0
  function showSelection(on, reset = false) {
    if (selecting === on && !reset) return
    selecting = on
    hands(0,0)
    asset.matrixAutoUpdate = true
    asset.position.set(0, 0, 0)
    asset.rotation.set(0, 0, 0)
    asset.scale.setScalar(on ? 5 : 1)
    model.equipped = !on
    mesh.geometry.setIndex(on ? full : arm)
    ;(on ? scene : hand).add(asset)
    model.seek(0)
    if (on) angle = 0
    else {
      asset.updateMatrixWorld(true)
      carryInverse.copy(attachment.shell.matrixWorld).invert()
      asset.matrixAutoUpdate = false
    }
  }
  function update(g, eye, tip) {
    const t = g.clock
    const dt = Math.max(0, Math.min(0.08, t - previous))
    previous = t
    print.sync(1, 0)
    print.uniforms.flash.value = g.fire / 0.105
    if (selecting) {
      const preview = g.run?.avatar?.preview(scene) ?? model
      asset.visible = preview === model
      const mobile = g.w < g.h * 0.89
      const x = mobile ? 0.51 : 0.701
      let y = mobile ? 0.383 : 0.485
      let screenH = mobile ? Math.min(0.512, (g.w / g.h) * 1.29) : 0.855
      if (mobile && g.run) {
        // Reserve the room header and three cards, including the rotation hint.
        // The check-in type scales with min(1vw, .56vh).
        const room = document.body.classList.contains('in-room')
        const unit = Math.min(g.w / g.h, .56) / 100
        const top = room ? .135 + 70 / g.h : .065 + 30 / g.h
        const bottom = 1 - unit * (room ? 63 : 71)
        y = (top + bottom) / 2
        screenH = Math.min(screenH, bottom - top)
      }
      preview.asset.rotation.y = 0.48 + angle + 0.033 * Math.sin(t * 0.89)
      preview.update(dt)
      camera.aspect = ratio.value = g.w / g.h
      origin.value.set(x, 1 - y)
      camera.position.set(
        0,
        4.52,
        4.54 / (Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) * screenH),
      )
      camera.setViewOffset(g.w, g.h, (0.5 - x) * g.w, (0.5 - y) * g.h, g.w, g.h)
      camera.updateMatrixWorld()
      preview.feet.forEach((bone, i) => {
        bone.getWorldPosition(projected).setY(0).project(camera)
        feet.value[i].set(0.5 + 0.5 * projected.x, 0.5 + 0.5 * projected.y)
      })
      return { scene, camera }
    }
    asset.visible = true
    g.run?.avatar?.place(g, dt)
    // Blend camera-relative poses on the same wrist attachment. While aiming
    // the centre of the screen stays clear even as Nick walks or strafes.
    const i = g.slot
    const framing = slots[i].framing
    const elapsed = g.toss > 0 ? duration-g.toss : 0
    props.forEach((p, j) => {
      p.visible = i === j && (i !== 4 || (g.toss && elapsed < release) || (g.stock[4] > 0 && (!g.toss || elapsed >= .597)))
    })
    const aim = i < 3 ? T.MathUtils.smoothstep(g.focus, 0, 1) : 0
    for (let j=0; j<ages.length; j++) ages[j] = t - (g.fireTimes?.at(-1-j) ?? -100)
    const kick = props.motion(i,ages[0])
    const push = g.thrust,
      r = i === 0 ? Math.sin((Math.PI * g.reload) / slots[i].reload) * (1 - push) : 0,
      run = g.sprint * (1 - push) * (1 - g.kick)
    const x = Math.min(0.209, 0.163 * eye.aspect)
    const sway = 0.003 * Math.cos(1.7 * t) + g.sway + 0.024 * run * Math.cos(g.step)
    const bob = 0.003 * Math.sin(2.14 * t) + (0.28 + 0.48 * run) * g.bob
    const mix = (hip, focused) => T.MathUtils.lerp(hip, focused, aim)
    const roll = -0.077 - 0.011 * Math.sin(t * 1.8)
    if (framing) {
      // Rotate the whole foreground rig around a point beyond the artwork.
      // Its projection stays on the centre dot through breathing, strafing
      // and portrait framing. The visible end stops short of the reticle.
      const pitch = 0.132 + 0.006 * Math.cos(t) - 1.3 * bob
      const yaw = framing.yaw * Math.min(1, eye.aspect * 0.81) + 1.3 * sway
      target.rotation.set(pitch, yaw, roll, 'YXZ')
      marker.fromArray(slots[i].tip).multiplyScalar(props[i].scale.x).add(registration)
      marker.z -= framing.lead
      marker.applyQuaternion(target.quaternion)
      // Centre the teal window or leave the gold tabs just below the dot.
      target.position.set(
        mix(-marker.x, -registration.x),
        mix(-marker.y, framing.aimY),
        mix(-0.326, framing.aimZ),
      )
      target.rotation.set(
        mix(pitch, framing.aimPitch),
        mix(yaw, 0),
        mix(roll, 0),
        'YXZ',
      )
    } else {
      const k = g.kick * (1 - 0.42 * aim)
      target.position.set(
        mix(x + sway, 0.0035) + 0.019 * k - 0.086 * r,
        mix(-0.168 + bob, -0.132) + 0.014 * k - 0.067 * r,
        -0.37 + 0.047 * aim + 0.044 * k + 0.038 * r,
      )
      target.rotation.set(
        mix(0.092 + 0.007 * Math.cos(t), 0.016) + 0.157 * k + 0.28 * r,
        mix(0.35 + 0.013 * Math.sin(0.97 * t) - g.sway, 0) + 0.4 * r,
        mix(roll, 0) - 0.06 * k - 0.84 * r,
        'YXZ',
      )
    }
    target.position.x -= 0.046 * run + 0.11 * push
    target.position.y += -0.069 * run + 0.044 * push - (0.019 * g.land + 0.003 * g.lift) * (1 - aim)
    target.position.z -= 0.19 * push
    target.rotation.x -= 0.25 * run
    target.rotation.y += 0.49 * run + 0.9 * push
    target.rotation.z -= 0.33 * run + 0.66 * push
    if (framing) {
      // Travel down the local axis before tilting. Dampen while focused.
      const power = 1 - 0.43 * aim
      target.position.addScaledVector(impulse.copy(kick.position).applyQuaternion(target.quaternion),
        power * attachment.accessory.scale.x)
      target.quaternion.multiply(twist.identity().slerp(kick.quaternion,power))
    } else if (i === 3) {
      const cut = arc(g.slash / slots[i].interval)
      target.position.x += 0.025 - 0.274 * cut
      target.position.y += 0.039 * cut - 0.01
      target.position.z -= 0.056 * cut
      target.rotation.set(-0.64 + 0.52 * cut, 0.92 - 0.78 * cut, 0.19 + 0.81 * cut, 'YXZ')
    } else if (i === 4) {
      if (g.toss) wrist(target, elapsed, eye.aspect)
      else {
        target.position.x += Math.min(1,eye.aspect*.94)*.175-x
        target.position.y += .006
        target.rotation.z -= .32
        target.rotation.y += .4
      }
      if (!g.stock[4] && !g.toss) target.position.y -= 0.35
    }
    if (i === 1) {
      const time = g.reload ? slots[i].reload - g.reload : 0
      props.pack.charge(time, g.stock[i], g.reserve?.[i] ?? slots[i].size, target, eye.aspect, push)
    }
    if (i === 2) props.rifle.reload(g.reload ? 1 - g.reload / slots[i].reload : 0, target, eye.aspect, push)
    const draw = T.MathUtils.smoothstep(g.drawTime, 0, 0.18)
    target.position.y -= draw * 0.29
    target.rotation.z -= draw * 0.38
    if (g.traversal) {
      const { blend, impact } = phase(g.traversal)
      target.position.y -= blend * .65 + impact * .05
      target.rotation.z -= blend * .38
    }
    hands(i, elapsed, target, props.pack.panel)
    effects(g, target, ages, eye.aspect)
    target.updateMatrix()
    asset.matrix.multiplyMatrices(target.matrix, carryInverse)
    asset.updateMatrixWorld(true)
    if (slots[i].tip) props[i].localToWorld(tip.copy(marker.fromArray(slots[i].tip))).project(eye)
    return null
  }
  return {
    update,
    showSelection,
    rotate(dx) {
      angle += dx * 0.009
    },
    print,
    model,
    props,
    arm,
    full,
  }
}
