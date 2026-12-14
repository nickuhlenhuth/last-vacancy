import { modelBuffer } from '../model-buffer.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import source from '../models/motel.glb'
import doorSource from '../models/motel-door.glb'

export const swingAngle = t => Math.PI/2 * T.MathUtils.smoothstep(t,0,1)

// One draw per furnished room. Keep the original linear color masks for
// contact and edge wear, plus the Blender swatch and its luminous fraction.
export async function motelKit(print, courtyard = false) {
  const [{scene}, leaf] = await Promise.all([source,doorSource].map(async file =>
    new GLTFLoader().parseAsync(await modelBuffer(file), '')))
  scene.add(leaf.scene)
  function part(names, type, suite = false) {
    const pieces = []
    for (const name of names) {
      scene.getObjectByName(name).traverse(o => {
        if (!o.isMesh) return
        const { geometry, material } = o
        const color = material.color.clone().convertLinearToSRGB()
        const keep = { Signal: 1, Lamp: 1, Ink: .95, Brass: .49 }[material.name] ?? .09
        const attr = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4)
        for (let i = 0; i < attr.count; i++) attr.setXYZW(i, color.r, color.g, color.b, keep)
        geometry.setAttribute('swatch', attr)
        pieces.push(geometry)
      })
    }
    const mat = print.material(type, '#ffffff', { baked: true })
    mat.vertexShader = 'attribute vec4 swatch; varying vec4 enamel;\n' + mat.vertexShader
      .replace('bindP=position;', 'bindP=position; enamel=swatch;')
    mat.fragmentShader = 'varying vec4 enamel;\n' + mat.fragmentShader
      .replace('vec3 pigment=base;', 'vec3 pigment=enamel.rgb;')
      .replace('gl_FragColor=vec4(max(c,ink*.7),1.);', `
        ${suite ? `
        vec3 delta=bindP-vec3(-.32,1.2,-3.68);
        float pool=max(.0,dot(normalize(-delta),bindN))/(.36+dot(delta,delta));
        float strip=1.-smoothstep(.36,1.03,abs(bindP.x+1.18));
        float door=strip*(1.-smoothstep(0.,3.,-bindP.z));
        c*=vec3(.71,.81,.9);
        c+=vec3(1.,.48,.14)*(pool*.95+.23*door)*(.49+.51*ao);
        ` : ''}
        gl_FragColor=vec4(mix(max(c,ink*.7),pigment,enamel.a),1.);`)
    if (courtyard)
      mat.fragmentShader = mat.fragmentShader.replace('layout(location=1) out vec4 surface;', 'vec4 surface;')
    const mesh = new T.Mesh(mergeGeometries(pieces), mat)
    mesh.name = names[0]
    return mesh
  }
  return {
    suite: part(['Suite', 'Bed', 'Lamp'], 'concrete', true),
    stairs: part(['Stairs'], 'metal'),
    shield: part(['Shield'], 'metal'),
    door: part(['Door'], 'wood'),
  }
}
