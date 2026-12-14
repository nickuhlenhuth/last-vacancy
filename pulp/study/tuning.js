import { inks } from './print.js'
import { motion } from './model.js'
import { backdrops, printGroups, controls } from './controls.js'

export { backdrops }
export const defaults = { ...inks, ...motion, quality: 'High', backdrop: backdrops[0] }
const groups = {
  Scene: printGroups.Scene,
  'Ink & light': printGroups['Ink & light'],
  'Print & wear': printGroups['Print & wear'],
  Viewmodel: [
    ['fov', 'Field of view', 22, 65, 1],
    ['distance', 'Distance', 13, 34, 0.1],
    ['x', 'Horizontal', -6, 6],
    ['y', 'Vertical', -6, 6],
    ['pitch', 'Pitch', -90, 90, 0.1],
    ['yaw', 'Yaw', -180, 180, 0.1],
    ['roll', 'Roll', -90, 90, 0.1],
  ],
  Motion: [
    ['speed', 'Time scale', 0.05, 2, 0.05],
    ['breath', 'Breathing', 0, 3],
    ['bob', 'Bob', 0, 2.5],
    ['sway', 'Sway', 0, 2.5],
    ['spring', 'Stiffness', 35, 210, 1],
    ['damping', 'Damping', 10, 30, 1],
  ],
  'Hand pose': [
    ['wrist', 'Wrist bend', -16, 16, 0.5],
    ...['thumb', 'index', 'middle', 'ring', 'little'].map((k) => [k, k + ' lift', 0, 1]),
  ],
  Palette: printGroups.Palette,
}
export function tuning(config, changed, notify) {
  return controls(config, changed, notify, defaults, groups, 'last-vacancy-study.json')
}
