import { ALargeSmall } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT, type Key } from '@/lib/i18n'
import { TEXT_SIZES, nextTextSize, setTextSize, useTextSize } from '@/lib/text-size'
import { cn } from '@/lib/utils'

/** One button that steps through the three text sizes. A dot under the icon shows which one is on. */
export function TextSizeToggle({ className }: { className?: string }) {
  const { t } = useT()
  const size = useTextSize()
  const label = `${t('text.label')}: ${t(`text.${size}` as Key)}`
  return (
    <Button variant="ghost" size="icon" className={cn('relative shrink-0', className)} onClick={() => setTextSize(nextTextSize(size))} aria-label={label} title={label}>
      <ALargeSmall className="!size-5" />
      <span aria-hidden className="absolute inset-x-0 bottom-1 flex justify-center gap-0.5">
        {TEXT_SIZES.map((s) => <span key={s} className={cn('size-1 rounded-full', s === size ? 'bg-primary' : 'bg-muted-foreground/30')} />)}
      </span>
    </Button>
  )
}

/** The same choice as three labelled buttons, for a menu where there is room for words. */
export function TextSizePicker() {
  const { t } = useT()
  const size = useTextSize()
  return (
    <div role="group" aria-label={t('text.label')} className="flex items-center gap-1 rounded-lg border bg-card p-0.5">
      {TEXT_SIZES.map((s, i) => (
        <button
          key={s}
          onClick={() => setTextSize(s)}
          aria-pressed={size === s}
          aria-label={t(`text.${s}` as Key)}
          title={t(`text.${s}` as Key)}
          className={cn('nk-tap grid h-9 flex-1 place-items-center rounded-md font-semibold transition-colors', size === s ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
          style={{ fontSize: `${14 + i * 3}px` }}
        >
          A
        </button>
      ))}
    </div>
  )
}
