import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Bell, BellOff, BookOpen, ExternalLink, ListOrdered, History, Landmark, MapPin, Languages, Lightbulb, Library, LibraryBig, Network, RotateCcw, ScrollText, Trophy, Users, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { NotesSkeleton, PageSkeleton } from '@/components/loading'
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { HeaderActions } from '@/components/header-actions'
import { TimelineDialog } from '@/components/sirah-timeline'
import { SeriesSwitch } from '@/components/series-switch'
import { ScrollRow } from '@/components/scroll-tabs'
import { EpisodeSidebar } from '@/components/episode-list'
import { ChapterScroll, NowPlaying, SeekBar, Video } from '@/components/video-panel'
import { PlayerContext } from '@/components/player-context'
import { BooksTab, DalilTab, GlossaryTab, LessonsTab, Overview, PeopleTab, SirahTab, TopicsTab, nowTabs, type TabKey } from '@/components/notes-tabs'
import { PlacesTab } from '@/components/places-tab'
import { MindMap } from '@/components/mindmap'
import { ShareMenu } from '@/components/share-menu'
import { Clamp } from '@/components/clamp'
import { ColumnResizer, DEFAULT_WIDTH } from '@/components/column-resizer'
import { TIMELINE_SERIES } from '@/config'
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import { useMentionToasts, type Mention } from '@/components/mention-toasts'
import { episodeLabel } from '@/lib/episode-label'
import { epPath, fmt, loadIndex, loadNotes, youtubeUrl } from '@/lib/data'
import { getProgress, markVisited, saveTime } from '@/lib/progress'
import { SeriesOverview } from '@/pages/series-overview'
import { QuizCta } from '@/components/quiz/quiz-cta'
import { useT, type Key } from '@/lib/i18n'
import { useYouTube } from '@/lib/youtube'
import { useIsMobile } from '@/hooks/use-mobile'
import { useShortScreen } from '@/hooks/use-short-screen'
import type { Episode, Notes, SeriesIndex } from '@/lib/types'

type TabDef = { key: TabKey; Icon: LucideIcon; count?: (n: Notes) => number }
/** The tabs that are looked things up in, kept together under "Rujukan" so the row of tabs stays short. */
const REFERENCE: TabDef[] = [
  { key: 'kitab', Icon: Library, count: (n) => n.books.filter((b) => !b.suggested).length },
  { key: 'tokoh', Icon: Users, count: (n) => n.people.length },
  { key: 'sirah', Icon: Landmark },
  { key: 'tempat', Icon: MapPin, count: (n) => new Set((n.places ?? []).map((p) => p.place ?? p.id)).size },
  { key: 'istilah', Icon: Languages },
]
const REFERENCE_KEYS = REFERENCE.map((r) => r.key)
/** The row of tabs. `rujukan` is not a tab of its own: it stands for whichever reference tab is open. */
const TOP: { key: TabKey | 'rujukan'; Icon: LucideIcon; count?: (n: Notes) => number }[] = [
  { key: 'topik', Icon: ListOrdered, count: (n) => n.chapters.length },
  { key: 'ringkasan', Icon: BookOpen },
  { key: 'dalil', Icon: ScrollText, count: (n) => n.dalil.length },
  { key: 'pengajaran', Icon: Lightbulb, count: (n) => n.lessons.length },
  { key: 'rujukan', Icon: LibraryBig },
  { key: 'peta', Icon: Network },
  { key: 'kuiz', Icon: Trophy },
]
const ALL_TABS: TabKey[] = ['topik', 'ringkasan', 'dalil', 'pengajaran', 'peta', 'kuiz', ...REFERENCE_KEYS]

/** On a short screen the sidebar starts as the narrow rail, so the lecture gets the width. */
/** The tabs whose cards can be linked to with `?i=tab:id`. */
const ITEM_TABS: TabKey[] = ['topik', 'dalil', 'kitab', 'tokoh', 'tempat', 'pengajaran', 'istilah']

