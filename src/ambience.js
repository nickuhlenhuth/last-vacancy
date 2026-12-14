// Each wind has its own swell and two bands of air [frequency, Q, gain].
const winds = {
  breeze: {
    duration: 1.55, low: [225, .85, .16], high: [525, 3, .092],
    shape: [[0, 0], [.17, .4], [.34, 1], [.62, .49], [1, 0]],
  },
  rolling: {
    duration: 2.22, low: [145, .78, .27], high: [315, 4, .084],
    shape: [[0, 0], [.24, .26], [.53, 1], [.69, .91], [.85, .35], [1, 0]],
  },
  eaves: {
    duration: 1.94, low: [176, 1, .19], high: [470, 19, .23],
    shape: [[0, 0], [.28, .76], [.45, 1], [.58, .87], [.8, .28], [1, 0]],
  },
  double: {
    duration: 2.12, low: [182, .85, .22], high: [405, 6, .09],
    shape: [[0, 0], [.24, .8], [.44, .24], [.66, 1], [.85, .3], [1, 0]],
  },
}

// Draw all variations before refilling, without a repeat across refills.
function shuffleBag(choices, random) {
  const bag = []
  let last
  return () => {
    if (!bag.length) bag.push(...choices)
    const pool = bag.filter(kind => kind !== last)
    last = pool[Math.floor(random() * pool.length)]
    bag.splice(bag.indexOf(last), 1)
    return last
  }
}

export function courtyardSchedule(random = Math.random) {
  const gust = shuffleBag(Object.keys(winds), random)
  const nearby = shuffleBag(['drips', 'canopy', 'crickets'], random)
  let time = 0, quietUntil = 0
  let wind = 1.6, windBy = 4, previousWind = Infinity
  let traffic = Infinity, trafficBy = Infinity
  let other = Infinity, otherBy = Infinity
  let honk = random() < .5, moan = true
  function tick(dt, speaking) {
    time += dt
    const busy = speaking || time < quietUntil
    if (time >= wind && (!busy || time >= windBy)) {
      // A moan and a horn each recur every two gusts. Cap that span at
      // 28s, leaving room for timing variation and the onset of the horn.
      windBy = Math.min(time + 16, previousWind + 28)
      previousWind = time
      wind = time + 11 + (windBy - time - 11) * random() ** 3

      // Stagger the car and the next courtyard sound with quiet gaps.
      // Speech and thunder can defer a sound only to the end of its window.
      const slack = Math.min(.6, (wind - time - 11) / 3)
      trafficBy = time + 3.5 + slack
      traffic = time + 3.5 + random() * slack
      otherBy = trafficBy + 4 + slack
      other = trafficBy + 4 + random() * slack
      return gust()
    }
    if (time >= traffic && (!busy || time >= trafficBy)) {
      traffic = Infinity
      honk = !honk
      return honk ? 'horn' : 'car'
    }
    if (time >= other && (!busy || time >= otherBy)) {
      other = Infinity
      const kind = moan ? 'moan' : busy ? undefined : nearby()
      moan = !moan
      return kind
    }
  }
  return { tick, thunder() { quietUntil = time + 3 } }
}

