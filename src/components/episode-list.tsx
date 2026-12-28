import { useEffect, useMemo, useRef, useState } from 'react'
import { Heart, Home, Search, Trophy, Check, BookOpen, ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NKMark } from '@/components/brand'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuAction, SidebarMenuButton, SidebarMenuItem, SidebarRail, useSidebar,
} from '@/components/ui/sidebar'
import { Input } from '@/components/ui/input'
import { Clamp } from '@/components/clamp'
import { TimelineButton } from '@/components/sirah-timeline'
import { episodeLabel } from '@/lib/episode-label'
import { cn } from '@/lib/utils'
import { epPath, fmt } from '@/lib/data'
import { useT } from '@/lib/i18n'
import { readState, useProgress } from '@/lib/progress'
import { getRecord, quizKey } from '@/lib/quiz-progress'
import type { Episode, SeriesIndex } from '@/lib/types'

type Props = { index: SeriesIndex; activeId: string; onOpenTimeline?: () => void; /** The quiz page lists only the episodes that have a quiz, and each row opens that quiz. */ quizOnly?: boolean }

export function EpisodeSidebar({ index, activeId, onOpenTimeline, quizOnly }: Props) {
  const { t } = useT()
  const { setOpenMobile, state, isMobile } = useSidebar()
  // The row tooltip is only for the icon rail. Expanded, the title's own Clamp tooltip is inside the row, and two nested
  // Radix tooltips close each other (they share one "a tooltip opened" event), which made the hover flicker.
  const railTooltips = state === 'collapsed' && !isMobile
  const [q, setQ] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'center' })
  }, [activeId])

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const match = (e: Episode) => (!quizOnly || e.hasQuiz) && (!needle || e.title.toLowerCase().includes(needle) || String(e.number ?? episodeLabel(t, null, e.id).toLowerCase()).includes(needle))
    const bySeason = new Map<number, Episode[]>()
    for (const e of [...index.episodes].reverse().filter(match)) bySeason.set(e.season, [...(bySeason.get(e.season) ?? []), e])
    return [...bySeason.entries()].sort((a, b) => b[0] - a[0])
  }, [index, q, quizOnly])

  const withNotes = index.episodes.filter((e) => e.hasNotes).length
  const progress = useProgress()
  const stateOf = (e: Episode) => readState(progress[`${index.series.slug}/${e.id}`], e.duration)
  const finished = index.episodes.filter((e) => stateOf(e).state === 'done').length

  return (
    <Sidebar collapsible="icon" className="border-sidebar-border">
      <SidebarHeader className="gap-4 p-3 group-data-[collapsible=icon]:p-2 short:gap-2 short:p-2">
        <Link to="/" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center" aria-label="Nota Kuliah">
          <NKMark />
          <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-semibold tracking-tight">Nota Kuliah</p>
            <p className="truncate text-xs text-muted-foreground">{t('brand.tagline')}</p>
          </div>
        </Link>
        <div className="space-y-3 group-data-[collapsible=icon]:hidden short:space-y-2">
          <Link to={`/${index.series.slug}`} onClick={() => setOpenMobile(false)} title={t('series.all')} className="block rounded-lg border bg-card px-3 py-2 outline-none transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-sidebar-ring short:hidden">
            <p className="flex items-center justify-between gap-2 text-sm font-medium leading-snug">{index.series.title} <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /></p>
            <p className="text-xs text-muted-foreground">
              {index.series.speaker} · {finished > 0 ? t('progress.series', { done: finished, n: index.episodes.length }) : `${t('sidebar.episodes', { n: index.episodes.length })} · ${t('sidebar.withNotes', { n: withNotes })}`}
            </p>
          </Link>
          {onOpenTimeline && (
            <TimelineButton
              className="w-full"
              onClick={() => {
                setOpenMobile(false)
                onOpenTimeline()
              }}
            />
          )}
          {quizOnly && (
            <Link
              to={activeId ? epPath(index.series.slug, activeId) : `/${index.series.slug}`}
              onClick={() => setOpenMobile(false)}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <ArrowLeft className="size-4" aria-hidden /> {t('quiz.toLectures')}
            </Link>
          )}
          {index.episodes.some((e) => e.hasQuiz) && !(quizOnly && !activeId) && (
            <Link
              to={`/${index.series.slug}/quiz`}
              onClick={() => setOpenMobile(false)}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            >
              <Trophy className="size-4 text-[hsl(var(--gold))]" aria-hidden /> {t('quiz.card')}
            </Link>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sidebar.search')} className="h-9 bg-background pl-9" />
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent ref={listRef}>
        {groups.map(([season, eps]) => (
          <SidebarGroup key={season}>
            {new Set(index.episodes.map((e) => e.season)).size > 1 && <SidebarGroupLabel className="uppercase tracking-[0.14em]">{t('sidebar.season', { n: season })}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {eps.map((e) => {
                  const active = e.id === activeId
                  const label = `${episodeLabel(t, e.number, e.id)}: ${e.title}`
                  const read = stateOf(e)
                  return (
                    <SidebarMenuItem key={e.id}>
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        tooltip={railTooltips ? label : undefined}
                        data-active={active}
                        className={cn('h-auto items-start gap-3 py-2 group-data-[collapsible=icon]:!p-1', quizOnly && 'pr-8')}
                      >
                        {/* a link, so an episode can be opened in a new tab or its address copied */}
                        <Link to={quizOnly ? `${epPath(index.series.slug, e.id)}/quiz` : epPath(index.series.slug, e.id)} aria-current={active ? 'page' : undefined} onClick={() => setOpenMobile(false)}>
                        <span
                          className={cn(
                            'mt-0.5 grid h-6 min-w-6 shrink-0 place-items-center rounded-md px-1 font-mono text-xs font-medium',
                            'group-data-[collapsible=icon]:mt-0',
                            active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {e.number ?? episodeLabel(t, null, e.id)[0]}
                        </span>
                        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                          <Clamp text={e.title} className={cn('line-clamp-2 whitespace-normal text-sm leading-snug', !e.hasNotes && !active && 'text-muted-foreground')} />
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal text-muted-foreground">
                            {e.duration ? fmt(e.duration) : ''}
                            {e.hasQuiz && <QuizBadge slug={index.series.slug} epId={e.id} />}
                            {read.state === 'done' && (
                              <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 py-px text-xs font-medium text-primary">
                                <Check className="size-3" aria-hidden /> {t('progress.done')}
                              </span>
                            )}
                            {read.state === 'started' && <span className="tabular-nums">{t('progress.pct', { n: read.pct })}</span>}
                            {!e.hasNotes && <span>{t('sidebar.noNotes')}</span>}
                          </span>
                          {read.state === 'started' && (
                            <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted-foreground/20">
                              <span className="block h-full rounded-full bg-primary" style={{ width: `${read.pct}%` }} />
                            </span>
                          )}
                        </span>
                        </Link>
                      </SidebarMenuButton>
                      {quizOnly && (
                        <SidebarMenuAction asChild showOnHover={false} className="top-2 group-data-[collapsible=icon]:hidden" title={t('quiz.openNotes', { title: e.title })}>
                          <Link to={epPath(index.series.slug, e.id)} aria-label={t('quiz.openNotes', { title: e.title })} onClick={() => setOpenMobile(false)}>
                            <BookOpen />
                          </Link>
                        </SidebarMenuAction>
                      )}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
        {!groups.length && <p className="px-4 text-sm text-muted-foreground">{t('sidebar.noMatch')}</p>}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip={t('sidebar.home')}>
              <Link to="/"><Home /><span>{t('sidebar.home')}</span></Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <p className="flex items-center gap-1.5 px-2 pb-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          <Heart className="size-3 fill-primary text-primary" /> {t('footer.title')}
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** Shown in the sidebar when an episode has a quiz: a tick once it was passed, else the best score. */
export function QuizBadge({ slug, epId }: { slug: string; epId: string }) {
  const { t } = useT()
  const rec = getRecord(quizKey(slug, epId))
  return (
    <span className="inline-flex items-center gap-1 rounded bg-[hsl(var(--gold-soft))] px-1.5 py-px text-xs font-medium text-[hsl(var(--gold))]">
      {rec?.passed ? <Check className="size-3" aria-hidden /> : <Trophy className="size-3" aria-hidden />}
      {rec?.best ? `${rec.best.correct}/${rec.best.total}` : t('quiz.badge')}
    </span>
  )
}
