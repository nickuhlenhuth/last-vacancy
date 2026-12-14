import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { apiKey, balance, generate } from './elevenlabs.mjs'
import { digest, directory, filename, manifestPath, readClip, readManifest, save, withLock } from './audio-bank.mjs'

const rate = 40 // https://elevenlabs.io/docs/overview/capabilities/sound-effects
const { values: args } = parseArgs({
  options: {
    balance: { type: 'boolean' },
    only: { type: 'string' },
    variation: { type: 'string' },
    regenerate: { type: 'boolean' },
    'approve-credits': { type: 'string' },
  },
})
const approved = args['approve-credits']

async function plan(manifest) {
  const { sounds, model_id, prompt_influence, variations } = manifest
  const names = args.only === undefined ? Object.keys(sounds) : args.only.split(',')
  if (new Set(names).size !== names.length || names.some((name) => !Object.hasOwn(sounds, name)))
    throw new Error('Choose distinct names from ' + Object.keys(sounds).join(', '))
  if (args.regenerate && (!args.only || names.length !== 1))
    throw new Error('Regeneration requires --only with one sound name.')
  const variation = Number(args.variation)
  if (args.variation !== undefined && !(args.only && names.length === 1 &&
      Number.isInteger(variation) && variation >= 1 && variation <= variations))
    throw new Error('Use --variation 1 through ' + variations + ' with --only and one name.')
  const pending = []
  for (const name of names) {
    const cue = sounds[name]
    const payload = { text: cue.prompt, duration_seconds: cue.duration_seconds, model_id, prompt_influence }
    for (let i = 1; i <= variations; i++) {
      if (variation && i !== variation) continue
      const file = filename(name, cue, i)
      const asset = cue.assets.find((a) => a.variation === i)
      const existing = await readClip(file)
      if (!args.regenerate && existing?.length) {
        if (asset?.sha256 !== digest(existing) || JSON.stringify(asset.request) !== JSON.stringify(payload))
          console.warn('Preserving changed clip or recipe:', file, '(use --regenerate to replace)')
        continue
      }
      pending.push({ cue, file, variation: i, payload, estimate: Math.ceil(cue.duration_seconds * rate) })
    }
  }
  return pending
}

async function run() {
  const manifest = await readManifest()
  const jobs = await plan(manifest)
  const total = jobs.reduce((n, job) => n + job.estimate, 0)
  for (const { file, estimate } of jobs) console.log(file, estimate, 'credits')
  console.log(jobs.length, 'clips, estimated', total, 'credits at', rate, 'credits/second.')
  if (!jobs.length) return
  if (approved === undefined)
    return console.log('Dry run only. To generate this selection add --approve-credits ' + total)
  if (approved !== String(total)) throw new Error('Plan changed. Review the estimate before approving.')
  const key = await apiKey()
  let spent = 0
  for (const { cue, file, variation, payload, estimate } of jobs) {
    if (spent + estimate > total) throw new Error('Stopping before exceeding the approved estimate.')
    const path = join(directory, file)
    await mkdir(dirname(path), { recursive: true })
    console.log('Requesting', file)
    const { data, credits } = await generate(key, payload, manifest.output_format)
    await save(path, data)
    const entry = {
      variation, file, request: payload, generatedAt: new Date().toISOString(),
      bytes: data.length, sha256: digest(data), credits,
    }
    cue.assets = cue.assets.filter((a) => a.variation !== variation)
    cue.assets.push(entry)
    cue.assets.sort((a, b) => a.variation - b.variation)
    await save(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
    spent += credits ?? estimate
    console.log('Saved', file, '|', credits ?? estimate, credits === null ? 'credits (estimate)' : 'credits')
    if (credits > estimate) throw new Error('Billed above estimate. Review usage before continuing.')
  }
  console.log('Rebuild both games with npm run build and npm run build:3d.')
}

async function main() {
  if (args.balance) return balance()
  if (approved === undefined) return run()
  return withLock(run)
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
