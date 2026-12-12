import type { AnchorHTMLAttributes, MouseEvent } from 'react'

export function navigate(href: string) {
  history.pushState(null, '', href)
  window.dispatchEvent(new PopStateEvent('popstate'))
  if (href.includes('#')) {
    const id = href.split('#')[1]
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
  } else window.scrollTo(0, 0)
}

export function Link({ href, internal = true, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; internal?: boolean }) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (!internal || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(href)
  }
  return <a href={href} onClick={click} {...rest} />
}
