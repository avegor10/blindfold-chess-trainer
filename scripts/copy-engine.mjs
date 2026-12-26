// Copies the single-threaded Stockfish build (GPL-3.0) into public/engine under stable names.
// The loader derives the .wasm URL from its own file name, so both must share one.
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = join(root, 'node_modules', 'stockfish')
const out = join(root, 'public', 'engine')

function fail(message) {
  console.error(`copy-engine: ${message}`)
  process.exit(1)
}

if (!existsSync(pkg)) fail('the "stockfish" package is missing; run npm install')

// Newer releases ship the builds in bin/, older ones in src/.
const dir = ['bin', 'src'].map((name) => join(pkg, name)).find((path) => existsSync(path))
if (!dir) fail('no bin/ or src/ directory in the stockfish package')
const files = readdirSync(dir)

// Preference order: lite single-threaded, then full single-threaded.
// Multi-threaded builds need COOP/COEP headers, which GitHub Pages cannot send.
const singles = files.filter(
  (name) => /single/i.test(name) && name.endsWith('.js') && !/asm/i.test(name),
)
const usable = (name) => files.includes(name.replace(/\.js$/, '.wasm'))
const js =
  singles.find((name) => /lite/i.test(name) && usable(name)) ?? singles.find(usable)
if (!js) fail(`no single-threaded js+wasm pair in ${dir}: ${files.join(', ')}`)

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const copy = (from, name) => {
  const to = join(out, name)
  copyFileSync(from, to)
  const size = (statSync(to).size / 1024 / 1024).toFixed(2)
  console.log(`copy-engine: ${relative(root, from)} -> ${relative(root, to)} (${size} MB)`)
}

copy(join(dir, js), 'stockfish.js')
copy(join(dir, js.replace(/\.js$/, '.wasm')), 'stockfish.wasm')

const license = readdirSync(pkg).find((name) => /^(copying|licen[cs]e)/i.test(name))
if (license) copy(join(pkg, license), 'COPYING.txt')
else fail('no license file in the stockfish package; the GPL requires shipping it')
