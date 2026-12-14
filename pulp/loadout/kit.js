import { modelBuffer } from '../model-buffer.js'
import { duration as tossTime } from './toss.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { motion } from './firing.js'
import { charger } from './charge.js'
import { exchange } from './rifle.js'
import rifle from '../models/rifle.glb'
import power from '../models/charge.glb'
import art from '../models/loadout.glb'

// Order here is also the keyboard, touch and mouse-wheel order.
export const slots = [
  { name: 'Pistol', model: 'Sidearm', size: 8, interval: 0.153, reload: 0.95, tip: [0, 2.14, -8.42] },
  {
    name: 'Shotgun', model: 'Shotgun', size: 4, interval: 0.74, reload: 1.35, tip: [0, 2.21, -23.7],
    framing: { yaw: 0.278, lead: 0.245, aimY: -0.134, aimZ: -0.143, aimPitch: 0.002 },
  },
  {
    name: 'Assault rifle', model: 'Rifle', size: 24, interval: 0.108, reload: 1.16, tip: [0, 2.18, -26.2],
    framing: { yaw: 0.264, lead: 0.23, aimY: -0.1414, aimZ: -0.133, aimPitch: -0.014 },
  },
  { name: 'Knife', model: 'Knife', interval: 0.46 },
  { name: 'Grenade', model: 'Grenade', size: 2, interval: tossTime },
]

const colors = {
  Brass: ['metal', '#ffb329'], Glint: ['burst','#fff1a5'],
  Nickel: ['metal', '#506880'], Cider: ['wood', '#c24a24'], Lagoon: ['metal', '#148e98'],
  Honey: ['metal', '#ffb524'], Ice: ['metal', '#b5d5dc'], Mint: ['burst', '#68ffe9'],
  Ivory: ['ink', '#fff7b8'], Scarlet: ['metal', '#ff3218'],
  Flame: ['metal', '#fc391a'], Blue: ['metal', '#2a3a4d'],
}

export async function rack(print, pistol) {
  const [{ scene, animations }, pack, swap] = await Promise.all([art, power, rifle].map(async source =>
    new GLTFLoader().parseAsync(await modelBuffer(source), '')))
  const cache = new Map()
  for (const model of [scene, pack.scene, swap.scene]) model.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (!cache.has(name)) {
      const pair = name.startsWith('Lens') ? ['ink', '#ffaa16'] : colors[name]
      cache.set(name, pair ? print.material(...pair, { baked: true }) : print.swatch(name))
    }
    o.material = cache.get(name)
  })
  const reload = exchange(swap)
  const props = slots.map(({ model }, i) => {
    const obj = i === 2 ? reload.prop : i ? scene.getObjectByName(model) : pistol
    obj.removeFromParent()
    obj.position.setScalar(0)
    return obj
  })
  props.pack = charger(props[1], pack, cache, print)
  props.rifle = reload
  props.motion = motion(props,animations,pistol.animations)
  return props
}

// The counter belongs to the local player. Background copies keep the
// original silhouette and never share the player's per-shot colors.
export function worldProp(prop) {
  const copy = prop.clone()
  if (prop.name === 'Rifle') {
    copy.getObjectByName('Discard').removeFromParent()
    const magazine = copy.getObjectByName('Magazine')
    magazine.visible = true
    magazine.position.copy(magazine.getObjectByName('MagazineArt').position).negate()
    magazine.quaternion.identity()
    copy.getObjectByName('AccentRifle').position.setScalar(0)
  }
  if (prop.name === 'Shotgun') {
    copy.getObjectByName('Meter')?.removeFromParent()
    copy.getObjectByName('ChargeFace')?.removeFromParent()
    const panel = copy.getObjectByName('AccentShotgun')
    panel.position.setScalar(0)
    panel.quaternion.identity()
  }
  return copy
}

// Shared action curve. Each rigid illustration pivots with the animated wrist.
export const arc = (t) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 2
