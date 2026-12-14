import * as T from 'three'

// The action is a pair of Blender tracks. The bright accents, wrist kick and
// free-flying objects live on the same clock, including when stepping frames.
export function brass(print) {
  const obj = new T.Group()
  const gold = print.material('metal', '#ffb32b'),
    dark = print.material('ink', '#351714')
  const rim = print.material('metal', '#ffdc76')
  const band = (radius, y, height, mat) => {
    const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, height, 16), mat)
    mesh.position.y = y
    obj.add(mesh)
  }
  band(0.18, 0, 0.62, gold)
  band(0.166, -0.336, 0.057, dark)
  band(0.194, -0.399, 0.069, rim)
  band(0.149, 0.312, 0.01, dark)
  band(0.102, -0.44, 0.015, gold)
  return obj
}

// Crisp, asymmetric comic rays with two overlapping colors. Avoid sprites so
// the silhouette and its occlusion still work with the camera at the side.
export function flare(print) {
  const burst = new T.Group()
  const hot = print.material('burst', '#fff6b3'),
    orange = print.material('burst', '#ff7512')
  const geometry = new T.OctahedronGeometry(1)
  function ray(tip, width, mat) {
    const mesh = new T.Mesh(geometry, mat)
    const dir = new T.Vector3(...tip)
    mesh.scale.set(width, width, dir.length() * 0.62)
    mesh.position.copy(dir).multiplyScalar(0.38)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir.normalize())
    burst.add(mesh)
  }
  ray([0, 0, -3.93], 0.88, orange)
  for (let i = 0; i < 11; i++) {
    const a = 2.4 * i
    const l = 1.41 + 0.79 * Math.sin(i * 4.32)
    ray(
      [Math.cos(a) * l, Math.sin(a) * l, -0.46 - (i % 4) * 0.47],
      0.128 + (i % 3) * 0.081,
      i % 2 ? orange : hot,
    )
  }
  ray([-0.69, -0.14, -3.53], 0.8, hot)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.45
    const spark = new T.Mesh(geometry, hot)
    const dir = new T.Vector3(Math.cos(a), Math.sin(a), -1.4).normalize()
    spark.position.copy(dir).multiplyScalar(2.48 + (i % 3) * 0.35)
    spark.scale.set(0.045, 0.045, 0.26)
    spark.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
    burst.add(spark)
  }
  burst.position.set(0, 2.14, -8.42)
  burst.visible = false
  return burst
}

export function action({ asset, clips, print, pivot }) {
  const mixer = new T.AnimationMixer(asset)
  const tracks = clips
    .filter((c) => c.name.startsWith('Fire_'))
    .map((clip) => {
      const playback = mixer.clipAction(clip).setLoop(T.LoopOnce, 1)
      playback.clampWhenFinished = true
      return playback
    })
  const prop = asset.getObjectByName('Sidearm')
  const marker = asset.getObjectByName('CaseFX')
  const reveal = 2 / 60
  const release = 5 / 60
  const burst = flare(print)
  prop.add(burst)
  const first = brass(print)
  const pool = Array.from({ length: 5 }, (_, i) => {
    const object = i ? first.clone() : first
    pivot.add(object)
    object.visible = false
    return {
      object,
      age: 2,
      start: new T.Vector3(),
      rotation: new T.Quaternion(),
      velocity: new T.Vector3(),
    }
  })
  let age = 1,
    count = 0,
    attached = null
  const launch = new T.Matrix4(),
    spin = new T.Euler(),
    orientation = new T.Quaternion()
  function revealCase() {
    const particle = attached
    // Evaluate the marker after both the clip and wrist pose. Work in orbit
    // space so the casing stays in the same place when the viewer rotates.
    marker.updateWorldMatrix(true, false)
    launch.copy(pivot.matrixWorld).invert().multiply(marker.matrixWorld)
    const u = T.MathUtils.clamp((age - reveal) / (release - reveal), 0, 1)
    const drift = u * u * u
    particle.start.set(0.21 * drift, -0.21 + 0.56 * u, 0.035 * drift).applyMatrix4(launch)
    spin.set(Math.PI / 2 - 0.19 * drift, 0.31 * drift, 0, 'YXZ')
    particle.rotation.setFromRotationMatrix(launch).multiply(orientation.setFromEuler(spin))
    particle.age = 0
    if (age < release - 1e-9) return
    // From this instant onward the parent animation no longer affects the flight.
    particle.velocity
      .set(
        13 + 1.6 * Math.sin(count * 7),
        5.3 + 0.71 * Math.cos(count * 3),
        4 + Math.sin(count * 2.2),
      )
      .transformDirection(launch)
      .multiplyScalar(14)
    attached = null
  }
  const flareCenter = new T.Vector3()
  return {
    project(eye) {
      if (print.uniforms.flash.value === 0) return
      burst.getWorldPosition(flareCenter).project(eye)
      print.uniforms.flareCenter.value.set(flareCenter.x * 0.5 + 0.5, flareCenter.y * 0.5 + 0.5)
    },
    get age() {
      return age
    },
    get untilRelease() {
      return attached ? release - age : Infinity
    },
    get count() {
      return count
    },
    get live() {
      return pool.filter((p) => p.object.visible).map((p) => p.object.position.toArray())
    },
    fire() {
      if (age < 0.34) return false
      count++
      age = 0
      attached = pool[(count - 1) % pool.length]
      attached.spin = 12 + Math.sin(count * 3.8) * 6
      for (const track of tracks) track.reset().play()
      return true
    },
    advance(dt) {
      age += dt
      mixer.update(dt)
      for (const p of pool) p.age += dt
      // Separate anticipation, recoil peak and a small damped overshoot.
      return age > 0.48 ? 0 : Math.sin(19 * age) * Math.exp(-10.4 * age) * 2.1
    },
    draw() {
      if (attached && age >= reveal) revealCase()
      burst.visible = age < 0.084
      burst.rotation.z = count * 2 + age * 11
      burst.scale.setScalar(Math.max(0.001, 1.35 - age * 16))
      print.uniforms.flash.value = Math.max(0, 1 - age * 7.8) ** 2
      for (const p of pool) {
        const t = p.age
        p.object.visible = t < 1.18
        if (!p.object.visible) continue
        p.object.position.copy(p.start).addScaledVector(p.velocity, t)
        p.object.position.y -= 14.8 * t * t
        spin.set(-t * 14, t * 19, -t * p.spin, 'YXZ')
        p.object.quaternion.setFromEuler(spin).multiply(p.rotation)
      }
    },
  }
}
