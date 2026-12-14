// Run the CLI in a disposable project with a stub transport and no real credentials.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readManifest, readVoice } from './audio-bank.mjs'

mkdirSync('.test', { recursive: true })
const cwd = mkdtempSync('.test/bank-')
const path = (name) => join(cwd, name)
const run = (args, status = 0, cli = 'generate-audio') => {
  const result = spawnSync(process.execPath,
    ['--import', './offline.mjs', 'tools/' + cli + '.mjs', ...args], { cwd, encoding: 'utf8' })
  const output = result.stdout + result.stderr
  assert(!output.includes('stub-secret'))
  assert.equal(result.status, status, output)
  return output
}
try {
  mkdirSync(path('tools'))
  mkdirSync(path('public/audio/nick'), { recursive: true })
  for (const name of ['generate-audio', 'generate-voice', 'elevenlabs', 'audio-bank'])
    copyFileSync('tools/' + name + '.mjs', path('tools/' + name + '.mjs'))
  const manifest = await readManifest()
  const cue = manifest.sounds.hit
  cue.assets = []
  const file = path('public/audio/manifest.json')
  writeFileSync(file, JSON.stringify({ ...manifest, sounds: { hit: cue } }))
  writeFileSync(path('.env.local'), 'ELEVENLABS_API_KEY=stub-secret')
  writeFileSync(path('offline.mjs'), `
    globalThis.fetch = async (url, options) => {
      if (options.headers['xi-api-key'] !== 'stub-secret') throw Error('Missing API key')
      const host = 'https://api.elevenlabs.io/'
      if (url.startsWith(host + 'v2/voices?') && url.endsWith('search=Neehawk2') && options.method === 'GET')
        return Response.json({ voices: [{ name: 'Neehawk2', voice_id: 'sample' }] })
      if (url.startsWith(host + 'v2/voices?') && url.endsWith('search=Zayhawk') && options.method === 'GET')
        return Response.json({ voices: [{ name: 'Zayhawk', voice_id: 'sample' }] })
      if (options.method !== 'POST') throw Error('Unexpected request')
      if (url.startsWith(host + 'v1/text-to-speech/sample?')) {
        const payload = JSON.parse(options.body)
        if (payload.model_id !== 'eleven_v4' || !payload.text) throw Error('Bad speech request')
      } else if (!url.startsWith(host + 'v1/sound-generation?')) throw Error('Unexpected request')
      console.log('Mock request')
      return new Response(Buffer.from('ID3' + '0'.repeat(512)), {
        headers: { 'content-type': 'audio/mpeg', 'character-cost': '6' }
      })
    }
  `)
  const price = Math.ceil(40 * cue.duration_seconds)
  const count = manifest.variations
  assert.match(run([]), /Dry run only/)
  assert.match(run(['--approve-credits', '1'], 1), /Plan changed/)
  assert.match(run(['--regenerate'], 1), /one sound name/)
  assert.match(run(['--only', 'missing'], 1), /Choose distinct names/)
  const generate = run(['--approve-credits', String(price * count)])
  assert.equal(generate.match(/Mock request/g)?.length, count)
  assert.match(run([]), /0 clips, estimated 0 credits/)
  const before = JSON.parse(readFileSync(file)).sounds.hit.assets
  assert.equal(before.length, count)
  assert.equal(before[0].request.text, cue.prompt)
  const options = ['--only', 'hit', '--variation', '2', '--regenerate']
  assert.match(run(options), /1 clips?, estimated/)
  assert.equal(run([...options, '--approve-credits', String(price)]).match(/Mock request/g)?.length, 1)
  const after = JSON.parse(readFileSync(file)).sounds.hit.assets
  assert.deepEqual(after.filter(a => a.variation !== 2), before.filter(a => a.variation !== 2))
  assert.equal(after.length, count)
  assert(!readFileSync(file, 'utf8').includes('stub-secret'))
  const voice = await readVoice()
  const line = voice.lines.B1
  const script = path('public/audio/nick/manifest.json')
  writeFileSync(script, JSON.stringify({ ...voice, lines: { B1: line } }))
  const speech = (args, status) => run(args, status, 'generate-voice')
  const approve = ['--approve-credits', String(Array.from(line.text).length)]
  assert.match(speech([]), /Dry run only/)
  assert.match(speech(['--approve-credits', '1'], 1), /Plan changed/)
  assert.match(speech(['--regenerate'], 1), /one line ID/)
  assert.match(speech(approve), /Mock request/)
  assert.match(speech([]), /0 lines, estimated 0 credits/)
  assert.match(speech(['--only', 'B1', '--regenerate', ...approve]), /Mock request/)
  const saved = readFileSync(script, 'utf8')
  assert(!saved.includes('stub-secret'))
  assert.equal(JSON.parse(saved).lines.B1.asset.credits, 6)
  const zack = await readVoice('zack')
  const zackFile = path('public/audio/zack/manifest.json')
  mkdirSync(path('public/audio/zack'))
  writeFileSync(zackFile, JSON.stringify({ ...zack, lines: { B1: zack.lines.B1 } }))
  const select = ['--character', 'zack']
  assert.match(speech(['--character', '../nick'], 1), /Choose --character/)
  assert.match(speech(select), /Zayhawk.*1 lines/)
  assert.match(speech([...select, '--approve-credits', String(Array.from(zack.lines.B1.text).length)]), /Mock request/)
  assert.match(speech(select), /0 lines/)
  assert.equal(JSON.parse(readFileSync(zackFile)).lines.B1.asset.file, 'zack/callbacks/B1.mp3')
  assert.equal(readFileSync(script, 'utf8'), saved)
  console.log('Passed approval, generation, caching and targeted replacement for sound and speech offline.')
} finally {
  rmSync(cwd, { recursive: true })
}
