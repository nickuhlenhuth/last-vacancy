import * as T from 'three'
import { sampler } from './firing.js'

// The pack and the player's two wrists share the Blender timeline. Its final
// pose is the untouched carry pose so a swap, reset or scrub is reversible.
export const pulseFrames = [34, 45]

export function charger(prop, asset, colors, print) {
  const wrist = asset.scene.getObjectByName('ReloadWrist')
  const swing = wrist.getObjectByName('ChargeSwing')
  const panel = prop.getObjectByName('AccentShotgun')
  const meter = wrist.getObjectByName('Meter')
  const origin = swing.position.clone()
  const pivot = swing.getObjectByName('Enamel').position.clone().negate()
  const position = new T.Vector3()
  const rotation = new T.Quaternion()
  const tracks = [wrist, swing].map(o => sampler(asset.animations, 'Charge_' + o.name, o))
  prop.add(meter)
  meter.position.setScalar(0)
  const face = new T.Group()
  face.name = 'ChargeFace'
  panel.add(face)
  for (const part of [...swing.children]) {
    face.add(part)
    part.position.setScalar(0)
  }
  const lights = Array.from({ length: 4 }, (_, i) => colors.get('Lens' + i).uniforms.base.value)
  // Small four-point glints in the same ink as the flash. Their long axes
  // follow the enamel end cap so they can be inspected from either side.
  const geometry = new T.OctahedronGeometry(1)
  const white = print.material('burst','#fff9c1')
  const glints = lights.map((_, i) => {
    const spark = new T.Group()
    const sign = i % 2 ? 1 : -1
    spark.position.set(.83 * sign, i < 2 ? 1.38 : .38, -7.06)
    spark.rotation.z = sign * -.38
    for (const angle of [0, Math.PI / 2]) {
      const ray = new T.Mesh(geometry, white)
      ray.scale.set(.103, angle ? .42 : .68, .047)
      ray.rotation.z = angle
      spark.add(ray)
    }
    face.add(spark)
    return spark
  })
  const off = new T.Color().setRGB(.075,.15,.19)
  const lit = new T.Color().setRGB(1,.66,.065)
  const hot = new T.Color().setRGB(1,1,.81)
  const smooth = T.MathUtils.smoothstep
  function charge(t, loaded, reserve, target, aspect = 1, push = 0) {
    const frame = t * 60
    face.visible = frame > 7 && frame < 62
    for (let j = 0; j < lights.length; j++) {
      const age = frame - pulseFrames[j >> 1]
      const spark = glints[j]
      spark.visible = j >= loaded && j < loaded + reserve && age > -1 && age < 7
      if (spark.visible) spark.scale.setScalar(smooth(age,-1,1) * (1 - smooth(age,1,7)))
      const bulb = lights[j]
      if (j < loaded) bulb.copy(lit)
      else if (j < loaded + reserve && age >= -2) {
        bulb.copy(off).lerp(lit, smooth(age,-2,0))
        bulb.lerp(hot, smooth(age,-1,0) * (1 - smooth(age,0,6)))
      } else bulb.copy(off)
    }
    if (!target || !frame) return
    for (const pose of tracks) pose(t)
    const weight = smooth(frame,0,14) * (1 - smooth(frame,68,81)) * (1 - push)
    const narrow = 1 - smooth(aspect,.4,1.12)
    position.copy(wrist.position).multiplyScalar(prop.scale.x)
    const separate = smooth(frame,15,29) * (1 - smooth(frame,49,58))
    position.x -= narrow * .092
    position.y += narrow * separate * .065
    position.z -= narrow * .045
    target.position.lerp(position, weight)
    target.quaternion.slerp(wrist.quaternion, weight)

    // Move the full ribbed panel around the palm rather than its model origin.
    // The earlier firing track can still be settling on a manual reload.
    const residual = panel.position.z * (1 - smooth(frame,0,9))
    panel.quaternion.copy(swing.quaternion)
    panel.position.copy(swing.position).sub(origin).add(pivot)
      .sub(position.copy(pivot).applyQuaternion(panel.quaternion))
    panel.position.z += residual
    if (narrow) {
      // On a phone bring both gestures into the crop, maintaining contact
      // at either end. The left-hand solver uses this same transform.
      position.set(.122,-.124,0).multiplyScalar(narrow * separate / prop.scale.x)
        .applyQuaternion(rotation.copy(target.quaternion).invert())
      panel.position.add(position)
    }
  }
  return { panel, charge, lights, cell: asset.scene.getObjectByName('SpentCell') }
}