// Each sound has a finite end, including its reflections.
export function courtyard(ctx, output, noise, kind, pan, growls) {
  const now = ctx.currentTime
  const range = (lo, hi) => lo + Math.random() * (hi - lo)
  const distant = kind === 'car' || kind === 'horn' || kind === 'moan'
  const dry = distant ? ctx.createBiquadFilter() : ctx.createGain()
  if (distant) {
    dry.type = 'lowpass'
    dry.frequency.value = kind === 'moan' ? 1250 : 1050
  }
  function route(source, side, gain) {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = side
    const level = ctx.createGain()
    level.gain.value = gain
    source.connect(stereo).connect(level).connect(output)
    return stereo.pan
  }
  const position = route(dry, pan, 1)
  function reflect(delay, side, gain) {
    const echo = ctx.createDelay()
    echo.delayTime.value = delay
    dry.connect(echo)
    route(echo, side, gain)
  }
  if (distant) {
    reflect(range(.12, .18), -pan, .31)
    reflect(range(.24, .34), 0, .16)
  } else reflect(range(.062, .1), -pan, .16)

  function pulse(source, at, peak, attack, duration, filter) {
    const envelope = ctx.createGain()
    const t = now + at
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(peak, t + attack)
    envelope.gain.exponentialRampToValueAtTime(.00001, t + duration)
    if (filter) source.connect(filter).connect(envelope)
    else source.connect(envelope)
    envelope.connect(dry)
    source.start(t)
    source.stop(t + duration)
  }
  function ring(at, hz, gain, duration, bend = 1, attack = .001) {
    const wave = ctx.createOscillator()
    wave.frequency.setValueAtTime(hz, now + at)
    wave.frequency.exponentialRampToValueAtTime(hz * bend, now + at + duration * .42)
    pulse(wave, at, gain, attack, duration)
  }
  function tap(at, hz, gain) {
    const hit = ctx.createBufferSource()
    hit.buffer = noise
    hit.playbackRate.value = range(.74, 1.3)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    pulse(hit, at, gain, .001, range(.028, .057), filter)
  }
  function tone(harmonics) {
    const wave = ctx.createOscillator()
    wave.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics))
    return wave
  }
  function contour(param, start, scale, points) {
    param.setValueAtTime(scale * points[0][1], start)
    for (const [time, value] of points.slice(1))
      param.linearRampToValueAtTime(scale * value, start + time)
  }
  function fade(source, start, gain, points) {
    const level = ctx.createGain()
    contour(level.gain, start, gain, points)
    source.connect(level).connect(dry)
    source.start(start)
    source.stop(start + points.at(-1)[0])
  }

  let at = 0
  if (kind === 'drips') {
    // A small splash, then the rising pitch of a trapped air bubble.
    const count = Math.floor(range(2, 5))
    for (let i = 0; i < count; i++) {
      const hz = range(520, 1170), size = range(.65, 1)
      tap(at, 2700, .061 * size)
      ring(at + .008, hz, .054 * size, .117, 1.46)
      ring(at + .02, hz * 1.85, .013 * size, .06, 1.22)
      tap(at + range(.035, .07), 3900, .026 * size)
      at += range(.11, .56)
    }
  } else if (kind === 'canopy') {
    // A handful of drops hit different parts of the same resonant panel.
    const base = range(205, 322), count = Math.floor(range(6, 12))
    for (let i = 0; i < count; i++) {
      const size = range(.35, 1)
      tap(at, range(1700, 4100), .052 * size)
      ring(at, base, .033 * size, .21)
      ring(at, base * 2.37, range(.007, .028) * size, .14)
      ring(at, base * 4.18, range(.005, .019) * size, .082)
      at += range(.028, .23)
    }
  } else if (winds[kind]) {
    const profile = winds[kind]
    const duration = profile.duration * range(.93, 1.06)
    const side = (pan < 0 ? -1 : 1) * range(.35, .78)
    position.setValueAtTime(side, now)
    position.linearRampToValueAtTime(-side, now + duration)
    const air = ctx.createBufferSource()
    air.buffer = noise
    const cutoff = ctx.createBiquadFilter()
    cutoff.type = 'lowpass'
    cutoff.frequency.value = 1050
    air.connect(cutoff)
    function band(hz, q, gain) {
      hz *= range(.91, 1.09)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      const level = ctx.createGain()
      for (const [fraction, strength] of profile.shape) {
        const t = now + duration * fraction
        filter.frequency.linearRampToValueAtTime(hz * (1 + .52 * strength), t)
        level.gain.linearRampToValueAtTime(gain * strength, t)
      }
      cutoff.connect(filter).connect(level).connect(dry)
    }
    band(...profile.low)
    band(...profile.high)
    air.start(now, range(0, noise.duration - duration), duration)
  } else if (kind === 'moan') {
    // A wavering open vowel under a slowed, muffled take of the infected.
    // The slow attack keeps it distinct from a nearby attack cue.
    const shape = [[0, 0], [.32, .48], [.75, 1], [1.24, .8], [1.65, .43], [2.05, 0]]
    const throat = tone([0, .45, .32, .64, .96, .47, .23, .18])
    const pitch = range(95, 137)
    contour(throat.frequency, now, pitch, [[0, .72], [.45, .99], [.7, 1.04], [1.16, .95], [2.05, .65]])
    const tremor = ctx.createOscillator(), wobble = ctx.createGain()
    tremor.frequency.value = range(4.2, 6.4)
    wobble.gain.value = 2.3
    tremor.connect(wobble).connect(throat.frequency)
    tremor.start(now)
    tremor.stop(now + 2.05)
    fade(throat, now, .014, shape)
    if (growls?.length) {
      const take = growls[Math.floor(Math.random() * growls.length)]
      const rasp = ctx.createBufferSource()
      rasp.buffer = take.buffer
      rasp.playbackRate.value = range(.62, .72)
      fade(rasp, now, .035 * take.gain, shape)
    }
  } else if (kind === 'car' || kind === 'horn') {
    // A vehicle passes on the road beyond the motel. Pitch falls as it
    // passes, with the horn and engine travelling in the same direction.
    const side = pan < 0 ? -.78 : .78
    contour(position, now, side, [[0, 1], [.75, .72], [1.78, -.72], [2.6, -1]])
    const pass = [[0, 0], [.56, .3], [1.2, 1], [1.6, .78], [2.2, .2], [2.6, 0]]
    const motor = tone([0, .58, 1, .34, .51, .24, .13, .18, .08])
    contour(motor.frequency, now, range(78, 108), [[0, 1.03], [.9, 1.09], [1.6, .94], [2.6, .96]])
    fade(motor, now, .026, pass)
    const tires = ctx.createBufferSource()
    tires.buffer = noise
    fade(tires, now, .05, pass)
    if (kind === 'horn') {
      const hz = range(385, 420), start = now + range(.62, 1.12)
      const length = range(.28, .54)
      for (const note of [hz, hz * 1.23]) {
        const horn = tone([0, 1, .8, .49, .31, .19])
        contour(horn.frequency, start, note, [[0, .97], [.03, 1], [length, .96]])
        fade(horn, start, .019, [[0, 0], [.04, 1], [length, .9], [length + .08, 0]])
      }
    }
  } else {
    // Cricket calls come in short groups of wing strokes, with a rest
    // between calls. Keep the high frequencies well below the other cues.
    const hz = range(3100, 3850), count = Math.floor(range(2, 4))
    for (let i = 0; i < count; i++) {
      const strokes = Math.floor(range(3, 6)), size = range(.66, 1)
      for (let j = 0; j < strokes; j++) {
        const strength = Math.sin(Math.PI * (j + .5) / strokes)
        ring(at, hz * range(.995, 1.005), .009 * strength * size, .042, .966, .01)
        at += range(.027, .036)
      }
      at += range(.23, .51)
    }
  }
}
