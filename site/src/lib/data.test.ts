import { describe, expect, it } from 'vitest'
import { ARCHIVE, CURRENT, EARLIER } from './data'
import { pages } from './content'

describe('home page data', () => {
  it('only links to result pages that exist, and archive links match the archive flag', () => {
    const slugs = new Map(pages.map((p) => [p.slug, p]))
    for (const l of [...CURRENT, ...EARLIER, ...ARCHIVE]) expect(slugs.has(l.slug), l.slug).toBe(true)
    for (const l of ARCHIVE) expect(slugs.get(l.slug)!.archive, l.slug).toBe(true)
    for (const l of [...CURRENT, ...EARLIER]) expect(slugs.get(l.slug)!.archive, l.slug).toBe(false)
  })
})
