import { hearPlayer, setAudioSession } from '../../src/audio.js'

// One send-only WebRTC stream per listener. This lets a player listen without
// ever opening their mic. Only setup messages travel over the game channels.
export function partyAudio(room, iceServers, update) {
  const outgoing = new Map(), incoming = new Map()
  let mic, request, closed = false, sequence = 0

  function enabled(id) {
    return id === room.id ? !!mic : incoming.has(id)
  }
  function end(call, notify = true) {
    const { calls, id, pc } = call
    if (calls.get(id) !== call) return
    if (notify && !closed) call.send({ end:true })
    calls.delete(id)
    clearTimeout(call.timeout)
    call.silence?.()
    pc.close()
  }
  function failed(call) {
    if (call.calls.get(call.id) !== call) return
    end(call)
    const player = 'P' + (call.id + 1)
    update(call.calls === outgoing ? player + ' can’t hear you. Toggle your mic to retry.'
      : 'Can’t hear ' + player + '. Ask them to toggle their mic.')
  }
  function connect(calls, id, number) {
    const pc = new RTCPeerConnection({ iceServers })
    const speaker = calls === outgoing ? room.id : id
    function send(payload) {
      if (calls.get(id) !== call) return
      room.send({ type:'audio', to:id, from:room.id, speaker, number, ...payload }, room.host ? id : 0)
    }
    const call = { calls, id, number, pc, send }
    calls.set(id, call)
    call.timeout = setTimeout(() => failed(call), 20000)
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') clearTimeout(call.timeout)
      if (pc.connectionState === 'failed') failed(call)
    }
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) send({ candidate })
    }
    return call
  }
  async function transmit(id) {
    let call
    try {
      call = connect(outgoing, id, ++sequence)
      call.pc.addTransceiver(mic, { direction:'sendonly' })
      await call.pc.setLocalDescription()
      call.send({ description:call.pc.localDescription })
    } catch {
      if (call) failed(call)
      else update('Voice connection unavailable. Toggle your mic to retry.')
    }
  }
  async function receive(id, data) {
    const { speaker, number, description, candidate } = data
    if (closed || id === room.id || !room.roster.some(p => p.id === id) ||
        ![id, room.id].includes(speaker) || !Number.isSafeInteger(number)) return
    const calls = speaker === id ? incoming : outgoing
    let call = calls.get(id)
    try {
      if (calls === incoming && description?.type === 'offer') {
        if (call) end(call, false)
        call = connect(incoming, id, number)
        update()
        call.pc.ontrack = ({ track }) => {
          if (track.kind !== 'audio' || incoming.get(id) !== call || call.silence) return
          try { call.silence = hearPlayer(track) }
          catch { return failed(call) }
          track.onended = () => failed(call)
        }
        await call.pc.setRemoteDescription(description)
        await call.pc.setLocalDescription()
        call.send({ description:call.pc.localDescription })
        return
      }
      // A quick off/on can leave an answer for the previous mic in flight.
      if (!call || call.number !== number) return
      if (data.end) {
        end(call, false)
        update(calls === outgoing ? 'P' + (id + 1) + ' could not receive your mic.' : '')
      } else if (calls === outgoing && description?.type === 'answer') {
        await call.pc.setRemoteDescription(description)
      } else if (candidate) {
        // Both the room channel and the peer connection's operations are ordered.
        await call.pc.addIceCandidate(candidate)
      }
    } catch {
      if (call) failed(call)
      else update('Voice connection unavailable.')
    }
  }
  function sync(message) {
    for (const calls of [incoming, outgoing]) {
      for (const call of calls.values()) {
        if (!room.roster.some(p => p.id === call.id)) end(call, false)
      }
    }
    update(message)
    for (const { id } of room.roster) {
      if (mic && id !== room.id && !outgoing.has(id)) transmit(id)
    }
  }
  function stop() {
    const capturing = request || mic
    request = null
    if (mic) {
      mic.onended = null
      mic.stop()
    }
    mic = null
    if (capturing) setAudioSession('playback')
    for (const call of outgoing.values()) end(call)
  }
  async function toggle() {
    if (closed) return
    if (mic || request) {
      stop()
      return update('')
    }
    if (!navigator.mediaDevices?.getUserMedia)
      return update('Mic unavailable. Open the game in Chrome over HTTPS or localhost.')
    const pending = request = {}
    update('')
    let stream
    try {
      setAudioSession('play-and-record')
      stream = await navigator.mediaDevices.getUserMedia({
        audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true },
      })
    } catch (error) {
      if (request !== pending) return
      stop()
      return update(error.name === 'NotAllowedError' ? 'Mic blocked. Allow microphone access and try again.'
        : 'Mic unavailable. Check your input device and try again.')
    }
    // Leaving or toggling off while the permission sheet was open wins.
    if (request !== pending) {
      for (const track of stream.getTracks()) track.stop()
      return
    }
    mic = stream.getAudioTracks()[0]
    if (!mic || mic.readyState === 'ended') {
      stop()
      return update('Mic unavailable. Check your input device and try again.')
    }
    request = null
    mic.onended = () => {
      stop()
      update('Mic disconnected. Reconnect it and try again.')
    }
    sync('')
  }
  function close() {
    closed = true
    stop()
    for (const call of incoming.values()) end(call, false)
  }
  return { toggle, enabled, sync, receive, close,
    get pending() { return !!request },
    get active() { return !!mic || incoming.size > 0 },
  }
}
