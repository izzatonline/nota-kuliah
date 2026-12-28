import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'

/** The top bar and footer shared by the catalogue pages. */
export function PageShell({ children, narrow = true }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="min-h-dvh overflow-y-auto bg-background">
      <SiteHeader />
      <main className={narrow ? 'mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10' : 'mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10'}>{children}</main>
      <SiteFooter />
    </div>
  )
}
