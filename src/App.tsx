import { Navigate, Route, Routes } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider } from '@/components/theme'
import { SearchProvider } from '@/components/search-palette'
import { SkipLink } from '@/components/skip-link'
import { LangProvider } from '@/lib/i18n'
import { LandingPage } from '@/pages/landing-page'
import { SeriesPage } from '@/pages/series-page'
import { DoaPage } from '@/pages/doa-page'
import { TokohPage } from '@/pages/tokoh-page'
import { KitabPage } from '@/pages/kitab-page'
import { AyatPage } from '@/pages/ayat-page'
import { IstilahPage } from '@/pages/istilah-page'
import { SavedPage } from '@/pages/saved-page'
import { PlacesPage } from '@/pages/places-page'
import { PersonPage } from '@/pages/person-page'
import { QuizPage } from '@/pages/quiz-page'
import { HandoutPage } from '@/pages/handout-page'

export default function App() {
  return (
    <LangProvider>
      <ThemeProvider>
        <TooltipProvider delayDuration={150}>
          <SearchProvider>
          <SkipLink />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/doa" element={<DoaPage />} />
            <Route path="/kitab" element={<KitabPage />} />
            <Route path="/ayat" element={<AyatPage />} />
            <Route path="/istilah" element={<IstilahPage />} />
            <Route path="/simpanan" element={<SavedPage />} />
            <Route path="/tempat" element={<PlacesPage />} />
            <Route path="/tokoh" element={<TokohPage />} />
            <Route path="/tokoh/:key" element={<PersonPage />} />
            <Route path="/:slug" element={<SeriesPage />} />
            <Route path="/:slug/quiz" element={<QuizPage />} />
            <Route path="/:slug/:epId/quiz" element={<QuizPage />} />
            <Route path="/:slug/:epId/cetak" element={<HandoutPage />} />
            <Route path="/:slug/:epId" element={<SeriesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </SearchProvider>
        </TooltipProvider>
      </ThemeProvider>
    </LangProvider>
  )
}
