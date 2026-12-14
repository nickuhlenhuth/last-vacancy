// Only imported by the Node CLI. Never forward raw HTTP errors or response bodies to stdout.
import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

export async function apiKey() {
  let key
  try {
    key = parseEnv(await readFile(new URL('../.env.local', import.meta.url), 'utf8')).ELEVENLABS_API_KEY
  } catch {}
  if (!key?.trim() || key.trim() === 'replace_with_your_key')
    throw new Error('Set ELEVENLABS_API_KEY in the project’s .env.local first.')
  return key.trim()
}

async function request(key, path, body, version = 'v1') {
  let response
  try {
    response = await fetch('https://api.elevenlabs.io/' + version + '/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(90000),
      redirect: 'error',
    })
  } catch {
    throw new Error('ElevenLabs request failed. Check the network and account usage before retrying.')
  }
  if (!response.ok) {
    const denied = [401, 403].includes(response.status)
    const permission = path.startsWith('voices?') ? 'Voices Read' :
      path.startsWith('text-to-speech/') ? 'Text to Speech' : body ? 'Sound Effects' : 'User Read'
    throw new Error('ElevenLabs HTTP ' + response.status +
      (denied ? '. Check key validity and ' + permission + ' access.' : '. Check account usage before retrying.'))
  }
  return response
}

export async function balance() {
  const response = await request(await apiKey(), 'user/subscription')
  const {
    character_count: used, character_limit: limit, next_character_count_reset_unix: reset,
  } = await response.json()
  if (![used, limit].every(Number.isFinite)) throw new Error('Could not determine included credits.')
  console.log('Included credits remaining:', Math.max(0, limit - used), '| used:', used, '| limit:', limit)
  if (Number.isFinite(reset)) console.log('Next credit reset:', new Date(reset * 1000).toISOString())
}

export async function generate(key, payload, format) {
  const response = await request(key, 'sound-generation?output_format=' + format, payload)
  return mp3(response)
}

export async function findVoice(key, name) {
  const result = await request(key, 'voices?page_size=100&search=' + encodeURIComponent(name), undefined, 'v2')
  const { voices, has_more } = await result.json()
  const matches = voices.filter(v => v.name.trim() === name)
  if (has_more || matches.length !== 1 || !matches[0].voice_id)
    throw new Error('Expected one exact match for ' + name + '. No audio requested.')
  return matches[0].voice_id
}

export async function speak(key, voiceId, payload, format) {
  const path = 'text-to-speech/' + encodeURIComponent(voiceId) + '?output_format=' + format
  return mp3(await request(key, path, payload))
}

async function mp3(response) {
  const data = Buffer.from(await response.arrayBuffer())
  const cost = response.headers.get('character-cost')
  if (!/^audio\/(mpeg|mp3)/i.test(response.headers.get('content-type')) || data.length < 512 ||
      !(data.toString('ascii', 0, 3) === 'ID3' || (data[0] === 255 && (data[1] & 224) === 224)))
    throw new Error('Expected an MP3. Verify usage before retrying.')
  return { data, credits: cost && Number.isFinite(+cost) ? +cost : null }
}
