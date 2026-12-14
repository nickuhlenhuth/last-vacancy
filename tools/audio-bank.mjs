import { createHash } from 'node:crypto'
import { open, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

export const directory = fileURLToPath(new URL('../public/audio/', import.meta.url))
export const digest = (data) => createHash('sha256').update(data).digest('hex')
export const manifestPath = join(directory, 'manifest.json')
export function voicePath(character) {
  if (!['nick', 'zack'].includes(character)) throw new Error('Choose --character nick or zack.')
  return join(directory, character, 'manifest.json')
}

export async function save(path, data) {
  const temp = path + '.' + process.pid + '.tmp'
  await writeFile(temp, data, { flag: 'wx' })
  await rename(temp, path)
}

// Serialise purchases so another run cannot buy clips from a stale plan.
export async function withLock(run) {
  const lock = join(directory, 'generate.lock')
  const handle = await open(lock, 'wx')
  try {
    await run()
  } finally {
    await handle.close()
    await unlink(lock)
  }
}

export async function readVoice(character = 'nick') {
  const manifest = JSON.parse(await readFile(voicePath(character), 'utf8'))
  if (manifest.output_format !== 'mp3_44100_128' || manifest.model_id !== 'eleven_v4' || !manifest.voice)
    throw new Error('Check voice configuration before estimating speech.')
  for (const [id, line] of Object.entries(manifest.lines)) {
    if (!/^[A-Z][1-9]\d*$/.test(id) || !/^[a-z]+$/.test(line.category) || !line.text?.trim())
      throw new Error('Invalid voice line ' + id)
  }
  return manifest
}

export const voiceFile = (character, id, line) => character + '/' + line.category + '/' + id + '.mp3'

export async function readManifest() {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const valid = /^[a-z][a-z0-9-]*$/
  for (const [name, cue] of Object.entries(manifest.sounds)) {
    if (!valid.test(name) || !valid.test(cue.category) ||
        !(cue.duration_seconds >= 0.5 && cue.duration_seconds <= 30) ||
        !cue.prompt?.trim() || cue.prompt.length > 450)
      throw new Error('Invalid sound definition for ' + name)
  }
  if (!Number.isInteger(manifest.variations) || manifest.variations < 1 ||
      manifest.output_format !== 'mp3_44100_128' ||
      !(manifest.prompt_influence >= 0 && manifest.prompt_influence <= 1))
    throw new Error('Check the variation count, MP3 format and prompt influence in manifest.json.')
  return manifest
}

export const filename = (name, cue, variation) =>
  cue.category + '/' + name + '-' + String(variation).padStart(2, '0') + '.mp3'

export async function readClip(file) {
  try {
    return await readFile(join(directory, file))
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }
}

// Only verified, locally generated MP3 bytes go into either HTML build.
export async function audioBank(characters = ['nick', 'zack']) {
  const bank = {}
  const { sounds, variations } = await readManifest()
  for (const [name, cue] of Object.entries(sounds)) {
    for (let i = 1; i <= variations; i++) {
      const asset = cue.assets.find((a) => a.variation === i)
      if (!asset) continue
      const file = filename(name, cue, i)
      const data = await readClip(file)
      if (file !== asset.file || !data || digest(data) !== asset.sha256) {
        console.warn('Skipping missing or modified clip:', file)
        continue
      }
      bank[name] ??= []
      bank[name].push(data.toString('base64'))
    }
  }
  for (const character of characters) {
    const { lines } = await readVoice(character)
    for (const [id, line] of Object.entries(lines)) {
      if (!line.asset || (line.category === 'team' && !characters.includes('zack'))) continue
      const file = voiceFile(character, id, line)
      const data = await readClip(file)
      if (!data || file !== line.asset.file || digest(data) !== line.asset.sha256) {
        console.warn('Skipping missing or modified line:', file)
        continue
      }
      // Preserve the original Nick IDs used by the illustrated game.
      bank[character === 'nick' ? id : character + '/' + id] = [data.toString('base64')]
    }
  }
  return bank
}
