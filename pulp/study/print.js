import * as T from 'three'
import { skinShader } from '../nick/detail.js'

// Display-space inks, matching the color convention of pulp/render.js.
export const palette = {
  ink: '#090b12',
  shadow: '#111c2b',
  deep: '#183349',
  steel: '#496277',
  cyan: '#00e5ef',
  teal: '#008d9e',
  gold: '#ffa915',
  orange: '#ff7424',
  skin: '#ed8549',
  peach: '#ffb66e',
  paper: '#fff1cd',
}
export const inks = {
  ...palette,
  line: 2.6,
  threshold: 0.28,
  bands: 4,
  key: -0.45,
  cool: 1,
  warm: 1,
  direction: 0.35,
  falloff: 2.7,
  dots: 0.42,
  dotPitch: 4.2,
  angle: 28,
  hatch: 0.62,
  frequency: 1,
  wear: 1,
  roughness: 0.5,
  grain: 0.118,
  saturation: 1.06,
  contrast: 1.025,
  exposure: 1,
  vignette: 0.22,
  glow: 0.12,
  comic: true,
}

const profiles = {
  metal: [1, 0.31, 0.5],
  leather: [2, 0.53, 0.41],
  skin: [3, 0.71, 0.15],
  hair: [8, 0.75, 0.08],
  fabric: [4, 0.82, 0.09],
  rubber: [5, 0.82, 0.18],
  ink: [6, 1, 0],
  burst: [7, 1, 0],
  concrete: [0, 0.89, 0.07],
  wood: [0, 0.66, 0.15],
  glass: [0, 0.14, 0.76],
  pavement: [0, 0.32, 0.53],
}
const modelSwatches = {
  Steel: ['metal', 'steel'],
  Blue: ['metal', '#2a3a4d'],
  Trim: ['metal', '#8d9395'],
  Rubber: ['rubber', '#403439'],
  Ink: ['ink', 'ink'],
  Leather: ['leather', '#37313a'],
  Graphite: ['leather', '#211f29'],
  Seam: ['fabric', '#cb8951'],
  Skin: ['skin', 'skin'],
  Nail: ['skin', '#ff9e63'],
  Crease: ['ink', '#562117'],
  Ochre: ['fabric', 'gold'],
  Canvas: ['fabric', '#983d13'],
  Light: ['fabric', 'paper'],
}
const color = (h) => new T.Color(h).convertLinearToSRGB()

// A seeded tile of multiscale pitting, dry-brush skips and pencil scratches.
// R = mottling, G = fine grain, B = chips, A = signed scratch/highlight pairs.
function paperTile(size) {
  let seed = 179
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const data = new Uint8Array(size * size * 4)
  const mask = size - 1
  const grids = [8, 32, 128, 512].map((n) => {
    const f = Float32Array.from({ length: n * n }, random)
    return (x, y) => {
      const u = (x * n) / size,
        v = (y * n) / size,
        i = u | 0,
        j = v | 0
      const a = (i + 1) % n,
        b = (j + 1) % n
      return T.MathUtils.lerp(
        T.MathUtils.lerp(f[i + j * n], f[a + j * n], u - i),
        T.MathUtils.lerp(f[i + b * n], f[a + b * n], u - i),
        v - j,
      )
    }
  })
  for (let y = 0, k = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r = random(),
        p =
          grids[0](x, y) * 0.26 +
          grids[1](x, y) * 0.28 +
          grids[2](x, y) * 0.28 +
          grids[3](x, y) * 0.18
      data[k++] = 255 * p
      data[k++] = r * 255
      data[k++] = Math.max(0, Math.min(255, (p + 0.24 * r - 0.737) * 1500))
      data[k++] = 128
    }
  for (let i = 0; i < 5100; i++) {
    const x = size * random(),
      y = size * random(),
      a = (i % 4 === 0 ? 1.56 : -0.16) + 0.52 * (random() - 0.5)
    const l = (0.002 + 0.056 * random() ** 5) * size,
      h = 45 + random() * 82
    for (let j = 0; j < l; j++) {
      if (random() < 0.14) continue
      const idx = 4 * (((x + j * Math.cos(a)) & mask) + size * ((y + j * Math.sin(a)) & mask))
      const value = h * (1 - j / l)
      data[idx + 3] = 128 - value
      data[((idx + (i % 4 === 0 ? 4 : size * 4)) % data.length) + 3] = 128 + value
    }
  }
  const tile = new T.DataTexture(data, size, size)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.generateMipmaps = true
  tile.minFilter = T.LinearMipmapLinearFilter
  tile.magFilter = T.LinearFilter
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}

