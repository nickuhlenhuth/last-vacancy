import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { audioBank } from './audio-bank.mjs'

const bank=await audioBank([])
const takes=Object.fromEntries(['door-open','door-close','gate','step','rattle',
  'growl','grunt','sidearm','scatter','rapid','report'].map(id=>[id,bank[id]]))
const {outputFiles}=await build({
  stdin:{contents:"export * from './src/audio.js';export {PerspectiveCamera} from 'three'",resolveDir:process.cwd()},
  bundle:true, write:false, format:'iife', globalName:'audio',
  define:{__AUDIO_BANK__:JSON.stringify(takes)},
})
const browser=await chromium.launch({ channel:existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined })
const preview=process.argv.includes('--preview')
try {
  const page=await browser.newPage({offline:true})
  await page.evaluate(()=>{
    window.decoded=0
    const decode=OfflineAudioContext.prototype.decodeAudioData
    OfflineAudioContext.prototype.decodeAudioData=async function (...args) {
      const buffer=await decode.apply(this,args)
      window.decoded++
      return buffer
    }
  })
  await page.addScriptTag({content:outputFiles[0].text})
  await page.waitForFunction(n=>window.decoded===n,Object.values(takes).flat().length)
  const {levels,raw}=await page.evaluate(async preview=>{
    const rate=44100
    let mix, clock=0, seed=920
    Math.random=()=>(seed=seed*16807%2147483647)/2147483647
    window.AudioContext=class extends OfflineAudioContext {
      constructor() {super(2,rate*22,rate);mix=this}
      get currentTime() {return clock}
      async resume() {}
    }
    audio.wake()
    const cam=new audio.PerspectiveCamera()
    cam.position.set(0,1.5,0)
    audio.listen(cam)
    function at(time,type,x,y=1.5,z=0) {
      clock=time
      audio.playArrival(type,{x,y,z})
    }
    at(.15,'door-open',-5,1.1,-2)
    at(1.53,'door-close',-5,1.1,-2)
    at(2.8,'gate',6,2.2,-3)
    at(4.45,'roof',-1,0,-4)
    // Compare the same door at opposite azimuths and at increased range.
    seed=42
    at(6,'door-close',-4)
    seed=42
    at(7,'door-close',4)
    seed=42
    at(8,'door-close',20)
    clock=8.98
    audio.volume(true)
    at(9,'gate',4)
    audio.volume(false,true)
    at(10,'door-open',-4)
    audio.volume(false)
    at(11,'unknown',2)
    // Face the opposite way mid-rattle. The rebound should change ears.
    at(12,'gate',5)
    const stops=[12.2,13.7,...Array.from({length:13},(_,i)=>15.5+i*.06)]
    const pauses=stops.map(t=>mix.suspend(t))
    const rendering=mix.startRendering()
    const actor={id:1,hp:1,body:{x:-3,y:0,z:1.8},root:{scale:{x:1}}}
    for (const [i,pause] of pauses.entries()) {
      await pause
      clock=stops[i]
      if (i===0) cam.rotation.y=Math.PI
      else if (i===1) cam.rotation.y=0
      else actor.body.x=(i-8)*.5
      audio.listen(cam)
      if (i===1) {
        // Slow steps behind the left shoulder, a moving growl, then
        // steps on the balcony and a teammate across the courtyard.
        for (const time of [14,14.51,15.02]) {
          clock=time
          audio.playZombie('step',actor)
        }
        clock=15.27
        audio.playZombie('cry',actor)
        for (const time of [17,17.4,17.8]) {
          clock=time
          audio.playTeammateStep({x:3,y:3.08,z:-1})
        }
        for (const [i,x] of [-4,5,-6].entries()) {
          clock=18.6+i*1.1
          audio.playShot(i,{x,y:0,z:-3})
        }
      }
      await OfflineAudioContext.prototype.resume.call(mix)
    }
    const buffer=await rendering
    const left=buffer.getChannelData(0), right=buffer.getChannelData(1)
    const times=[0,1.4,2.7,4.3,5.9,6.9,7.9,8.9,12,12.2,13.6,15.27,15.8,16.95,18.55,19.65,20.75,22]
    const levels=[]
    for(let j=1;j<times.length;j++) {
      let l=0,r=0,peak=0
      for(let i=Math.round(times[j-1]*rate);i<Math.round(times[j]*rate);i++) {
        l+=left[i]**2
        r+=right[i]**2
        peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
      }
      levels.push({l:Math.sqrt(l),r:Math.sqrt(r),peak})
    }
    let data=''
    if (preview) {
      const pcm=new Int16Array(left.length*2)
      for (let i=0;i<pcm.length/2;i++) {pcm[i*2]=left[i]*32767;pcm[i*2+1]=right[i]*32767}
      const bytes=new Uint8Array(pcm.buffer)
      for(let i=0;i<bytes.length;i+=16384) data+=String.fromCharCode(...bytes.subarray(i,i+16384))
    }
    return {levels,raw:btoa(data)}
  },preview)
  console.table(levels)
  if(preview) {
    const pcm=Buffer.from(raw,'base64')
    for(const [name,from,to] of [['entrances',0,6],['pursuit',13.75,22]]) {
      execFileSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar','44100','-ac','2','-i','pipe:0',
        '-af','volume=2dB','-b:a','192k','docs/art/'+name+'.mp3'],{input:pcm.subarray(from*44100*4,to*44100*4)})
    }
  }
  const [open,close,gate,roof,left,right,far,quiet,before,after]=levels
  assert(open.l>open.r && close.l>close.r && gate.r>gate.l && roof.l>roof.r)
  for(const sound of [open,close,gate,roof]) assert(sound.peak>.02 && sound.peak<.7)
  assert(left.l>1.5*left.r && right.r>1.5*right.l)
  assert(far.r<.5*right.r && far.r>.15*right.r)
  assert(quiet.peak<.00001)
  assert(before.r>before.l && after.l>after.r)
  const [feet,start,end,upper,one,two,three]=levels.slice(10)
  for (const l of [feet,start,one,three]) assert(l.l>l.r && l.peak>.005)
  for (const r of [end,upper,two]) assert(r.r>r.l && r.peak>.005)
  console.log('Verified rear footsteps, moving growl, balcony steps and teammate reports.')
  console.log('Verified entrance levels, stereo placement, head turns, distance, mute and pause.')
} finally { await browser.close() }
