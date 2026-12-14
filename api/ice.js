import { timingSafeEqual } from 'node:crypto'

// Optional Vercel function for private games. Only a short-lived TURN
// credential leaves the server. The room code alone cannot request one.
export default async function ice(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  const fail = status => res.writeHead(status).end()
  const { TURN_KEY_ID, TURN_KEY_API_TOKEN, COOP_RELAY_PASS } = process.env
  if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN || !/^[A-Za-z0-9_-]{16,128}$/.test(COOP_RELAY_PASS || ''))
    return fail(404)
  if (req.method !== 'POST') return fail(405)
  const expected = Buffer.from('Bearer ' + COOP_RELAY_PASS)
  const token = Buffer.from(req.headers.authorization || '')
  if (token.length !== expected.length || !timingSafeEqual(token,expected)) return fail(403)
  try {
    const url = 'https://rtc.live.cloudflare.com/v1/turn/keys/' +
      encodeURIComponent(TURN_KEY_ID) + '/credentials/generate-ice-servers'
    const response = await fetch(url, {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(4500),
      headers:{ Authorization:'Bearer ' + TURN_KEY_API_TOKEN, 'Content-Type':'application/json' },
      body:JSON.stringify({ ttl:7200 }),
    })
    if (!response.ok) return fail(502)
    const { iceServers } = await response.json()
    if (!Array.isArray(iceServers) || !iceServers.length) return fail(502)
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({ iceServers }))
  } catch {
    fail(502)
  }
}
