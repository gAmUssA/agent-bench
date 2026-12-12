// After `vite build`: copy the SPA shell to every route so GitHub Pages answers each one with a 200,
// set each route's <title>, and copy the static files the result pages link to.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const dist = join(here, '..', 'dist')
const shell = readFileSync(join(dist, 'index.html'), 'utf8')

function titleOf(file) {
  const t = readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '')
  const m = /^#\s+(.+)$/m.exec(t)
  return m ? m[1].trim() : null
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
function write(path, title) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, shell.replace('<title>agent-bench</title>', `<title>${esc(title)}</title>`))
}

const results = join(root, 'bench-results')
let count = 0
for (const f of readdirSync(results).filter((n) => n.endsWith('.md'))) {
  const slug = f.replace(/\.md$/, '')
  const title = titleOf(join(results, f)) ?? slug
  const out = slug === 'README' ? join(dist, 'bench-results', 'index.html') : join(dist, 'bench-results', slug, 'index.html')
  write(out, `${title} · agent-bench`)
  count++
}
writeFileSync(join(dist, '404.html'), shell)

for (const [from, to] of [['bench-results/images', 'bench-results/images'], ['assets/flappy', 'assets/flappy'], ['assets/weather', 'assets/weather'], ['demos', 'demos']]) {
  if (existsSync(join(root, from))) cpSync(join(root, from), join(dist, to), { recursive: true })
}
console.log(`prerendered ${count} result routes`)
