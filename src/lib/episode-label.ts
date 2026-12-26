import type { useT } from '@/lib/i18n'

/** "Ep 5", "Prolog", or "Kuliah" for a standalone lecture without a number. */
export const episodeLabel = (t: ReturnType<typeof useT>['t'], number: number | null | undefined, epId: string) =>
  number ? t('ep', { n: number }) : epId.startsWith('prolog') ? t('sidebar.prolog') : t('ep.single')
