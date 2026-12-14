import * as T from 'three'
import { batch, print } from '../geometry.js'
import { textures } from '../render.js'

// Just one stretch of the motel walkway. The mirror can be cached between camera moves.
export async function lot() {
  const { room, atlas } = await textures()
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(52, 1, 0.03, 70)
  const mirrorCam = cam.clone()
  const mirror = new T.WebGLRenderTarget(768, 512)
  scene.background = new T.Color(0.026, 0.1, 0.15)
  const wall = new T.Group()
  scene.add(wall)
  wall.position.set(0, 0, -7.6)
  wall.rotation.y = -0.28
  const g = batch(wall),
    light = batch(wall, 3)
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.65
    print(wall, 4.65, 2.81, x, 1.51, 0, 0, room, i % 2 ? '#a8c3cd' : '#d5eee6')
    g.box(x, 1.57, -0.23, 4.66, 3.21, 0.44, '#215964')
    g.box(x, 0.09, 0.721, 4.65, 0.18, 1.44, '#426179')
    g.box(x, 1.44, 1.27, 0.137, 2.9, 0.15, '#ac4232')
    g.box(x, 0.12, 1.44, 4.65, 0.2, 0.11, '#fec04d')
    g.box(x, 2.99, 0.74, 4.65, 0.27, 1.56, '#273f58')
    light.box(x, 2.97, 1.53, 4.65, 0.033, 0.11, '#f5542f')
    light.box(x - 1.42, 2.57, 0.09, 1.08, 0.076, 0.08, '#ffec99')
    if (i % 2) light.box(x + 0.7, 2.16, 0.09, 1.94, 0.045, 0.08, '#42f6e5')
  }
  g.finish()
  light.finish()

  const clock = { value: 0 }
  const paving = new T.Mesh(
    new T.PlaneGeometry(58, 58).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { time: clock, paint: { value: atlas }, mirror: { value: mirror.texture } },
      vertexShader: `varying vec4 clip;varying vec3 p;
      void main(){p=position;clip=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_Position=clip;}`,
      fragmentShader: `
        uniform sampler2D paint,mirror;
        uniform float time;
        varying vec4 clip;
        varying vec3 p;
        void main(){
          vec2 plane=p.xz;
          vec2 screen=clip.xy/clip.w*.5+.5;
          vec3 tar=texture2D(paint,vec2(.003,.503)+.493*abs(fract(plane*.127)*2.-1.)).rgb;
          float grain=texture2D(paint,vec2(.508,.008)+.48*fract(plane*.118)).r;
          float ripple=sin(plane.y*92.+sin(plane.x*13.)+time*2.)*.3
                     +sin(plane.y*169.+plane.x*8.-time*3.7)*.22;
          vec2 offset=vec2(.018,.07)*(ripple+(grain-.45)*3.);
          vec3 reflection=texture2D(mirror,vec2(screen.x,1.-screen.y)+offset).rgb;
          vec3 c=tar*vec3(.31,.52,.69)+reflection*(.12+.54*grain);
          float wet=grain*.6+tar.b*.6;
          c+=vec3(.0,.63,.73)*wet*exp(-abs(plane.x+2.55+grain)*1.31);
          c+=vec3(.99,.13,.05)*wet*exp(-abs(plane.x-2.54+grain*.8)*1.83);
          vec2 curb=mat2(.961,-.276,.276,.961)*plane;
          float stripe=step(.968,fract((curb.x+.85)/3.57))*step(-5.1,curb.y)*step(curb.y,-1.63);
          c=mix(c,vec3(.95,.62,.21)*(.29+grain),stripe*smoothstep(.21,.43,grain+.11*ripple));
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  )
  scene.add(paving)
  function resize(gl, aspect) {
    for (const c of [cam, mirrorCam]) {
      c.aspect = aspect
      c.updateProjectionMatrix()
      c.position.set(0, 1.64, 0)
      c.rotation.set(-0.535, 0, 0, 'YXZ')
    }
    mirrorCam.position.y *= -1
    mirrorCam.rotation.x *= -1
    paving.visible = false
    gl.setRenderTarget(mirror)
    gl.render(scene, mirrorCam)
    gl.setRenderTarget(null)
    paving.visible = true
  }
  return { scene, cam, resize, clock }
}
