import { build } from 'esbuild'
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { relative, dirname, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { audioBank } from './audio-bank.mjs'
const hands = process.argv.includes('--hands')
const motel = process.argv.includes('--motel')
const pickups = process.argv.includes('--pickups')
const counter = process.argv.includes('--counter')
const threeD = process.argv.includes('--3d')
const web = threeD && process.argv.includes('--web')
const study = process.argv.includes('--study')
const loadout = process.argv.includes('--loadout')
const blood = process.argv.includes('--blood')
const v2 = process.argv.includes('--nick-v2')
const zack = process.argv.includes('--zack')
const max = process.argv.includes('--max')
const nick = max || zack || v2 || process.argv.includes('--nick')
const comparison = process.argv.includes('--nick-compare')
const infected = process.argv.includes('--infected')
// Pair each entry point with its output so an isolated study cannot overwrite the game.
const [root, out] = hands
  ? ['pulp/hands', 'Nick Hand Study.html']
  : motel
  ? ['pulp/motel', 'Motel Study.html']
  : pickups
  ? ['pulp/pickups', 'Pickup Study.html']
  : counter
  ? ['pulp/counter', 'Counter Study.html']
  : loadout
  ? ['pulp/loadout', 'Loadout Study.html']
  : blood
  ? ['pulp/spray', 'Blood Study.html']
  : comparison
  ? ['pulp/nick/compare', 'Nick Comparison.html']
  : infected
    ? ['pulp/lineup', 'Infected Study.html']
    : nick
      ? ['pulp/nick', max ? 'Max Study.html' : zack ? 'Zack Study.html' : v2 ? 'Nick-v2 Study.html' : 'Nick Study.html']
      : study
        ? ['pulp/study', 'Viewmodel Study.html']
        : threeD
          ? ['pulp', 'Last Vacancy 3D.html']
          : ['src', 'Last Vacancy.html']
const { outputFiles } = await build({
  entryPoints: [root + '/game.js'],
  define: root === 'pulp' || root === 'src' ? { __AUDIO_BANK__: JSON.stringify(await audioBank(threeD ? ['nick', 'zack'] : ['nick'])) }
    : loadout ? { __AUDIO_BANK__: JSON.stringify(Object.fromEntries(Object.entries(await audioBank([]))
      .filter(([cue]) => ['rapid','rapid-load','cast','draw','rattle'].includes(cue)))) }
    : { __NICK_V2__: JSON.stringify(v2), __ZACK__: JSON.stringify(zack), __MAX__: JSON.stringify(max) },
  bundle: true,
  write: false,
  format: 'iife',
  target: ['safari16', 'chrome110'],
  ...(web && {
    outdir: 'dist', entryNames: 'assets/[name]-[hash]', assetNames: 'assets/[name]-[hash]',
    // Serve the same build at the app root and under /zombie/ on the site.
    publicPath: './', minify: true,
    // Compress models once at build time. The file hash covers the bytes
    // actually served, and the standalone game retains the original GLBs.
    plugins: [{
      name: 'compressed-models',
      setup(builder) {
        builder.onResolve({ filter: /\.glb$/ }, args => ({
          path: resolve(args.resolveDir, args.path) + '.gz', namespace: 'models',
        }))
        builder.onLoad({ filter: /\.gz$/, namespace: 'models' }, async ({ path }) => ({
          contents: gzipSync(await readFile(path.slice(0,-3))), loader: 'file',
        }))
      },
    }],
  }),
  loader: web ? { '.webp': 'file', '.png': 'file', '.glb': 'file' }
    : { '.webp': 'dataurl', '.png': 'dataurl', '.glb': 'binary' },
})
const read = (p) => readFile(p, 'utf8')
let css = await read('src/hud.css')
const licenses = []
if (hands || motel || pickups || counter || loadout || threeD || study || nick || infected || comparison || blood) {
  if (nick) css += '\n' + (await read('pulp/study/style.css'))
  css += '\n' + (await read((motel || counter || pickups ? 'pulp/loadout' : root) + '/style.css'))
  if (threeD) {
    css += '\n' + (await read('pulp/survival/style.css')) + '\n' + (await read('pulp/coop/style.css'))
    for (const name of ['peerjs', 'eventemitter3', 'peerjs-js-binarypack', 'webrtc-adapter', 'sdp']) {
      const file = name === 'webrtc-adapter' ? 'LICENSE.md' : 'LICENSE'
      licenses.push(name + '\n' + await read('node_modules/' + name + '/' + file))
    }
  }
  const mit = await read('node_modules/three/LICENSE')
  licenses.push(mit)
  if (infected || comparison) {
    const decoder = await read('node_modules/three/examples/jsm/libs/meshopt_decoder.module.js')
    const notice = decoder.split('\n').slice(0, 2).join('\n')
    licenses.push(notice + '\n\n' + mit.slice(mit.indexOf('Permission is hereby granted')))
  }
  if (threeD)
    licenses.push('Rapier 3D\n' + (await read('node_modules/@dimforge/rapier3d-compat/LICENSE')))
}
for (const [id, weight] of [
  ['anton', 400],
  ['barlow-condensed', 800],
  ['permanent-marker', 400],
]) {
  const prefix = 'node_modules/@fontsource/' + id + '/'
  const data = await readFile(prefix + 'files/' + id + '-latin-' + weight + '-normal.woff2')
  css = css.replace('@' + id + '@', 'data:font/woff2;base64,' + data.toString('base64'))
  licenses.push(await read(prefix + 'LICENSE'))
}
let game
if (web) {
  const preload = []
  for (const file of outputFiles) {
    await mkdir(dirname(file.path), { recursive: true })
    await writeFile(file.path, file.contents)
    const url = './' + relative('dist', file.path)
    if (url.endsWith('.js')) game = '<script src="' + url + '"></script>'
    if (url.endsWith('.gz')) preload.push('<link rel="preload" as="fetch" crossorigin href="' + url + '">')
  }
  game = preload.join('\n') + '\n' + game
} else game = '<script>' + outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>'
let page = (await read(root + '/shell.html'))
  .replace('<!--STYLE-->', () => '<style>' + css + '</style>')
  .replace('<!--GAME-->', () => game)
  .replace('<!--LICENSES-->', () => '<!--\n' + licenses.join('\n') + '\n-->')
if (web && process.env.TURN_KEY_ID && process.env.TURN_KEY_API_TOKEN && process.env.COOP_RELAY_PASS) {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(process.env.COOP_RELAY_PASS))
    throw new Error('COOP_RELAY_PASS needs 16 to 128 letters, digits, underscores or dashes')
  page = page.replace(/(id="relay-pass"[^>]+) hidden/, '$1')
}
const target = web ? 'dist/index.html' : out
await writeFile(target, page)
if (web) {
  // Drop only obsolete hashed build outputs, never unrelated files.
  const current = new Set(outputFiles.map(file => file.path))
  for (const name of await readdir('dist/assets')) {
    const path = resolve('dist/assets', name)
    if (/-[A-Z0-9]{8}\.(js|glb|gz|webp|png)$/.test(name) && !current.has(path)) await unlink(path)
  }
}
const size = Buffer.byteLength(page) + (web ? outputFiles.reduce((n, file) => n + file.contents.length, 0) : 0)
console.log('Built ' + target + ' (' + (size / 1048576).toFixed(1) + ' MiB)')
