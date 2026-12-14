import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { animateNick } from '../nick/model.js'
import { teammateCarry } from '../nick/teammate.js'
import { kneeling } from '../nick/kneel.js'
import { survivorSteps } from '../survival/stride.js'
import { traversalPose } from '../traversal-pose.js'
import { headroom } from '../traversal.js'
import { u } from '../render.js'
import { decal } from '../geometry.js'
import { star } from '../../src/paint.js'
import { slots, worldProp } from '../loadout/kit.js'

// Clone the existing full-body rigs, sharing geometry, maps and motion
// clips. Each seat needs independent bones and animation time.
export function teammates(scene, survivor, player, sources) {
  const pool = [0,1].map(() => {
    const shadow = new T.Vector3(100,0,100)
    u.shadowPositions.value.push(shadow)
    return { shadow, variants: [] }
  })
  const spark = new T.SpriteMaterial({
    map: decal(128,128,c => {
      star(c,64,64,63,'#ff7e1c','#180e1a')
      star(c,64,64,42,'#fff3a2')
    }), depthWrite: false,
  })
  function create(variant) {
    const source = sources[variant]
    const asset = clone(source.asset)
    asset.scale.setScalar(1)
    asset.visible = false
    scene.add(asset)
    const skin = asset.getObjectByProperty('isSkinnedMesh', true)
    skin.layers.set(0)
    const props = survivor.props.map(worldProp)
    const attachment = teammateCarry(asset, props)
    const model = animateNick(asset, source.animations, asset, attachment)
    const pose = kneeling(asset), steps = survivorSteps(asset)
    const crossing = traversalPose(asset)
    const flash = new T.Sprite(spark)
    flash.scale.setScalar(.36)
    asset.add(flash)
    const last = new T.Vector3()
    let lowered = 0
    function draw(p, dt, shadow) {
      const { body, hero } = p
      crossing.restore()
      pose.restore()
      steps.restore()
      if (!asset.visible || last.distanceToSquared(body) > 4) last.copy(body)
      asset.position.copy(last).lerp(body, 1 - Math.exp(-dt * 32))
      const distance = asset.position.distanceTo(last)
      last.copy(asset.position)
      shadow.copy(last)
      asset.visible = player.distanceTo(last) > .72 && !p.dead
      if (p.dead) shadow.set(100,0,100)
      if (!asset.visible) return
      asset.rotation.y = hero.traversal?.yaw ?? hero.yaw + Math.PI
      const helping = p.help != null
      lowered = T.MathUtils.clamp(lowered + dt * (!hero.hp || helping ? 3 : -3), 0, 1)
      model.equipped = !lowered && !hero.traversal
      const clip = lowered || hero.traversal ? 'Idle' : hero.height ? 'Jump' : hero.duck > .5 && !headroom(body) ? 'Creep'
        : distance < dt * .12 ? 'Idle' : hero.sprint > .5 ? 'Run' : 'Walk'
      model.play(clip)
      if (clip === 'Jump') {
        model.seek(.32 + .33 * T.MathUtils.clamp((3.8 - hero.lift)/7.6, 0, 1))
        asset.position.y += hero.height - .28 * Math.sin(Math.PI * (model.phase - .32)/.33)
      } else {
        const stride = clip === 'Run' ? 2.092 : clip === 'Creep' ? .778 : 1.097
        model.update(clip === 'Idle' ? dt : distance * model.duration / stride, dt)
        if (!hero.traversal) steps.apply()
      }
      pose.apply(lowered, helping)
      if (!lowered) crossing.apply(hero.traversal)
      const slot = hero.slot
      props.forEach((prop,i) => prop.visible = i === slot)
      flash.visible = model.equipped && p.flash > 0 && slot < 3
      if (model.equipped && slot < 3) {
        attachment.raise(T.MathUtils.clamp(hero.pitch, -.86, .86), p.flash)
        if (flash.visible) asset.worldToLocal(props[slot].localToWorld(flash.position.fromArray(slots[slot].tip)))
      }
    }
    return { asset, draw }
  }
  function hide() {
    for (const { shadow, variants } of pool) {
      shadow.set(100,0,100)
      variants.forEach(model => model.asset.visible = false)
    }
  }
  function assign(others) {
    hide()
    others.forEach((p,i) => {
      const { variants, shadow } = pool[i]
      const v = p.choice
      const model = variants[v] ??= create(v)
      p.draw = (dt,watching) => {
        model.draw(p,dt,shadow)
        if (watching) model.asset.visible = false
      }
    })
  }
  return { assign, hide }
}
