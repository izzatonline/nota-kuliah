import { useT } from '@/lib/i18n'

/** The first stop for a keyboard: jumps past the header and the sidebar to the page's content. A page marks its
    content with `id="main"`; without one the first `main` is used. Hidden until it has focus. */
export function SkipLink() {
  const { t } = useT()
  return (
    <a
      href="#main"
      onClick={(e) => {
        // moved by hand: a real hash change would reach the router and replace the address
        e.preventDefault()
        const main = document.getElementById('main') ?? document.querySelector('main')
        if (!main) return
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
        main.focus({ preventScroll: true })
        main.scrollIntoView({ block: 'start' })
      }}
      className="sr-only rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg outline-none ring-2 ring-background focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100]"
    >
      {t('skip')}
    </a>
  )
}
