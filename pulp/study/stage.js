import * as T from 'three'

export const quality = {
  Low: [850000, 0.9, 0.42, 0],
  Medium: [1500000, 1.25, 0.55, 0],
  High: [2750000, 1.6, 0.65, 4],
  Ultra: [5600000, 2, 0.85, 4],
}
export function stage(canvas, print) {
  const gl = new T.WebGLRenderer({ canvas, alpha: false, powerPreference: 'high-performance' })
  const fg = new T.WebGLRenderTarget(1, 1, { count: 2 })
  const bg = new T.WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const backdrop = { value: 0 }
  const post = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const resolution = { value: new T.Vector2() }
  // The wrist is the common moving frame for the glove and the prop.
  // Transform a surface point in this frame back onto the previous image.
  const previousClip = new T.Matrix4()
  const wristInView = new T.Matrix4()
  const reproject = new T.Matrix4()
  const viewScale = new T.Vector2()
  let history = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  let current = history.clone()
  let valid = false
  const comp = new T.ShaderMaterial({
    uniforms: {
      ...print.uniforms,
      backdrop,
      resolution,
      source: { value: fg.textures[0] },
      surface: { value: fg.textures[1] },
      world: { value: bg.texture },
      lastFrame: { value: history.texture },
      useHistory: { value: false },
      reproject: { value: reproject },
      viewScale: { value: viewScale },
    },
    vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 uv0;
      uniform vec2 flareCenter;
      uniform float flash,px,line,grain,saturation,contrast,exposure,vignette,glow;
      uniform vec3 ink;uniform int backdrop;
      uniform bool comic,useHistory;
      uniform mat4 reproject;
      uniform vec2 resolution,viewScale;
      uniform sampler2D source,surface,world,lastFrame;
      float luma(vec3 v){return dot(v,vec3(.26,.58,.16));}
      // Average two bilinear samples before comparing surface directions.
      // This keeps ink continuous on subpixel facets without blurring the color.
      vec4 inkSurface(vec2 uv){
        vec2 d=.5/resolution;
        return .5*(texture2D(surface,uv+d)+texture2D(surface,uv-d));
      }
      float edge(vec2 s,vec4 a){
        vec4 b=inkSurface(uv0+s);
        if((b.a>0.&&length(b.rgb)<.04)||(a.a>0.&&length(a.rgb)<.04))return 0.;
        float dz=abs(b.a-a.a);
        float dn=length(b.rgb-a.rgb);
        float silhouette=1.-smoothstep(.0,.12,min(a.a,b.a));
        float depth=smoothstep(.005,.024+.15*silhouette,dz);
        return max(depth,.74*smoothstep(.24,.68,dn));
      }
      // Repeated bilinear sampling softens moving ink. Compensate for the
      // fractional part of the shift, with a small limit to avoid bright halos.
      vec4 sampleHistory(vec2 uv,vec2 offset){
        vec4 p=texture2D(lastFrame,uv);
        vec2 f=fract(offset);
        vec2 k=.38*f*(1.-f);
        vec2 dx=vec2(1./resolution.x,0.),dy=vec2(0.,1./resolution.y);
        vec3 x=2.*p.rgb-texture2D(lastFrame,uv+dx).rgb-texture2D(lastFrame,uv-dx).rgb;
        vec3 y=2.*p.rgb-texture2D(lastFrame,uv+dy).rgb-texture2D(lastFrame,uv-dy).rgb;
        p.rgb+=clamp(k.x*x+k.y*y,-.035,.035);
        return p;
      }
      void main(){
        vec4 a=texture2D(surface,uv0);
        vec4 fg=texture2D(source,uv0);
        vec3 c=fg.rgb;
        if(a.a==0.){
          vec3 far=textureLod(world,uv0,1.06).rgb;
          far*=vec3(.563,.673,.798)*(1.-.39*smoothstep(.72,.96,uv0.y));
          far+=glow*textureLod(world,uv0,4.45).rgb;
          float shade=1.-smoothstep(.04,.81,length(uv0-vec2(.48,.58)));
          vec3 studio=backdrop==1?vec3(.035,.085,.13)+vec3(.084,.226,.236)*shade:
                               vec3(.695,.588,.492)+vec3(.286,.334,.279)*shade;
          c=backdrop==0?far:studio;
          if(backdrop==3)c=texture2D(world,uv0).rgb;
        }
        if(comic){
          vec2 d=px*line/resolution;
          vec2 x=vec2(d.x,0.),y=vec2(0.,d.y);
          vec4 center=inkSurface(uv0);
          float stroke=max(max(edge(x,center),edge(-x,center)),max(edge(y,center),edge(-y,center)));
          float lum=luma(c);
          c=mix(vec3(lum),c,saturation);
          c=(c-.35)*contrast+.35;
          c*=exposure;
          c=mix(c,ink,stroke);
          if(a.a==0.){
            float grit=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            c+=(grit-.5)*grain*.52;
          }
          c*=1.-vignette*smoothstep(.32,.75,length(uv0-.5));
        }
        if(flash>0.){
          float r=length((uv0-flareCenter)*resolution)/resolution.y;
          c+=vec3(1.,.55,.115)*flash*(.66*exp(-r*10.)+.31*exp(-r*36.));
        }
        // The surface attachment stores linear depth premultiplied by MSAA
        // coverage. Reject uncovered pixels, occlusions and fast motion.
        float depth=a.a/max(fg.a,.001);
        if(useHistory && depth>0.){
          vec3 p=vec3((uv0*2.-1.)*viewScale,-1.)*(48.*depth);
          vec4 clip=reproject*vec4(p,1.);
          vec2 uv=clip.xy/max(.001,clip.w)*.5+.5;
          vec2 offset=(uv-uv0)*resolution;
          float speed=length(offset);
          if(speed<2.8 && all(lessThan(abs(uv-.5),vec2(.5)))){
            vec4 prev=sampleHistory(uv,offset);
            float match=1.-smoothstep(.005,.021,abs(prev.a-clip.w/48.));
            float blend=.8*match*(1.-smoothstep(.65,2.8,speed));
            c=mix(c,prev.rgb,blend);
          }
        }
        gl_FragColor=vec4(max(c,vec3(.016,.018,.035)),depth);
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), comp)
  post.add(quad)
  const display = new T.ShaderMaterial({
    uniforms: { frame: { value: null } },
    vertexShader: comp.vertexShader,
    fragmentShader: `
      varying vec2 uv0;
      uniform sampler2D frame;
      void main(){gl_FragColor=vec4(texture2D(frame,uv0).rgb,1.);}`,
  })
  return {
    gl,
    px: 1,
    resetHistory() {
      valid = false
    },
    resize(w, h, preset) {
      const [limit, scale, back, samples] = quality[preset]
      print.resolution(preset === 'Low' ? 512 : preset === 'Medium' ? 1024 : 2048)
      // Give high-density displays extra foreground samples without
      // increasing the backdrop cost or allocating an uncapped 2x buffer.
      const density = samples ? T.MathUtils.clamp(devicePixelRatio, 1, 1.6) : 1
      const base = Math.min(scale, Math.sqrt(limit / (w * h)))
      const q = (this.px = Math.min(scale, Math.sqrt((limit * density) / (w * h))))
      const W = Math.floor(w * q),
        H = Math.floor(h * q)
      gl.setSize(W, H, false)
      if (fg.samples !== samples) {
        fg.dispose()
        fg.samples = samples
      }
      fg.setSize(W, H)
      history.setSize(W, H)
      current.setSize(W, H)
      valid = false
      bg.setSize(Math.round(w * base * back), Math.round(h * base * back))
      resolution.value.set(W, H)
    },
    render(model, eye, world, back = 0) {
      backdrop.value = back
      gl.setRenderTarget(bg)
      if (back === 0 || back === 3) gl.render(world.scene, world.cam)
      gl.setRenderTarget(fg)
      gl.setClearColor(0, 0)
      gl.render(model.scene, eye)
      wristInView.multiplyMatrices(eye.matrixWorldInverse, (model.anchor ?? model.wrist).matrixWorld)
      reproject.copy(wristInView).invert().premultiply(previousClip)
      previousClip.multiplyMatrices(eye.projectionMatrix, wristInView)
      viewScale.set(1 / eye.projectionMatrix.elements[0], 1 / eye.projectionMatrix.elements[5])
      // Independently animated effects cannot use the wrist's motion.
      const stable = (model.fx ? model.fx.age > 0.48 : model.stable) && print.uniforms.comic.value
      comp.uniforms.useHistory.value = valid && stable
      comp.uniforms.lastFrame.value = history.texture
      quad.material = comp
      gl.setRenderTarget(current)
      gl.render(post, camera)
      valid = stable
      display.uniforms.frame.value = current.texture
      quad.material = display
      gl.setRenderTarget(null)
      gl.render(post, camera)
      const swap = history
      history = current
      current = swap
    },
  }
}
