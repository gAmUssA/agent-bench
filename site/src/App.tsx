import { useEffect, useState } from 'react'
import { Footer, Header } from './Chrome'
import { Home } from './Home'
import { ResultPage } from './ResultPage'
import { Link } from './Link'
import { bySlug } from './lib/content'
import { BASE, routeFor } from './lib/routes'

const LOCAL_PAGES = new Set(['local-engines-suite', 'omlx-0-8-7', 'mistral-5', 'pi-vs-opencode', 'agentic-hard', 'omlx-0-8-9', 'inkling-opencode', 'opencode-matrix', 'opencode-teams'])
const HOSTED_PAGES = new Set(['hosted-models-radius', 'opencode-go'])

export function App() {
  const [path, setPath] = useState(location.pathname)
  useEffect(() => {
    const on = () => setPath(location.pathname)
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, [])
  const route = routeFor(path, (s) => bySlug.has(s))
  const page = route.kind === 'page' ? bySlug.get(route.slug) : undefined

  useEffect(() => {
    document.title = page ? `${page.title} · agent-bench` : 'agent-bench'
  }, [page])

  const section = route.kind === 'home' ? 'home' : page && LOCAL_PAGES.has(page.slug) ? 'local' : page && HOSTED_PAGES.has(page.slug) ? 'hosted' : page?.archive ? 'archive' : null

  return (
    <>
      <Header section={section} />
      <main>
        {route.kind === 'home' && <Home />}
        {page && <ResultPage page={page} />}
        {route.kind === 'missing' && (
          <div className="wrap page">
            <h1>Page not found</h1>
            <p>
              Nothing lives at this address. <Link href={BASE}>Back to the results</Link>.
            </p>
          </div>
        )}
      </main>
      <Footer />
    </>
  )
}
