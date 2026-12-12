import { describe, expect, it } from 'vitest'
import { ARCHIVE, CURRENT, EARLIER, HOSTED, LOCAL, TASKS } from './data'
import { pages } from './content'

describe('home page data', () => {
  it('has a time for every task or marks the run as not built', () => {
    for (const b of [...LOCAL, ...HOSTED]) for (const t of TASKS) expect(b.seconds).toHaveProperty(t.id)
  })
  it('only links to result pages that exist, and archive links match the archive flag', () => {
    const slugs = new Map(pages.map((p) => [p.slug, p]))
    for (const l of [...CURRENT, ...EARLIER, ...ARCHIVE]) expect(slugs.has(l.slug), l.slug).toBe(true)
    for (const l of ARCHIVE) expect(slugs.get(l.slug)!.archive, l.slug).toBe(true)
    for (const l of [...CURRENT, ...EARLIER]) expect(slugs.get(l.slug)!.archive, l.slug).toBe(false)
  })
})
