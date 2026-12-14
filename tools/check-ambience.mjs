import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { audioBank } from './audio-bank.mjs'
import { traceClips } from './trace-clips.mjs'
import { courtyardSchedule } from '../src/ambience.js'

const winds = ['rolling', 'breeze', 'double', 'eaves']
let seed = 42
const schedule = courtyardSchedule(() => (seed = seed * 16807 % 2147483647) / 2147483647)
const gusts = [], gaps = []
let previous = 0
for (let frame = 1; frame <= 60 * 3600; frame++) {
  const kind = schedule.tick(1 / 60, false)
  if (!winds.includes(kind)) continue
  assert.notEqual(kind, gusts.at(-1))
  gusts.push(kind)
  if (gusts.length % 4 === 0) assert.equal(new Set(gusts.slice(-4)).size, 4)
  if (previous) gaps.push((frame - previous) / 60)
  else assert(Math.abs(frame / 60 - 1.6) < .02)
  previous = frame
}
assert(Math.min(...gaps) >= 10 && Math.max(...gaps) <= 16.02)
assert(gaps.some(n => n >= 15) && gaps.filter(n => n < 12).length > gaps.length / 2)
console.log('Gusts per hour', gusts.length, 'mean interval', 3600 / gusts.length)

// Include the wait for the first cue and stress the deadlines even when
// dialogue occupies every available gap. The horn itself starts .62–1.12s
// into a pass, so leave half a second for its variable onset.
for (const mode of ['Survival', 'illustrated', 'continuous speech']) {
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const clock = courtyardSchedule(random)
  const last = { moan:0, car:0, horn:0 }, longest = { ...last }
  let storm = mode === 'illustrated' ? 2.9 : 5.8, time = 0, lastPass
  while (time < 3600) {
    const dt = .01 + random() * .054
    time += dt
    if (time >= storm) {
      storm = time + (mode === 'illustrated' ? 7 + random() * 7 : 8 + random() * 6)
      clock.thunder()
    }
    const kind = clock.tick(dt, mode === 'continuous speech' || time % 9 < 2)
    if (kind in last) {
      longest[kind] = Math.max(longest[kind], time - last[kind])
      last[kind] = time
      if (kind !== 'moan') {
        assert.notEqual(kind, lastPass)
        lastPass = kind
      }
    }
    for (const name of Object.keys(last))
      assert(time - last[name] <= 30, mode + ' missed ' + name)
  }
  assert(longest.horn <= 29.5 && longest.moan <= 30 && longest.car <= 30)
  console.log(mode, 'longest gaps in seconds', longest)
}

const delayed = courtyardSchedule()
delayed.thunder()
assert.equal(delayed.tick(2.9, false), undefined)
assert.equal(delayed.tick(1, true), undefined)
assert(winds.includes(delayed.tick(.01, false)))
assert.equal(delayed.tick(.01, false), undefined)

// Render the game's actual clock and mixer without any combat or dialogue.
// The same performance can be compared outdoors, under cover and in chat.
const { growl } = await audioBank([])
const { outputFiles } = await build({
  entryPoints:['src/audio.js'], bundle:true, write:false, format:'iife', globalName:'audio',
  define:{ __AUDIO_BANK__:JSON.stringify({growl}) },
})
const browser = await chromium.launch({ channel:existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined })
const preview = process.argv.includes('--preview')
async function render(mode) {
  const page = await browser.newPage({ offline:true })
  await page.evaluate(traceClips)
  await page.addScriptTag({content:outputFiles[0].text})
  await page.waitForFunction(n => window.decoded === n, growl.length)
  const result = await page.evaluate(async ({mode, preview}) => {
    const rate = 44100, seconds = 110, kinds = []
    let clock = 0, mix, seed = 30
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    window.AudioContext = class extends OfflineAudioContext {
      constructor() { super(2, seconds * rate, rate); mix = this }
      get currentTime() { return clock }
      async resume() {}
    }
    const button = document.createElement('button')
    button.id = 'ambience'
    button.append(document.createElement('span'))
    const weather = audio.ambience(button)
    audio.wake()
    if (mode === 'off') { button.click(); weather.thunder(0) }
    if (mode === 'mute') audio.volume(true)
    for (let frame = 0; frame < seconds * 60 && kinds.length < 18; frame++) {
      clock = frame / 60
      const kind = weather.tick(1 / 60, mode === 'covered', mode === 'chat')
      if (kind) kinds.push(kind)
    }
    const buffer = await mix.startRendering()
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
    const events = []
    let peak = 0, last = -rate
    const pcm = preview && mode === 'outside' && new Int16Array(left.length * 2)
    for (let i = 0; i < left.length; i++) {
      const p = Math.max(Math.abs(left[i]), Math.abs(right[i]))
      peak = Math.max(p, peak)
      if (p > .00001) {
        if (i - last > .9 * rate) events.push({ kind:kinds[events.length], start:i / rate, peak:0 })
        const event = events.at(-1)
        event.end = i / rate
        event.peak = Math.max(event.peak, p)
        last = i
      }
      if (pcm) { pcm[2*i] = left[i]*32767; pcm[2*i+1] = right[i]*32767 }
    }
    let raw = ''
    if (pcm) {
      // Keep one of each sound and shorten the gaps in the listening sample.
      const heard = new Set()
      for (const event of events) {
        if (heard.has(event.kind)) continue
        heard.add(event.kind)
        const clip = pcm.subarray(Math.round((event.start - .35) * rate) * 2, Math.round((event.end + .45) * rate) * 2)
        const bytes = new Uint8Array(clip.buffer, clip.byteOffset, clip.byteLength)
        for (let i = 0; i < bytes.length; i += 16384)
          raw += String.fromCharCode(...bytes.subarray(i,i+16384))
      }
    }
    return { events, peak, growls:window.started.length, data:btoa(raw) }
  }, { mode, preview })
  await page.close()
  return result
}
try {
  const { events, peak, data, growls } = await render('outside')
  console.table(events)
  assert.equal(events.length, 18)
  assert(peak < .095)
  assert.equal(growls, events.filter(e => e.kind === 'moan').length)
  assert.deepEqual(new Set(events.map(e => e.kind)), new Set([...winds, 'moan', 'car', 'horn', 'crickets', 'drips', 'canopy']))
  for (const [i,event] of events.entries()) {
    assert(event.peak > .003 && event.end - event.start < 3)
    assert.equal(winds.includes(event.kind), i % 3 === 0)
    if (winds.includes(event.kind)) assert(event.end - event.start > 1.3 && event.peak > .018)
    if (i) assert(event.start - events[i-1].end > 1)
  }
  for (const [mode, factor] of [['covered',.45],['chat',.5],['off',0],['mute',0]]) {
    const result = await render(mode)
    if (!factor) assert.equal(result.peak, 0, mode)
    else {
      assert.equal(result.events.length, events.length, mode)
      for (const [i, event] of result.events.entries())
        assert(Math.abs(event.peak - events[i].peak * factor) < .0001, mode + ' peak ' + event.peak)
    }
  }
  console.log('Verified gaps, cover, voice chat attenuation, ambience off and playback mute.')
  if (preview) {
    execFileSync('ffmpeg', ['-loglevel','error','-y','-f','s16le','-ar','44100','-ac','2',
      '-i','pipe:0','-af','volume=20dB','-b:a','160k','docs/art/motel-ambience.mp3'], { input:Buffer.from(data,'base64') })
  }
} finally { await browser.close() }
