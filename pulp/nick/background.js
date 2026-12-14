import * as T from 'three'
import { lot } from '../study/lot.js'

// Render the printed paper, studio or motel behind the same ground contacts.
// Project into the turntable's floor plane so shadows track the heels on orbit.
export async function background(print) {
  const motel = await lot()
  const paper = new T.Scene()
  const uniforms = {
    tile: print.uniforms.tile,
    mode: { value: 0 },
    camPos: { value: new T.Vector3() },
    rays: { value: new T.Matrix4() },
    feet: { value: [new T.Vector3(), new T.Vector3()] },
    aspect: { value: 1 },
  }
  const plane = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec2 st;
      void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `
      varying vec2 st;
      uniform mat4 rays;
      uniform sampler2D tile;
      uniform vec3 camPos,feet[2];
      uniform int mode;
      uniform float aspect;
      float contact(vec2 p, vec3 foot) {
        vec2 d=(p-foot.xz)/vec2(.56,.89);
        return exp(-dot(d,d)*1.14)*exp(-max(0.,foot.y-.5)*2.);
      }
      void main() {
        vec2 uv=(st-.5)*vec2(aspect,1.);
        vec3 dir=(rays*vec4(st*2.-1.,0.,1.)).xyz;
        vec2 pos=camPos.xz-dir.xz*(camPos.y/min(-.0001,dir.y));
        vec4 g=texture2D(tile,uv*.58);
        vec2 p=pos-vec2(1.16,-.5);
        float scratch=texture2D(tile,vec2(p.x*.025,(p.y+.23*p.x)*.48)).r;
        float pool=length(vec2(p.x*.337,(p.y+.23*p.x)*.79));
        float stroke=texture2D(tile,vec2(p.x*.017,(p.y+.23*p.x)*.24)).g;
        float edge=pool+.86*(scratch-.5)+.34*(stroke-.5)+.12*(g.g-.5);
        float h=(.29+.55*scratch)*(1.-smoothstep(.75,1.08,edge));
        if(mode==2)h=.87*(1.-smoothstep(.7,.84,edge))+.08*(1.-smoothstep(.8,1.27,pool));
        float shadow=max(.92*max(contact(pos,feet[0]),contact(pos,feet[1])),h);
        shadow*=step(dir.y,-.0001)*step(0.,camPos.y);
        if(mode==0){
          gl_FragColor=vec4(.015,.022,.046,.95*shadow);
          return;
        }
        float r=length(uv*vec2(1.02,.79));
        float halftone=smoothstep(.18,.36,length(fract(mat2(.86,.5,-.5,.86)*uv*112.)-.5));
        vec3 c;
        if(mode==1){
          c=mix(vec3(.035,.093,.147),vec3(.14,.435,.46),exp(-4.1*r*r));
          c*=1.-(.08+.14*r)*halftone;
        } else {
          c=mix(vec3(1.,.918,.762),vec3(.805,.613,.416),clamp(.99*r-.18,0.,1.));
          c+=vec3(.15,.19,.24)*(g.r-.52)+.06*(g.g-.5)-g.b*.095;
          c*=1.-.105*halftone*smoothstep(.31,.81,r);
        }
        gl_FragColor=vec4(mix(c,vec3(.04,.041,.058),shadow),1.);
      }`,
    }),
  )
  plane.frustumCulled = false
  plane.renderOrder = 1000
  const cleanCam = new T.Camera()
  return {
    resize(gl, aspect) {
      uniforms.aspect.value = aspect
      motel.resize(gl, aspect)
      motel.cam.rotation.x = -0.126
      motel.cam.fov = 27
      motel.cam.updateProjectionMatrix()
    },
    update(eye, model, back, dt) {
      motel.clock.value += dt
      this.scene = back === 0 ? motel.scene : paper
      this.cam = back === 0 ? motel.cam : cleanCam
      if (plane.parent !== this.scene) this.scene.add(plane)
      uniforms.mode.value = back
      uniforms.camPos.value.copy(eye.position)
      uniforms.rays.value.extractRotation(eye.matrixWorld).multiply(eye.projectionMatrixInverse)
      model.feet.forEach((bone, i) => bone.getWorldPosition(uniforms.feet.value[i]))
    },
  }
}
