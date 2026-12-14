import * as T from 'three'

// Paint in the undeformed triangle's coordinates. UV seams, bone blends and
// facial morphs then carry the stain exactly as they carry the original paint.
export function wounds(skin) {
  const list = () => Array.from({ length: 3 }, () => new T.Vector4())
  const centers = list(), across = list(), down = list()
  const count = { value: 0 }
  const { position } = skin.geometry.attributes
  function mark({ face, point, barycoord }, clock) {
    const ids = [face.a, face.b, face.c]
    const rest = ids.map(i => new T.Vector3().fromBufferAttribute(position, i))
    const posed = ids.map(i => skin.localToWorld(skin.getVertexPosition(i, new T.Vector3())))
    const toRest = weights => new T.Vector3().addScaledVector(rest[0], weights.x)
      .addScaledVector(rest[1], weights.y).addScaledVector(rest[2], weights.z)
    const center = toRest(barycoord)
    const normal = T.Triangle.getNormal(...rest, new T.Vector3())
    // Project gravity onto the posed surface and carry its direction back to
    // rest space. The streak follows that patch of fabric as the body falls.
    const below = point.clone()
    below.y -= 0.05
    const weights = T.Triangle.getBarycoord(below, ...posed, new T.Vector3())
    if (!weights || !normal.lengthSq()) return
    const v = toRest(weights).sub(center)
    if (v.lengthSq() < 1e-9) v.subVectors(rest[1], rest[0])
    v.normalize()
    const u = new T.Vector3().crossVectors(v, normal).normalize()
    const i = count.value % centers.length
    const meters = skin.getWorldScale(new T.Vector3()).x
    centers[i].set(center.x, center.y, center.z, clock)
    across[i].set(u.x, u.y, u.z, meters)
    down[i].set(v.x, v.y, v.z, (i % 2 ? -1 : 1) * (0.85 + i * 0.14))
    count.value++
  }
  return {
    mark,
    reset() { count.value = 0 },
    get count() { return count.value },
    uniforms: {
      woundCount: count,
      woundCenter: { value: centers },
      woundU: { value: across },
      woundV: { value: down },
    },
  }
}

export const woundInk = `
  varying vec3 bindPoint;
  uniform int woundCount;
  uniform vec4 woundCenter[3], woundU[3], woundV[3];
  uniform float t;
  vec3 stains(vec3 paint) {
    vec3 dx = dFdx(bindPoint), dy = dFdy(bindPoint);
    for (int i=0; i<3; ++i) {
      if (i >= woundCount) break;
      vec3 d = (bindPoint - woundCenter[i].xyz) * woundU[i].w;
      if (dot(d,d) > .04) continue;
      vec3 u = woundU[i].xyz, v = woundV[i].xyz;
      float depth = abs(dot(d, cross(u, v)));
      if (depth > .085) continue;
      float age = max(0., t-woundCenter[i].w);
      float size = .041 + .018 * smoothstep(.0, 1.1, age);
      float aa = clamp((length(dx)+length(dy)) * woundU[i].w * .35, .0008, .013);
      vec2 p = vec2(dot(d,u), dot(d,v));
      float a = atan(p.y, p.x+.00001) + woundV[i].w;
      float ragged = .12*sin(3.*a)+.07*sin(11.*a+1.)+.08*sin(18.*a)+.06*sin(31.*a);
      float fibers = sin(451.*p.x+sin(p.y*227.))*cos(349.*p.y-2.*a);
      float r = length(p*vec2(1.08,.91)) * (1.+ragged) + .002*fibers;
      float spread = 1.-smoothstep(size*.67-aa,size*1.24+aa,r);
      float seep = smoothstep(.12,1.48,age);
      float endY = (.036 + .111*seep) * abs(woundV[i].w);
      float side = p.x - (.005*sin(64.*p.y)+.012) * woundV[i].w;
      float stream = length(vec2(side,p.y-clamp(p.y,0.,endY)));
      float wet = length(vec2(side,p.y-endY));
      float drip = length(vec2(p.x+.021+.003*sin(87.*p.y),p.y-clamp(p.y,.0,endY*.65)));
      float trail = 1.-smoothstep(.006-aa,.006+aa,min(min(stream,wet-.004),drip+.002));
      float surface = 1.-smoothstep(.013,.043,depth);
      float coverage = max(spread*surface,trail*(1.-smoothstep(.04,.08,depth)));
      float soak = 1.-smoothstep(.016,.04,r);
      vec3 red = mix(vec3(.17,.008,.033)+paint*vec3(.54,.057,.065),
                     vec3(.78,.036,.055),soak*(.81+.16*sin(5.*a)));
      red = mix(red, vec3(.64,.018,.042),trail*.72);
      float core = 1.-smoothstep(.012-aa,.012+aa,r);
      red = mix(red, vec3(.065,.008,.028),core);
      float gloss = 1.-smoothstep(.002-aa,.002+aa,
        min(length((p-vec2(.012,-.011))*vec2(.6,1.3)), length(vec2(side-.003,p.y-endY+.004))));
      red += vec3(.76,.31,.17)*gloss;
      paint = mix(paint,red,coverage*.94);
    }
    return paint;
  }
`
