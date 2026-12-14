import * as T from 'three'
import { heightAt } from './motel/layout.js'
import { bloodArt, paintSpray, spray } from '../src/blood.js'

// Batch every airborne stroke and ground mark into one depth-tested draw.
// Face the camera for ink in flight, then stamp the pavement in world space.
export function blood(scene) {
  const capacity = 2048
  const geometry = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry()
  geometry.setIndex(plane.index)
  for (const name of ['position', 'uv']) geometry.setAttribute(name, plane.attributes[name])
  const data = new T.InstancedInterleavedBuffer(new Float32Array(capacity * 8), 8)
  data.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('anchor', new T.InterleavedBufferAttribute(data, 4, 0))
  geometry.setAttribute('trail', new T.InterleavedBufferAttribute(data, 4, 4))
  const map = new T.CanvasTexture(bloodArt())
  map.anisotropy = 4
  const material = new T.ShaderMaterial({
    uniforms: { art: { value: map } },
    vertexShader: `
      attribute vec4 anchor, trail;
      varying vec2 st;
      varying float shade;
      void main() {
        float tile = trail.w;
        st = vec2((tile + uv.x) * .25, uv.y);
        float width = anchor.w;
        vec4 head = viewMatrix * vec4(anchor.xyz, 1.);
        if (tile > 2.5) {
          float a = trail.x;
          vec2 delta = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
          head += viewMatrix * vec4(delta.x * width, 0., delta.y * width * .8, 0.);
          shade = 1.;
        } else {
          vec3 path = mat3(viewMatrix) * trail.xyz;
          float len = length(path.xy);
          vec2 dir = len > .0001 ? path.xy / len : vec2(1., 0.);
          float nearFade = smoothstep(.23, .79, -head.z);
          head.xyz -= path * (1. - uv.x) * nearFade;
          head.xy += (dir * position.x + vec2(-dir.y, dir.x) * position.y)
                    * width * nearFade;
          shade = .94 + .11 * step(.5, tile);
        }
        gl_Position = projectionMatrix * head;
      }`,
    fragmentShader: `
      uniform sampler2D art;
      varying vec2 st;
      varying float shade;
      void main() {
        vec4 c = texture2D(art, st);
        if (c.a < .36) discard;
        gl_FragColor = vec4(c.rgb * shade, 1.);
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)
  const bursts = []
  let count = 0
  function stroke(tile, x, y, z, w, dx, dy, dz) {
    if (count === capacity) return
    const i = count++ * 8, a = data.array
    a[i] = x
    a[i + 1] = y
    a[i + 2] = z
    a[i + 3] = w
    a[i + 4] = dx
    a[i + 5] = dy
    a[i + 6] = dz
    a[i + 7] = tile
  }
  let last = -1
  return {
    setColor(color) {
      map.image = bloodArt(color)
      map.needsUpdate = true
    },
    add(point, yaw, kind, clock, random, floor = 0) {
      if (bursts.length === 24) bursts.shift()
      const burst = spray({ x:point.x, y:point.y-floor, z:point.z }, yaw, kind, clock, random)
      // Solve the flight in floor-local coordinates. Keep upper stains on
      // their deck and discard marks that would extend out into empty air.
      burst.draw = (tile,x,y,z,...rest) => {
        if (tile === 3 && floor > 0 && Math.abs(heightAt(x,z,floor)-floor) > .01) return
        stroke(tile,x,y+floor,z,...rest)
      }
      bursts.push(burst)
      last = -1
    },
    reset() {
      bursts.length = 0
      mesh.visible = false
      count = 0
      last = -1
    },
    draw(clock) {
      if (!bursts.length || clock === last || (last > bursts.at(-1).clock + 2.3 && clock > last)) return
      last = clock
      count = 0
      for (const burst of bursts) paintSpray(burst, clock, burst.draw)
      geometry.instanceCount = count
      mesh.visible = count > 0
      data.clearUpdateRanges()
      data.addUpdateRange(0, count * 8)
      data.needsUpdate = true
    },
    get count() { return count },
  }
}