const vertexShader = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#ifdef PAINTED_SURVIVOR
  attribute vec2 uv1;
  varying vec2 relief;
  attribute vec3 handSpace;
  varying vec3 handPoint;
#endif
varying vec3 P,N,bindP,bindN;
varying vec2 st,paint;
void main(){
  bindP=position;
  bindN=normal;
  st=uv;
  #ifdef PAINTED_SURVIVOR
    relief=uv1;
    handPoint=handSpace;
  #endif
  #ifdef USE_COLOR
    paint=color.rg;
  #else
    paint=vec2(1.,0.);
  #endif
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  N=normalMatrix*objectNormal;
  P=(modelViewMatrix*vec4(transformed,1.)).xyz;
  gl_Position=projectionMatrix*vec4(P,1.);
}`

const fragmentShader = `
layout(location=1) out vec4 surface;
#ifdef PAINTED_SURVIVOR
  varying vec2 relief;
  varying vec3 handPoint;
#endif
varying vec3 P,N,bindP,bindN;
varying vec2 st,paint;
uniform sampler2D tile;
#ifdef HAS_BASE
  uniform sampler2D baseMap;
#endif
#ifdef HAS_DETAIL
  uniform sampler2D detailMap;
#endif
#ifdef HAS_NORMAL
  uniform sampler2D normalMap;
#endif
#ifdef HAS_MATERIAL
  uniform sampler2D materialMap;
#endif
#ifdef HAS_PRINT
  uniform sampler2D printMap;
#endif
uniform vec3 base,profile,ink,shadow,deep,cyan,teal,gold,orange,peach,paper;
uniform float threshold,bands,key,cool,warm,direction,falloff,wear,roughness;
uniform float dots,dotPitch,angle,hatch,frequency,grain,px,lightShift;
uniform bool comic,stripes;
uniform float flash;

float lineAt(float t,float w){
  float aa=max(.001,fwidth(t)*.65);
  return (1.-smoothstep(w-aa,w+aa,abs(fract(t)-.5)))*(1.-smoothstep(.29,.62,aa));
}
#ifdef PAINTED_SURVIVOR
  uniform bool zackSleeves, maxSleeves;
  ${skinShader}
