import { palette } from './print.js'
import { quality } from './stage.js'

export const backdrops = ['Motel', 'Studio', 'Paper']
export const printGroups = {
  Scene: [
    ['quality', 'Quality', Object.keys(quality)],
    ['backdrop', 'Backdrop', backdrops],
    ['comic', 'Comic shading'],
    ['exposure', 'Exposure', 0.4, 1.8],
    ['saturation', 'Saturation', 0, 1.7],
    ['contrast', 'Contrast', 0.7, 1.5],
    ['vignette', 'Vignette', 0, 1],
    ['glow', 'Wet glow', 0, 0.6],
  ],
  'Ink & light': [
    ['line', 'Line weight', 0, 5, 0.1],
    ['bands', 'Light bands', 3, 4, 1],
    ['threshold', 'Shadow cutoff', -0.38, 0.85],
    ['key', 'Key direction', -1.7, 1.7],
    ['direction', 'Rim direction', -1, 1],
    ['cool', 'Cyan rim', 0, 2],
    ['warm', 'Orange rim', 0, 2],
    ['falloff', 'Falloff', 1, 6, 0.1],
    ['roughness', 'Roughness', 0, 1],
  ],
  'Print & wear': [
    ['wear', 'Edge wear', 0, 2],
    ['grain', 'Grain', 0, 0.4],
    ['dots', 'Dot opacity', 0, 1],
    ['dotPitch', 'Dot size', 2, 12, 0.1],
    ['angle', 'Dot angle', 0, 90, 1],
    ['hatch', 'Hatching', 0, 1],
    ['frequency', 'Hatch density', 0.15, 1.6],
  ],
  Palette: Object.keys(palette).map((k) => [k, k]),
}

function valid([k, label, min, max], value) {
  if (Array.isArray(min)) return min.includes(value)
  if (k in palette) return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)
  if (k === 'comic') return typeof value === 'boolean'
  return Number.isFinite(value) && value >= min && value <= max
}
export function controls(config, changed, notify, defaults, groups, filename) {
  const $ = (s) => document.querySelector(s)
  const ui = []
  function refresh() {
    for (const f of ui) f()
  }
  for (const [title, rows] of Object.entries(groups)) {
    const section = document.createElement('details')
    section.open = title === 'Scene'
    const summary = document.createElement('summary')
    summary.textContent = title
    section.append(summary)
    for (const [k, label, min, max, step = 0.01] of rows) {
      const item = document.createElement('label')
      item.textContent = label
      const choice = Array.isArray(min)
      const input = document.createElement(choice ? 'select' : 'input')
      input.name = k
      input.setAttribute('aria-label', label)
      item.append(input)
      const output = document.createElement('output')
      if (choice) {
        for (const option of min) input.add(new Option(option, option))
      } else if (k in palette) input.type = 'color'
      else if (k === 'comic') input.type = 'checkbox'
      else {
        Object.assign(input, { type: 'range', min, max, step })
        item.append(output)
      }
      ui.push(() => {
        if (k === 'comic') input.checked = config[k]
        else input.value = config[k]
        output.value = config[k]
      })
      input.oninput = () => {
        config[k] =
          k === 'comic' ? input.checked : input.type === 'range' ? input.valueAsNumber : input.value
        changed(k)
      }
      section.append(item)
    }
    $('#options').append(section)
  }
  $('#defaults').onclick = () => {
    Object.assign(config, defaults)
    changed('all')
    notify('Restored defaults')
  }
  $('#save').onclick = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }),
    )
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  const file = $('#file')
  $('#load').onclick = () => file.click()
  file.onchange = async () => {
    if (!file.files[0]) return
    try {
      const next = JSON.parse(await file.files[0].text())
      const values = {}
      for (const row of Object.values(groups).flat()) {
        const k = row[0]
        if (!Object.hasOwn(next, k)) continue
        if (!valid(row, next[k])) throw Error(k)
        values[k] = next[k]
      }
      if (!Object.keys(values).length) throw Error('Empty preset')
      Object.assign(config, defaults, values)
      changed('all')
      notify('Preset loaded')
    } catch {
      notify('Invalid preset. Settings unchanged.')
    }
    file.value = ''
  }
  return refresh
}