/** A panel's name as a heading that only a screen reader meets: the visible name is on the tab, and without a heading
    the page has nothing below its title to jump between. The cards' own headings come under it. */
const PanelTitle = ({ children }: { children: ReactNode }) => <h2 className="sr-only">{children}</h2>

function CollapseWhenShort() {
  const { setOpen } = useSidebar()
  const short = useShortScreen()
  const done = useRef(false) // setOpen changes whenever the sidebar does, so collapse only once, not on every change
  useEffect(() => {
    if (short && !done.current) setOpen(false)
    done.current = short
  }, [short, setOpen])
  return null
}

export function SeriesPage() {
  const { t } = useT()
  const { slug = '', epId } = useParams()
  const navigate = useNavigate()
  const [index, setIndex] = useState<SeriesIndex | null>(null)
  const [error, setError] = useState(false)
  const [timeline, setTimeline] = useState(false) // the sirah timeline, opened from the sidebar

  useEffect(() => {
    setIndex(null)
    setError(false)
    loadIndex(slug).then(setIndex).catch(() => setError(true))
  }, [slug])

  const select = useCallback((id: string) => navigate(epPath(slug, id)), [navigate, slug])

  if (error)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="space-y-4">
          <p className="text-muted-foreground">{t('notFound')}</p>
          <Button asChild><Link to="/">{t('backHome')}</Link></Button>
        </div>
      </div>
    )
  if (!index) return <PageSkeleton />

  const episode = index.episodes.find((e) => e.id === epId)
  if (!epId) return <SeriesOverview index={index} />
  if (!episode) return <Navigate to={`/${slug}`} replace />

  const epLabel = episodeLabel(t, episode.number, episode.id)

  return (
    <SidebarProvider className="h-dvh min-h-0">
      <CollapseWhenShort />
      <EpisodeSidebar index={index} activeId={episode.id} onOpenTimeline={TIMELINE_SERIES.includes(slug) ? () => setTimeline(true) : undefined} />
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur @container short:h-11 sm:px-4">
          <SidebarTrigger className="-ml-1 shrink-0" />
          <Separator orientation="vertical" className="mx-1 h-5" />
          <Breadcrumb className="min-w-0 flex-1">
            <BreadcrumbList className="flex-nowrap gap-1.5 whitespace-nowrap sm:gap-2">
              <BreadcrumbItem className="hidden xl:inline-flex"><SeriesSwitch current={index.series} /></BreadcrumbItem>
              <BreadcrumbSeparator className="hidden xl:block" />
              {new Set(index.episodes.map((e) => e.season)).size > 1 && (
                <>
                  <BreadcrumbItem className="hidden xl:inline-flex">{t('sidebar.season', { n: episode.season })}</BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden xl:block" />
                </>
              )}
              <BreadcrumbItem className="min-w-0 gap-2">
                <Badge variant="secondary" className="shrink-0 font-mono">{epLabel}</Badge>
                <Clamp text={episode.title} className="line-clamp-2 whitespace-normal text-sm font-normal leading-tight text-foreground sm:line-clamp-1 sm:text-base" />
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <HeaderActions watchUrl={youtubeUrl(episode.youtubeId)} />
        </header>

        {episode.hasNotes ? <Lecture key={episode.id} slug={slug} episode={episode} series={index.series.title} /> : <NoNotes episode={episode} />}
      </SidebarInset>
      {timeline && <TimelineDialog index={index} activeId={episode.id} onSelect={select} onClose={() => setTimeline(false)} />}
    </SidebarProvider>
  )
}

