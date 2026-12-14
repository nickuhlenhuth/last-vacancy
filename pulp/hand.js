import * as T from 'three'
import { u } from './render.js'
import artwork from '../art/sidearm.webp'

// The illustrated first-person view has one intended camera. Project its
// colors onto a shaped foreground mesh in that camera's rest pose. Rigid
// wrist movements then change the perspective and catch the motel lights.
const size = 1254
const { sin, cos, PI, max, min } = Math
const surface = (x, y) => {
  const arm = Math.min(1, Math.max(0, (y - 444 - 0.27 * (x - 565)) / 175))
  const axis = Math.max(0, x - 108 + 0.31 * (y - 257))
  const ridge = Math.max(0, 1 - Math.abs(y - 178 - 0.296 * x) / 62)
  const top = 0.786 - 0.00052 * min(628, axis) - ridge * 0.009
  const cuff = Math.max(0, Math.min(1, (x + y - 1450) / 450))
  const round = Math.sqrt(max(0, 1 - ((x - y + 42) / 370) ** 2))
  const hand = 0.501 - 0.076 * round - 0.116 * cuff + 0.00013 * (564 - x)
  return (1 - arm) * top + arm * hand
}
const anchor = new T.Vector3(0.23, -0.167, -0.452)
function bindPoint(x, y) {
  const d = surface(x, y),
    scale = 2 * Math.tan((59 * PI) / 360)
  return new T.Vector3(
    d * scale * (0.133 + (0.734 * x) / size),
    d * scale * (0.002 - (0.734 * y) / size),
    -d,
  ).sub(anchor)
}
export async function handModel(scene) {
  const tex = await new T.TextureLoader().loadAsync(artwork)
  tex.anisotropy = 4
  const geo = new T.PlaneGeometry(1, 1, 74, 74)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const v = bindPoint(uv.getX(i) * size, (1 - uv.getY(i)) * size)
    position.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    uniforms: { image: { value: tex }, light: u.flash, storm: u.strike },
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 v;
      varying vec3 n;
      void main() {
        v=uv;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D image;
      uniform float light,storm;
      varying vec2 v;
      varying vec3 n;
      void main(){
        vec4 panel=texture2D(image,v);
        if(panel.a<.48)discard;
        vec3 c=panel.rgb;
        vec3 N=normalize(n);
        float glint=pow(max(0.,dot(N,normalize(vec3(-.51,.54,.66)))),6.);
        c+=vec3(.07,.14,.17)*glint*min(1.,c.g*2.);
        c+=vec3(1.,.51,.18)*light*(.16+.66*smoothstep(.72,.94,1.-v.x));
        c+=vec3(.26,.58,.8)*storm*(.4+.4*N.y);
        gl_FragColor=vec4(c,1.);
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  scene.add(mesh)
  const origin = bindPoint(111, 289)
  return (t, g, eye, tip) => {
    const k = g.kick,
      r = sin((PI * g.reload) / 0.95)
    const offset = min(0, (eye.aspect - 1.55) * 0.107)
    mesh.position.copy(anchor)
    mesh.position.x += offset + 0.003 * cos(t * 1.7) + g.sway + 0.017 * k + 0.052 * r
    mesh.position.y += 0.003 * sin(t * 2.14) + g.bob * 0.28 + 0.014 * k - 0.31 * r
    mesh.position.z += 0.044 * k + 0.038 * r
    mesh.rotation.set(
      0.147 * k - 0.71 * r + 0.007 * cos(t),
      -0.237 * r + 0.013 * sin(t * 0.97) - g.sway,
      -0.062 * k - 0.81 * r - 0.011 * sin(t * 1.8),
      'YXZ',
    )
    mesh.localToWorld(tip.copy(origin)).project(eye)
  }
}
