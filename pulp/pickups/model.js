import { modelBuffer } from '../model-buffer.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import source from '../models/pickups.glb'

// Preserve the two mask channels and the artist's material swatches. Combining
// rigid parts keeps even a scattering of forty-eight bank rolls cheap to draw.
export async function pickupModels(print, courtyard = false) {
  const { scene } = await new GLTFLoader().parseAsync(await modelBuffer(source), '')
  const mat = print.material('metal', '#ffffff', { baked: true })
  mat.vertexShader = 'attribute vec4 swatch; varying vec4 enamel;\n' + mat.vertexShader
    .replace('bindP=position;', 'bindP=position; enamel=swatch;')
  mat.fragmentShader = 'varying vec4 enamel;\n' + mat.fragmentShader
    .replace('vec3 pigment=base;', 'vec3 pigment=enamel.rgb;')
    .replace('gl_FragColor=vec4(max(c,ink*.7),1.);',
      'gl_FragColor=vec4(mix(max(c,ink*.7),pigment,enamel.a),1.);')
  if (courtyard)
    mat.fragmentShader = mat.fragmentShader.replace('layout(location=1) out vec4 surface;', 'vec4 surface;')
  function prop(name) {
    const root = scene.getObjectByName(name)
    const parts = []
    root.traverse(o => {
      if (!o.isMesh) return
      const { geometry, material } = o
      const color = material.color.clone().convertLinearToSRGB()
      const keep = { Ink: .93, Ivory: .72, Mint: .61, Gold: .38, Cherry: .34, Scarlet: .34,
        Sky: .6, Cobalt: .46 }[material.name] ?? .13
      const attr = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4)
      for (let i = 0; i < attr.count; i++) attr.setXYZW(i,color.r,color.g,color.b,keep)
      geometry.setAttribute('swatch', attr)
      parts.push(geometry)
    })
    const item = new T.Mesh(mergeGeometries(parts), mat)
    item.name = name
    item.scale.copy(root.scale)
    return item
  }
  return { aid: prop('FirstAid'), power: prop('Double'), cash: prop('Dollars'), ammo: prop('Ammo') }
}

// Keep the face readable even on the back walk of the motel.
export function floatItem(item, t) {
  item.rotation.set(-.14 + .045 * Math.sin(2*t), .42*Math.sin(1.65*t), -.105+.055*Math.cos(2*t), 'YXZ')
  item.position.y = .046 * Math.sin(3*t)
}
