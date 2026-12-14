// Brief sounds reflected off the opposite wing of the motel. Every source
// has a finite end, including the tiny splashes between the pitched drops.
export function courtyard(ctx, output, noise, kind, pan) {
  const now = ctx.currentTime
  const range = (lo, hi) => lo + Math.random() * (hi - lo)
  const dry = ctx.createGain()
  function route(source, side, gain) {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = side
    const level = ctx.createGain()
    level.gain.value = gain
    source.connect(stereo).connect(level).connect(output)
    return stereo.pan
  }
  const position = route(dry, pan, 1)
  const echo = ctx.createDelay()
  echo.delayTime.value = range(.062, .1)
  dry.connect(echo)
  route(echo, -pan, .16)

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
  } else if (kind === 'wind') {
    // One gust passes through the courtyard. A low roll and a softer
    // whistle rise together, then trail off as the gust moves away.
    const duration = range(1.6, 2.25)
    const crest = range(.33, .48)
    const shape = [[0, 0], [.15, .18], [crest, 1], [.59, .56], [.7, range(.6, .85)], [.89, .12], [1, 0]]
    position.setValueAtTime(pan, now)
    position.linearRampToValueAtTime(-pan, now + duration)
    const air = ctx.createBufferSource()
    air.buffer = noise
    const cutoff = ctx.createBiquadFilter()
    cutoff.type = 'lowpass'
    cutoff.frequency.value = 1050
    air.connect(cutoff)
    function band(hz, q, gain) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      const level = ctx.createGain()
      for (const [fraction, strength] of shape) {
        const t = now + duration * fraction
        filter.frequency.linearRampToValueAtTime(hz * (1 + .52 * strength), t)
        level.gain.linearRampToValueAtTime(gain * strength, t)
      }
      cutoff.connect(filter).connect(level).connect(dry)
    }
    band(range(135, 205), .85, .12)
    band(range(360, 495), 6, .043)
    air.start(now, range(0, noise.duration - duration), duration)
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