function NoNotes({ episode }: { episode: Episode }) {
  const { t } = useT()
  return (
    <div className="grid flex-1 place-items-center p-6">
      <Card className="max-w-md">
        <CardContent className="space-y-3 p-6 text-center">
          <p className="text-sm text-muted-foreground">{episode.number ? t('episode', { n: episode.number }) : episodeLabel(t, null, episode.id)}</p>
          <p className="text-lg font-semibold leading-snug">{episode.title}</p>
          <p className="text-sm text-muted-foreground">{t('noNotes.title')}</p>
          <Button asChild>
            <a href={youtubeUrl(episode.youtubeId)} target="_blank" rel="noreferrer">
              <ExternalLink /> {t('header.watch')}
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

function Lecture({ slug, episode, series }: { slug: string; episode: Episode; series: string }) {
  const { t, lang } = useT()
  const epLabel = episodeLabel(t, episode.number, episode.id)
  const [notes, setNotes] = useState<Notes | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0) // raised by "Cuba lagi" to load the notes again
  // The open tab is kept in the address (`?tab=dalil`), so a refresh or a copied link opens the same one. Without it the
  // page opens on the summary where the topic list already sits beside the video, and on the topics where it does not.
  const [sp, setSp] = useSearchParams()
  const nav = useLocation()
  const [defaultTab] = useState<TabKey>(() => (window.matchMedia('(min-width: 1024px)').matches ? 'ringkasan' : 'topik'))
  const asked = sp.get('tab') as TabKey | null
  const tab: TabKey = asked && ALL_TABS.includes(asked) && (asked !== 'kuiz' || episode.hasQuiz) ? asked : defaultTab
  const latestNav = useRef({ sp, state: nav.state as Record<string, unknown> | null })
  latestNav.current = { sp, state: nav.state as Record<string, unknown> | null }
  /** Opens a tab. `drop` names a query key to remove in the same step, since two updates in a row would undo each other. */
  const setTab = useCallback((next: TabKey, drop?: string) => {
    const { sp: cur, state } = latestNav.current
    const q = new URLSearchParams(cur)
    if (next === defaultTab) q.delete('tab')
    else q.set('tab', next)
    if (drop) q.delete(drop)
    if (q.toString() === cur.toString()) return
    // `focus` is left out of the state: it was acted on already, and keeping it would open that card again
    setSp(q, { replace: true, state: state ? { ...state, focus: undefined } : undefined })
  }, [defaultTab, setSp])
  const lastReference = useRef<TabKey>('kitab') // the reference tab to return to when "Rujukan" is pressed
  if (REFERENCE_KEYS.includes(tab)) lastReference.current = tab
  const mount = useRef<HTMLDivElement>(null)
  const notesCol = useRef<HTMLDivElement>(null) // the scrolling notes column
  const yt = useYouTube(episode.youtubeId, mount)
  // Audio mode (mobile): the video shrinks to a thumbnail so the notes get the screen.
  const short = useShortScreen() // held sideways there is no room for the video above the notes, so it starts as audio mode
  const [videoWanted, setVideoWanted] = useState(false) // the visitor asked for the video back while held sideways
  const [compact, setCompact] = useState(() => {
    try {
      return localStorage.getItem('nk:compact') === '1'
    } catch {
      return false
    }
  })
  const audio = short ? !videoWanted : compact
  const toggleCompact = () =>
    short ? setVideoWanted((v) => !v) : setCompact((c) => {
      try {
        localStorage.setItem('nk:compact', c ? '0' : '1')
      } catch {}
      return !c
    })

  // Desktop: the divider between video and notes can be dragged. The width is kept in this browser.
  const grid = useRef<HTMLDivElement>(null)
  const [videoW, setVideoW] = useState<number | null>(() => {
    try {
      return Number(localStorage.getItem('nk:videoW')) || null
    } catch {
      return null
    }
  })
  useEffect(() => {
    try {
      if (videoW) localStorage.setItem('nk:videoW', String(videoW))
      else localStorage.removeItem('nk:videoW')
    } catch {}
  }, [videoW])

  // --- toasts when the ustaz mentions a dalil, kitab or tokoh ---
  const isMobile = useIsMobile()
  const [toasts, setToasts] = useState(() => {
    try {
      return localStorage.getItem('nk:toasts') !== '0'
    } catch {
      return true
    }
  })
  // A bell alone reads as "notifications from the site", so pressing it says what was switched and what it does.
  const toggleToasts = () => {
    const on = !toasts
    try {
      localStorage.setItem('nk:toasts', on ? '1' : '0')
    } catch {}
    setToasts(on)
    toast(t(on ? 'mention.turnedOn' : 'mention.turnedOff'), { id: 'mention-toggle', description: on ? t('mention.hint') : undefined, duration: 5000 })
  }
  // Tapping a toast opens the item's tab, then scrolls to it and flashes it (the card may not be mounted yet).
  const [focus, setFocus] = useState<{ tab: TabKey; id: string; n: number } | null>(null)
  const openMention = useCallback((m: Mention) => {
    setTab(m.tab)
    setFocus((f) => ({ tab: m.tab, id: `${m.tab}:${m.id}`, n: (f?.n ?? 0) + 1 }))
  }, [setTab])
  useEffect(() => {
    if (!focus) return
    let tries = 0
    const find = () => {
      const el = notesCol.current?.querySelector<HTMLElement>(`[data-item="${focus.id}"]`)
      if (!el) return tries++ < 10 ? window.setTimeout(find, 50) : undefined
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
      el.classList.remove('nk-flash')
      void el.offsetWidth
      el.classList.add('nk-flash')
      window.setTimeout(() => el.classList.remove('nk-flash'), 2200)
    }
    const id = window.setTimeout(find, 30)
    return () => window.clearTimeout(id)
  }, [focus])

  // Search sends the visitor here with the card to open. Do it once the notes are in, for each navigation.
  const handledNav = useRef('')
  useEffect(() => {
    const f = (nav.state as { focus?: { tab: TabKey; id: string } } | null)?.focus
    if (!f || !notes || handledNav.current === nav.key) return
    handledNav.current = nav.key
    setTab(f.tab)
    setFocus((cur) => ({ tab: f.tab, id: f.id, n: (cur?.n ?? 0) + 1 }))
  }, [nav, notes, setTab])

  // A shared link such as /sirah-impak-sosial/ep23?t=1483&i=tokoh:p4 opens that card: the tab, a scroll and a flash. The `i`
  // is then dropped, so a refresh or a copied address does not open it again.
  const itemParam = sp.get('i')
  useEffect(() => {
    if (!itemParam || !notes) return
    const [tabKey, ...rest] = itemParam.split(':')
    const id = rest.join(':')
    const known = Boolean(tabKey && id && ITEM_TABS.includes(tabKey as TabKey))
    if (known) setFocus((cur) => ({ tab: tabKey as TabKey, id: itemParam, n: (cur?.n ?? 0) + 1 }))
    setTab(known ? (tabKey as TabKey) : tab, 'i')
  }, [itemParam, notes]) // eslint-disable-line react-hooks/exhaustive-deps

  // --- remembering where the visitor was ---
  const saved = useMemo(() => getProgress(slug, episode.id), [slug, episode.id])
  const [dismissed, setDismissed] = useState(false)
  const autoResume = Boolean((useLocation().state as { resume?: boolean } | null)?.resume)
  // A shared link such as /sirah-impak-sosial/ep42?t=230 opens at that moment and wins over the saved position.
  const sharedT = Math.max(0, Math.floor(Number(useSearchParams()[0].get('t')) || 0))
  const jumped = useRef(false)
  const resumed = useRef(false)
  const latest = useRef({ t: 0, playing: false })
  const lastSaved = useRef(0)
  latest.current = { t: yt.time, playing: yt.playing }

  useEffect(() => markVisited(slug, episode.id), [slug, episode.id])

  useEffect(() => {
    if (sharedT > 0 && yt.ready && !jumped.current) {
      jumped.current = true
      yt.seek(sharedT)
    } else if (!sharedT && autoResume && saved && yt.ready && !resumed.current) {
      resumed.current = true
      yt.seek(saved.t)
    }
  }, [sharedT, autoResume, saved, yt.ready, yt.seek])

  useEffect(() => {
    if (yt.playing && Math.abs(yt.time - lastSaved.current) >= 5) {
      saveTime(slug, episode.id, yt.time)
      lastSaved.current = yt.time
    }
  }, [yt.time, yt.playing, slug, episode.id])

  useEffect(() => {
    if (!yt.playing && latest.current.t > 5) saveTime(slug, episode.id, latest.current.t)
  }, [yt.playing, slug, episode.id])

  useEffect(() => {
    const onHide = () => latest.current.t > 5 && saveTime(slug, episode.id, latest.current.t)
    window.addEventListener('pagehide', onHide)
    return () => {
      onHide()
      window.removeEventListener('pagehide', onHide)
    }
  }, [slug, episode.id])

  useEffect(() => {
    setError(false)
    loadNotes(slug, episode.id, lang).then(setNotes).catch(() => setError(true))
  }, [slug, episode.id, lang, attempt])

  useEffect(() => {
    document.title = `${episode.title} · Nota Kuliah`
  }, [episode.title])

  // Tabs whose content the ustaz is discussing right now get a dot, so you know where to look.
  useMentionToasts(notes, yt.time, yt.playing, toasts, openMention)
  const live = useMemo(() => (notes ? nowTabs(notes, yt.time) : new Set<TabKey>()), [notes, yt.time])

  const top = REFERENCE_KEYS.includes(tab) ? 'rujukan' : tab
  const references = REFERENCE.filter(({ key }) => key !== 'tempat' || !!notes?.places?.length)

  const gutter = 'px-3 @xl:px-5 @3xl:px-8'
  const bleed = '-mx-3 px-3 @xl:-mx-5 @xl:px-5 @3xl:-mx-8 @3xl:px-8'

  return (
    <PlayerContext.Provider value={{ time: yt.time, playing: yt.playing, seek: yt.seek, toggle: yt.toggle }}>
      {/* held sideways the container queries are switched off, so even a wide phone gets the stacked audio layout */}
      <div className="@container min-h-0 flex-1 short:[container-type:normal]">
        <div
          ref={grid}
          style={{ '--vw': videoW ? `${videoW}px` : DEFAULT_WIDTH } as CSSProperties}
          className="flex h-full flex-col @3xl:grid @3xl:grid-cols-[min(var(--vw),calc(100%_-_380px))_minmax(0,1fr)]"
        >
          {/* video column */}
          <div className="relative shrink-0 space-y-2 bg-background pb-2 @3xl:flex @3xl:min-h-0 @3xl:flex-col @3xl:gap-3 @3xl:space-y-0 @3xl:border-r @3xl:p-4 @3xl:pb-0">
            <div className={audio ? 'flex items-stretch gap-2 px-3 pt-1 @3xl:contents' : 'contents'}>
              <Video mount={mount} compact={audio} onCompact={toggleCompact} />
              <div className={audio ? 'min-w-0 flex-1 [&>*]:h-full @3xl:flex-none @3xl:px-0 @3xl:[&>*]:h-auto' : 'mt-2 px-3 @3xl:mt-0 @3xl:px-0'}>
                {notes ? <NowPlaying
                    notes={notes}
                    compact={audio}
                    onCompact={toggleCompact}
                    extra={
                      <>
                        <Button variant="ghost" size="icon" className="size-9 text-muted-foreground" onClick={toggleToasts} aria-pressed={toasts} aria-label={t(toasts ? 'mention.off' : 'mention.on')} title={`${t(toasts ? 'mention.off' : 'mention.on')}. ${t('mention.hint')}`}>
                          {toasts ? <Bell /> : <BellOff />}
                        </Button>
                        <ShareMenu slug={slug} episodeId={episode.id} notes={notes} iconOnly />
                      </>
                    }
                  /> : <Skeleton className="h-16 w-full rounded-xl" />}
              </div>
            </div>
            {audio && !short && notes && (
              <div className="px-3 pb-1 @3xl:hidden">
                <SeekBar duration={notes.duration} />
              </div>
            )}
            <div className="hidden min-h-0 flex-1 @3xl:flex @3xl:flex-col">{notes && <ChapterScroll notes={notes} />}</div>
            <ColumnResizer grid={grid} onChange={setVideoW} />
          </div>

          {/* notes column: title and tabs stay put, only the content scrolls */}
          <Tabs id="main" tabIndex={-1} value={top} onValueChange={(v) => setTab(v === 'rujukan' ? lastReference.current : (v as TabKey))} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none">
            <div className={`shrink-0 bg-background pt-3 @3xl:pt-5 short:pt-2 ${gutter}`}>
              <div className="flex items-start gap-3 short:hidden">
                <div className="min-w-0 flex-1">
                  <Clamp as="h1" text={notes?.title ?? episode.title} className="line-clamp-2 text-lg font-semibold leading-snug tracking-tight @3xl:line-clamp-1 @3xl:text-2xl short:line-clamp-1 short:text-sm" />
                  <p className="mb-3 hidden truncate text-sm text-muted-foreground @xl:block short:hidden">
                    {notes?.speaker ?? 'Ustaz Azlan Shah NK'} · {series} · {epLabel}
                  </p>
                </div>
                <Button variant="outline" size="sm" className="shrink-0 gap-1.5 max-xl:px-2" onClick={toggleToasts} aria-pressed={toasts} aria-label={t(toasts ? 'mention.off' : 'mention.on')} title={`${t(toasts ? 'mention.off' : 'mention.on')}. ${t('mention.hint')}`}>
                  {toasts ? <Bell /> : <BellOff />}
                  <span className="hidden xl:inline">{t('mention.label')}</span>
                </Button>
                {notes && <ShareMenu slug={slug} episodeId={episode.id} notes={notes} />}
              </div>
              <ScrollRow activeKey={top} className={`mt-2 border-b ${bleed}`}>
                <TabsList className="h-auto w-max min-w-full justify-start gap-1 rounded-none bg-transparent p-0">
                  {TOP.filter(({ key }) => key !== 'kuiz' || episode.hasQuiz).map(({ key, Icon, count }) => (
                    <TabsTrigger
                      key={key}
                      value={key}
                      // Radix focuses the tab from script on mouse down, which makes Chrome draw the keyboard focus ring
                      // after a mouse click when the last input was a key press. Mark pointer use so the ring only
                      // shows for keyboard navigation (the ring is kept for keyboard users).
                      onMouseDown={(e) => e.currentTarget.setAttribute('data-pointer', 'true')}
                      onKeyDown={(e) => e.currentTarget.removeAttribute('data-pointer')}
                      onBlur={(e) => e.currentTarget.removeAttribute('data-pointer')}
                      className="group gap-2 rounded-none data-[pointer=true]:focus-visible:ring-0 focus-visible:ring-inset focus-visible:ring-offset-0 border-b-2 border-transparent px-3 py-3 short:py-2 text-muted-foreground shadow-none transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
                    >
                      <span className="relative">
                        <Icon className="size-4" />
                        {(key === 'rujukan' ? references.some((r) => live.has(r.key)) : live.has(key)) && top !== key && <span className="absolute -right-1 -top-1 size-2 animate-pulse rounded-full bg-primary ring-2 ring-background" />}
                      </span>
                      {t(`tab.${key}` as Key)}
                      {count && notes && (
                        <span className="rounded-full bg-muted px-1.5 py-px text-xs font-medium tabular-nums text-muted-foreground group-data-[state=active]:bg-primary/10">
                          {count(notes)}
                        </span>
                      )}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </ScrollRow>
            </div>

            <div ref={notesCol} className={`min-h-0 flex-1 overflow-y-auto py-4 @3xl:py-6 ${gutter}`}>
              {notes && saved && !sharedT && !dismissed && saved.t > 20 && saved.t < notes.duration - 30 && yt.time < saved.t - 15 && (
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><History className="size-4" /></div>
                  <div className="min-w-[11rem] flex-1">
                    <p className="text-sm font-medium">{t('resume.title')}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {fmt(saved.t)} · {t('resume.section', { title: notes.chapters.findLast((c) => c.start <= saved.t)?.title ?? '' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" onClick={() => yt.seek(saved.t)}>{t('resume.from', { t: fmt(saved.t) })}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>{t('resume.restart')}</Button>
                  </div>
                </div>
              )}
              {lang === 'en' && notes && !notes.translated && <p className="mb-4 rounded-lg border border-gold/30 bg-gold-soft px-3 py-2 text-xs text-gold">{t('enNotice')}</p>}
              {error && !notes && (
                <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-12 text-center">
                  <p className="max-w-sm text-sm text-muted-foreground">{t('notes.loadError')}</p>
                  <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}><RotateCcw /> {t('retry')}</Button>
                </div>
              )}
              {!notes && !error && <NotesSkeleton />}
              {notes && (
                <>
                  <TabsContent value="topik" className="mt-0"><PanelTitle>{t('tab.topik')}</PanelTitle><TopicsTab notes={notes} /></TabsContent>
                  <TabsContent value="ringkasan" className="mt-0"><PanelTitle>{t('tab.ringkasan')}</PanelTitle><Overview notes={notes} go={setTab} /></TabsContent>
                  <TabsContent value="dalil" className="mt-0"><PanelTitle>{t('tab.dalil')}</PanelTitle><DalilTab notes={notes} focusId={focus?.tab === 'dalil' ? focus.id : undefined} /></TabsContent>
                  <TabsContent value="pengajaran" className="mt-0"><PanelTitle>{t('tab.pengajaran')}</PanelTitle><LessonsTab notes={notes} /></TabsContent>
                  <TabsContent value="rujukan" className="mt-0 space-y-4">
                    <PanelTitle>{t('tab.rujukan')}: {t(`tab.${tab}` as Key)}</PanelTitle>
                    <div role="group" aria-label={t('tab.rujukan')} className="flex flex-wrap gap-2">
                      {references.map(({ key, Icon, count }) => (
                        <Button key={key} size="sm" variant={tab === key ? 'default' : 'outline'} aria-pressed={tab === key} onClick={() => setTab(key)} className="relative gap-1.5">
                          <Icon /> {t(`tab.${key}` as Key)}
                          {count && <span className="tabular-nums opacity-70">{count(notes)}</span>}
                          {live.has(key) && tab !== key && <span className="absolute -right-0.5 -top-0.5 size-2 animate-pulse rounded-full bg-primary ring-2 ring-background" />}
                        </Button>
                      ))}
                    </div>
                    {tab === 'kitab' && <BooksTab notes={notes} />}
                    {tab === 'tokoh' && <PeopleTab notes={notes} />}
                    {tab === 'sirah' && <SirahTab notes={notes} />}
                    {tab === 'tempat' && <PlacesTab notes={notes} />}
                    {tab === 'istilah' && <GlossaryTab notes={notes} />}
                  </TabsContent>
                  <TabsContent value="peta" className="mt-0"><PanelTitle>{t('tab.peta')}</PanelTitle><MindMap root={notes.mindmap} /></TabsContent>
                  {episode.hasQuiz && <TabsContent value="kuiz" className="mt-0"><PanelTitle>{t('tab.kuiz')}</PanelTitle><QuizCta slug={slug} episodeId={episode.id} /></TabsContent>}
                </>
              )}
              <p className="mt-10 border-t pt-4 text-xs leading-relaxed text-muted-foreground">{t('disclaimer')}</p>
            </div>
          </Tabs>
        </div>
      </div>
    <Toaster position={isMobile ? 'bottom-center' : 'bottom-right'} visibleToasts={3} offset={isMobile ? 16 : 24} />
    </PlayerContext.Provider>
  )
}
