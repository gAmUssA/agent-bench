import { describe, expect, it } from 'vitest'
import { parsePage } from './content'

describe('parsePage', () => {
  it('reads the archive flag from front matter and drops it from the body', () => {
    const p = parsePage('x/m1-max-64gb.md', '---\narchive: true\n---\n# Bench record\n\ntext')
    expect(p).toMatchObject({ slug: 'm1-max-64gb', title: 'Bench record', archive: true })
    expect(p.body.startsWith('# Bench record')).toBe(true)
  })
  it('treats a page without front matter as current', () => {
    const p = parsePage('x/local-engines-suite.md', '# Local coding agents\n\nbody')
    expect(p).toMatchObject({ slug: 'local-engines-suite', title: 'Local coding agents', archive: false })
  })
})
