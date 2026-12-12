import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { Link, navigate } from './Link'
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
        <div className="nav-scroll">
        <GlassTabs<Section>
          aria-label="Sections"
          size="md"
          value={section ?? 'home'}
          onValueChange={(v) => navigate(SECTION_HREF[v])}
          options={[
            { value: 'home', label: 'Home' },
            { value: 'local', label: 'Local' },
            { value: 'hosted', label: 'Hosted' },
            { value: 'archive', label: 'Archive' },
          ]}
        />
        </div>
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
