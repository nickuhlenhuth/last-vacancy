import { play, wake } from '../../src/audio.js'
import { el, names } from '../survival/book.js'
import { connect, validCode } from './room.js'
import { badge, showMics } from './microphone.js'
import { squad } from './squad.js'
import { teammates } from './teammates.js'

export function multiplayer(options) {
  const { run, g, reset, start, issue, scene, survivor, player } = options
  const models = teammates(scene, survivor, player, run.rigs)
  const form = el('online'), input = el('room-code'), status = el('network-status')
  const trigger = el('trigger'), copy = el('copy-code')
  const online = location.protocol.startsWith('http')
  const pass = el('relay-pass')
  let room, shown = false
  const local = () => room.roster.find(p => p.id === room.id)
  function panel(show, message = '') {
    issue.open(true)
    form.hidden = !show
    el('contents').inert = show
    status.textContent = message
    pass.disabled = input.disabled = el('host-room').disabled = el('join-room').disabled = false
    document.activeElement?.blur()
  }
  function quit(message) {
    room?.close()
    room = null
    options.voice.party(false)
    el('mic-note').textContent = ''
    el('player-voice').firstChild.textContent = 'Player voice '
    shown = false
    document.body.classList.remove('in-room')
    el('room').hidden = el('waiting').hidden = true
    el('to-book').textContent = '← Menu'
    el('pause-panel').querySelector('.strap').textContent = 'Survival  /  Paused'
    el('retry').textContent = 'Main menu'
    el('again').disabled = trigger.disabled = el('freeze').hidden = false
    el('again').firstChild.textContent = 'Play again '
    trigger.firstElementChild.textContent = 'Enter the lot'
    reset('book')
    panel(!!message, message)
  }
  function lobby() {
    if (!shown || run.team) {
      shown = true
      form.hidden = true
      document.body.classList.add('in-room')
      el('player-voice').firstChild.textContent = 'Dialogue '
      el('room').hidden = false
      el('invite').textContent = room.code
      copy.textContent = online ? 'Copy invite' : 'Copy code'
      el('to-book').textContent = '← Leave room'
      el('pause-panel').querySelector('.strap').textContent = 'Online  /  Game still live'
      el('retry').textContent = room.host ? 'End room' : 'Leave room'
      el('freeze').hidden = true
      el('again').disabled = !room.host
      el('again').firstChild.textContent = room.host ? 'Back to room ' : 'Waiting for host '
      reset()
      run.choose(local().choice)
    }
    const members = [0,1,2].map(id => {
      const p = room.roster.find(member => member.id === id)
      const span = document.createElement('span')
      const title = document.createElement('b')
      title.textContent = 'P' + (id+1) + ' · ' + (p ? names[p.choice] : 'Open')
      if (p) title.append(badge(room.audio, id))
      span.append(title)
      span.append(!p ? 'Vacant' : (id === room.id ? 'You / ' : '') + (!id ? 'Host' : p.ready ? 'Ready' : 'Choosing'))
      span.classList.toggle('ready', !!p?.ready)
      return span
    })
    el('party').replaceChildren(...members)
    const alone = room.roster.length < 2
    const waiting = room.roster.some(p => !p.ready)
    trigger.disabled = room.host && (alone || waiting)
    trigger.firstElementChild.textContent = room.host
      ? alone ? 'Invite a friend' : waiting ? 'Waiting for ready' : 'Enter the lot'
      : local().ready ? 'Ready · Click to undo' : 'Ready up'
  }
  function launch() {
    run.choose(local().choice)
    run.team = squad({ ...options, room, models })
    start()
    options.hud()
  }
  function join(code) {
    if (room) return
    wake()
    status.textContent = code ? 'Joining room…' : 'Opening room…'
    pass.disabled = input.disabled = el('host-room').disabled = el('join-room').disabled = true
    room = connect(code, {
      lobby, start: launch, error: quit,
      audio: message => {
        options.voice.party(room.roster.some(p => room.audio.enabled(p.id)))
        showMics(room, message)
      },
      data: (id, message) => run.team?.receive(id, message),
      leave: id => run.team?.remove(id),
    }, pass.hidden ? '' : pass.value.trim())
  }
  function confirm() {
    if (!room) return start()
    if (room.live || trigger.disabled) return
    wake()
    play('select')
    if (room.host) room.start()
    else room.ready(run.choice, !local().ready)
    trigger.blur()
  }
  function choose(index) {
    run.choose(index)
    room?.ready(index, false)
  }
  function again() {
    if (!room) reset()
    else if (room.host) room.again()
  }
  function key(k) {
    if (g.mode === 'book' && !form.hidden) {
      if (k === 'Escape') quit()
      if (k === 'KeyM' && document.activeElement?.tagName !== 'INPUT') return false
      return true
    }
    if (!room) return false
    if (k === 'KeyT' || k === 'KeyG' || k === 'KeyJ' || k === 'KeyB' || k === 'KeyH') return true
    if (g.mode === 'ready') {
      if (k === 'Escape') { quit(); return true }
      if (k === 'KeyC' || k === 'KeyP') return true
    }
    return false
  }
  el('coop').disabled = false
  el('mic').onclick = () => {
    if (!shown) return
    wake()
    room.audio.toggle()
    el('mic').blur()
  }
  el('coop').onclick = () => panel(true)
  el('exit-online').onclick = () => quit()
  el('host-room').onclick = () => join()
  el('join-form').onsubmit = e => {
    e.preventDefault()
    const code = input.value.toUpperCase().replace(/[\s-]/g, '')
    if (validCode(code)) join(code)
    else status.textContent = 'Enter the eight characters on the host’s screen.'
  }
  copy.onclick = async () => {
    const invite = online ? location.origin + location.pathname + '#join-' + room.code : room.code
    try {
      await navigator.clipboard.writeText(invite)
      copy.textContent = 'Copied!'
    } catch {
      window.prompt('Copy this invite', invite)
    }
    setTimeout(() => { copy.textContent = online ? 'Copy invite' : 'Copy code' }, 2000)
  }
  function invite() {
    const code = location.hash.match(/^#join-(.+)$/i)?.[1]?.toUpperCase()
    if (!code || !validCode(code)) return
    input.value = code
    panel(true, 'Invite received. Choose Join room to connect.')
  }
  window.addEventListener('pagehide', () => room?.close())
  return { invite, confirm, key, choose, again, menu: () => room ? quit() : reset('book') }
}
