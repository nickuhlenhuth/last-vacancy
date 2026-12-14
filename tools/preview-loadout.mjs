// Render a short offline input replay. The normal browser audio graph is
// scheduled on the video clock so a slow software renderer can't desync it.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { audioBank, readManifest } from './audio-bank.mjs'

const charge=process.argv.includes('--charge')
const rifle=process.argv.includes('--rifle')
const hands=process.argv.includes('--hands')
const dir=rifle?'.test/rifle/movie':charge?'.test/charge/movie':hands?'.test/wrists/movie':'.test/grip/movie'
mkdirSync(dir,{recursive:true})
const labels=Object.entries(await audioBank()).flatMap(([name,takes])=>takes.map(()=>name))
const cues=Object.entries((await readManifest()).sounds).filter(([,cue])=>cue.category==='loadout')
const browser=await chromium.launch({channel:existsSync('/Applications/Google Chrome.app')?'chrome':undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
const fps=hands||charge||rifle?60:30
let n=0
try {
  const page = await browser.newPage({offline:true,viewport:charge||rifle?{width:1280,height:720}:{width:1152,height:648}})
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,300))})
  page.on('console',m=>{if (m.type()==='error'||m.text().includes('Could not decode')) errors.push(m.text())})
  await page.addInitScript(names=>{
    localStorage.setItem('last-vacancy-player-voice','off')
    const decoded = new Map()
    window.cues = []
    window.seconds = 0
    const decode=OfflineAudioContext.prototype.decodeAudioData
    OfflineAudioContext.prototype.decodeAudioData=async function(...args){
      const buffer=await decode.apply(this,args)
      decoded.set(buffer,names[decoded.size])
      window.loaded=decoded.size
      return buffer
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(decoded.has(this.buffer)) window.cues.push([window.seconds,decoded.get(this.buffer)])
      return start.apply(this,args)
    }
    const stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.stop=function(at=window.seconds){return stop.call(this,at)}
    window.AudioContext=class extends OfflineAudioContext {
      constructor(){super(2,44100*16,44100);window.mix=this}
      get currentTime(){return window.seconds}
      async resume(){}
    }
    const raf=window.requestAnimationFrame
    window.requestAnimationFrame=fn=>fn.name==='loop' ? (window.frame=fn) : raf(fn)
  },labels)
  await page.goto(pathToFileURL('Last Vacancy 3D.html').href+'#qa')
  await page.waitForFunction(k=>window.loaded===k && window.frame && document.body.dataset.mode==='ready',labels.length,{timeout:30000})
  const key=k=>page.keyboard.press(k)
  async function frames(count) {
    for(let j=0;j<count;j++){
      await page.evaluate(t=>{window.seconds=t;window.frame(t*1000)},(n+1)/fps)
      await page.screenshot({path:dir+'/'+String(n++).padStart(4,'0')+'.jpg',quality:94})
    }
  }
  const start=async slot=>{
    await key('t')
    await key('Enter')
    await key(String(slot))
    await frames(hands?46:13)
  }
  if(rifle) {
    const check = async (count,reserve) => {
      const {loadout} = await page.evaluate(()=>inspectLot())
      assert.deepEqual([loadout.stock[2],loadout.reserve[2]],[count,reserve])
    }
    await start(3)
    await frames(17)
    await page.keyboard.down('Enter')
    await frames(26)
    await page.keyboard.up('Enter')
    await frames(14)
    await check(20,96)
    await key('r')
    await frames(88)
    await check(24,92)
    await page.keyboard.down('q')
    await frames(17)
    await page.keyboard.down('Enter')
    await frames(43)
    await page.keyboard.up('q')
    await frames(124)
    await page.keyboard.up('Enter')
    await check(0,92)
    await frames(108)
    await check(24,68)
    copyFileSync(dir+'/0042.jpg','docs/art/rifle-brass.jpg')
    copyFileSync(dir+'/0085.jpg','docs/art/rifle-drop.jpg')
    copyFileSync(dir+'/0103.jpg','docs/art/rifle-reload.jpg')
  } else if(charge) {
    await start(2)
    await frames(25)
    const check = async (count, reserve) => {
      const {loadout} = await page.evaluate(()=>inspectLot())
      assert.deepEqual([loadout.stock[1],loadout.reserve[1]],[count,reserve])
    }
    await check(4,16)
    for(let i=0;i<4;i++) {
      await key('Enter')
      await frames(49)
      await check(3-i,16)
    }
    await frames(109)
    await check(4,12)
    copyFileSync(dir+'/0062.jpg','docs/art/spent-cell.jpg')
    copyFileSync(dir+'/0278.jpg','docs/art/charge.jpg')
  } else if(hands) {
    await start(2)
    await key('Enter')
    await frames(67)
    await page.keyboard.down('q')
    await frames(23)
    await key('Enter')
    await frames(52)
    await page.keyboard.up('q')
    await frames(14)
    await key('r')
    await frames(89)
    await start(3)
    await page.keyboard.down('Enter')
    await frames(24)
    await page.keyboard.up('Enter')
    await frames(21)
    await page.keyboard.down('q')
    await frames(24)
    await page.keyboard.down('Enter')
    await frames(24)
    await page.keyboard.up('Enter')
    await frames(21)
    await page.keyboard.up('q')
    await frames(18)
    await key('r')
    await frames(87)
  } else {
    await start(1)
    await key('Enter')
    await frames(9)
    await key('r')
    await frames(32)
    await start(2)
    await key('Enter')
    await frames(20)
    await key('r')
    await frames(43)
    await start(3)
    await page.keyboard.down('Enter')
    await frames(20)
    await page.keyboard.up('Enter')
    await frames(5)
    await key('r')
    await frames(38)
    await start(4)
    await page.keyboard.down('w')
    await frames(22)
    await page.keyboard.up('w')
    await key('Enter')
    await frames(17)
    await start(5)
    await frames(5)
    await key('Enter')
    await frames(74)
  }
  const events = await page.evaluate(()=>window.cues)
  writeFileSync(dir+'/cues.json',JSON.stringify(events,null,2))
  const required=rifle?['rapid','rapid-load','rattle','cast','draw']:charge?['scatter','scatter-load']:hands?['rapid','scatter','rapid-load','scatter-load']:cues.map(([key])=>key)
  if(rifle) {
    const times = name=>events.filter(e=>e[1]===name).map(e=>e[0])
    assert.equal(times('rapid').length,28)
    assert.equal(times('rapid-load').length,4)
    assert.equal(times('rattle').length,28)
    for (const [i,t] of times('rattle').entries())
      assert(Math.abs(t - times('rapid')[i] - .35) < .04)
    for (const [i,t] of times('rapid-load').entries())
      assert(Math.abs(t - (i<2 ? 70 : 343)/fps - (i%2 ? 46 : 10)/fps) < .025)
  }
  for(const cue of required) assert(events.some(([,name])=>cue===name),'Missing in playback: '+cue)
  assert.deepEqual(errors,[])
  const pcm=await page.evaluate(async time=>{
    const track=await window.mix.startRendering()
    const frames=Math.round(time*track.sampleRate)
    const bytes=new Uint8Array(frames*4)
    const view=new DataView(bytes.buffer)
    let peak=0
    for(let c=0;c<2;c++) {
      const data=track.getChannelData(c)
      for(let i=0;i<frames;i++) {
        peak=Math.max(peak,Math.abs(data[i]))
        view.setInt16(i*4+2*c,Math.max(-1,Math.min(1,data[i]))*32767,true)
      }
    }
    if(!(peak>.025 && peak<1)) throw Error('Check output level '+peak)
    let raw=''
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
    return {data:btoa(raw),peak}
  },n/fps)
  writeFileSync(dir+'/mix.pcm',Buffer.from(pcm.data,'base64'))
  console.log(n,'frames,',required.length,'loadout cues. Peak',pcm.peak)
} finally {await browser.close()}
execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i',dir+'/%04d.jpg','-f','s16le','-ar','44100','-ac','2','-i',dir+'/mix.pcm','-t',String(n/fps),'-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-af','afade=t=out:st='+(n/fps-.25)+':d=0.25','-movflags','+faststart',rifle?'docs/art/rifle-reload.mp4':charge?'docs/art/charge.mp4':hands?'docs/art/support-motion.mp4':'docs/art/loadout.mp4'])
