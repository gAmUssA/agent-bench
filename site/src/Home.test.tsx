import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Home } from './Home'
import { BASE } from './lib/routes'

it('separates the latest coding results from the earlier accuracy tie', () => {
  const home = renderToStaticMarkup(<Home />)
  const intro = home.split('</section>')[0]
  expect(intro).toContain('TLDR · Local coding quality')
  expect(intro).toContain(`href="${BASE}bench-results/omlx-0-8-9">Inkling 2 Mini with DSpark</a> on oMLX 0.8.9`)
  expect(intro).toContain('84 hidden checks across 14 Python coding trials')
  expect(intro).toContain(`href="${BASE}bench-results/inkling-opencode">OpenCode on Kafka Consumer</a>`)
  expect(intro).toContain('3/3 attempts there after 0/3 at the default')
  expect(home).toContain(`href="${BASE}bench-results/agentic-hard"`)
  expect(home).toContain('8 of 9 trials')
  expect(home).toContain('71/72 hidden checks')
  expect(home).toContain(`href="${BASE}bench-results/pi-vs-opencode">harness comparison`)
  expect(home).toContain(`href="${BASE}bench-results/mistral-5">Mistral 5 Nano</a> matched that score`)
  expect(home).toContain('1m 57s sooner at the median')
})
