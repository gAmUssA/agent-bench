import { describe, expect, it } from 'vitest'
import { routeFor as route, resolveRelative as resolve } from './routes'

const B = '/agent-bench/'
const routeFor = (p: string, k: (s: string) => boolean) => route(p, k, B)
const resolveRelative = (h: string, k: (s: string) => boolean) => resolve(h, k, B)

const known = (s: string) => ['local-engines-suite', 'weather-app-contest', 'README'].includes(s)

describe('routeFor', () => {
  it('maps the base to home and a page path to its slug', () => {
    expect(routeFor('/agent-bench/', known)).toEqual({ kind: 'home' })
    expect(routeFor('/agent-bench/bench-results/local-engines-suite', known)).toEqual({ kind: 'page', slug: 'local-engines-suite' })
    expect(routeFor('/agent-bench/bench-results/local-engines-suite/', known)).toEqual({ kind: 'page', slug: 'local-engines-suite' })
  })
  it('sends the method folder to the README and reports unknown paths', () => {
    expect(routeFor('/agent-bench/bench-results/', known)).toEqual({ kind: 'page', slug: 'README' })
    expect(routeFor('/agent-bench/bench-results/nope', known)).toEqual({ kind: 'missing' })
  })
})

describe('resolveRelative', () => {
  it('turns a sibling page link into an internal route', () => {
    expect(resolveRelative('weather-app-contest', known)).toEqual({ href: '/agent-bench/bench-results/weather-app-contest', internal: true })
  })
  it('turns ../ into the home page', () => {
    expect(resolveRelative('../', known)).toEqual({ href: '/agent-bench/', internal: true })
  })
  it('keeps demos and assets as plain links under the site base', () => {
    expect(resolveRelative('../demos/flappy/mtplx/', known)).toEqual({ href: '/agent-bench/demos/flappy/mtplx/', internal: false })
    expect(resolveRelative('../assets/flappy/mtplx.png', known)).toEqual({ href: '/agent-bench/assets/flappy/mtplx.png', internal: false })
    expect(resolveRelative('images/suite/a.webp', known)).toEqual({ href: '/agent-bench/bench-results/images/suite/a.webp', internal: false })
  })
  it('leaves absolute urls alone', () => {
    expect(resolveRelative('https://example.com/x', known)).toEqual({ href: 'https://example.com/x', internal: false })
  })
})
