import { play } from '../../src/audio.js'
import { brassTime } from './firing.js'
import { dropFrame, impactFrame } from './rifle.js'

// Authored frames rather than wall-clock delays. Both the study and combat
// can stop anywhere between the two contacts without queuing the next one.
const exchangeSounds = [
  [0, 'sleeve', -.23],
  [dropFrame, 'mag-drop', .18],
  [24, 'sleeve', -.37],
  [impactFrame, 'mag-seat', .07],
  [60, 'grip-tap', -.14],
]

export function exchangeAudio(before, after, rate, stop) {
  for (const [frame, sound, pan] of exchangeSounds) {
    if (before < frame && after >= frame) {
      stop?.()
      stop = play(sound, pan, 0, rate)
    }
  }
  return stop
}

export function brassAudio(shot, before, after) {
  if (before > shot + .38 || after < shot + brassTime) return
  const rate = 1 + .096 * Math.sin(shot * 21)
  if (before < shot + brassTime) play('brass-out', .41, 0, rate)
  const fall = shot + .35 + .022 * Math.cos(shot * 17)
  if (before < fall && after >= fall) play('brass-fall', .67, 0, rate)
}
