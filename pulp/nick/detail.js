// Millimetres in the unposed wrist frame. These coordinates never change
// when the selector, animation mixer or close camera changes the hand pose.
export const skinShader = `
float pen(float d, float width, float aa) {
  return 1.-smoothstep(width-aa,width+aa,abs(d));
}
// All three first-person arms store the same unposed wrist coordinates.
float cuffOffset(vec3 p) {
  return p.z+.25-.38*p.y-.173*p.x;
}
vec3 jacketSleeve(vec3 col,vec3 p) {
  float cuff=cuffOffset(p);
  float aa=max(.16,.5*fwidth(cuff));
  // Keep the painted folds and stitches. Fit Zack's jacket colors from
  // tools/zack.py between the two seams on the shorter first-person cuff.
  float k=dot(col.rg,vec2(.77,.23));
  vec3 fabric=vec3(.14*k+.04*col.g,1.23*k,1.37*k+.025);
  vec3 trim=vec3(.035,.079,.14);
  trim=mix(trim,vec3(.99,.90,.71),pen(cuff-14.,2.4,aa));
  trim=mix(trim,vec3(1.,.28,.085),pen(cuff-24.,4.,aa));
  if(maxSleeves) {
    // Cream sleeve with the letter jacket's red and ivory knit and gold piping.
    fabric=vec3(1.,.845,.62)*clamp(.065+1.95*k,0.,1.17);
    trim=mix(vec3(.043,.053,.09),vec3(.86,.073,.092),pen(cuff-19.,8.,aa));
    trim=mix(trim,vec3(1.,.845,.62),pen(cuff-19.,4.,aa));
    trim=mix(trim,vec3(1.,.54,.07),pen(cuff-32.,1.4,aa));
  }
  trim*=clamp(.27+1.7*k,0.,1.1);
  vec3 jacket=mix(trim,fabric,smoothstep(39.-aa,39.+aa,cuff));
  return mix(col,jacket,smoothstep(-2.-aa,-2.+aa,cuff));
}
// The thumb retains the scan's UVs. Match the four baked nail beds in
// the thumb's local frame, with a curved root and a short, uneven tip.
vec3 thumbnail(vec3 skin, vec3 p, vec3 along, vec3 across, vec2 radii, float aa, vec3 grain) {
  vec2 uv=vec2(dot(p,along),dot(p,across));
  float surface=dot(p,normalize(cross(along,across)));
  float visible=1.-smoothstep(4.,7.,abs(surface));
  vec2 q=uv/radii;
  q.y=(q.y-.07*q.x)*(1.-.065*q.x+.045*q.x*q.x);
  float root=-1.+.29*q.y*q.y+.052*q.y;
  float tip=.96-.135*q.y*q.y+.07*grain.r;
  float side=abs(q.y)-.98+.044*q.x*q.x;
  float cap=max(root-q.x,q.x-tip);
  float corner=max(0.,.32-abs(cap-side));
  float d=(max(side,cap)+corner*corner/1.28)*radii.y;
  float inside=(1.-smoothstep(-aa,aa,d))*visible;
  float shade=smoothstep(.32,.96,abs(q.y));
  float base=1.-smoothstep(-.84,-.38,q.x);
  vec3 bed=mix(skin,vec3(.69,.445,.339),.63);
  bed*=1.-.16*shade-.12*base+.08*grain.y;
  bed+=vec3(.088,.073,.06)*pen((q.x-root-.20)*radii.x,.99,aa)*(1.-shade);
  bed+=vec3(.096,.073,.051)*pen((q.y-.28+.12*q.x)*radii.y,.50,aa);
  bed=mix(bed,vec3(.865,.67,.482),.57*pen((tip-q.x-.09)*radii.x,.60,aa));
  skin*=1.-.28*pen(d-.1,1.08,aa)*visible;
  vec3 color=mix(skin,bed,inside);
  float border=pen(d,.19,aa)*visible*clamp(.54-.24*q.y+.24*grain.x,.12,.79);
  color=mix(color,vec3(.139,.057,.035),border);
  color+=vec3(.104,.064,.04)*pen(d-.93,.27,aa)*visible*(.45+.55*base);
  return color;
}
vec3 leatherAndSkin(vec3 col,vec3 p,vec3 n,vec3 v,float light, bool finger) {
  float x=p.x,y=p.y,z=p.z;
  float aa=max(.16,.47*length(fwidth(p)));
  float fade=1.-smoothstep(1.1,3.9,aa);
  float rim=1.-clamp(dot(n,v),0.,1.);
  float cuff=cuffOffset(p);
  float cloth=smoothstep(-8.,-2.,cuff);
  // Printed tooth, small scuffs and crosshatching are tied to the skin,
  // including between the knuckles where the original UVs are compressed.
  vec2 st=vec2(y+.38*x,z-.3*x);
  vec4 fibre=texture2D(tile,st*.0029);
  vec4 wear=texture2D(tile,vec2(z+y*.42,x-y*.35)*.0062);
  float hatch=lineAt(st.x*.46+st.y*.32+.07*wear.x,.104);
  float pores=(fibre.a-.50)*.21+(wear.x-.5)*.155+(fibre.x-.5)*.10;
  float dotline=lineAt(st.x*.36-st.y*.34,.13);
  vec3 inkBrown=vec3(.095,.039,.026);
  if(cloth>.0) {
    // Two raised seams that wrap continuously around the folded cuff.
    float angle=atan(y+9.+.32*z,x+3.);
    float seam=min(abs(cuff-5.),abs(cuff-37.));
    float track=angle*44.5634+.24*wear.y;
    float stitch=pen(seam,.62,aa)*smoothstep(.18,.53,cos(track));
    vec3 leather=col*1.18+vec3(.09,.045,.028)*(.36+.64*light);
    leather+=pores*1.37+.055*(wear.b-.6)+.044*dotline*hatch;
    leather=mix(leather,inkBrown,.50*pen(seam,1.55,aa));
    leather+=vec3(.43,.30,.174)*stitch;
    leather+=vec3(.16,.089,.05)*pen(seam-2.1,.45,aa);
    leather*=1.-.38*pen(cuff-1.,.68,aa);
    leather+=vec3(.14,.09,.057)*pow(rim,2.)*light;
    // Fade the close-up grain before the wrist detail ends at 158 mm.
    if(zackSleeves || maxSleeves) fade*=1.-smoothstep(98.,158.,length(p));
    col=mix(col,leather,cloth*fade);
  }
  if(cloth<1.) {
    vec3 skin=col*vec3(1.03,1.02,.98)+vec3(.084,.039,.015);
    skin+=pores-.064*hatch*(1.-light)-.03*hatch*dotline;
    // Each rebuilt finger has a dedicated painted strip on the atlas.
    if(finger)return skin;
    float creases=0., highlight=0.;
    // Thumb pad and the shorter folded lines just beneath the nail.
    float thumb=(1.-smoothstep(-13.,-7.,x))*smoothstep(19.,34.,y);
    float fold=z+61.+.021*(y-53.)*(y-53.)+.62*(wear.b-.5);
    float shortLine=1.-smoothstep(3.,11.,abs(y-54.));
    float fleck=clamp(.78+.72*(fibre.a-.5)+.45*(wear.x-.5),.35,1.);
    creases+=thumb*fleck*(.84*pen(fold,.39,aa)+.59*pen(fold+2.35+.13*(y-54.),.27,aa)
        +.44*pen(fold-3.6-.21*(y-54.),.27,aa))*shortLine;
    highlight+=thumb*shortLine*fleck*pen(fold-1.1,.47,aa);
    float arc=z+29.-.5*(y-35.)+.012*(y-35.)*(y-35.)+.71*(wear.x-.5);
    float valley=thumb*(1.-smoothstep(3.,16.,abs(y-37.)));
    creases+=valley*fleck*(.76*pen(arc,.43,aa)+.41*pen(arc+2.7+.12*(y-37.),.27,aa)
        +.24*pen(arc-1.9-.24*(y-37.),.23,aa));
    highlight+=valley*.52*pen(arc-.9,.47,aa);
    // Four separate knuckle arcs, staggered along the back of the hand.
    for(int i=0;i<4;i++) {
      float offset=y-(i==0?49.:i==1?26.:i==2?4.:-17.);
      float reach=i==3?4.:0.;
      float a=z+63.-reach+.042*offset*offset;
      float cut=(1.-smoothstep(4.,10.,abs(offset)))*smoothstep(16.,29.,x);
      creases+=cut*(.75*pen(a,.56,aa)+.5*pen(a-2.6,.36,aa));
      highlight+=cut*pen(a+1.7,.72,aa);
    }
    skin=mix(skin,inkBrown,clamp(.87*creases,0.,.88));
    skin+=vec3(.165,.093,.055)*highlight;
    skin+=vec3(.079,.043,.018)*smoothstep(.60,.96,light)*(.4+.6*fibre.b);
    skin=thumbnail(skin,p-vec3(-32.6,62.,-84.5),vec3(-.15,.21,-.966),vec3(.48,.865,.135),vec2(7.65,5.8),aa,wear.rgb-.5);
    col=mix(col,skin,(1.-cloth)*fade);
  }
  return col;
}
`
