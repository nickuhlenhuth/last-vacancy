// Only remember lines that actually played. Callback timing follows the take's
// duration and game clock so a quick follow-up can land after the punchline.
export function banter(say, stop, random = Math.random) {
  let current, busy, cooldown, memory, pending, misses, sprint, elapsed, quiet
  let sawCrowd, joke, sixInView, visible, recovered, firstBrag = true
  let previous = {}
  function interrupt() {
    stop()
    current = pending = ''
    recovered = false
    busy = memory = sixInView = 0
  }
  function reset(newSpeaker = false) {
    interrupt()
    if (newSpeaker) {
      firstBrag = true
      previous = {}
    }
    misses = sprint = elapsed = quiet = cooldown = 0
    sawCrowd = false
    visible = 0
    joke = random() < 0.18
  }
  function start(id) {
    const duration = say(id)
    if (!duration) return
    current = id
    previous[id[0]] = id
    if (id[0] === 'A') firstBrag = false
    busy = duration + 0.35
    cooldown = duration + 8
    memory = duration + 14
  }
  function pick(ids) {
    if (cooldown > 0 || busy > 0) return
    const candidates = ids.filter(id => id !== previous[id[0]])
    const pool = candidates.length ? candidates : ids
    start(pool[Math.floor(random() * pool.length)])
  }
  function reply(id) {
    if (!id || pending) return false
    if (busy > 0) pending = id
    else start(id)
    return true
  }
  function shot({ hit, kill, critical, sign }) {
    quiet = 0
    misses = hit ? 0 : misses + 1
    if (pending) {
      // Fast recovery can happen before the boast has finished playing.
      if (pending === 'B1' && hit) recovered = true
      return
    }
    if (hit) {
      if (current === 'B1') return reply('B15')
      if (current === 'M2') return reply('B2')
      if (current === 'R1') return reply('B10')
      if (current === 'M1') current = ''
      if (critical) {
        if (firstBrag && cooldown <= 0) start('A1')
        else pick(['A1', 'A2', 'A3', 'A4', 'A5', 'A6'])
      } else if (kill) pick(['K1', 'K2', 'K3', 'K4', 'K5', 'K6'])
      return
    }
    if (current === 'R1') current = ''
    if (current === 'A5') return reply('B6')
    if (misses === 3 && current.startsWith('A')) return reply('B1')
    if (misses === 4 && current === 'M1') return reply('B11')
    if (sign) pick(['M3'])
    else if (misses === 3) pick(['M1', 'M2', 'M4', 'M5', 'M6'])
  }
  function hurt() {
    quiet = 0
    if (current.startsWith('D') && busy > 0) {
      interrupt()
      cooldown = 0
    }
    if (reply(({ H2: 'B8', C4: 'B3', A4: 'B12', C1: 'B13' })[current])) return
    pick(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
  }
  function reload(empty, crowded, capacity = 8) {
    quiet = 0
    const options = ['R2', 'R3']
    if (empty) options.push('R1')
    if (empty && capacity === 8) options.push('R4')
    if (empty && crowded) options.push('R5')
    pick(options)
  }
  function shove() {
    quiet = 0
    if (current === 'H4') reply('B16')
  }
  function tick(dt, { running, inView = 0, count = 0, safe, cleared }) {
    elapsed += dt
    busy -= dt
    cooldown -= dt
    memory -= dt
    if (memory <= 0) current = ''
    if (pending && busy <= 0) {
      const id = pending
      pending = ''
      start(id)
      if (id === 'B1' && recovered && current === id) pending = 'B15'
      recovered = false
    }
    if (cleared) return
    if (running) sprint += dt
    else {
      if (sprint >= 6) {
        if (current === 'S6' || current === 'S1') reply('B9')
        else pick(['S1', 'S2', 'S3', 'S4', 'S5', 'S6'])
      }
      sprint = 0
    }
    // Actor bits tell a new arrival from the same crowd staying in view.
    const arrival = inView & ~visible
    visible = inView
    if (arrival && elapsed > 0.5) {
      if (current.startsWith('D')) reply('B4')
      else if (current === 'K6') reply('B7')
      else if (current === 'K1') reply('B14')
    }
    if (count >= 4 && !sawCrowd && elapsed >= 0.85) {
      sawCrowd = true
      if (random() < 0.42) pick(['C1', 'C2', 'C3', 'C4', 'C5', 'C6'])
    }
    sixInView = current === 'C3' && count === 6 && busy <= 0 ? sixInView + dt : 0
    if (sixInView >= 0.6) reply('B17')
    quiet = safe && !running ? quiet + dt : 0
    if (current.startsWith('D') && quiet > 1.2 && busy < -1.3) reply('B5')
    if (joke && quiet >= 4.5 && cooldown <= 0) {
      joke = false
      pick(['D1', 'D2', 'D3', 'D4', 'D5', 'D6'])
    }
  }
  return { reset, interrupt, shot, hurt, reload, shove, tick, get line() { return current } }
}
