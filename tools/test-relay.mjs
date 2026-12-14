import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { readFileSync } from 'node:fs'
import ice from '../api/ice.js'

// Optional loopback-only test, with a real TURN server and a stand-in for
// the account that issues temporary credentials. Never uses production keys.
export async function testRelay() {
  const pass = randomBytes(18).toString('hex')
  const credential = randomBytes(18).toString('hex')
  const index = readFileSync('dist/index.html','utf8').replace(/(id="relay-pass"[^>]+) hidden/, '$1')
  const worker = new Worker(`
    const { workerData } = require('node:worker_threads')
    const Turn = require('./.test/turn/node_modules/node-turn')
    const server = new Turn({
      authMech:'long-term', credentials:{ player:workerData },
      listeningPort:43478, listeningIps:['127.0.0.1'], relayIps:['127.0.0.1'],
    })
    server.start()
  `, { eval:true, workerData:credential })
  worker.unref()
  Object.assign(process.env, {
    TURN_KEY_ID:'test', TURN_KEY_API_TOKEN:'test-token', COOP_RELAY_PASS:pass,
  })
  const original = globalThis.fetch
  let grants = 0
  globalThis.fetch = async (url, options) => {
    if (url !== 'https://rtc.live.cloudflare.com/v1/turn/keys/test/credentials/generate-ice-servers')
      return original(url, options)
    assert.equal(options.headers.Authorization, 'Bearer test-token')
    assert.equal(options.method, 'POST')
    assert.equal(JSON.parse(options.body).ttl, 7200)
    grants++
    return Response.json({ iceServers:[{ urls:'turn:127.0.0.1:43478', username:'player', credential }] })
  }
  return {
    pass, index, ice,
    async check(url) {
      for (const [method, status] of [['GET',405],['POST',403]]) {
        const res = await fetch(url + 'api/ice',{ method,headers:{Authorization:'Bearer wrong'} })
        assert.equal(res.status,status)
        assert.match(res.headers.get('cache-control'),/no-store/)
      }
      assert.equal(grants,0)
    },
    async close() {
      globalThis.fetch = original
      await worker.terminate()
      console.log('Temporary relay credentials issued:', grants)
    },
  }
}
