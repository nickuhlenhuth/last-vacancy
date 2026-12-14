import { play } from '../../src/audio.js'
import { el, names } from './book.js'

export const windowSeconds = 20
export const reviveSeconds = 2
export const reach = 1.8

// With two survivors there can only be one rescue in progress. All timers
// use the active game clock, including the break between waves.
export function rescue({ g, run, player, ally, nav, mode, hud, notify, actions }) {
  const bot = ally.state
  const banner = el('rescue')
  const button = el('revive')
  const state = { reset, tick, press, release, display }
  function reset() {
    Object.assign(state, { target: null, left: 0, progress: 0, near: false, holding: false, shield: 0 })
    delete document.body.dataset.rescue
    button.hidden = banner.hidden = true
  }
  function nearby() {
    return player.distanceTo(bot.body) <= reach && nav.clear(player, bot.body, .72)
  }
  function press() {
    if (state.target !== 'ally' || g.mode !== 'playing' || !state.near || g.traversal) return false
    g.trigger = false
    state.holding = true
    run.team?.help(true)
    return true
  }
  function release() {
    if (state.holding) run.team?.help(false)
    if (state.holding) state.progress = 0
    state.holding = false
  }
  // The supply button can appear under a still-held thumb when a rescue
  // finishes. Suppress the compatibility click before the button disappears.
  button.addEventListener('touchstart', e => e.preventDefault(), { passive: false })
  button.onpointerdown = e => {
    if (e.button || !press()) return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
  }
  button.onpointercancel = button.onpointerup = button.onlostpointercapture = release
  function display() {
    if (!state.target) return
    const me = state.target === 'player'
    const name = run.team ? state.name : names[run.partner]
    const seconds = Math.ceil(state.left)
    const hint = me ? (state.near ? name+' is reviving you' : run.team ? 'Waiting for a teammate' : name+' is coming')
      : state.near ? (state.holding ? 'Reviving '+name : 'Stay close to revive') : 'Reach your teammate'
    const title = me ? 'You’re down!' : name+' down!'
    const count = seconds+'s'
    if (el('rescue-name').textContent !== title) el('rescue-name').textContent = title
    if (el('rescue-hint').textContent !== hint) el('rescue-hint').textContent = hint
    if (el('rescue-time').textContent !== count) el('rescue-time').textContent = count
    banner.style.setProperty('--remaining',state.left/windowSeconds)
    banner.style.setProperty('--progress',state.progress/reviveSeconds)
    button.style.setProperty('--filled', 100*state.progress/reviveSeconds+'%')
    banner.classList.toggle('urgent',seconds <= 5)
    banner.hidden = false
    button.hidden = me || !state.near
  }
  function lose(reason) {
    bot.dead = !bot.hp
    reset()
    run.loss = reason
    mode('lost')
  }
  function tick(dt) {
    state.shield = Math.max(0,state.shield-dt)
    if (!g.hp && !bot.hp) return lose(bot.dead ? 'Last survivor down' : 'Both survivors down')
    if (!state.target) {
      if (g.hp && (bot.hp || bot.dead)) return
      state.target = g.hp ? 'ally' : 'player'
      state.left = windowSeconds
      document.body.dataset.rescue = state.target
      if (!g.hp) {
        actions.interrupt()
        g.height = g.lift = g.shove = g.thrust = g.focus = g.sprint = g.duck = 0
        g.zoom = 1
        g.crouched = false
      }
      play('ouch')
      hud()
    }
    state.near = nearby()
    if (!state.near) release()
    const helping = state.near && (state.target === 'player' || state.holding)
    if (!helping) state.progress = 0
    // If a frame straddles both deadlines, the earlier event wins.
    if (helping && reviveSeconds-state.progress <= Math.min(dt,state.left) + 1e-8) {
      const me = state.target === 'player'
      reset()
      if (me) {
        g.hp = 60
        state.shield = 2
      } else ally.revive()
      notify(me ? names[run.partner]+' saved you!' : names[run.partner]+' is back up!')
      play('select')
      hud()
      return
    }
    if (helping) state.progress += dt
    state.left -= dt
    if (state.left > 1e-8) return
    if (!g.hp) return lose('Rescue time expired')
    bot.dead = true
    reset()
    notify(names[run.partner]+' died  /  You’re alone')
    hud()
  }
  reset()
  return state
}
