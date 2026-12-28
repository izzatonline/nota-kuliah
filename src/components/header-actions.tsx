import { ExternalLink, MoreHorizontal, Moon, Search, Star, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { SavedLink } from '@/components/saved-link'
import { LanguageSwitch } from '@/components/language-switch'
import { ThemeToggle, useTheme } from '@/components/theme'
import { TextSizePicker, TextSizeToggle } from '@/components/text-size'
import { shortcutLabel, useSearch } from '@/components/search-palette'
import { useT, type Lang } from '@/lib/i18n'
import { useShortScreen } from '@/hooks/use-short-screen'

/** Header buttons. Where the bar is narrow they collapse into one menu so the episode title keeps the room. The bar's
    width is measured in text sizes (container queries in rem on the header), so larger text collapses them sooner. */
export function HeaderActions({ watchUrl }: { watchUrl: string }) {
  const { t, lang, setLang } = useT()
  const { theme, toggle } = useTheme()
  const { open } = useSearch()
  const short = useShortScreen() // held sideways the top bar is crowded, so the same menu as on a small phone
  return (
    <>
      <SearchButton onClick={open} label={t('search.button')} />
      {!short && <div className="hidden items-center gap-2 @2xl:flex">
        <SavedLink />
        <LanguageSwitch />
        <Button asChild variant="outline" size="sm" className="size-8 shrink-0 p-0 @5xl:w-auto @5xl:px-3">
          <a href={watchUrl} target="_blank" rel="noreferrer" aria-label={t('header.watch')}>
            <ExternalLink />
            <span className="hidden @5xl:inline">{t('header.watch')}</span>
          </a>
        </Button>
        <TextSizeToggle />
        <ThemeToggle />
      </div>}

      <div className={short ? undefined : '@2xl:hidden'}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-9" aria-label={t('header.more')}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">{t('header.language')}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={lang} onValueChange={(v) => setLang(v as Lang)}>
              <DropdownMenuRadioItem value="ms">Bahasa Melayu</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">{t('text.label')}</DropdownMenuLabel>
            <div className="px-2 pb-1"><TextSizePicker /></div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={toggle}>
              {theme === 'dark' ? <Sun className="mr-2 size-4" /> : <Moon className="mr-2 size-4" />}
              {theme === 'dark' ? t('header.themeLight') : t('header.themeDark')}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/simpanan"><Star className="mr-2 size-4" /> {t('nav.saved')}</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={watchUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 size-4" /> {t('header.watch')}
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}

/** Opens the search palette. The shortcut hint only shows where there is room for it. */
export function SearchButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick} aria-label={label} className="shrink-0 gap-2 text-muted-foreground max-sm:size-8 max-sm:p-0">
      <Search />
      <span className="hidden lg:inline">{label}</span>
      <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-mono text-xs lg:inline">{shortcutLabel()}</kbd>
    </Button>
  )
}
