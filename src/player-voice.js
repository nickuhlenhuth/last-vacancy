import { say, stopLine } from './audio.js'
import { banter } from './banter.js'

// Max shares Nick's recordings. Substitute reactions that omit Nick's name.
const maxLines = { A4: 'A3', B12: 'H2' }
function clip(name, id) {
  if (name === 'Zack') return 'zack/' + id
  return name === 'Max' ? maxLines[id] ?? id : id
}

export function playerVoice(toggle) {
  const key = 'last-vacancy-player-voice'
  let enabled = true, chatting = false
  // Some browsers block storage for local HTML files. Keep the switch usable.
  try { enabled = localStorage.getItem(key) !== 'off' } catch {}
  let speaker = 'Nick', conversation, remaining = 0
  function speak(name, id, spatial) {
    if (chatting) return 0
    const duration = say(clip(name, id), spatial, name === 'Max' ? .94 : 1)
    if (duration) remaining = duration + .12
    return duration
  }
  const lines = banter(id => enabled && !conversation ? speak(speaker, id) : 0, () => {
    stopLine()
    conversation = null
    remaining = 0
  })
  // A live party temporarily takes over dialogue without changing the
  // player's saved preference or queuing a reply for after the call.
  lines.party = active => {
    if (chatting === active) return
    chatting = active
    lines.interrupt()
  }
  lines.select = name => {
    if (name === speaker) return
    speaker = name
    lines.reset(true)
  }
  // Short spatial reactions share the voice switch, but never enter the
  // player's joke history or interrupt a setup and its callback.
  lines.teammate = (name, id, pan, gain) =>
    enabled && !conversation && !lines.line && speak(name, id, { pan, gain })

  // Keep both halves on the same voice channel. A rescue may replace a
  // pending reply without cutting off the words already being spoken.
  lines.exchange = (id, speakerAt, valid, urgent) => {
    if (chatting || !enabled || !valid()) return
    if (urgent) lines.interrupt()
    conversation = { id, speakerAt, valid, turn: 0 }
  }
  lines.advance = dt => {
    remaining -= dt
    const pair = conversation
    if (!pair) return
    if (!pair.valid()) {
      if (pair.turn) lines.interrupt()
      else conversation = null
      return
    }
    if (remaining > 0) return
    if (pair.turn === 2) {
      conversation = null
      return
    }
    // Clear the previous joke and its callbacks before the first line.
    if (!pair.turn) lines.interrupt()
    else stopLine()
    const { name, spatial } = pair.speakerAt(pair.turn++)
    conversation = speak(name, pair.id, spatial) ? pair : null
  }
  function render() {
    toggle.setAttribute('aria-checked', String(enabled))
    toggle.querySelector('span').textContent = enabled ? 'On' : 'Off'
  }
  toggle.onclick = () => {
    enabled = !enabled
    lines.reset()
    render()
    try { localStorage.setItem(key, enabled ? 'on' : 'off') } catch {}
  }
  render()
  return lines
}
