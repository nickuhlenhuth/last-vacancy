import assert from 'node:assert/strict'

// Give each browser a distinct tone in place of hardware capture. Measure the
// mix after WebRTC decoding and the actual in-game party volume control.
export function fakeMic(hz) {
  window.requests = []
  window.tracks = []
  Object.defineProperty(navigator, 'audioSession', { value:{ type:'auto' } })
  navigator.mediaDevices.getUserMedia = async options => {
    if (navigator.audioSession.type !== 'play-and-record') throw Error('Mic capture needs a duplex session')
    requests.push(options)
    if (window.denyMic) throw new DOMException('denied', 'NotAllowedError')
    if (window.delayMic) await new Promise(resolve => window.allowMic = resolve)
    const ctx = new AudioContext()
    const source = ctx.createOscillator()
    source.frequency.value = hz
    const output = ctx.createMediaStreamDestination()
    source.connect(output)
    source.start()
    const track = output.stream.getAudioTracks()[0]
    const stop = track.stop.bind(track)
    track.stop = () => { stop(); ctx.close() }
    tracks.push(track)
    return output.stream
  }
  const connect = MediaStreamAudioSourceNode.prototype.connect
  MediaStreamAudioSourceNode.prototype.connect = function (bus) {
    if (!window.meter) {
      const meter = window.meter = this.context.createAnalyser()
      meter.smoothingTimeConstant = 0
      bus.connect(meter)
    }
    return connect.call(this, bus)
  }
  window.hearing = () => {
    if (!window.meter) return []
    const bins = new Float32Array(meter.frequencyBinCount)
    meter.getFloatFrequencyData(bins)
    return [440,880,1320].filter(hz => bins[Math.round(hz * meter.fftSize / meter.context.sampleRate)] > -40)
  }
}

export async function hear(page, tones) {
  await page.waitForFunction(tones => String(hearing()) === String(tones), tones,
    { timeout:9000, polling:50 }).catch(async err => {
    console.error('Wanted', tones, 'got', await page.evaluate(() =>
      [hearing(), document.querySelector('#mic-note').textContent, window.meter?.context.state]))
    throw err
  })
}

const toggle = page => page.keyboard.press('k')
const stopped = page => page.waitForFunction(() => navigator.audioSession.type === 'playback' &&
  tracks.length && tracks.every(t => t.readyState === 'ended'),
  undefined, { timeout:4000, polling:50 })

export async function checkPair(host, b) {
  for (const page of [host,b]) {
    assert.equal(await page.getAttribute('#mic', 'aria-pressed'), 'false')
    assert.equal(await page.evaluate(() => requests.length), 0)
  }
  await host.evaluate(() => window.denyMic = true)
  await toggle(host)
  assert.match(await host.textContent('#mic-note'), /blocked/)
  assert.equal(await host.evaluate(() => navigator.audioSession.type), 'playback')
  assert.equal(await host.getAttribute('#mic', 'aria-pressed'), 'false')
  await host.evaluate(() => { window.denyMic = false; window.delayMic = true })
  await toggle(host)
  await toggle(host)
  await host.evaluate(() => { window.delayMic = false; allowMic() })
  await stopped(host)
  await b.keyboard.down('k')
  await b.keyboard.down('k')
  await b.keyboard.up('k')
  await hear(host,[880])
  assert.equal(await b.evaluate(() => navigator.audioSession.type), 'play-and-record')
  assert.equal(await host.evaluate(() => navigator.audioSession.type), 'playback')
  assert.equal(await host.locator('#party .mic-icon.live[data-seat="1"]').count(),1)
  assert.equal(await b.textContent('#mic-note'), '')
  assert.equal(await b.evaluate(() => requests.length),1)
  assert(await b.evaluate(() => requests[0].audio && !requests[0].video))
  await host.keyboard.press('m')
  await hear(host,[])
  await host.keyboard.press('m')
  await hear(host,[880])
  console.log('Mic opt-in, denied and canceled permission, key repeat, listening and M passed')
}

export async function checkParty(host,b,c) {
  await hear(c,[880])
  assert.equal(await c.evaluate(() => requests.length),0)
  await c.tap('#mic')
  await Promise.all([hear(host,[880,1320]), hear(b,[1320])])
  await toggle(host)
  await Promise.all([hear(b,[440,1320]), hear(c,[440,880])])
  for (const page of [host,b,c]) assert.equal(await page.locator('#party .mic-icon.live').count(),3)
  await b.keyboard.press('m')
  await hear(b,[])
  assert.equal(await b.getAttribute('#mic','aria-pressed'),'true')
  await hear(c,[440,880])
  await b.keyboard.press('m')
  await hear(b,[440,1320])
  await toggle(b)
  await stopped(b)
  await Promise.all([hear(host,[1320]), hear(c,[440])])
  await host.evaluate(() => tracks.at(-1).dispatchEvent(new Event('ended')))
  await stopped(host)
  await hear(b,[1320])
  await hear(c,[])
  assert.match(await host.textContent('#mic-note'), /disconnected/)
  await toggle(host)
  await toggle(host)
  await stopped(host)
  console.log('Late join, simultaneous three-way voice, mobile toggle, hardware disconnect and release passed')
}

export async function checkInGame(host,b,c) {
  for (const width of [320,390]) {
    await c.setViewportSize({width,height:844})
    const [chapter, sound, pause, mic] = await Promise.all(['chapter','sound','pause','mic']
      .map(id => c.locator('#'+id).boundingBox()))
    assert(chapter.x + chapter.width < sound.x && pause.x + pause.width < mic.x,
      'The wave, sound and mic controls need separate touch targets at ' + width + 'px')
  }
  for (const page of [host,b,c]) {
    assert.equal(await page.locator('#scoreboard .mic-icon').count(),3)
    assert.equal(await page.locator('#scoreboard .mic-icon.live[data-seat="2"]').count(),1)
    await page.evaluate(() => profileLot.hurt(20))
    assert.equal(await page.evaluate(() => inspectLot().line),'')
    await page.evaluate(() => {
      const { g, run } = profileLot
      g.hp = run.maxHp
      g.damage = 0
    })
  }
  await toggle(c)
  await stopped(c)
  await Promise.all([hear(host,[]), hear(b,[])])
  for (const page of [host,b,c])
    assert.equal(await page.locator('#scoreboard .mic-icon.live').count(),0)
  console.log('In-game mic badges and catchphrase suppression passed')
}

export async function checkDeparture(host,b,c) {
  await toggle(c)
  await Promise.all([hear(host,[1320]),hear(b,[1320])])
  await host.keyboard.press('Enter')
  for (const page of [host,b,c]) {
    await page.waitForSelector('body[data-mode=ready]')
    assert.equal(await page.locator('#party .mic-icon.live[data-seat="2"]').count(),1)
  }
  await c.keyboard.press('Escape')
  await stopped(c)
  await Promise.all([hear(host,[]),hear(b,[])])
  console.log('Voice through rematch and guest departure passed')
}

export async function checkExit(host,b) {
  await Promise.all([stopped(host), stopped(b)])
  for (const page of [host,b]) {
    assert(await page.isHidden('#mic'))
    await hear(page,[])
  }
}
