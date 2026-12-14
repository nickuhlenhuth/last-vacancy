import { courtyard } from './ambience.js'

// Decode local one-shots while the art loads. No network or playback permission needed.
const clips = new Map()
const levels = {
  sidearm: 1.12, scatter: 0.79, report: 0.92, rapid: 0.88,
  slice: 0.58, swipe: 0.66, cut: 0.77, blast: 1.57,
  draw: 0.37, rattle: 0.45, cast: 0.63,
  'sidearm-load': 0.55, 'scatter-load': 0.67, 'rapid-load': 0.56,
  shoot: 1, hit: 0.82, kill: 1.08, shove: 0.6, ouch: 0.88, reload: 0.5,
  step: 0.18, fall: 0.67, grunt: 0.54, growl: 0.54, thunder: 0.56, win: 0.72, lose: 0.72,
  'door-open': .88, 'door-close': .95, gate: .92,
}
async function loadClips(bank) {
  const decoder = new OfflineAudioContext(1, 1, 44100)
  for (const [name, files] of Object.entries(bank)) {
    const takes = []
    for (const encoded of files) {
      try {
        const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
        const buffer = await decoder.decodeAudioData(bytes.buffer)
        // Match perceived weight across takes and cut leading silence, leaving room for attack.
        let energy = 0, peak = 0, first = buffer.length
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          const samples = buffer.getChannelData(c)
          for (let i = 0; i < samples.length; i++) {
            const v = Math.abs(samples[i])
            if (v > 0.012 && i < first) first = i
            energy += v * v
            peak = Math.max(peak, v)
          }
        }
        if (first === buffer.length) continue
        const rms = Math.sqrt(energy / (buffer.length * buffer.numberOfChannels))
        const gain = Math.min(name === 'slice' || name === 'rattle' ? 16 : 2.5, 1.25 / peak, 0.09 / rms)
        takes.push({ buffer, gain, offset: Math.max(0, first / buffer.sampleRate - 0.009) })
        clips.set(name, takes)
      } catch {
        console.warn('Could not decode a local audio variation for', name)
      }
    }
  }
}
if (window.OfflineAudioContext) loadClips(__AUDIO_BANK__).catch(() => {
  console.warn('Audio decoding unavailable. Using synthesized effects.')
})

// Player dialogue takes priority over quieter, directional teammate reactions.
let voice, effects
export function stopLine() {
  if (!voice) return
  voice.stop()
  voice = null
  effects.gain.setTargetAtTime(1, ctx.currentTime, 0.08)
}

export function say(id, teammate, rate = 1) {
  const clip = clips.get(id)?.[0]
  if (!ctx || !clip || muted || suspended || (teammate && voice)) return 0
  stopLine()
  const source = ctx.createBufferSource()
  voice = source
  source.playbackRate.value = rate
  source.buffer = clip.buffer
  const level = ctx.createGain()
  level.gain.value = clip.gain * 1.28 * (teammate?.gain ?? 1)
  source.connect(level)
  if (teammate) {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = teammate.pan
    level.connect(stereo).connect(master)
  } else level.connect(master)
  effects.gain.setTargetAtTime(0.69, ctx.currentTime, 0.05)
  source.onended = () => {
    if (voice !== source) return
    voice = null
    effects.gain.setTargetAtTime(1, ctx.currentTime, 0.13)
  }
  const delay = 0.13
  source.start(ctx.currentTime + delay, clip.offset)
  return delay + (clip.buffer.duration - clip.offset) / rate
}

