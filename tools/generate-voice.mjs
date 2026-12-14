import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { apiKey, findVoice, speak } from './elevenlabs.mjs'
import { digest, directory, readClip, readVoice, save, voiceFile, voicePath, withLock } from './audio-bank.mjs'

const { values: args } = parseArgs({
  options: {
    character: { type: 'string', default: 'nick' },
    only: { type: 'string' },
    regenerate: { type: 'boolean' },
    'approve-credits': { type: 'string' },
  },
})
const approved = args['approve-credits']

async function run() {
  const { character } = args
  const manifest = await readVoice(character)
  const { voice, model_id, lines, output_format } = manifest
  const ids = args.only?.toUpperCase().split(',') ?? Object.keys(lines)
  if (new Set(ids).size !== ids.length || ids.some(id => !Object.hasOwn(lines, id)))
    throw new Error('Select distinct line IDs from ' + Object.keys(lines).join(', '))
  if (args.regenerate && (!args.only || ids.length !== 1))
    throw new Error('Use --regenerate with --only and one line ID.')
  const jobs = []
  for (const id of ids) {
    const line = lines[id], file = voiceFile(character, id, line)
    const data = await readClip(file)
    const recipe = digest(JSON.stringify([voice, model_id, output_format, line.text]))
    if (!args.regenerate && data?.length) {
      if (line.asset?.recipe !== recipe || line.asset?.sha256 !== digest(data))
        console.warn('Preserving changed recording or script:', id, '(use --regenerate to replace)')
      continue
    }
    jobs.push({ id, line, file, recipe, estimate: Array.from(line.text).length })
  }
  const total = jobs.reduce((n, job) => n + job.estimate, 0)
  console.log(voice, model_id, jobs.length, 'lines, estimated', total, 'credits including direction tags.')
  if (!jobs.length) return
  console.log(jobs.map(j => j.id).join(', '))
  if (approved === undefined)
    return console.log('Dry run only. To generate this selection add --approve-credits ' + total)
  if (approved !== String(total)) throw new Error('Plan changed. Review the estimate before approving.')
  const key = await apiKey()
  const voiceId = await findVoice(key, voice)
  let spent = 0
  for (const { id, line, file, recipe, estimate } of jobs) {
    const path = join(directory, file)
    await mkdir(dirname(path), { recursive: true })
    console.log('Requesting', id)
    const { data, credits } = await speak(key, voiceId, { model_id, text: line.text }, output_format)
    await save(path, data)
    line.asset = {
      file, recipe, sha256: digest(data), bytes: data.length, credits,
      generatedAt: new Date().toISOString(),
    }
    await save(voicePath(character), JSON.stringify(manifest, null, 2) + '\n')
    spent += credits ?? estimate
    console.log('Saved', file, '|', credits ?? estimate, credits === null ? 'credits (estimate)' : 'credits')
    if (credits > estimate) throw new Error('Billed above estimate. Review usage before continuing.')
  }
  console.log('Batch total:', spent, 'credits. Run npm run build and npm run build:3d.')
}

const job = approved === undefined ? run() : withLock(run)
job.catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
