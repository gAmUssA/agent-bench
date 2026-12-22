import { statSync } from 'node:fs'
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