// In/out points in the original ElevenLabs recordings, in seconds. Split
// the two knocks so their spacing can follow the animation clock, including
// an interrupted or accelerated exchange. Short fades avoid clicks at cuts.
const edits = {
  'mag-drop': { clip:'rapid-load', gain:.51, ranges:[[.144,.392],[.107,.268],[.072,.245]] },
  'mag-seat': { clip:'rapid-load', gain:.76, ranges:[[.641,.89],[.478,.707],[.298,.552]] },
  'sleeve': { clip:'cast', gain:.23, ranges:[[.031,.265],[0,.25],[.016,.236]] },
  'grip-tap': { clip:'draw', gain:.25, ranges:[[.106,.246],[.185,.33],[.132,.282]] },
  'brass-fall': { clip:'rattle', gain:.38, ranges:[[.166,.329],[.095,.255],[.118,.287]] },
}
function sample(name, stereo, now, rate = 1) {
  const edit = edits[name]
  const takes = clips.get(edit?.clip ?? name)
  if (!takes) return
  // Pick a different take even when the same event happens twice in quick succession.
  let i = Math.floor(Math.random() * takes.length)
  if (i === takes.last) i = (i + 1) % takes.length
  takes.last = i
  const { buffer, gain, offset } = takes[i]
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate
  const level = ctx.createGain()
  const volume = gain * (edit?.gain ?? levels[name] ?? 1)
  level.gain.value = volume
  source.connect(level).connect(stereo)
  // Give the wet transients space just after the initial crack.
  if (edit) {
    const [from,to] = edit.ranges[i]
    const end = now + (to-from)/rate
    level.gain.setValueAtTime(0, now)
    level.gain.linearRampToValueAtTime(volume, now+.003)
    level.gain.setValueAtTime(volume,end-.028)
    level.gain.linearRampToValueAtTime(0,end)
    source.start(now,from,to-from)
  } else source.start(now + (name === 'kill' || name === 'hit' ? 0.046 : 0), offset)
  return () => {
    if (edit) level.gain.cancelScheduledValues(ctx.currentTime)
    level.gain.setTargetAtTime(0, ctx.currentTime, 0.008)
    source.stop(ctx.currentTime + 0.04)
  }
}

let ctx, master, noise, casingImpacts, party, outdoors
let muted = false,
  suspended = false
export function wake() {
  if (!window.AudioContext) return
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  effects = ctx.createGain()
  effects.connect(master)
  outdoors = ctx.createGain()
  outdoors.connect(effects)
  // Keep the recorded clink and its ringing tail subtle during long bursts.
  casingImpacts = ctx.createGain()
  casingImpacts.gain.value = 0.2
  casingImpacts.connect(effects)
  master.gain.value = muted || suspended ? 0 : 0.58
  const comp = ctx.createDynamicsCompressor()
  master.connect(comp).connect(ctx.destination)
  // Co-op stays live in settings. Only the speaker mute silences the party.
  party = ctx.createGain()
  party.gain.value = muted ? 0 : 1
  party.connect(comp)
  // Short effects such as the page turn use this buffer only for their duration.
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  ctx.resume().catch(() => {})
}
export function volume(mute, pause = false) {
  muted = mute
  suspended = pause
  if (ctx) master.gain.setTargetAtTime(mute || pause ? 0 : 0.58, ctx.currentTime, 0.035)
  if (ctx) party.gain.value = mute ? 0 : 1
}

// Shared by the illustrated encounter and Survival. Storage can be blocked
// for a local HTML file, in which case the switch lasts for this session.
export function soundSwitch(button, changed) {
  const key = 'last-vacancy-' + button.id
  let enabled = true
  try { enabled = localStorage.getItem(key) !== 'off' } catch {}
  function render() {
    button.setAttribute('aria-checked', String(enabled))
    button.querySelector('span').textContent = enabled ? 'On' : 'Off'
  }
  button.onclick = () => {
    enabled = !enabled
    render()
    changed(enabled)
    try { localStorage.setItem(key, enabled ? 'on' : 'off') } catch {}
  }
  render()
  return () => enabled
}

export function ambience(button) {
  let level = 1
  const enabled = soundSwitch(button, on => {
    if (ctx) outdoors.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, .02)
  })
  const kinds = ['drips', 'canopy', 'crickets', 'wind']
  let last, wait = 1.6
  function tick(dt, covered = false, chatting = false) {
    if (!enabled() || !ctx || muted || suspended) return
    // Soften even a sound already playing as you move inside or open a mic.
    const gain = (covered ? .45 : 1) * (chatting ? .5 : 1)
    if (level !== gain) {
      level = gain
      outdoors.gain.setTargetAtTime(level, ctx.currentTime, .08)
    }
    wait -= dt
    if (wait > 0) return
    // Leave room for dialogue and avoid stacking events in a slow frame.
    if (voice) { wait = 1; return }
    const choices = kinds.filter(kind => kind !== last)
    last = choices[Math.floor(Math.random() * choices.length)]
    wait = 5 + Math.random() * 6
    courtyard(ctx, outdoors, noise, last, Math.random() * 1.4 - .7)
  }
  function thunder(pan) {
    if (!enabled()) return
    wait = Math.max(wait, 3.4)
    play('thunder', pan)
  }
  return { tick, thunder }
}

