import * as T from 'three'

// The inward-facing palms were painted in deep shadow. As the
// wrists turn, let a little warm key light reach the newly visible skin.
export function handWeights(skin) {
  const { skinIndex, skinWeight } = skin.geometry.attributes
  const hands = skin.skeleton.bones.map((b) => b.name.includes('Hand'))
  const mask = new Float32Array(skinIndex.count)
  for (let i = 0; i < mask.length; i++) {
    for (let j = 0; j < 4; j++)
      if (hands[skinIndex.getComponent(i, j)]) mask[i] += skinWeight.getComponent(i, j)
  }
  skin.geometry.setAttribute('handWeight', new T.BufferAttribute(mask, 1))
}

// Use the same rest-space pigment in the offline study and courtyard.
// Keep the two scenes' lighting, fog and contour passes independent.
export const printVertex = `
  varying float palm;
  #ifdef BASE_RIG
    varying float ivory;
  #endif
  #ifdef USE_SKINNING
    attribute float handWeight;
  #endif
  #ifdef PRINT_MASKS
    attribute vec2 uv1;
    varying vec2 masks;
    varying vec3 paper;
  #endif
  void capturePrint(){
    #ifdef BASE_RIG
      ivory=clamp((color.r-color.b)*5.,0.,1.);
    #endif
    #ifdef PRINT_MASKS
      masks=uv1;
      paper=position;
    #endif
    palm=0.;
    #ifdef USE_SKINNING
      #ifdef PRINT_MASKS
        palm=handWeight*(.62+.38*smoothstep(-.65,.58,-sign(position.z)*normal.z));
      #else
        palm=handWeight*smoothstep(-.5,.7,-sign(position.z)*normal.z);
      #endif
    #endif
  }`

export const printFragment = `
  varying float palm;
  #ifdef BASE_RIG
    varying float ivory;
  #endif
  #ifdef PRINT_MASKS
    varying vec2 masks;
    varying vec3 paper;
    // The inner palms were against the stockings in the source.
    // Two tapered creases follow the undeformed palm as it turns.
    float creases(vec3 p){
      vec3 q = p * 1000.;
      bool leftHand = q.z < 0.;
      float u = q.x - (leftHand ? 21. : 89.) - .43*(abs(q.z)-(leftHand ? 152. : 130.));
      float v = (leftHand ? 381. : 368.) - q.y;
      float a = abs(v-53.+.2*u+.006*u*u);
      float b = abs(u-6.-.023*(v-31.)*(v-31.));
      float line = min(a+smoothstep(13.,32.,abs(u))*2.3,b+smoothstep(9.,23.,abs(v-31.))*2.7);
      float w = clamp(fwidth(line),.45,3.);
      return (1.-smoothstep(.0,1.7+w,line))*min(1.,1.8/w);
    }
  #endif
  vec3 inkSurface(vec3 pigment, vec3 normal, float key){
    float fill=palm*smoothstep(-.45,.82,key);
    #ifndef PRINT_MASKS
      pigment += vec3(.32,.215,.16)*fill*smoothstep(.01,.16,pigment.r)*(1.-smoothstep(.29,.85,pigment.r));
    #endif
    #ifdef PRINT_MASKS
      // The original paint already contains a full light pass. Keep the
      // contact and rim contribution small, especially around the eyes.
      float lit=smoothstep(-.25,.3,key)*.55+smoothstep(.35,.56,key)*.45;
      float rim=smoothstep(.48,.94,dot(normal,normalize(vec3(.86,.26,-.38))));
      #ifdef BASE_RIG
        pigment=mix(pigment,vec3(1.,.975,.86),smoothstep(.08,.87,ivory));
      #else
        pigment+=vec3(.49,.335,.255)*(.36*palm+.64*fill)*(1.-smoothstep(.16,.72,pigment.r));
        pigment*=1.-.59*creases(paper)*smoothstep(.67,1.,palm);
      #endif
      pigment*=mix(.84,1.,masks.x)*(.94+.06*lit);
      pigment+=vec3(.04,.023,.007)*lit*(.23+masks.y);
      pigment+=vec3(.046,.11,.14)*rim*masks.x;
      vec2 dots=vec2(paper.z+.4*paper.y,paper.y-.4*paper.z+.5*paper.x)*102.;
      float coverage=1.-smoothstep(.26,.62,max(length(dFdx(dots)),length(dFdy(dots))));
      float dotInk=1.-smoothstep(.12,.36,length(fract(dots)-.5));
      pigment*=1.-.12*dotInk*coverage*(1.-lit)*(1.-smoothstep(.68,.78,paper.y))*(1.-palm);
    #endif
    return pigment;
  }`
