import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, Play, Search, Trophy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageShell } from '@/components/page-shell'
import { QuizBadge } from '@/components/episode-list'
import { TimelineButton, TimelineDialog } from '@/components/sirah-timeline'
import { TIMELINE_SERIES } from '@/config'
import { episodeLabel } from '@/lib/episode-label'
import { epPath, fmt } from '@/lib/data'
import { useT } from '@/lib/i18n'
import { getLast, readState, useProgress } from '@/lib/progress'
import { cn } from '@/lib/utils'
import type { Episode, SeriesIndex } from '@/lib/types'

/** `/:slug`: what the series is, how far this visitor has got, and every episode in order. */
export function SeriesOverview({ index }: { index: SeriesIndex }) {
  const { t, lang } = useT()
  const navigate = useNavigate()
  const { series, episodes } = index
  const slug = series.slug
  const [q, setQ] = useState('')
  const [timeline, setTimeline] = useState(false)
  const progress = useProgress()
  const stateOf = (e: Episode) => readState(progress[`${slug}/${e.id}`], e.duration)

  useEffect(() => {
    document.title = `${series.title} · Nota Kuliah`
  }, [series.title])

  const withNotes = episodes.filter((e) => e.hasNotes)
  const finished = withNotes.filter((e) => stateOf(e).state === 'done').length
  const begun = finished > 0 || withNotes.some((e) => stateOf(e).state === 'started')

  // What to open next: the episode left off in, else the first one not finished yet.
  const last = useMemo(() => getLast(), [])
  const lastHere = last?.slug === slug ? withNotes.find((e) => e.id === last.ep) : undefined
  const next = (lastHere && stateOf(lastHere).state !== 'done' ? lastHere : withNotes.find((e) => stateOf(e).state !== 'done')) ?? withNotes[0]

  const seasons = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const match = (e: Episode) => !needle || e.title.toLowerCase().includes(needle) || String(e.number ?? '').includes(needle)
    const by = new Map<number, Episode[]>()
    for (const e of episodes.filter(match)) by.set(e.season, [...(by.get(e.season) ?? []), e])
    return [...by.entries()].sort((a, b) => a[0] - b[0])
  }, [episodes, q])
  const manySeasons = new Set(episodes.map((e) => e.season)).size > 1
  const quizzes = episodes.filter((e) => e.hasQuiz).length

  return (
    <PageShell>
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{series.title}</h1>
        <p className="text-sm text-muted-foreground">
          {series.speaker} · {t('sidebar.episodes', { n: episodes.length })} · {t('sidebar.withNotes', { n: withNotes.length })}
          {quizzes > 0 ? ` · ${t('series.quizzes', { n: quizzes })}` : ''}
        </p>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{series.description[lang]}</p>
      </div>

      {begun && (
        <div className="mt-6 rounded-xl border bg-card p-4">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <p className="font-medium">{t('series.progress')}</p>
            <p className="tabular-nums text-muted-foreground">{t('progress.series', { done: finished, n: withNotes.length })}</p>
          </div>
          <div
            role="progressbar"
            aria-label={t('series.progress')}
            aria-valuemin={0}
            aria-valuemax={withNotes.length}
            aria-valuenow={finished}
            className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${withNotes.length ? (finished / withNotes.length) * 100 : 0}%` }} />
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {next && (
          <Button asChild>
            <Link to={epPath(slug, next.id)} state={stateOf(next).state === 'started' ? { resume: true } : undefined}>
              <Play className="fill-current" />
              {t(stateOf(next).state === 'started' ? 'series.continue' : 'series.start', { ep: episodeLabel(t, next.number, next.id) })}
            </Link>
          </Button>
        )}
        {quizzes > 0 && (
          <Button asChild variant="outline">
            <Link to={`/${slug}/quiz`}><Trophy className="text-gold" /> {t('quiz.card')}</Link>
          </Button>
        )}
        {TIMELINE_SERIES.includes(slug) && <TimelineButton onClick={() => setTimeline(true)} className="h-10" />}
      </div>

      <section className="mt-10" aria-labelledby="episodes">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="episodes" className="text-xl font-semibold tracking-tight">{t('series.episodes')}</h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sidebar.search')} aria-label={t('sidebar.search')} className="h-10 bg-card pl-9" />
          </div>
        </div>

        {seasons.map(([season, eps]) => (
          <div key={season} className="mt-5">
            {manySeasons && <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">{t('sidebar.season', { n: season })}</h3>}
            <ol className="overflow-hidden rounded-xl border bg-card">
              {eps.map((e) => {
                const read = stateOf(e)
                return (
                  <li key={e.id} className="border-b last:border-b-0">
                    <Link to={epPath(slug, e.id)} className="group flex items-start gap-3 px-4 py-3 outline-none transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                      <span className={cn('mt-0.5 grid h-7 min-w-7 shrink-0 place-items-center rounded-md px-1 font-mono text-xs font-medium', read.state === 'done' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                        {read.state === 'done' ? <Check className="size-4" aria-hidden /> : (e.number ?? episodeLabel(t, null, e.id)[0])}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[15px] font-medium leading-snug', !e.hasNotes && 'text-muted-foreground')}>
                          {read.state === 'done' && e.number ? `${e.number}. ` : ''}{e.title}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          {e.duration ? fmt(e.duration) : ''}
                          {e.hasQuiz && <QuizBadge slug={slug} epId={e.id} />}
                          {read.state === 'done' && <span className="font-medium text-primary">{t('progress.done')}</span>}
                          {read.state === 'started' && <span className="tabular-nums">{t('progress.pct', { n: read.pct })}</span>}
                          {!e.hasNotes && <span>{t('sidebar.noNotes')}</span>}
                        </span>
                        {read.state === 'started' && (
                          <span aria-hidden className="mt-2 block h-1 max-w-xs overflow-hidden rounded-full bg-muted-foreground/20">
                            <span className="block h-full rounded-full bg-primary" style={{ width: `${read.pct}%` }} />
                          </span>
                        )}
                      </span>
                      <ArrowRight className="mt-1.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
        {!seasons.length && <p className="mt-5 text-sm text-muted-foreground">{t('sidebar.noMatch')}</p>}
      </section>

      {timeline && <TimelineDialog index={index} activeId={lastHere?.id ?? ''} onSelect={(id) => navigate(epPath(slug, id))} onClose={() => setTimeline(false)} />}
    </PageShell>
  )
}
