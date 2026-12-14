import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { build } from 'esbuild'
import { chromium } from 'playwright'

// Render the game's actual clock and mixer without any combat or dialogue.
// The same performance can be compared outdoors, under cover and in chat.
const { outputFiles } = await build({
  entryPoints:['src/audio.js'], bundle:true, write:false, format:'iife', globalName:'audio',
  define:{ __AUDIO_BANK__:'{}' },
})
const browser = await chromium.launch({ channel:existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined })
const preview = process.argv.includes('--preview')
async function render(mode) {
  const page = await browser.newPage({ offline:true })
  await page.addScriptTag({content:outputFiles[0].text})
  const result = await page.evaluate(async ({mode, preview}) => {
    // This sequence starts with a gust, then drips, crickets and rain on metal.
    const rate = 44100, seconds = 27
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
    for (let frame = 0; frame < seconds * 60; frame++) {
      clock = frame / 60
      weather.tick(1 / 60, mode === 'covered', mode === 'chat')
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
        if (i - last > .9 * rate) events.push({ start:i / rate, peak:0 })
        const event = events.at(-1)
        event.end = i / rate
        event.peak = Math.max(event.peak, p)
        last = i
      }
      if (pcm) { pcm[2*i] = left[i]*32767; pcm[2*i+1] = right[i]*32767 }
    }
    let raw = ''
    if (pcm) {
      const bytes = new Uint8Array(pcm.buffer)
      for (let i = 0; i < bytes.length; i += 16384)
        raw += String.fromCharCode(...bytes.subarray(i,i+16384))
    }
    return { events, peak, data:btoa(raw) }
  }, { mode, preview })
  await page.close()
  return result
}
try {
  const { events, peak, data } = await render('outside')
  console.log('Outdoor events',events)
  assert(events.length === 4 && peak > .003 && peak < .12)
  const gust = events[0]
  assert(gust.end - gust.start > 1.5 && gust.peak > .003 && gust.peak < .04)
  for (const [i,event] of events.entries()) {
    assert(event.end - event.start < 2.5)
    if (i) assert(event.start - events[i-1].end > 2.5)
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
    // For the listening sample only, shorten the quiet gaps and raise the level.
    const mix = Buffer.from(data,'base64')
    const offset = time => Math.round(time * 44100) * 4
    const clips = events.map(event => mix.subarray(offset(event.start - .45), offset(event.end + .6)))
    execFileSync('ffmpeg', ['-loglevel','error','-y','-f','s16le','-ar','44100','-ac','2',
      '-i','pipe:0','-af','volume=20dB','-b:a','160k','docs/art/motel-ambience.mp3'], { input:Buffer.concat(clips) })
  }
} finally { await browser.close() }
