import * as T from 'three'
import skyURL from './art/sky.webp'
import wallURL from './art/room.webp'
import paperURL from './art/materials.webp'
const V = T.Vector3
export const color = (hex) => new T.Color(hex).convertLinearToSRGB()
export const u = {
  t: { value: 0 },
  flash: { value: 0 },
  strike: { value: 0 },
  grain: { value: 0.52 },
  line: { value: 1.1 },
  grade: { value: 1 },
  paper: { value: null },
  lamp: { value: new V() },
  shadowPositions: { value: [] },
}
export async function textures() {
  const loader = new T.TextureLoader()
  const [sky, room, atlas] = await Promise.all(
    [skyURL, wallURL, paperURL].map((url) => loader.loadAsync(url)),
  )
  for (const m of [sky, room, atlas]) {
    m.wrapS = T.RepeatWrapping
    m.anisotropy = 4
  }
  u.paper.value = atlas
  return { sky, room, atlas }
}
// Inks are authored in display space. Color textures are sampled as unconverted values.
const vs = `
#include <common>
#include <skinning_pars_vertex>
varying vec2 v;
varying vec3 p,n,paint;
uniform vec3 dye;

void main(){
  v=uv;
  #ifdef USE_COLOR
    paint=color.rgb;
  #else
    paint=dye;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  p=(modelMatrix*vec4(transformed,1.)).xyz;
  n=normalize(mat3(modelMatrix)*objectNormal);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
export function ink({ map = null, tint = '#ffffff', vertex = false, kind = 0 } = {}) {
  return new T.ShaderMaterial({
    vertexColors: vertex,
    side: T.DoubleSide,
    uniforms: {
      ...u,
      dye: { value: color(tint) },
      tex: { value: map },
    },
    defines: { ART: kind },
    vertexShader: vs,
    fragmentShader: `
varying vec2 v;
varying vec3 p,n,paint;
uniform sampler2D tex,paper;
uniform float flash,strike,t;
uniform vec3 lamp,dye;
#if ART==4
  // The partner and two online seats register after scenery construction.
  uniform vec3 shadowPositions[${u.shadowPositions.value.length + 3}];