#endif
float halftone(float light){
  float r=radians(angle);
  // The UVs follow the skinned glove as well as the rigid artwork.
  vec2 p=mat2(cos(r),-sin(r),sin(r),cos(r))*st*84./dotPitch;
  float radius=mix(.435,.036,smoothstep(.16,.89,light));
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float aa=clamp(.62*footprint,.001,.35);
  float dotInk=1.-smoothstep(radius-aa,radius+aa,length(fract(p)-.5));
  return mix(dotInk,3.14159*radius*radius,smoothstep(.29,.53,footprint*max(1.,px)));
}
vec4 printSample(vec2 coord,float width){
  return textureGrad(tile,coord,dFdx(coord)*width,dFdy(coord)*width);
}
void main(){
  vec3 n=normalize(N), v=normalize(-P), b=normalize(bindN);
  if(profile.x==7.){
    gl_FragColor=vec4(base,1.);
    surface=vec4(0.,0.,0.,.5);
    return;
  }
  #ifdef HAS_NORMAL
    vec2 normalUV=st;
    #ifdef PAINTED_SURVIVOR
      // The portrait has its own atlas. Tangent directions and the original
      // surface map remain registered to the second UV channel.
      normalUV=relief;
    #endif
    vec3 dx=dFdx(P), dy=dFdy(P);
    vec2 s=dFdx(normalUV), t=dFdy(normalUV);
    vec3 tx=cross(dy,n)*s.x+cross(n,dx)*t.x;
    vec3 ty=cross(dy,n)*s.y+cross(n,dx)*t.y;
    float inv=inversesqrt(max(1e-15,max(dot(tx,tx),dot(ty,ty))));
    vec3 micro=2.*texture2D(normalMap,normalUV).rgb-1.;
    #ifdef PAINTED_SURVIVOR
      micro.xy*=mix(.75,.08,smoothstep(1.50,1.57,bindP.y));
    #endif
    n=normalize(mat3(tx*inv,ty*inv,n)*micro);
  #endif
  vec3 factor=pow(abs(b),vec3(6.));
  factor/=max(.001,factor.x+factor.y+factor.z);
  vec3 q=bindP;
  #ifdef SURVIVOR
    q*=6.0;
  #endif
  float kind=profile.x;
  float metal=float(kind==1.);
  // Filter small chips before they drive the nonlinear highlight and wear masks.
  // Narrow bevels need a broader footprint than the painted faces beside them.
  float width=1.+metal*(.25+1.05*paint.g);
  // Blend projections in bind space so surface wear stays on bent knuckles.
  vec4 dirt=printSample(q.zy*.142,width)*factor.x + printSample(q.xz*.142,width)*factor.y + printSample(q.xy*.142,width)*factor.z;
  vec4 fine=printSample((q.xy+q.z*vec2(.67,-.47))*.237,width);
  float noise=dirt.r-.5, grit=dirt.g-.5, scratch=dirt.a-.502;
  float blemish=smoothstep(.36,.94,dirt.b);
  float ao=smoothstep(.07,.98,paint.r);
  float edge=paint.g;
  vec3 pigment=base;
  vec3 coverage=vec3(1.,1.,0.);
  float finish=profile.y;
  #ifdef HAS_BASE
    pigment*=texture2D(baseMap,st).rgb;
    #ifdef PORTRAIT
      // Fade the second UV island across the temple on the foreshortened side.
      vec3 mm=1000.*bindP;
      float depthPx=(mm.z-16.)/.461;
      float yPx=(1700.-mm.y)/.449;
      float xPx=mm.x/.479;
      float u1=max(-121.,xPx+.206*(165.-depthPx));
      float u2=min(164.,109.+.393*(152.-depthPx));
      mat2 roll=mat2(.9848,.17365,-.17365,.9848);
      vec2 primary=(vec2(514.,317.)+roll*vec2(u1,yPx))/vec2(1536.,1024.);
      vec2 temple=(vec2(514.,317.)+roll*vec2(u2,yPx))/vec2(1536.,1024.);
      float side=smoothstep(104.,136.,-xPx);
      vec3 wrap=mix(texture2D(baseMap,primary).rgb,texture2D(baseMap,temple).rgb,side);
      float fade=smoothstep(82.,100.,-xPx)*smoothstep(1614.,1635.,mm.y);
      pigment=mix(pigment,wrap,fade);
    #endif
  #endif
  #ifdef HAS_DETAIL
    vec4 detail=texture2D(detailMap,st);
    pigment=mix(pigment,detail.rgb,detail.a);
  #endif
  #ifdef HAS_MATERIAL
    vec4 m=texture2D(materialMap,st);
    ao*=m.r;
    finish=m.g;
    edge=max(edge,m.b)*m.a;
    blemish*=m.a;
  #endif
  #ifdef HAS_PRINT
    coverage=texture2D(printMap,st).rgb;
  #endif
  float leather=float(kind==2.);
  float flesh=float(kind==3.);
  float cloth=float(kind==4.);
  float pad=float(kind==5.);
  float black=float(kind==6.);
  // Fine leather cords can turn through an entire highlight in a single
  // pixel. Reduce the specular and rim peaks as the normals diverge.
  float bend=max(length(dFdx(n)),length(dFdy(n)));
  float sheen=1.-.91*leather*smoothstep(.14,.74,bend);
  float glancing=1.-clamp(dot(n,v),0.,1.);
  float cold=smoothstep(-.38,.46,-n.x+n.y*direction+lightShift);
  vec3 neon=mix(orange,cyan,cold);
  vec3 light=normalize(vec3(key+lightShift,.84,.49));
  float keyDot=dot(light,n);
  float gloss=clamp(finish+roughness-.5,.02,1.);
  vec3 H=normalize(light+v);
  float spec=pow(clamp(dot(n,H),.0,1.),mix(85.,6.,gloss))*profile.z;
  float tape=0.;
  if(stripes && abs(q.x)>.842 && q.y<2.57){
    float s=q.z-.648*(q.y-1.36)+3.875;
    tape=1.-smoothstep(.196,.212,abs(abs(s)-.302));
    pigment=mix(pigment,gold,tape);
  }
  if(kind==5.){
    vec2 knurl=vec2(q.y*5.3,(q.z+q.y*.14)*7.);
    float crossLine=max(lineAt(knurl.x+knurl.y,.096),lineAt(knurl.y-knurl.x,.096));
    pigment+=.11*lineAt(knurl.x+knurl.y+.19,.12);
    pigment*=1.-.87*crossLine;
  }
  float lighting=keyDot+.03*noise;
  if(!comic){
    vec3 col=pigment*(.49+.61*max(0.,lighting))*(.52+.48*ao)+spec*.43;
    gl_FragColor=vec4(col+vec3(1.,.54,.19)*flash*.26,1.);
    surface=vec4(n*.5+.5,-P.z/48.);
    return;
  }
  float shade=lighting-threshold+.24;
  float mid=smoothstep(-.38,-.27,shade);
  float high=smoothstep(.12,.19,shade);
  float peak=smoothstep(.69,.79,shade)*step(3.5,bands);
  float l=.21+.38*mid+.33*high+.18*peak;
  float shadeAO=.23+.77*ao;
  vec3 c=mix(shadow*.48,pigment,.89)*l;
  c+=deep*(1.-l)*.16;
  if(l>.9 && flesh>0.)c=mix(c,peach,.21*peak);
  float sun=max(.0,dot(n,normalize(vec3(.8,.28,.48))));
  c+=sun*(1.-high)*vec3(.112,.036,.012)*(1.+flesh);
  c*=shadeAO;
  float fres=pow(glancing,falloff);
  float noiseMask=clamp(1.+(noise*2.+.42*grit)*(1.-.34*metal*edge),.26,1.34);
  float glossBand=smoothstep(.09,.29,spec+noise*.14);
  float dry=(.16+glossBand*.61)*metal+leather*.68+.05*flesh;
  c+=mix(neon,paper,.76)*glossBand*dry*.41*ao*sheen;
  // A cool pool at one end and a warmer reflection down the back.
  float coldEnd=smoothstep(3.,8.3,-q.z+lightShift*3.);
  float warmEnd=smoothstep(-.9,1.7,q.z-lightShift*3.);
  c+=teal*coldEnd*(.148+.13*high)*metal*cool*ao;
  c+=orange*warmEnd*.092*metal*warm*ao;
  vec3 fringe=neon*mix(warm,cool,cold);
  float rim=(smoothstep(.14,.57,fres)*.6+fres*.32)*sheen;
  c+=fringe*rim*(1.-.72*metal*smoothstep(.86,.94,b.y))*(.35+.65*ao)*(.79+.23*noiseMask)*(.99-.52*flesh);
  float fleck=smoothstep(.60,.91,fine.g+.32*noise+.19*grit);
  c+=leather*.38*paper*pow(max(.0,dot(H,n)),14.)*(.27+grit+fine.b+fleck)*ao*sheen;
  c+=leather*wear*fleck*max(.0,n.y)*.18*ao*paper*sheen;
  // Worn bevel faces, nicks and small rust blooms.
  float intensity=wear*metal;
  float polished=edge*smoothstep(-.43,.52,n.y+.25*n.z+noise*.94+grit*.08);
  vec3 reflection=mix(mix(paper,orange,warmEnd*.74),cyan,coldEnd);
  c+=reflection*(.06*edge+.61*polished)*intensity*(.12+.88*ao)*noiseMask;
  c=mix(c,vec3(.69,.347,.152)*(.52+.48*l),min(1.,intensity*blemish*(.53+noise)*ao));
  float fibers=noise*.76+grit*.36+scratch*1.54+(fine.g-.5)*.14;
  c+=fibers*(.41*metal+.39*leather+.08*flesh+.135*cloth+.23*pad)*(.25+.75*ao);
  c+=leather*wear*vec3(.49,.391,.29)*smoothstep(.57,.99,fine.b)*(.28+glossBand)*ao;
  c=mix(c,ink,smoothstep(.48,.93,dirt.b)*tape*.52*wear);
  // Two fields of fine pen strokes, with a broken second layer in the darks.
  float tone=clamp(l*shadeAO+rim*.5+polished*.28,0.,1.);
  vec2 pen=vec2(q.x+.67*q.z,q.y-.33*q.z);
  float a=lineAt(dot(pen,vec2(1.,.67))*frequency*26.+noise*.68,.119);
  float b2=lineAt(dot(pen,vec2(.46,-1.))*frequency*31.-noise*.33,.097);
  float lines=a*(1.-smoothstep(.31,.91,tone)) + b2*(1.-smoothstep(.15,.53,tone));
  float screenInk=hatch*coverage.g*lines+dots*coverage.r*halftone(tone*.77+.03);
  c=mix(c,ink,clamp(screenInk*(1.-.75*metal*edge),0.,.9));
  c=mix(c,pigment,max(black,coverage.b));
  // A coarser grain follows the surface even as the fine wear fades with distance.
  float tooth=texture2D(tile,pen*.055).g-.5;
  c+=grain*tooth*mix(.96,.42-.23*edge,metal)*(1.-black);
  #ifdef SURVIVOR
    // Broad broken dry-brush accents on cloth. Filtered in the bind pose.
    float scuff=texture2D(tile,pen*.083).b;
    c+=cloth*wear*mix(paper,pigment,.35)*(.42*scuff+.28*blemish)*(.38+.62*ao);
    c+=cloth*noise*.19*wear;
    if(kind==8.) {
      c=pigment*(.55+.49*l)+fringe*(.35*rim+.055*peak)*(.44+.56*ao);
      c+=vec3(.17,.09,.06)*(.5*noise+tooth*grain+scuff)*ao;
    }
    #ifdef PORTRAIT
      // Preserve the illustrated shadows around the eyes, lips and beard.
      // Relight the sculpt without stamping a second halftone on the face.
      c=pigment*(.70+.39*l)*(.8+.2*ao)+fringe*rim*.46;
    #endif
  #endif
  #ifdef PAINTED_SURVIVOR
    // Keep the artist's value structure on the imported survivor. Use
    // restrained light bands and show only a narrow edge of motel light.
    c=pigment*(.80+.29*l)+fringe*rim*.29;
    c+=grain*tooth*.33;
    c=mix(c,ink,clamp(screenInk*.26,0.,.15));
    #ifdef CONTACT_MASKS
      c*=.76+.24*relief.x;
      c+=wear*relief.y*(.04+.14*l)*mix(pigment,paper,.55);
    #else
      if(length(handPoint)<158.) c=leatherAndSkin(c,handPoint,n,v,l,st.y<1./9.);
      if(zackSleeves || maxSleeves) c=jacketSleeve(c,handPoint);
    #endif
  #endif
  c+=flash*vec3(1.,.54,.135)*(.17+.55*coldEnd)*(.22+ao);
  gl_FragColor=vec4(max(c,ink*.7),1.);
  surface=vec4(n*.5+.5,-P.z/48.);
}`

export function createPrint(settings) {
  const uniforms = {
    zackSleeves: { value: false },
    maxSleeves: { value: false },
    flareCenter: { value: new T.Vector2() },
    flash: { value: 0 },
    tile: { value: paperTile(2048) },
    px: { value: 1 },
    lightShift: { value: 0 },
  }
  for (const [k, v] of Object.entries(inks)) uniforms[k] = { value: k in palette ? color(v) : v }
  function sync(px, shift) {
    uniforms.px.value = px
    uniforms.lightShift.value = shift
    for (const k of Object.keys(inks)) {
      if (k in palette) uniforms[k].value.set(settings[k]).convertLinearToSRGB()
      else uniforms[k].value = settings[k]
    }
  }
  // Optional tiled UV maps. materialMap = AO / roughness / curvature / wear.
  // printMap = halftone / hatch / emission. All maps use raw display values.
  function material(
    type,
    tint,
    { stripes = false, baked = false, maps = {}, survivor = false, painted = false } = {},
  ) {
    const defines = {},
      samplers = {}
    if (painted) defines.PAINTED_SURVIVOR = 1
    if (survivor) {
      defines.SURVIVOR = 1
      if (maps.base) defines.PORTRAIT = 1
    }
    for (const name of ['base', 'detail', 'normal', 'material', 'print']) {
      if (!maps[name]) continue
      defines['HAS_' + name.toUpperCase()] = 1
      samplers[name + 'Map'] = { value: maps[name] }
    }
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines,
      vertexColors: baked,
      uniforms: {
        ...uniforms,
        ...samplers,
        profile: { value: new T.Vector3(...profiles[type]) },
        stripes: { value: stripes },
        base: uniforms[tint] || { value: color(tint) },
      },
    })
  }
  function swatch(name) {
    const [type, tint] = modelSwatches[name]
    return material(type, tint, { baked: true, stripes: name === 'Steel' || name === 'Blue' })
  }
  function resolution(size) {
    if (uniforms.tile.value.image.width === size) return
    uniforms.tile.value.dispose()
    uniforms.tile.value = paperTile(size)
  }
  return { uniforms, material, swatch, sync, resolution }
}
