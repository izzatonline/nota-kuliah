import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { cn } from '@/lib/utils'

/** The top bar and footer shared by the catalogue pages. The document is what scrolls: a wrapper that scrolls (or only
    could, with `overflow-y-auto`) would be what the sticky bars hold on to, and they would leave with the page. */
export function PageShell({ children, narrow = true }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="min-h-dvh overflow-x-clip bg-background">
      <SiteHeader />
      <main id="main" tabIndex={-1} className={cn('mx-auto w-full px-4 py-8 outline-none sm:px-6 sm:py-10', narrow ? 'max-w-3xl' : 'max-w-6xl')}>{children}</main>
      <SiteFooter />
    </div>
  )
}