#endif
void main(){
  vec3 col=paint;
  vec3 N=normalize(n),dir=normalize(cameraPosition-p);
  float dist=distance(cameraPosition,p);
  float rim=1.-abs(dot(N,dir));
  vec3 warm=vec3(1.,.42,.12),cool=vec3(.23,.86,1.);
  #if ART==1
    vec4 px=texture2D(tex,v);if(px.a<.45)discard;col*=px.rgb;
  #elif ART==4
    // World-anchored wet terrazzo. Filter the joints as they recede.
    bool east=p.x>0.;
    float walk=(east ? 11.45-p.x : 13.3+p.x);
    bool bridge=walk>2.3;
    vec2 q=bridge ? p.xz/vec2(.8,2.4) : vec2(walk/.575,p.z/.775);
    vec2 seam=abs(fract(q+.5)-.5);
    vec2 blur=max(fwidth(q),vec2(.002));
    vec2 groove=1.-smoothstep(vec2(.0),vec2(.014)+blur,seam);
    groove*=min(vec2(1.),.024/blur);
    vec2 tile=vec2(.004,.504)+.491*abs(fract(p.xz*.117)*2.-1.);
    vec3 stone=texture2D(paper,tile).rgb;
    float grit=texture2D(paper,vec2(.508,.008)+.48*fract(p.xz*.19)).r;
    float wet=smoothstep(.24,.68,grit+.12*stone.g);
    float bay=mod((east ? p.z : -p.z)+1.4,4.65)-2.325;
    float pool=exp(-bay*bay*2.-walk*.87);
    col=col*vec3(.48,.60,.71)*(.73+grit*.58)+stone*.28;
    col+=wet*pow(rim,2.)*vec3(.17,.43,.54);
    if (!bridge) {
      col*=.60+.40*smoothstep(0.,.25,walk);
      col+=vec3(1.,.48,.11)*pool*(.35+wet*.6);
      col+=vec3(.03,.19,.26)*wet*smoothstep(1.42,2.,walk);
    }
    col*=1.-.8*max(groove.x,groove.y);
    if (N.y < .5) col*=.57;
    for (int i=0; i<${u.shadowPositions.value.length + 3}; i++) {
      vec3 delta=shadowPositions[i]-p;
      if(abs(delta.y)<1.18) col*=.28+.72*smoothstep(.05,.62,length(delta.xz));
    }
  #elif ART==0
    float key=dot(N,normalize(vec3(-.55,.74,.46)));
    vec3 lit=vec3(.37,.47,.60)+step(-.22,key)*vec3(.31,.31,.26)+step(.39,key)*vec3(.39,.34,.24);
    vec2 q=abs(N.y)>.68?p.xz:abs(N.x)>.68?p.zy:p.xy;
    float scratch=texture2D(paper,vec2(.505,.005)+fract(q*vec2(.51,.69))*.489).x;
    col*=(.8+.38*scratch)*lit;
    float edge=smoothstep(.61,.78,rim);
    vec3 fringe=mix(cool,warm,step(.08,N.x));
    col+=fringe*(edge*.36+.13*step(.71,abs(N.x)))*clamp(length(col)*2.,.0,1.);
    col*=vec3(.8,.86,.95);
    if(rim>.92)col*=.4;
  #endif
  #if ART!=3
    float d=distance(p,lamp);
    col+=flash*warm*min(1.,3./(.4+d*d))*(.18+max(.0,dot(normalize(lamp-p),N)));
    col+=strike*cool*max(.12,N.y);
    col=mix(col,vec3(.054,.185,.246),smoothstep(6.,54.,dist)*.77);
  #endif
  gl_FragColor=vec4(col,1.);
}`,
  })
}
export function renderer(canvas, scene, cam, hand, eye, assets) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const target = new T.WebGLRenderTarget(4, 4, {
    depthTexture: new T.DepthTexture(4, 4),
    samples: 0,
  })
  const mirror = new T.WebGLRenderTarget(4, 4)
  const mirrorCam = new T.PerspectiveCamera()
  mirrorCam.layers.enable(2) // Local survivor body, hidden from the first-person camera
  // The two longer props move very close to the lens when raised. Keep the
  // same x/y projection and reserve the front of the shared depth buffer for
  // the hands, so nearby walls can't cut through them or lose their ink.
  const closeEye = eye.clone()
  closeEye.near = 0.032
  const foregroundDepth = new T.Matrix4().makeScale(1, 1, 0.75).setPosition(0, 0, -0.25)
  const dome = new T.Mesh(
    new T.SphereGeometry(80, 64, 36),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ...u, sky: { value: assets.sky } },
      vertexShader: `varying vec3 w; void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 w; uniform sampler2D sky; uniform float strike;
    void main(){
      vec3 d=normalize(w);
      vec2 v=vec2(.371+atan(d.x,-d.z)*.477465,clamp(.056+d.y*1.09,0.,1.));
      vec3 c=texture2D(sky,v).rgb;
      c=mix(c,vec3(.018,.058,.098),smoothstep(.68,.95,d.y));
      gl_FragColor=vec4(c+strike*vec3(.45,.79,1.),1.);
    }`,
    }),
  )
  dome.renderOrder = -2
  scene.add(dome)
  const resolution = { value: new T.Vector2() }
  const floor = new T.Mesh(
    new T.PlaneGeometry(96, 96).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { ...u, res: resolution, reflection: { value: mirror.texture } },
      vertexShader: vs,
      fragmentShader: `
    varying vec3 p;
    uniform sampler2D reflection,paper;
    uniform vec2 res;
    const int castSize = ${u.shadowPositions.value.length};
    uniform vec3 shadowPositions[castSize],lamp;
    uniform float t,flash,strike;
    float hash(vec2 a){return fract(52.982*fract(dot(a,vec2(.06711056,.00583715))));}
    float shade(vec3 a){
      if(a.y>1.4) return 1.;
      vec2 d=a.xz-p.xz;
      return smoothstep(.0,.51+a.y*.28,length(d*vec2(.8,1.1)))*
       mix(.47,1.,smoothstep(.0,1.,length((d+vec2(.27,.23))*vec2(1.05,.6))));
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/res;
      vec2 v=p.xz/5.;
      vec3 col=texture2D(paper,vec2(.004,.504)+.491*abs(fract(v*.5)*2.-1.)).rgb;
      float grit=texture2D(paper,vec2(.508,.008)+.48*fract(p.xz*.114)).r;
      vec2 plane=p.xz;
      float sp=hash(floor(plane*vec2(7.,52.))+floor(t*6.));
      float rip=sin(plane.y*65.+t*3.+plane.x*7.)*.4+(sp-.5)*.6;
      vec2 distort=vec2(.007,.024)*rip*(.64+grit);
      vec3 reflectionColor=texture2D(reflection,vec2(uv.x,1.-uv.y)+distort).rgb;
      float water=smoothstep(.28,.69,grit+col.g*.7);
      vec3 final=col*vec3(.41,.52,.68)+reflectionColor*(.35+.40*water)*(1.-col.r*.71);
      float paint=step(.941,fract((p.z+.2)/3.1))*step(3.6,abs(p.x))*step(abs(p.x),8.)*step(.25,grit+sp*.2);
      final=mix(final,vec3(1.,.61,.18)*(.42+grit*.6),paint*.82);
      final+=vec3(1.,.125,.049)*.27*water*exp(-abs(plane.x+7.08)*.94-abs(plane.y+6.7)*.23);
      for(int i=0;i<castSize;i++) final*=shade(shadowPositions[i]);
      final*=.46+.54*smoothstep(.65,1.32,length((plane-vec2(-5.75,1.1))*vec2(.47,.8)));
      final+=flash*vec3(1.,.46,.22)*.58/(1.+pow(distance(p,lamp),2.));
      final+=strike*vec3(.21,.42,.61);
      gl_FragColor=vec4(mix(final,vec3(.023,.079,.16),smoothstep(14.,39.,distance(p,cameraPosition))),1.);
    }`,
    }),
  )
  scene.add(floor)
  const post = new T.Scene(),
    pc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const comp = new T.ShaderMaterial({
    uniforms: {
      ...u,
      res: resolution,
      frame: { value: target.texture },
      depth: { value: target.depthTexture },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    uniform sampler2D frame,depth;
    uniform float grain,line,grade;
    uniform vec2 res;
    varying vec2 v;
    float val(vec3 c){return dot(c,vec3(.26,.59,.15));}
    float dd(vec2 pt,float z){return abs(z-texture2D(depth,pt).x);}
    void main(){
      vec2 px=gl_FragCoord.xy,dx=vec2(1.,0.)*line/res,dy=vec2(0.,1.)*line/res;
      float z=texture2D(depth,v).x;
      float edge=max(max(dd(v+dx,z),dd(v-dx,z)),max(dd(v+dy,z),dd(v-dy,z)))/max(.00028,1.-z);
      vec3 c=texture2D(frame,v).rgb;
      float lum=val(c);
      float strokes=abs(lum-val(texture2D(frame,v+dx+dy).rgb));
      float dotGrid=sin((px.x+px.y)*.97)*sin((px.x-px.y)*.97);
      float lines=smoothstep(.69,.9,sin((px.x+px.y*.68)*1.52));
      float stipple=smoothstep(.37,.77,dotGrid);
      float noise=fract(52.982*fract(dot(px,vec2(.06711056,.00583715))));
      c=mix(vec3(lum),c,1.0+grade*.23);
      c=(c-.35)*(1.+.126*grade)+.35;
      c*=1.-grain*(lines*.39*(1.-smoothstep(.13,.45,lum))+stipple*.40*(1.-smoothstep(.44,.74,lum)));
      c+=grain*(noise-.5)*.082;
      c*=1.-.33*smoothstep(.21,.66,strokes)*line;
      c=mix(c,vec3(.011,.018,.04),smoothstep(.062,.16,edge)*min(1.,line));
      c*=1.-smoothstep(.33,.81,length(v-.5))*.32;
      gl_FragColor=vec4(max(c,vec3(.013,.021,.04)),1.);
    }`,
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), comp))
  gl.autoClear = false
  return {
    resize(w, h, scale = 1) {
      const q = scale * Math.min(devicePixelRatio || 1, 1.45, Math.sqrt(2140000 / (w * h)))
      const W = Math.floor(w * q),
        H = Math.floor(h * q)
      gl.setSize(W, H, false)
      target.setSize(W, H)
      mirror.setSize(Math.floor(W * 0.5), Math.floor(H * 0.48))
      resolution.value.set(W, H)
      for (const c of [cam, eye, mirrorCam, closeEye]) {
        c.aspect = w / h
        c.fov = w < h && (c === cam || c === mirrorCam) ? 78 : 59
        c.updateProjectionMatrix()
      }
      closeEye.projectionMatrix.premultiply(foregroundDepth)
      closeEye.projectionMatrixInverse.copy(closeEye.projectionMatrix).invert()
    },
    draw(roster, closeUp) {
      if (roster) {
        gl.setRenderTarget(target)
        gl.clear()
        gl.render(roster.scene, roster.camera)
        gl.setRenderTarget(null)
        gl.clear()
        gl.render(post, pc)
        return
      }
      dome.position.copy(cam.position)
      if (mirrorCam.zoom !== cam.zoom) {
        mirrorCam.zoom = cam.zoom
        mirrorCam.updateProjectionMatrix()
      }
      mirrorCam.position.copy(cam.position)
      mirrorCam.position.y *= -1
      mirrorCam.rotation.set(-cam.rotation.x, cam.rotation.y, -cam.rotation.z, 'YXZ')
      floor.visible = false
      gl.setRenderTarget(mirror)
      gl.clear()
      gl.render(scene, mirrorCam)
      floor.visible = true
      gl.setRenderTarget(target)
      gl.clear()
      gl.render(scene, cam)
      if (hand.visible) {
        gl.render(hand, closeUp ? closeEye : eye)
      }
      gl.setRenderTarget(null)
      gl.clear()
      gl.render(post, pc)
    },
  }
}