// Keep the low end of short impacts directional on speakers too. Reduce
// the level at the far ear without summing the two delayed HRTF channels.
const active = new Set()
let view
function balance({at,left,right}) {
  if (!view) return
  const x=at.x-view[12], y=at.y-view[13], z=at.z-view[14]
  const side=(x*view[0]+y*view[1]+z*view[2])/Math.max(.8,Math.hypot(x,y,z))
  left.gain.value=1-.46*Math.max(0,side)
  right.gain.value=1+.46*Math.min(0,side)
}

// Use the actual view, including spectator mode. A world-space source
// stays put as the listener turns during a creak or a ringing impact.
export function listen(cam) {
  if (!ctx) return
  cam.updateMatrixWorld()
  const m = cam.matrixWorld.elements
  view = m
  ctx.listener.setPosition(m[12],m[13],m[14])
  ctx.listener.setOrientation(-m[8],-m[9],-m[10],m[4],m[5],m[6])
  for (const cue of active) {
    if (ctx.currentTime>=cue.end) active.delete(cue)
    else balance(cue)
  }
}

export function playArrival(kind, at) {
  if (!ctx || muted || suspended || !['door-open','door-close','gate','roof'].includes(kind)) return
  const pan = ctx.createPanner()
  pan.panningModel = 'HRTF'
  pan.distanceModel = 'inverse'
  pan.refDistance = 3
  pan.rolloffFactor = .46
  pan.setPosition(at.x, at.y, at.z)
  const split=ctx.createChannelSplitter(2), merge=ctx.createChannelMerger(2)
  const left=ctx.createGain(), right=ctx.createGain()
  pan.connect(split)
  split.connect(left,0).connect(merge,0,0)
  split.connect(right,1).connect(merge,0,1)
  merge.connect(effects)
  const cue={at,left,right,end:ctx.currentTime+1.3}
  active.add(cue)
  balance(cue)
  const rate = .95 + Math.random() * .09
  if (kind === 'gate') {
    // The loose bars rebound a few times as the climber transfers weight.
    sample('rattle', pan, ctx.currentTime + .073, .71 * rate)
    const rebound = ctx.createGain()
    rebound.gain.value = .42
    rebound.connect(pan)
    sample('gate', rebound, ctx.currentTime + .29, 1.15 * rate)
    sample('rattle', rebound, ctx.currentTime + .39, .83 * rate)
  }
  startEffect(kind, pan, 0, kind === 'gate' ? rate * .84 : rate)
}

export function hearPlayer(track) {
  const stream = new MediaStream([track])
  // Chrome needs a media element to pull remote WebRTC samples into Web
  // Audio. Keep it silent so playback goes through our mixer exactly once.
  const sink = new Audio()
  sink.muted = true
  sink.autoplay = true
  sink.srcObject = stream
  const source = ctx.createMediaStreamSource(stream)
  source.connect(party)
  return () => {
    source.disconnect()
    sink.srcObject = null
  }
}

export function play(type, pan = 0, id = 0, rate = 1) {
  if (!ctx || muted || suspended) return
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = Math.min(1, Math.max(-1, pan))
  stereo.connect(type === 'brass-fall' ? casingImpacts : type === 'thunder' ? outdoors : effects)
  return startEffect(type, stereo, id, rate)
}

const shots = ['sidearm', 'scatter', 'rapid']
export function playShot(slot, source, listener, yaw) {
  if (!source) return play(shots[slot])
  if (!ctx || muted || suspended) return
  // Keep the same attack and variations as the local shot. Place the whole
  // sound, including the shotgun's second layer, relative to the listener.
  const distance = listener.distanceTo(source)
  const side = (source.x - listener.x) * Math.cos(yaw) - (source.z - listener.z) * Math.sin(yaw)
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = .75 * side / Math.max(2.5, distance)
  const level = ctx.createGain()
  level.gain.value = .36 / (1 + .16 * distance)
  const treble = ctx.createBiquadFilter()
  treble.type = 'highshelf'
  treble.frequency.value = 4300
  treble.gain.value = -Math.min(9, 2 + .45 * distance)
  stereo.connect(treble).connect(level).connect(effects)
  return startEffect(shots[slot], stereo, 0, 1)
}

