import { partyAudio } from './audio.js'

// Only the handshake uses PeerServer. Each guest has one ordered data
// channel to the host. The sender's seat always comes from that channel.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomId = size => Array.from(crypto.getRandomValues(new Uint8Array(size)),
  n => alphabet[n % alphabet.length]).join('')
const address = code => 'last-vacancy-2-' + code
export const validCode = code => /^[A-HJ-NP-Z2-9]{8}$/.test(code)
const reasons = {
  'peer-unavailable': 'Room not found. Check the code and try again.',
  'unavailable-id': 'That room code is taken. Try hosting again.',
  'browser-incompatible': 'This browser needs WebRTC. Try Chrome.',
  full: 'Room full. Three survivors have checked in.',
  playing: 'Run in progress. Join at the next check-in.',
  left: 'The host left the room.',
  timeout: 'Could not reach the room. Try switching hosts or using a relay.',
  pass: 'Check your relay pass, or clear it to try a direct connection.',
  relay: 'Relay unavailable. Clear the relay pass to try a direct connection.',
}
async function servers(pass) {
  // The TURN addresses bundled with PeerJS have been retired.
  if (!pass) return [{ urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478'] }]
  const response = await fetch('./api/ice', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(7000),
    headers:{ Authorization:'Bearer ' + pass },
  })
  if (response.status === 403) throw new Error('pass')
  if (!response.ok) throw new Error('relay')
  return (await response.json()).iceServers
}
export function connect(code, handlers, pass) {
  const host = !code
  code ||= randomId(8)
  const links = new Map()
  const room = { code, host, id: 0, roster: [], live: false, send, ready, start, again, close }
  let peer, closed = false, retry, joined = false
  const timeout = setTimeout(() => close('timeout'), 22000)
  function close(reason) {
    if (closed) return
    closed = true
    clearTimeout(timeout)
    clearTimeout(retry)
    room.audio?.close()
    peer?.destroy()
    links.clear()
    if (reason) handlers.error(reasons[reason] || 'Could not connect. Check your internet and try again.')
  }
  function send(data, to, transient = false) {
    for (const [id, link] of links) {
      if (to !== undefined && to !== id) continue
      if (!link.open) continue
      // Coalesce poses during a network stall. Never let an older pose
      // overtake a subsequent purchase, impact, or end-of-run message.
      link.latest = null
      if (transient && link.dataChannel.bufferedAmount > 12288) {
        link.latest = data
        continue
      }
      link.send(data)
    }
  }
  function lobby() {
    clearTimeout(timeout)
    joined = true
    room.live = false
    if (host) for (const id of links.keys()) send({ type: 'lobby', id, roster: room.roster }, id)
    handlers.lobby(room)
    room.audio.sync()
  }
  function ready(choice, ready) {
    if (room.live) return
    if (!host) return send({ type: 'ready', choice, ready })
    room.roster[0].choice = choice
    lobby()
  }
  function start() {
    if (!host || room.live || room.roster.length < 2 || room.roster.some(p => !p.ready)) return
    room.live = true
    send({ type: 'start' })
    handlers.start(room)
  }
  function again() {
    if (!host) return
    for (const p of room.roster) p.ready = p.id === 0
    lobby()
  }
  function message(id, data) {
    if (!data || typeof data.type !== 'string') return
    if (data.type === 'audio') {
      if (!joined) return
      // Route guest-to-guest setup only between occupied seats. Always
      // derive a guest's identity from their own established data channel.
      if (host && data.to !== 0) {
        if (id !== data.to && links.has(data.to)) send({ ...data, from:id }, data.to)
      } else if (data.to === room.id) room.audio.receive(host ? id : data.from, data)
      return
    }
    if (host) {
      if (data.type === 'ready' && !room.live && [0,1,2].includes(data.choice)) {
        const p = room.roster.find(p => p.id === id)
        p.choice = data.choice
        p.ready = data.ready === true
        lobby()
      } else if (room.live) handlers.data(id, data)
    } else if (data.type === 'reject') close(data.reason)
    else if (data.type === 'lobby') {
      room.id = data.id
      room.roster = data.roster
      lobby()
    } else if (data.type === 'start' && joined && !room.live) {
      room.live = true
      handlers.start(room)
    } else if (data.type === 'leave') {
      room.roster = room.roster.filter(p => p.id !== data.id)
      handlers.leave(data.id)
      room.audio.sync()
    } else if (room.live) handlers.data(0, data)
  }
  function watch(link) {
    let id
    function drop() {
      if (closed || links.get(id) !== link) return
      links.delete(id)
      if (!host) return close('left')
      room.roster = room.roster.filter(p => p.id !== id)
      if (room.live) {
        send({ type: 'leave', id })
        handlers.leave(id)
        room.audio.sync()
      } else lobby()
    }
    link.on('close', drop)
    link.on('error', drop)
    link.on('data', data => {
      if (!closed && links.get(id) === link) message(id, data)
    })
    link.on('open', () => {
      if (closed) return link.close()
      link.dataChannel.bufferedAmountLowThreshold = 4096
      link.dataChannel.addEventListener('bufferedamountlow', () => {
        if (link.open && link.latest) link.send(link.latest)
        link.latest = null
      })
      if (host) {
        if (room.live || links.size >= 2) {
          link.send({ type: 'reject', reason: room.live ? 'playing' : 'full' })
          setTimeout(() => link.close(), 500)
          return
        }
        id = links.has(1) ? 2 : 1
        room.roster.push({ id, choice: id, ready: false })
        links.set(id, link)
        lobby()
      } else {
        id = 0
        links.set(id, link)
      }
    })
  }
  async function open() {
    const { Peer } = await import('peerjs')
    let iceServers
    try { iceServers = await servers(pass) }
    catch (e) { return close(e.message === 'pass' ? 'pass' : 'relay') }
    if (closed) return
    room.audio = partyAudio(room, iceServers, handlers.audio)
    peer = new Peer(host ? address(code) : 'survivor-' + randomId(16), { secure:true, config:{ iceServers } })
    peer.on('open', () => {
      if (joined || closed) return
      if (host) {
        room.roster = [{ id: 0, choice: 0, ready: true }]
        lobby()
      } else watch(peer.connect(address(code), { reliable: true, serialization: 'json' }))
    })
    peer.on('connection', link => {
      if (!host || link.serialization !== 'json') return link.close()
      watch(link)
    })
    peer.on('error', err => {
      if (!joined) close(err.type)
    })
    // A signaling outage should not end an established game.
    peer.on('disconnected', () => {
      if (!closed && joined && !peer.destroyed)
        retry = setTimeout(() => { if (!closed && peer.disconnected && !peer.destroyed) peer.reconnect() }, 2500)
    })
  }
  open().catch(() => close('network'))
  return room
}
