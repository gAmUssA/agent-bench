export const BASE = import.meta.env.BASE_URL // '/agent-bench/'

export type Route = { kind: 'home' } | { kind: 'page'; slug: string } | { kind: 'missing' }

export function routeFor(pathname: string, known: (slug: string) => boolean, base = BASE): Route {
  let p = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\//, '')
  p = p.replace(/\/+$/, '')
  if (p === '' || p === 'index.html') return { kind: 'home' }
  if (p === 'bench-results') return { kind: 'page', slug: 'README' }
  const m = /^bench-results\/([^/]+)$/.exec(p)
  if (m && known(m[1])) return { kind: 'page', slug: m[1] }
  return { kind: 'missing' }
}

export function hrefFor(slug: string | null, base = BASE): string {
  return slug === null ? base : slug === 'README' ? `${base}bench-results/` : `${base}bench-results/${slug}`
}

// A relative link in a result page was written for the page's own folder, bench-results/.
export function resolveRelative(href: string, known: (slug: string) => boolean, base = BASE): { href: string; internal: boolean } {
  if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return { href, internal: false }
  const u = new URL(href, `https://x.invalid${base}bench-results/`)
  const rel = u.pathname.startsWith(base) ? u.pathname.slice(base.length) : u.pathname.replace(/^\//, '')
  const clean = rel.replace(/\/+$/, '')
  if (clean === '') return { href: base + u.hash, internal: true }
  const m = /^bench-results\/([^/]+)$/.exec(clean)
  if (m && known(m[1])) return { href: hrefFor(m[1], base) + u.hash, internal: true }
  return { href: base + rel + u.hash, internal: false }
}
