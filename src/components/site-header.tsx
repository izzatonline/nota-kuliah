import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BookMarked, HandHeart, Home, Languages, LayoutList, Library, MapPin, Menu, Star, Users, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BrandLink } from '@/components/brand'
import { LanguageSwitch } from '@/components/language-switch'
import { SearchButton } from '@/components/header-actions'
import { useSearch } from '@/components/search-palette'
import { SavedLink } from '@/components/saved-link'
import { ThemeToggle } from '@/components/theme'
import { TextSizePicker, TextSizeToggle } from '@/components/text-size'
import { useT, type Key } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** The series list is a section of the landing page, so it is reached with a hash. */
export const SERIES_HASH = '/#series'

/** Every place a visitor can go from the top bar: the series list and the six collections. */
export const NAV: { to: string; k: Key; Icon: LucideIcon }[] = [
  { to: SERIES_HASH, k: 'nav.episodes', Icon: LayoutList },
  { to: '/doa', k: 'nav.doa', Icon: HandHeart },
  { to: '/tokoh', k: 'nav.tokoh', Icon: Users },
  { to: '/kitab', k: 'nav.kitab', Icon: Library },
  { to: '/ayat', k: 'nav.ayat', Icon: BookMarked },
  { to: '/istilah', k: 'nav.istilah', Icon: Languages },
  { to: '/tempat', k: 'nav.tempat', Icon: MapPin },
]

/** The one top bar of the landing page and the catalogue pages. On a wide screen the links sit in the bar; below that they
    are in a menu, so a phone can reach every page without going through the landing page. "Wide" is measured in text
    sizes (a container query in rem), so with larger text the bar turns to the menu sooner instead of overflowing. */
export function SiteHeader() {
  const { t } = useT()
  const { open } = useSearch()
  const [menu, setMenu] = useState(false)
  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur @container">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-1 px-4 sm:gap-2 sm:px-6">
        <BrandLink className="shrink-0" />
        <div className="flex-1" />
        <nav aria-label={t('nav.label')} className="hidden items-center @5xl:flex">
          {NAV.map(({ to, k }) =>
            to === SERIES_HASH ? (
              <Button key={to} asChild variant="ghost" size="sm"><Link to={to}>{t(k)}</Link></Button>
            ) : (
              <Button key={to} asChild variant="ghost" size="sm" className="aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground">
                <NavLink to={to}>{t(k)}</NavLink>
              </Button>
            ),
          )}
        </nav>
        <SearchButton onClick={open} label={t('search.button')} />
        <SavedLink className="max-sm:hidden" />
        <LanguageSwitch />
        <TextSizeToggle className="max-sm:hidden" />
        <ThemeToggle />
        <Sheet open={menu} onOpenChange={setMenu}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="size-9 @5xl:hidden" aria-label={t('nav.menu')}>
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 max-w-[85vw] p-0">
            <SheetTitle className="border-b px-5 py-4 text-base">{t('nav.menu')}</SheetTitle>
            <nav aria-label={t('nav.label')} className="flex flex-col gap-1 p-3">
              {[{ to: '/', k: 'sidebar.home' as Key, Icon: Home }, ...NAV, { to: '/simpanan', k: 'nav.saved' as Key, Icon: Star }].map(({ to, k, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  onClick={() => setMenu(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
                      isActive && to !== SERIES_HASH && 'bg-accent text-accent-foreground',
                    )
                  }
                >
                  <Icon className="size-[18px] shrink-0 text-muted-foreground" aria-hidden /> {t(k)}
                </NavLink>
              ))}
            </nav>
            <div className="space-y-2 border-t px-5 py-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{t('text.label')}</p>
              <TextSizePicker />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
