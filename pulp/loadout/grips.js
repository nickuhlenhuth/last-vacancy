import { modelBuffer } from '../model-buffer.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import source from '../models/grips.glb'
import { openFingers } from './toss.js'
import { fingerPoses } from './rifle.js'

// The two local wrist meshes reuse Nick's packed paint and normal atlas.
// Blender shape keys turn the individual pads and nails with each curl.
export async function grips(shell, body, print, rifle) {
  const { scene } = await new GLTFLoader().parseAsync(await modelBuffer(source), '')
  const support = scene.getObjectByName('Support')
  const rig = scene.getObjectByName('SupportRig')
  const throwing = scene.getObjectByName('Throw')
  const { baseMap, normalMap } = body.material.uniforms
  const mat = print.material('fabric', '#ffffff', {
    painted: true,
    baked: true,
    maps: { base: baseMap.value, normal: normalMap?.value },
  })
  mat.side = T.DoubleSide
  mat.fragmentShader = mat.fragmentShader.replace(
    'if(length(handPoint)<158.) c=leatherAndSkin(c,handPoint,n,v,l,st.y<1./9.);',
    'c=mix(leatherAndSkin(c,handPoint,n,v,l,st.y<1./9.),c,smoothstep(128.,275.,length(handPoint))); c*=.81+.24*ao; c+=.022*edge*l;',
  )
  // The skinned GLB's position includes the Blender layout offset. Use the
  // palm chart baked before export, shared by both widths and all poses.
  const left = mat.clone()
  left.uniforms = mat.uniforms
  left.vertexShader = left.vertexShader.replace(
    'void main(){',
    'attribute vec3 _palm; varying vec3 palmChart; void main(){ palmChart=_palm;',
  )
  left.fragmentShader = left.fragmentShader
    .replace(
      'void main(){',
      `
  varying vec3 palmChart;
  // An ink taper, a narrow lit lip and the softer shadow inside each fold.
  vec3 crease(float d,float width,float t){
    float aa=max(.17,.52*fwidth(d));
    float taper=smoothstep(0.,.23,t)*(1.-smoothstep(.58,1.,t));
    float coverage=1.-smoothstep(1.6,4.,aa);
    return taper*coverage*vec3(pen(d,width*(.36+.64*taper),aa),
                               pen(d+1.38,width*.8,aa),pen(d-.7,2.4,aa+.9));
  }
  vec3 supportPrint(vec3 c,float ao,float light){
    vec4 fibre=texture2D(tile,palmChart.xy*.0042);
    float u=palmChart.x+.42*(fibre.r-.5), v=palmChart.y+.48*(fibre.x-.5);
    float a=v-12.;
    float arc=u-9.3+.028*a*a+.10*a+.65*sin(a*.32);
    float transverse=v-25.+.013*(u-44.)*(u-44.)+.15*(u-30.)+.4*sin(u*.37);
    float heel=v-38.+.018*(u-38.)*(u-38.)-.27*(u-30.);
    float wrist=v-52.-.39*u+.003*u*u+.45*sin(u*.26);
    float thumb=v-4.+.018*(u+17.)*(u+17.)-.12*u;
    vec3 folds=crease(arc,.78,(v+7.)/53.)
        +.51*crease(arc+4.-.16*a,.37,(v-12.)/22.)
        +.8*crease(transverse,.63,(u-6.)/41.)
        +.45*crease(transverse+3.4-.07*(u-28.),.32,(u-21.)/22.)
        +.7*crease(heel,.53,(u-12.)/31.)
        +.46*crease(wrist,.61,(u+31.)/44.)
        +.34*crease(wrist+2.7-.12*u,.36,(u+11.)/32.)
        +.52*crease(thumb,.52,(u+28.)/23.);
    vec2 pad=vec2((u+16.+.32*a)/18.,(v-14.)/22.);
    float mound=1.-smoothstep(.12,1.1,dot(pad,pad));
    float plane=smoothstep(-3.,2.,-arc-.28*(v-15.));
    float hatch=lineAt(u*.18+v*.24+.22*fibre.r,.1);
    float cuff=dot(handPoint,vec3(-.173,-.38,1.));
    float skinMask=(1.-smoothstep(-16.,-5.,cuff))*smoothstep(-98.,-67.,handPoint.z);
    c+=vec3(.101,.052,.026)*skinMask;
    vec3 skin=mix(c,vec3(.796,.407,.224)*(.51+.42*light)*(.7+.3*ao),.59);
    skin+=vec3(.096,.059,.034)*mound+.034*plane;
    float glint=mound+.16*fibre.r-.17*abs(pad.x+pad.y);
    skin+=vec3(.073,.051,.031)*smoothstep(.66,.91,glint);
    skin+=.093*(fibre.r-.5)+.058*(fibre.g-.5);
    skin-=vec3(.062,.035,.019)*hatch*(1.-plane*.76)*smoothstep(.11,.6,fibre.r);
    skin+=vec3(.22,.143,.082)*folds.y;
    skin*=1.-.185*min(1.,folds.z);
    skin=mix(skin,vec3(.127,.041,.024),min(.92,folds.x*(.76+.27*fibre.r)));
    return mix(c,skin,palmChart.z);
  }
  void main(){`,
    )
    .replace('c+=.022*edge*l;', 'c+=.022*edge*l; c=supportPrint(c,ao,l);')
  for (const mesh of [support, throwing]) {
    mesh.geometry.setAttribute('handSpace', mesh.geometry.attributes._rest)
    mesh.material = mesh === support ? left : mat
    mesh.position.setScalar(0)
    mesh.visible = false
    mesh.frustumCulled = false
  }
  if (rifle) fingerPoses(support)
  shell.add(rig, throwing)
  const palm = rig.getObjectByName('SupportPalm')
  const sleeve = rig.getObjectByName('SupportSleeve')
  const rest = sleeve.quaternion.clone()
  const inverse = palm.quaternion.clone().invert()
  const axis = new T.Vector3(0, 1, 0).applyQuaternion(rest)
  const towards = new T.Vector3(),
    wrist = new T.Vector3(),
    rotation = new T.Quaternion()
  return (slot, t, frame, panel) => {
    body.visible = slot !== 4
    support.visible = slot === 1 || slot === 2
    throwing.visible = slot === 4
    if (support.visible) {
      rig.position.set(
        -0.0035,
        slot === 1 ? 0.0585 : 0.076,
        slot === 1 ? -0.265 : -0.283,
      )
      rig.quaternion.identity()
      support.morphTargetInfluences.fill(0)
      support.morphTargetInfluences[0] = +(slot === 2)
      const reach = slot === 2 && rifle ? rifle.placeHand(rig,support.morphTargetInfluences) : 0
      if (slot === 1) {
        const { position: registration, scale } = panel.parent
        rig.quaternion.copy(panel.quaternion)
        rig.position.sub(registration).applyQuaternion(rig.quaternion).add(registration)
          .addScaledVector(panel.position, scale.x)
      }
      // Bend at the wrist. The palm remains part of the held silhouette
      // while the elbow stays low and left in the player's local camera.
      wrist
        .copy(palm.position)
        .applyQuaternion(rig.quaternion)
        .add(rig.position)
        .applyQuaternion(frame.quaternion)
        .add(frame.position)
      towards
        .set(-0.25 - .17 * reach, -0.407 - .35 * reach, -0.309 + .14 * reach)
        .sub(wrist)
        .normalize()
        .applyQuaternion(rotation.copy(frame.quaternion).invert())
        .applyQuaternion(rotation.copy(rig.quaternion).invert())
        .applyQuaternion(inverse)
      rotation.setFromUnitVectors(axis, towards)
      sleeve.quaternion.copy(rest).premultiply(rotation)
    }
    if (throwing.visible) openFingers(throwing, t)
  }
}
