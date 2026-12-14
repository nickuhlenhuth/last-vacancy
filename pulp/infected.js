// Procedural print on the skinned surfaces. No camera-facing cards or face maps.
import * as T from 'three'
import { u } from './render.js'

function flecks() {
  let seed = 736
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const n = 1024
  const bytes = new Uint8Array(4 * n * n)
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = rand() * 255
    bytes[i + 3] = 255
  }
  for (let i = 0; i < 2700; i++) {
    const x = rand() * n,
      y = rand() * n,
      size = 1 + rand() ** 6 * 11
    for (let k = 0; k < 7; k++) {
      const cx = x + (rand() - 0.5) * size * 3,
        cy = y + (rand() - 0.5) * size * 4
      const r = (k ? rand() * 0.33 : 1) * size,
        power = (0.32 + rand() * 0.67) * 255
      for (let py = -Math.ceil(r); py <= r; py++)
        for (let px = -Math.ceil(r); px <= r; px++) {
          if (px * px + py * py > r * r * (0.61 + rand() * 0.73)) continue
          const p = 4 * (((py + cy) & 1023) * n + ((px + cx) & 1023))
          bytes[p + 1] = power
        }
    }
  }
  const map = new T.DataTexture(bytes, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
let tooth
export function illustrated(m, hit) {
  tooth ??= flecks()
  const skin = ['skin', 'flesh', 'tendon', 'face'].includes(m.name)
  const cloth = ['cloth', 'denim', 'linen', 'tights'].includes(m.name)
  const hair = ['hair', 'lock', 'glint'].includes(m.name)
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    defines: { ART: m.name === 'cloth' ? 2 : skin ? 8 : hair ? 7 : 4 },
    uniforms: {
      ...u,
      hit,
      tooth: { value: tooth },
      pigment: { value: m.color.clone().convertLinearToSRGB() },
      surface: {
        value: new T.Vector4(
          +skin,
          +cloth,
          +hair,
          m.name === 'iris'
            ? 1
            : m.name === 'ink'
              ? -1
              : ['lip', 'tongue', 'throat', 'gum'].includes(m.name)
                ? -2
                : 0,
        ),
      },
    },
    vertexShader: `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 p,n,q; varying vec2 st; varying float wash;varying vec2 mask;
    void main(){
      q=position;st=uv;wash=color.b;mask=color.rg;
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      p=(modelMatrix*vec4(transformed,1.)).xyz;
      n=normalize(mat3(modelMatrix)*objectNormal);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    varying vec3 p,n,q;varying vec2 st;varying float wash;varying vec2 mask;
    #ifdef STUDY
      layout(location=1) out vec4 contour;
      uniform bool silhouette;
    #endif
    uniform vec3 lamp,pigment;uniform vec4 surface;
    uniform float flash,strike,hit;
    uniform sampler2D tooth;
    float line(float a,float w){
      float aa=max(.005,fwidth(a)*.58);
      return (1.-smoothstep(w-aa,w+aa,abs(fract(a)-.5)))*(1.-smoothstep(.21,.48,aa));
    }
    void main(){
      vec3 N=normalize(n),V=normalize(cameraPosition-p);
      if(dot(N,V)<0.) N=-N;
      vec3 ink=vec3(.041,.032,.053);
      float skin=surface.x,cloth=surface.y,hair=surface.z;
      vec2 pen=q.xy+vec2(.68,-.53)*q.z;
      // Measure around the skull in the bind pose. A planar projection
      // compresses into vertical stripes at the turning edge of the jaw.
      float portrait=skin*smoothstep(1.43,1.56,q.y);
      vec2 skull=vec2(atan(q.x,max(.002,q.z+.026))*.134,q.y);
      pen=mix(pen,skull,portrait);
      vec2 grain=texture2D(tooth,pen*1.52).rg;
      float mottling=texture2D(tooth,pen*.072).r-.5;
      float k=dot(N,normalize(vec3(-.48,.82,.63)))+.11*mottling;
      // Keep the graphic terminator, then round the lit planes with a soft bounce.
      float light=.13+.27*smoothstep(-.23,-.11,k)+.25*smoothstep(.25,.39,k)+.14*smoothstep(.64,.78,k)+.37*clamp(.47+.55*k,0.,1.);
      float gloss=pow(max(dot(normalize(V+vec3(-.58,.85,.42)),N),0.),14.);
      vec3 base=pigment*wash;
      float socket=length(vec2((abs(q.x)-.042)/.05,(q.y-1.69)/.042));
      float cheek=smoothstep(.03,.071,abs(q.x))*(1.-smoothstep(.082,.11,abs(q.x)));
      float hollow=1.-smoothstep(.0,.032,abs(q.y-1.636-.59*(abs(q.x)-.058)));
      base*=1.-skin*(.39*(1.-smoothstep(.61,1.03,socket))+.34*cheek*hollow);
      float seam=1.-smoothstep(.001,.024,abs(abs(q.x)-.19));
      base*=1.-cloth*seam*smoothstep(1.1,1.28,q.y)*(1.-smoothstep(1.3,1.4,q.y))*.52;
      float torso=(1.-smoothstep(.165,.24,abs(q.x)))*smoothstep(.91,1.12,q.y)*(1.-smoothstep(1.30,1.41,q.y));
      base*=1.-.31*cloth*torso;
      base=mix(base,vec3(.42,.091,.074),grain.y*((.72-.4*step(.13,abs(q.x))*step(q.y,.92))*cloth+.36*skin));
      vec3 c=base*light+mix(vec3(.012,.028,.05),vec3(.075,.028,.009),skin)*(1.-light);
      float a=dot(pen,vec2(148.,-82.))+.34*mottling;
      float lines=line(a,.118)*(1.-smoothstep(.37,.95,light))+.61*line(dot(pen,vec2(71.,155.)),.098)*(1.-smoothstep(.12,.64,light));
      float shade=1.-smoothstep(.32,.93,light);
      vec2 d=mat2(.8,.6,-.6,.8)*pen*94.;
      float aa=max(.01,length(fwidth(d))*.39);
      float dots=(1.-smoothstep(.22-aa,.22+aa,length(fract(d)-.5)))*(1.-smoothstep(.19,.42,aa));
      // Suppress repetitive marks across mobile facial tissue. Keep
      // mottled half-tones and the modeled expression lines instead.
      float jaw=portrait*(1.-smoothstep(1.64,1.71,q.y));
      float hatching=.77*lines*(1.-.82*portrait)*(1.-jaw);
      c=mix(c,ink,min(.87,hatching+.55*dots*(.37+shade)*(1.-.64*portrait)));
      c+=((grain.r-.5)*.14+mottling*.11)*(.27+.72*light);
      float fiber=line(st.x*10.+.21*sin(st.y*11.),.095);
      c+=hair*(.035+gloss*.45)*vec3(1.,.76,.55)*(.33+fiber);
      c+=vec3(1.,.83,.61)*smoothstep(.43,.76,gloss)*(.19-.13*cloth);
      float rim=1.-dot(N,V);
      vec3 neon=mix(vec3(.39,.83,1.),vec3(1.,.49,.15),smoothstep(-.42,.28,N.x));
      float side=smoothstep(.28,.85,abs(N.x));
      c+=mix(vec3(.013,.073,.093),vec3(.116,.042,.009),smoothstep(-.3,.36,N.x))*pow(abs(N.x),2.)*(.19+.81*light);
      c+=neon*(.18+.82*side)*smoothstep(.52,.75,rim)*.65*(1.-jaw*.59);
      c=mix(c,ink,smoothstep(.74,.91,rim)*.98);
      if(surface.w>0.) c=mix(vec3(.90,.61,.4),pigment,smoothstep(.04,.58,dot(N,V)));
      if(surface.w<0.) c=surface.w< -1.5?pigment*(.3+.52*light)*wash:ink;
      if(surface.w<.5) {
        c*=mix(.46,1.04,mask.x);
        c+=mask.y*grain.r*.13*cloth*light;
      }
      c+=vec3(.72,.14,.08)*hit+strike*vec3(.19,.47,.67)*max(.12,N.y);
      c+=flash*vec3(1.,.44,.14)*min(1.,3./(.4+dot(p-lamp,p-lamp)))*(.18+max(.0,dot(normalize(lamp-p),N)));
      gl_FragColor=vec4(mix(max(c,ink),vec3(.054,.185,.246),smoothstep(6.,54.,distance(cameraPosition,p))*.77),1.);
      #ifdef STUDY
        contour=vec4(normalize(mat3(viewMatrix)*N)*.5+.5,clamp(-(viewMatrix*vec4(p,1.)).z/6.,.01,1.));
        if(silhouette)gl_FragColor=vec4(.98,.94,.83,1.);
      #endif
    }`,
  })
}
