import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Home } from './Home'
import { BASE } from './lib/routes'

it('leads with the local coding pick, the accuracy tie and both comparisons', () => {
  const intro = renderToStaticMarkup(<Home />).split('</section>')[0]
  expect(intro).toContain('TLDR · Local coding quality')
  expect(intro).toContain(`href="${BASE}bench-results/pi-vs-opencode">Inkling 2 Mini with pi</a> on oMLX`)
  expect(intro).toContain('84 hidden checks across 14 Python coding trials')
  expect(intro).toContain(`href="${BASE}bench-results/mistral-5">Mistral 5 Nano</a> matched that score`)
  expect(intro).toContain('1m 57s sooner at the median')
})
