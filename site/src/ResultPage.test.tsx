import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ResultPage } from './ResultPage'
import { bySlug } from './lib/content'
import { BASE } from './lib/routes'

it('publishes the Mistral screenshots and playable demos at the site base', () => {
  const page = bySlug.get('mistral-5')
  if (!page) throw new Error('Missing Mistral report')
  const markup = renderToStaticMarkup(<ResultPage page={page} />)
  const assets = new Set(
    Array.from(markup.matchAll(/(?:src|href)="([^"]+)"/g), ([, url]) => url)
      .filter(url => url.includes('/images/') || url.includes('/demos/')),
  )
  for (const demo of ['flappy', 'horse', 'benford']) {
    expect(assets).toContain(BASE + `demos/${demo}/mistral-5-nano/`)
  }
  for (const image of ['weather.png', 'flight-bot.webp', 'horse.webp', 'benford.webp', 'benford-rust.webp']) {
    expect(assets).toContain(BASE + `bench-results/images/mistral-5/${image}`)
  }
  for (const url of assets) {
    expect(url.startsWith(BASE), url).toBe(true)
    const file = resolve('..', url.slice(BASE.length), url.endsWith('/') ? 'index.html' : '')
    expect(statSync(file).isFile(), file).toBe(true)
  }
})

it('links the harness report, screenshots and data under the site base', () => {
  const page = bySlug.get('pi-vs-opencode')
  if (!page) throw new Error('Missing harness comparison')
  const markup = renderToStaticMarkup(<ResultPage page={page} />)
  const report = 'reports/pi-vs-opencode/'
  for (const file of ['', 'trials.csv', 'verified.csv']) {
    expect(markup).toContain(`href="${BASE}${report}${file}"`)
    expect(statSync(resolve('public', report, file || 'index.html')).isFile()).toBe(true)
  }
  for (const name of ['rex', 'report', 'shop']) {
    const file = `bench-results/images/pi-vs-opencode/${name}.png`
    expect(markup).toContain(`src="${BASE}${file}"`)
    expect(markup).toContain(`href="${BASE}${file}"`)
    expect(statSync(resolve('..', file)).isFile()).toBe(true)
  }
})

it('links the Go report and public measurements from the hosted results', () => {
  const page = bySlug.get('opencode-go')
  const hosted = bySlug.get('hosted-models-radius')
  if (!page || !hosted) throw new Error('Missing hosted report')
  const markup = renderToStaticMarkup(<ResultPage page={page} />)
  expect(renderToStaticMarkup(<ResultPage page={hosted} />)).toContain(`href="${BASE}bench-results/opencode-go"`)
  for (const file of ['index.html', 'trials.csv', 'verified.csv']) {
    const path = 'reports/opencode-go/' + file
    expect(markup).toContain(`href="${BASE}${path}"`)
    expect(statSync(resolve('public', path)).isFile()).toBe(true)
  }
  const image = 'bench-results/images/opencode-go/report.png'
  expect(markup).toContain(`src="${BASE}${image}"`)
  expect(statSync(resolve('..', image)).isFile()).toBe(true)
})

it('links the December trial downloads and Settings Lab reference captures', () => {
  for (const [slug, files] of Object.entries({
    'omlx-0-8-9': ['inkling.csv', 'qwen4.csv', 'qwen4-timings.csv'],
    'agentic-hard': ['trials.csv'],
    'opencode-matrix': ['trials.csv'],
  })) {
    const page = bySlug.get(slug)
    if (!page) throw new Error('Missing report ' + slug)
    const markup = renderToStaticMarkup(<ResultPage page={page} />)
    for (const file of files) {
      const path = `reports/${slug}/${file}`
      expect(markup).toContain(`href="${BASE}${path}"`)
      expect(statSync(resolve('public', path)).isFile()).toBe(true)
    }
    if (slug === 'agentic-hard') {
      expect(markup).toContain('No model submissions have been scored yet.')
      for (const name of ['compact', 'dark', 'sound', 'gate']) {
        const path = `bench-results/images/settings-lab/${name}.png`
        expect(markup).toContain(`href="${BASE}${path}"`)
        expect(statSync(resolve('..', path)).isFile()).toBe(true)
      }
    }
  }
})

it('offers an optional local Inkling profile with the measured medium setting', () => {
  const page = bySlug.get('inkling-opencode')
  if (!page) throw new Error('Missing Inkling and OpenCode results')
  const markup = renderToStaticMarkup(<ResultPage page={page} />)
  const folder = 'reports/inkling-opencode/'
  for (const name of ['trials.csv', 'inkling.json']) {
    expect(markup).toContain(`href="${BASE}${folder}${name}"`)
  }
  const profile = JSON.parse(readFileSync(resolve('public', folder, 'inkling.json'), 'utf8'))
  expect(profile.model).toBe('omlx/Inkling-2-Mini-oQ4e-mtp')
  expect(profile.small_model).toBe(profile.model)
  expect(Object.keys(profile.provider)).toEqual(['omlx'])
  expect(profile.provider.omlx.options).toEqual({ baseURL: 'http://127.0.0.1:18000/v1' })
  expect(profile.provider.omlx.models['Inkling-2-Mini-oQ4e-mtp']).toEqual({
    limit: { context: 262144, output: 16384 },
    tool_call: true,
    options: { reasoning_effort: 'medium' },
  })
})
