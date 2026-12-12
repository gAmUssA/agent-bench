import { Link } from './Link'
import { BASE, hrefFor } from './lib/routes'

type Section = 'home' | 'local' | 'hosted' | 'archive'

const SECTION_HREF: Record<Section, string> = {
  home: BASE,
  local: hrefFor('local-engines-suite'),
  hosted: hrefFor('hosted-models-radius'),
  archive: `${BASE}#archive`,
}

export function Header({ section }: { section: Section | null }) {
  return (
    <header className="site-header">
      <div className="wrap flex items-center justify-between gap-4 py-3">
        <Link href={BASE} className="brand">
          agent<span>-</span>bench
        </Link>
        <nav className="nav-links" aria-label="Sections">
          {([['home', 'Home'], ['local', 'Local'], ['hosted', 'Hosted'], ['archive', 'Archive']] as [Section, string][]).map(([k, label]) => (
            <Link key={k} href={SECTION_HREF[k]} aria-current={(section ?? 'home') === k ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        Coding-agent benchmarks on Apple Silicon ·{' '}
        <a href="https://github.com/gAmUssA/agent-bench" target="_blank" rel="noreferrer">
          source
        </a>
      </div>
    </footer>
  )
}
