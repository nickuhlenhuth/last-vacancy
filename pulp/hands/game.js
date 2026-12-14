import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPrint, inks } from '../study/print.js'
import { stage } from '../study/stage.js'
import { hands, rifleFrame } from './models.js'

const $ = id => document.getElementById(id)
const views = ['detail','pov','reverse','palm','left','right']
const props = ['sidearm','rifle']
const motions = ['idle','roll','flex']
const layouts = ['both','one','two']
const keys = {1:'detail',2:'pov',3:'reverse',4:'palm',5:'left',6:'right',q:'sidearm',w:'rifle',' ':'play',p:'play',s:'rate',
  '.':'step',b:'back',c:'fit',g:'prop',h:'hide',r:'reset',i:'idle',t:'roll',f:'flex'}
const pressed = (id,on) => $(id).setAttribute('aria-pressed',on)
const scale = 34
const end = 180
async function start() {
  const print = createPrint({...inks,line:1.38,grain:.15,wear:.31,cool:.63,warm:.73,hatch:.36,dots:.24})
  const {pair,select,support} = await hands(print)
  const sections = [...document.querySelectorAll('section')]
  const screens = sections.map(section => stage(section.querySelector('canvas'), print))
  const eye = new T.PerspectiveCamera(35,1,0.4,95)
  const orbit = new OrbitControls(eye,$('stage'))
  orbit.minDistance = 2.8
  orbit.maxDistance = 42
  orbit.zoomSpeed = 1.2
  const state = {view:'detail',motion:'idle',layout:'both',prop:true,fit:true,back:1,frame:0,speed:1,play:false}
  const target = new T.Object3D()
  const pivot = new T.Vector3(-.006,.014,-.046)
  const left = new T.Vector3(-.022,.07,-.286)
  const right = new T.Vector3(-.002,.022,-.05)
  const anchor = new T.Vector3()
  let dirty = true, lastCurl = -1, customView = false
  function invalidate() {
    dirty = true
    screens.forEach(s => s.resetHistory())
  }
  orbit.addEventListener('change',invalidate)
  orbit.addEventListener('start',()=>{
    customView = true
    eye.near = scale*.008
    eye.updateProjectionMatrix()
  })
  const framePoint = p => p.clone().applyQuaternion(target.quaternion).add(target.position).multiplyScalar(scale)
  function pose(f) {
    state.frame = f
    const phase = f / end * 2 * Math.PI
    const roll = state.motion === 'roll' ? (1-Math.cos(phase))*.5 : 0
    const flex = state.motion === 'flex'
    const curl = flex ? T.MathUtils.smootherstep(Math.cos(phase),-.87,.87) : 1
    // Same camera-relative idle frame as the courtyard. Rock both wrists
    // around the same point for inspection without moving the camera.
    const paired = state.item==='rifle'
    if (paired) rifleFrame(target,eye.aspect,pair[0].accessory,phase)
    else {
      target.position.set(Math.min(.209,.163*eye.aspect) + .003*Math.cos(phase),
        -.168 + .003*Math.sin(2*phase),-.37)
      target.rotation.set(.099,.35,-.077,'YXZ')
    }
    support(paired?2:0,0,target,0)
    anchor.copy(framePoint(pivot))
    target.rotation.x += (paired ? .16 : .42)*roll
    target.rotation.y -= (paired ? .42 : .81)*roll
    target.rotation.z -= (paired ? .6 : .72)*roll
    for (const h of pair) {
      h.anchor.quaternion.copy(target.quaternion)
      h.anchor.position.copy(anchor).addScaledVector(pivot.clone().applyQuaternion(target.quaternion),-scale)
      h.accessory.visible = state.prop && !flex
      if (curl !== lastCurl) h.curl(curl,state.fit)
      h.stable = !flex
      h.scene.updateMatrixWorld(true)
    }
    lastCurl = curl
    $('frame').value = Math.round(f)
    document.querySelector('output').value = Math.round(f)+' / '+end
    dirty = true
  }
  function camera(view) {
    customView = false
    state.view = view
    views.forEach(id=>pressed(id,id===view))
    const paired = state.item==='rifle'
    const wide = paired && (view==='detail'||view==='reverse')
    if (paired) {
      if (wide || view==='pov') pivot.lerpVectors(right,left,.5)
      else pivot.copy(view==='right'?right:left)
    } else pivot.set(-.006,.014,-.046)
    eye.fov = view === 'pov' ? 59 : 34
    eye.near = scale * (view === 'pov' ? (paired ? .032 : .153) : .008)
    eye.updateProjectionMatrix()
    pose(0)
    if (view === 'pov') {
      eye.position.set(0,0,0)
      orbit.target.set(0,0,-.4*scale)
    } else {
      const dir = paired
        ? {detail:[-1,.14,.68],reverse:[1,-.02,-.34],palm:[.42,-1,-.28],
            left:[-.82,.28,.85],right:[-.88,.2,.64]}[view]
        : {detail:[-.88,.2,.64],reverse:[1,.17,-.26],palm:[-.74,-.97,-.35]}[view]
      const span = wide ? Math.max(.61,.83/eye.aspect)
        : (state.motion === 'flex' ? .424 : .38) / Math.min(eye.aspect,1)
      orbit.target.copy(framePoint(paired ? pivot :
        new T.Vector3(-.002,.022,state.motion==='flex'?-.075:-.05)))
      eye.position.copy(orbit.target).addScaledVector(new T.Vector3(...dir).normalize()
        .applyQuaternion(target.quaternion),span*scale)
    }
    orbit.update()
    invalidate()
  }
  function size() {
    const active = sections.find(el=>!el.hidden)
    const w=active.clientWidth,h=active.clientHeight
    if (!w || !h) return
    const frame = state.frame
    const offset = eye.position.clone().sub(anchor)
    const center = orbit.target.clone().sub(anchor)
    eye.aspect = w/h
    screens.forEach((s,i)=>{if (!sections[i].hidden) s.resize(w,h,'High')})
    if (customView) {
      pose(frame)
      orbit.target.copy(anchor).add(center)
      eye.position.copy(anchor).add(offset)
      eye.updateProjectionMatrix()
      orbit.update()
    } else {
      camera(state.view)
      pose(frame)
    }
    invalidate()
  }
  function layout(name) {
    state.layout = name
    layouts.forEach(id=>pressed(id,id===name))
    sections[0].hidden = name==='two'
    sections[1].hidden = name==='one'
    $('fit').disabled = name==='one'
    size()
  }
  function play(on) {
    state.play = on
    $('play').textContent = on ? 'Pause' : 'Play'
  }
  function artwork(item) {
    state.item = item
    const paired = item==='rifle'
    select(item)
    lastCurl = -1
    for (const id of props) pressed(id,id===item)
    for (const id of ['left','right']) $(id).disabled = $(id).hidden = !paired
    $('detail').textContent = paired ? 'Pair' : 'Close'
    $('palm').textContent = paired ? 'Below' : 'Palm'
    $('current').textContent = paired ? 'Authored hands' : 'Authored hand'
    $('stage').dataset.item = item
    const f = state.frame
    camera(!paired && ['left','right'].includes(state.view) ? 'detail' : state.view)
    pose(f)
  }
  function motion(name) {
    const changing = (name==='flex') !== (state.motion==='flex')
    state.motion = name
    motions.forEach(id=>pressed(id,id===name))
    $('prop').disabled = name==='flex'
    pressed('prop',state.prop && name!=='flex')
    if (changing) camera(state.view)
    pose(0)
    play(true)
    invalidate()
  }
  function draw() {
    if (!dirty) return
    eye.updateMatrixWorld()
    for (let i=0;i<2;i++) {
      if (sections[i].hidden) continue
      print.sync(screens[i].px,0)
      screens[i].render(pair[i],eye,null,state.back)
    }
    dirty = false
  }
  for (const id of layouts) $(id).onclick = () => layout(id)
  for (const id of props) $(id).onclick = () => artwork(id)
  for (const id of views) $(id).onclick = () => {
    const f = state.frame
    camera(id)
    pose(f)
  }
  for (const id of motions) $(id).onclick = () => motion(id)
  $('play').onclick = () => play(!state.play)
  $('frame').oninput = () => {play(false);pose($('frame').valueAsNumber);invalidate()}
  $('step').onclick = () => {play(false);pose((Math.round(state.frame)+1)%(end+1));invalidate()}
  $('rate').onclick = () => {
    state.speed = state.speed===1 ? .25 : state.speed===.25 ? .1 : 1
    $('rate').textContent = state.speed+'×'
  }
  $('prop').onclick = () => {
    state.prop = !state.prop
    pressed('prop',state.prop)
    pose(state.frame)
    invalidate()
  }
  $('fit').onclick = () => {
    state.fit = !state.fit
    pressed('fit',state.fit)
    $('status').textContent = state.fit ? 'Fitted' : 'Bones only'
    lastCurl = -1
    pose(state.frame)
    invalidate()
  }
  $('back').onclick = () => {
    state.back = 3-state.back
    $('back').textContent = state.back===1?'Paper':'Studio'
    invalidate()
  }
  $('reset').onclick = () => $(state.view).click()
  $('stage').ondblclick = $('reset').onclick
  $('hide').onclick = () => {document.body.classList.toggle('clean');size()}
  let down
  $('stage').addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]})
  $('stage').addEventListener('pointerup',e=>{
    if (down && document.body.classList.contains('clean') &&
      Math.hypot(e.clientX-down[0],e.clientY-down[1])<4) $('hide').click()
    down = null
  })
  addEventListener('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey) return
    const id = keys[e.key.toLowerCase()]
    if (!id) return
    e.preventDefault()
    if (!e.repeat || id==='step') $(id).click()
  })
  addEventListener('resize',size)
  artwork(location.hash==='#sidearm' ? 'sidearm' : 'rifle')
  layout('both')
  motion('idle')
  play(false)
  draw()
  $('loading').hidden = true
  if (location.hash==='#qa') window.study = {pair,state,eye,orbit,pose,play,draw,screens}
  document.body.dataset.ready='yes'
  let last = performance.now()
  function tick(now) {
    if (state.play) pose((state.frame+Math.min(.08,(now-last)/1000)*60*state.speed)%end)
    last = now
    draw()
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
start().catch(error=>{
  $('loading').textContent='Could not load hand study'
  console.error(error)
})
