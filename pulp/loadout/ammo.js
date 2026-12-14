import { slots } from './kit.js'

// Locked slots keep their starting load until acquired. The fixed courtyard
// has no supply counter, so start that encounter at the reserve limit.
const capacity = item => item.size * 4
export function reserves(survival) {
  return slots.map(item => item.reload ? (survival ? item.size * 2 : capacity(item)) : null)
}

// Preview the exact gain before taking a case or charging for one.
export function ammoPack(g, run, small = false) {
  const gains = []
  for (const [i, item] of slots.entries()) {
    if (!item.reload || !run.owned[i]) continue
    const amount = small ? Math.ceil(item.size / 2) : item.size
    const rounds = Math.min(amount, capacity(item) - g.reserve[i])
    if (rounds > 0) gains.push({ i, rounds })
  }
  return gains
}

export function addAmmo(g, gains) {
  let total = 0
  for (const { i, rounds } of gains) {
    g.reserve[i] += rounds
    total += rounds
  }
  return total
}
