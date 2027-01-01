import type { ComponentType } from 'react'
import { ReleaseCharts } from './ReleaseCharts'
import { TeamResults } from './TeamResults'
import { Link } from './Link'
import { Prose } from './Markdown'
import { HostedCharts, LocalCharts } from './Charts'
import { BASE, hrefFor } from './lib/routes'
import type { Page } from './lib/content'

const CHARTS: Record<string, ComponentType | undefined> = {
  'opencode-teams': TeamResults,
  'omlx-0-8-10-dev1': ReleaseCharts,
  'local-engines-suite': LocalCharts,
  'hosted-models-radius': HostedCharts,
}

export function ResultPage({ page }: { page: Page }) {
  const Charts = CHARTS[page.slug]
  const cut = Charts ? page.body.indexOf('\n## About this test') : -1
  const head = cut > 0 ? page.body.slice(0, cut) : ''
  const tail = cut > 0 ? page.body.slice(cut) : page.body
  const charts = !Charts || cut <= 0 ? null : Charts === ReleaseCharts || Charts === TeamResults ? <Charts /> : (
    <section className="chart-block">
      <h2>Charts</h2>
      <p className="sub">Drawn from the same runs as the tables further down, which keep every number.</p>
      <Charts />
    </section>
  )
  return (
    <article className="wrap page">
      {page.archive && (
        <aside className="archive-ribbon">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M3 4h18v4H3zM5 8h14v12H5zM9 12h6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <div>
            <strong>Archive.</strong> This page records an earlier machine or setup and is no longer updated. The current results are on the{' '}
            <Link href={hrefFor('local-engines-suite')}>local</Link> and <Link href={hrefFor('hosted-models-radius')}>hosted</Link> pages.
          </div>
        </aside>
      )}
      {head && <Prose>{head}</Prose>}
      {charts}
      <Prose>{tail}</Prose>
      <p className="back">
        <Link href={BASE}>Back to all results</Link>
      </p>
    </article>
  )
}
