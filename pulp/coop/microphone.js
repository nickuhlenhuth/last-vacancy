import { el } from '../survival/book.js'

// Use the button's two paths for the roster, team panel and world labels.
const icon = el('mic').querySelector('svg')
const body = new Path2D(icon.firstElementChild.getAttribute('d'))
const slash = new Path2D(icon.lastElementChild.getAttribute('d'))
let noticeTimer

export function drawMic(ctx, x, y, on) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(.72, .72)
  ctx.fillStyle = on ? '#74ffdc' : '#9ab1ba'
  ctx.fill(body)
  if (!on) {
    ctx.strokeStyle = '#091220'
    ctx.lineWidth = 3
    ctx.stroke(slash)
    ctx.fillStyle = '#ff815e'
    ctx.fill(slash)
  }
  ctx.restore()
}

function mark(node, on) {
  node.classList.toggle('live', on)
  node.setAttribute('aria-label', on ? 'Mic on' : 'Mic off')
}
export function badge(audio, id) {
  const node = icon.cloneNode(true)
  node.removeAttribute('aria-hidden')
  node.setAttribute('role', 'img')
  node.dataset.seat = id
  mark(node, audio.enabled(id))
  return node
}

export function showMics(room, message) {
  const { audio, id } = room
  const on = audio.enabled(id)
  const button = el('mic')
  button.ariaPressed = String(on)
  button.title = audio.pending ? 'Cancel mic request (K)' : on ? 'Turn mic off (K)' : 'Turn mic on (K)'
  button.querySelector('span').textContent = audio.pending ? 'Cancel' : on ? 'Mic on' : 'Mic off'
  icon.classList.toggle('live', on)
  for (const badge of document.querySelectorAll('.mic-icon[data-seat]'))
    mark(badge, audio.enabled(Number(badge.dataset.seat)))
  const note = el('mic-note')
  if (message !== undefined || audio.pending) {
    clearTimeout(noticeTimer)
    note.textContent = audio.pending ? 'Allow microphone access to talk.' : message
    if (message && !audio.pending) noticeTimer = setTimeout(() => { note.textContent = '' }, 6000)
  }
}