function startEffect(type, stereo, id, rate) {
  const now = ctx.currentTime
  const name = type === 'cry' ? (id ? 'growl' : 'grunt') : type
  const sampled = sample(name, stereo, now, rate)
  // Pair a dry transient with an outdoor tail, and air with the blade's ring.
  if (type === 'scatter') sample('report', stereo, now, 1.07)
  if (type === 'slice') sample('swipe', stereo, now)
  if (sampled && type !== 'gate' && type !== 'win' && type !== 'mag-seat' && type !== 'brass-fall') return sampled
  function env(source, gain, dur, delay, filter, attack = 0.003) {
    const dest = ctx.createGain(),
      at = now + delay
    dest.gain.setValueAtTime(0, at)
    dest.gain.linearRampToValueAtTime(gain, at + attack)
    dest.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    if (filter) source.connect(filter).connect(dest)
    else source.connect(dest)
    dest.connect(stereo)
    source.start(at)
    source.stop(at + dur + 0.01)
  }
  function band(freq, gain, dur, delay = 0, q = 0.6, attack) {
    const n = ctx.createBufferSource(),
      b = ctx.createBiquadFilter()
    n.buffer = noise
    n.loop = true
    n.playbackRate.value = 0.8 + Math.random() * 0.42
    b.type = 'bandpass'
    b.frequency.value = freq
    b.Q.value = q
    env(n, gain, dur, delay, b, attack)
  }
  function tone(f0, f1, gain, dur, delay = 0, wave = 'sine', attack) {
    const o = ctx.createOscillator()
    o.type = wave
    o.frequency.setValueAtTime(f0, now + delay)
    o.frequency.exponentialRampToValueAtTime(f1, now + delay + dur * 0.88)
    env(o, gain, dur, delay, null, attack)
  }
  switch (type) {
    case 'roof': {
      // One heavy impact on both surfaces, with a second heel just behind.
      const boot = ctx.createGain()
      boot.gain.value = 3
      boot.connect(stereo)
      sample('step',boot,now,.8*rate)
      tone(128*rate,43,.55,.25)
      band(186,.93,.28)
      band(800,.38,.14)
      tone(92*rate,49,.33,.21,.054)
      band(350,.52,.23,.058)
      break
    }
    case 'gate':
      // Low vibration of the frame underneath the sharper metallic clanks.
      for(const t of [0,.04,.14,.31,.38]) {
        if (!sampled) band(2600,.42,.15,t)
        band(364,.52,.27,t,3)
        band(721,.32,.2,t,7)
      }
      break
    // Fallbacks for browsers where local MP3 decoding is unavailable.
    case 'door-open':
    case 'door-close':
      band(1650,.52,.08)
      band(430,.54,.14,.037)
      if (type==='door-close') tone(146,71,.35,.23)
      else band(770,.31,.32,.09,6,.06)
      break
    case 'brass-out':
      band(4150,.21,.044,0,1.35,.001)
      tone(3120*rate,3050*rate,.042,.061,.003)
      break
    case 'brass-fall': {
      // Two inharmonic partials and a lighter second contact, off to the right.
      const pitch = 2860 * rate
      if (!sampled) band(5280,.23,.079,0,1.7)
      tone(pitch,pitch*.99,.049,.116,0,'sine',.001)
      tone(pitch*1.79,pitch*1.78,.023,.064,.002,'sine',.001)
      tone(pitch*.98,pitch*.977,.023,.069,.062*rate)
      return sampled
    }
    case 'sleeve':
      band(810,.37,.19,0,.6,.046)
      break
    case 'mag-drop':
    case 'grip-tap':
      band(1970,.48,.089)
      tone(573,179,.16,.087,.008,'triangle')
      break
    case 'mag-seat':
      if (!sampled) band(2200,.63,.106,0,.88)
      tone(162,67,.26,.105)
      band(481,.39,.091,.005)
      return sampled
    case 'page':
      band(1800,.22,.34,0,.66,.09)
      band(640,.48,.32,.12,.7,.07)
      band(210,.42,.12,.37)
      break
    case 'coin':
      tone(874,894,.16,.12)
      tone(1318,1320,.12,.24,.069)
      break
    case 'cell-tick':
      band(2750,.23,.074,0,1.2)
      tone(1930,1720,.044,.14,.007)
      tone(3720,3340,.023,.11,.013)
      break
    case 'pack-pulse': {
      const note = id ? 784 : 587
      tone(note*.68,note,.085,.094,0,'triangle')
      tone(note*2,note*2.01,.023,.105,.017)
      break
    }
    case 'draw':
    case 'rattle':
    case 'select':
      band(1900, 0.22, 0.08)
      tone(442, 166, 0.1, 0.08, 0.034, 'triangle')
      break
    case 'slice':
      band(2400, 0.65, 0.27, 0, 1.1, 0.06)
      tone(920, 173, 0.12, 0.22, 0, 'triangle', 0.05)
      break
    case 'rapid':
      band(2300, 1.14, 0.11)
      band(830, 1.26, 0.19)
      tone(204, 51, 0.89, 0.15)
      break
    case 'scatter':
      band(2300, 1.95, 0.23)
      band(540, 2.15, 0.65)
      tone(145, 37, 1.7, 0.43)
      band(1600, 0.38, 0.15, 0.43)
      band(1150, 0.39, 0.12, 0.56)
      break
    case 'blast':
      band(1500, 1.6, 0.24)
      band(255, 2.45, 1.4)
      tone(160, 25, 1.6, 0.86)
      band(490, 0.9, 0.77, 0.14)
      break
    case 'sidearm':
    case 'shoot':
      band(2900, 1.8, 0.16)
      band(700, 1.8, 0.37)
      tone(182, 42, 1.6, 0.28)
      band(460, 0.61, 0.6, 0.09)
      band(1480, 0.36, 0.5, 0.155)
      tone(4800, 2500, 0.09, 0.13, 0.12)
      break
    case 'cast':
    case 'shove':
      band(510, 0.68, 0.23, 0, 0.55, 0.055)
      band(1600, 0.19, 0.17, 0.013, 0.75, 0.034)
      break
    case 'cut':
    case 'hit':
      band(1200, 0.76, 0.16)
      tone(310, 68, 0.54, 0.17)
      break
    case 'kill':
      band(460, 0.94, 0.42)
      tone(162, 32, 0.7, 0.44)
      tone(920, 1230, 0.13, 0.27, 0.03, 'triangle')
      break
    case 'ouch':
      tone(127, 43, 0.63, 0.56)
      band(230, 0.81, 0.51)
      band(810, 0.36, 0.4, 0.05)
      break
    case 'sidearm-load':
    case 'scatter-load':
    case 'rapid-load':
    case 'reload':
      for (const t of [0, 0.09, 0.48, 0.58, 0.82]) {
        band(2200, 0.52, 0.085, t, 1.8)
        tone(710 - t * 361, 200, 0.22, 0.085, t, 'triangle')
      }
      break
    case 'cry': {
      const f = id ? 133 : 82
      band(f * 6, 0.29, 1.05, 0, 1, 0.09)
      for (let j = 0; j < 4; j++) {
        const pitch = f * (0.96 + Math.random() * 0.08)
        tone(pitch * 1.49, pitch * 0.52, 0.047, 0.92, j * 0.016, 'sawtooth', 0.095)
      }
      band(1300, 0.16, 0.85, 0.08, 2, 0.12)
      break
    }
    case 'step':
      band(340, 0.2, 0.19)
      band(2300, 0.08, 0.14, 0.025)
      break
    case 'fall':
      band(367, 0.44, 0.48)
      tone(89, 47, 0.5, 0.34)
      band(1410, 0.16, 0.46, 0.025)
      break
    case 'thunder':
      band(84, 0.95, 2.3, 0, 0.85, 0.045)
      band(60, 1.01, 2.8, 0.27, 0.8, 0.14)
      band(370, 0.23, 1.54)
      break
    case 'win':
      for (const [i, f] of [146.83, 220, 293.66, 349.23, 440].entries()) {
        tone(f, f, sampled ? 0.055 : 0.19, 1.25, i * 0.083, 'triangle', 0.012)
      }
      break
    case 'lose':
      tone(110, 37, 0.27, 1.6, 0, 'triangle')
      band(175, 0.54, 1.5)
      break
  }
}
