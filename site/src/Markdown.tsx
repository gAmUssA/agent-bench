import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import { Link } from './Link'
import { resolveRelative } from './lib/routes'
import { bySlug } from './lib/content'

const known = (s: string) => bySlug.has(s)

export function Prose({ children }: { children: string }) {
  return (
    <div className="prose-bench">
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          a: ({ href = '', children: c }) => {
            const r = resolveRelative(href, known)
            const external = /^https?:/i.test(r.href)
            return (
              <Link href={r.href} internal={r.internal} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}>
                {c}
              </Link>
            )
          },
          img: ({ src = '', alt, style }) => <img src={resolveRelative(src, known).href} alt={alt ?? ''} style={style} loading="lazy" />,
          table: ({ children: c }) => (
            <div className="table-scroll">
              <table>{c}</table>
            </div>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  )
}
