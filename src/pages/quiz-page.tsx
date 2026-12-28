import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EpisodeSidebar } from '@/components/episode-list'
import { Separator } from '@/components/ui/separator'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { Badge } from '@/components/ui/badge'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { LanguageSwitch } from '@/components/language-switch'
import { ThemeToggle } from '@/components/theme'
import { TextSizeToggle } from '@/components/text-size'
import { QuizRunner } from '@/components/quiz/quiz-runner'
import { CompactFooter } from '@/components/site-footer'
import { episodeLabel } from '@/lib/episode-label'
import { epPath, loadIndex } from '@/lib/data'
import { useT } from '@/lib/i18n'
import { CHALLENGE_QUESTIONS, CHALLENGE_SECONDS, loadQuiz, loadSeriesPool, SERIES_QUESTIONS, toItems, type Item, type SeriesMode } from '@/lib/quiz'
import { MasteryRing } from '@/components/quiz/mastery-ring'
import { ModePicker } from '@/components/quiz/mode-picker'
import { quizKey } from '@/lib/quiz-progress'
import type { SeriesIndex } from '@/lib/types'

/** `/:slug/:epId/quiz` is one episode's quiz; `/:slug/quiz` draws from every episode that has one. */
export function QuizPage() {
  const { t, lang } = useT()
  const { slug = '', epId } = useParams()
  const navigate = useNavigate()
  const [index, setIndex] = useState<SeriesIndex | null>(null)
  const [pool, setPool] = useState<Item[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [mode, setMode] = useState<SeriesMode>('mix')
  const [range, setRange] = useState<[number, number]>([0, 0])

  useEffect(() => {
    setIndex(null)
    setFailed(false)
    loadIndex(slug).then(setIndex).catch(() => setFailed(true))
  }, [slug])

  const episode = index?.episodes.find((e) => e.id === epId)
  useEffect(() => {
    if (!index) return
    setPool(null)
    const load = epId
      ? episode
        ? loadQuiz(slug, episode.id, lang).then((q) => (q ? toItems(q, episode.id, episode.youtubeId) : []))
        : Promise.resolve([])
      : loadSeriesPool(index, lang)
    load.then(setPool).catch(() => setPool([]))
  }, [index, slug, epId, episode, lang])

  const title = epId ? t('quiz.title', { title: episode?.title ?? '' }) : t('quiz.seriesName', { series: index?.series.title ?? '' })
  useEffect(() => {
    document.title = `${title} · Nota Kuliah`
    // quizzes are interactive, not content: keep them out of search results
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex,follow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [title])

  if (failed || (index && epId && !episode)) return <Navigate to={failed ? '/' : `/${slug}`} replace />

  const quizEps = index?.episodes.filter((e) => e.hasQuiz) ?? []
  const lastEp = Math.max(0, quizEps.length - 1)
  const from = Math.min(range[0], lastEp)
  const to = range[1] === 0 && range[0] === 0 ? lastEp : Math.min(range[1], lastEp)
  const inRange = new Set(quizEps.slice(from, to + 1).map((e) => e.id))
  const seriesPool = !epId && pool ? (mode === 'range' ? pool.filter((p) => inRange.has(p.epId)) : pool) : pool
  const seriesTake = mode === 'challenge' ? CHALLENGE_QUESTIONS : SERIES_QUESTIONS
  const seriesIntro = mode === 'challenge'
    ? t('quiz.mode.challengeHint', { s: CHALLENGE_SECONDS })
    : t('quiz.seriesIntro', { n: Math.min(seriesTake, seriesPool?.length ?? 0) })
  const back = epId ? { to: epPath(slug, epId), label: t('quiz.backToNotes') } : { to: `/${slug}`, label: t('quiz.backToSeries') }

  return (
    <SidebarProvider className="h-dvh min-h-0">
      {index && <EpisodeSidebar index={index} activeId={epId ?? ''} quizOnly onSelect={(id) => navigate(`/${slug}/${id}/quiz`)} />}
      <SidebarInset className="min-h-0 overflow-y-auto">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur sm:px-4">
          <SidebarTrigger className="-ml-1 shrink-0" />
          <Separator orientation="vertical" className="mx-1 h-5" />
          <Breadcrumb className="min-w-0 flex-1">
            <BreadcrumbList className="flex-nowrap gap-1.5 whitespace-nowrap sm:gap-2">
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbLink asChild className="truncate"><Link to={`/${slug}`}>{index?.series.title}</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              {epId && episode && (
                <>
                  <BreadcrumbItem className="hidden min-w-0 gap-2 sm:inline-flex">
                    <Link to={epPath(slug, epId)} className="inline-flex min-w-0 items-center gap-2 hover:text-foreground">
                      <Badge variant="secondary" className="shrink-0 font-mono">{episodeLabel(t, episode.number, episode.id)}</Badge>
                    </Link>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator className="hidden sm:block" />
                </>
              )}
              <BreadcrumbItem><BreadcrumbPage>{epId ? t('quiz.crumb') : t('quiz.seriesTitle')}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <LanguageSwitch />
          <TextSizeToggle />
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-10">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4 gap-1.5 text-muted-foreground">
          <Link to={back.to}><ArrowLeft aria-hidden /> {back.label}</Link>
        </Button>
        {!pool ? (
          <Skeleton className="mx-auto h-72 w-full max-w-xl rounded-xl" />
        ) : pool.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">{epId ? t('quiz.none') : t('quiz.noneSeries')}</p>
        ) : (
          <QuizRunner
            // a new language or quiz starts clean
            key={`${slug}/${epId ?? ''}/${lang}`}
            storeKey={quizKey(slug, epId ?? (mode === 'mix' ? undefined : `_series:${mode}`))}
            title={epId ? (episode?.title ?? '') : t('quiz.seriesName', { series: index?.series.title ?? '' })}
            intro={epId ? t('quiz.intro') : seriesIntro}
            pool={epId ? pool : seriesPool ?? pool}
            take={epId ? undefined : seriesTake}
            timed={!epId && mode === 'challenge' ? CHALLENGE_SECONDS : undefined}
            back={back}
            slug={slug}
            extra={
              !epId && index ? (
                <div className="space-y-4">
                  <MasteryRing slug={slug} epIds={quizEps.map((e) => e.id)} />
                  <ModePicker
                    mode={mode}
                    onMode={setMode}
                    episodes={quizEps.map((e) => ({ id: e.id, label: episodeLabel(t, e.number, e.id) }))}
                    from={from}
                    to={to}
                    onRange={(f, tt) => setRange([f, tt])}
                    rangeCount={seriesPool?.length ?? 0}
                  />
                </div>
              ) : undefined
            }
          />
        )}
        </main>
        <CompactFooter />
      </SidebarInset>
    </SidebarProvider>
  )
}
