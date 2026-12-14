import { modelBuffer } from '../model-buffer.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import source from '../models/counter.glb'

export async function counter(print, courtyard = false) {
  const { scene } = await new GLTFLoader().parseAsync(await modelBuffer(source), '')
  const paint = {
    Petrol: ['metal', '#18a4ac'],
    Cherry: ['metal', '#ee4324'],
    Mint: ['burst', '#7bffda'],
    Ochre: ['metal', '#ffb12e'],
  }
  const cache = new Map()
  scene.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (!cache.has(name)) {
      const mat = paint[name] ? print.material(...paint[name], { baked: true }) : print.swatch(name)
      if (courtyard)
        mat.fragmentShader = mat.fragmentShader.replace(
          'layout(location=1) out vec4 surface;',
          'vec4 surface;',
        )
      cache.set(name, mat)
    }
    o.material = cache.get(name)
  })
  return scene
}
