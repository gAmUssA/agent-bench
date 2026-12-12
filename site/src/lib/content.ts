// The result pages stay markdown in ../bench-results (suite-report.py and radius-report.py write them);
// the site renders them as they are.
const raw = import.meta.glob('../../../bench-results/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export type Page = { slug: string; title: string; archive: boolean; body: string }

export function parsePage(path: string, text: string): Page {
  const slug = path.split('/').pop()!.replace(/\.md$/, '')
  let body = text
  let archive = false
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text)
  if (fm) {
    archive = /^archive:\s*true\s*$/m.test(fm[1])
    body = text.slice(fm[0].length)
  }
  const h1 = /^#\s+(.+)$/m.exec(body)
  return { slug, title: h1 ? h1[1].trim() : slug, archive, body }
}

export const pages: Page[] = Object.entries(raw).map(([p, t]) => parsePage(p, t))
export const bySlug = new Map(pages.map((p) => [p.slug, p]))
