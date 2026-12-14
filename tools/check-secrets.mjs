// Scan the staged bytes so a partial commit cannot hide a secret behind a local edit.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { parseEnv } from 'node:util'

const git = (...args) => execFileSync('git',args,{ maxBuffer:128 * 1024 * 1024 })
const files = git('diff','--cached','--name-only','--no-renames','--diff-filter=ACMRT','-z')
  .toString().split('\0').filter(Boolean)
const sensitive = /(^|\/)(\.env($|\.)|\.npmrc$|\.netrc$|\.?secrets?($|[./])|\.?credentials?($|[./])|.*\.(key|pem|p12|pfx|jks|keystore)$)/i
const patterns = [
  /\b(sk[-_][\w-]{25,}|gh[pousr]_\w{30,}|github_pat_\w{35,}|(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{35})/,
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /(?:api[_-]?key|token|password|secret|xi-api-key|_authToken|authorization|relay_pass)["']?\s*[:=]\s*["']?(?:bearer +)?[\w+/=-]{15,}/i,
  /https?:\/\/[^\s:@/]{1,60}:[^\s@/]{5,100}@/i,
]
const local = new Set()
for (const file of readdirSync('.', {withFileTypes:true})) {
  if (!file.isFile() || !/^\.env($|\.)/.test(file.name) || file.name === '.env.example') continue
  for (const [name,value] of Object.entries(parseEnv(readFileSync(file.name,'utf8'))))
    if (/key|token|secret|pass/i.test(name) && value.length >= 8) local.add(value)
}
for (const key of ['ELEVENLABS_API_KEY','TRIPO_API_KEY','TURN_KEY_API_TOKEN','COOP_RELAY_PASS'])
  if (process.env[key]?.length >= 8) local.add(process.env[key])

for (const path of files) {
  const data = git('show',':'+path)
  const text = data.toString('latin1')
  if ((sensitive.test(path) && path !== '.env.example') ||
      [...local].some(value => data.includes(value)) || patterns.some(pattern => pattern.test(text))) {
    console.error('Review possible credential in staged file', path)
    process.exitCode = 1
  }
}
if (!process.exitCode) console.log('Credential check passed for %d staged files.',files.length)
