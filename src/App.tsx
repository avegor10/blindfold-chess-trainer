import { lazy, Suspense, useEffect, useState } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Button, Panel } from './components/ui'
import { useI18n } from './i18n/context'
import type { Lang, Tab } from './types'

const CoordinatesTrainer = lazy(() =>
  import('./components/coordinates/CoordinatesTrainer').then((m) => ({ default: m.CoordinatesTrainer })),
)
const PieceTracking = lazy(() =>
  import('./components/tracking/PieceTracking').then((m) => ({ default: m.PieceTracking })),
)
const BlindfoldGame = lazy(() =>
  import('./components/blindfold/BlindfoldGame').then((m) => ({ default: m.BlindfoldGame })),
)
const Roadmap = lazy(() => import('./components/roadmap/Roadmap').then((m) => ({ default: m.Roadmap })))

const TABS: Tab[] = ['home', 'coordinates', 'tracking', 'blindfold', 'roadmap']
const LANGS: Lang[] = ['ru', 'en']

// Hash routing: survives reloads and needs no server rewrites on static hosting.
const readTab = (): Tab => TABS.find((tab) => `#${tab}` === window.location.hash) ?? 'home'

export default function App() {
  const { t, lang, setLang } = useI18n()
  const [tab, setTab] = useState<Tab>(readTab)

  useEffect(() => {
    const onHash = () => setTab(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    document.title = t('app.title')
  }, [t])

  const open = (next: Tab) => {
    window.location.hash = next
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-3">
      <header className="flex flex-wrap items-center justify-between gap-2 py-3">
        <a href="#home" className="text-lg font-bold">
          <span aria-hidden="true">♞ </span>
          {t('app.title')}
        </a>
        <div className="flex gap-1" role="group" aria-label="Language">
          {LANGS.map((code) => (
            <Button
              key={code}
              variant={code === lang ? 'primary' : 'secondary'}
              aria-pressed={code === lang}
              onClick={() => setLang(code)}
            >
              {code.toUpperCase()}
            </Button>
          ))}
        </div>
        <nav className="flex w-full gap-1 overflow-x-auto border-b border-line pb-2">
          {TABS.map((id) => (
            <Button
              key={id}
              variant={id === tab ? 'secondary' : 'ghost'}
              className="shrink-0"
              aria-current={id === tab ? 'page' : undefined}
              onClick={() => open(id)}
            >
              {t(`nav.${id}`)}
            </Button>
          ))}
        </nav>
      </header>

      <main className="flex-1 py-2">
        <ErrorBoundary
          key={tab}
          fallback={
            <Panel className="flex flex-col items-start gap-3">
              <p role="alert">{t('common.loadError')}</p>
              <Button variant="primary" onClick={() => window.location.reload()}>
                {t('common.reload')}
              </Button>
            </Panel>
          }
        >
          <Suspense fallback={<p className="text-muted">…</p>}>
            {tab === 'home' && <Home onOpen={open} />}
            {tab === 'coordinates' && <CoordinatesTrainer />}
            {tab === 'tracking' && <PieceTracking />}
            {tab === 'blindfold' && <BlindfoldGame />}
            {tab === 'roadmap' && <Roadmap onOpen={open} />}
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="py-4 text-xs text-muted">{t('footer.engine')}</footer>
    </div>
  )
}

function Home({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-2xl text-lg text-muted">{t('home.lead')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {TABS.filter((tab) => tab !== 'home').map((tab) => (
          <Panel key={tab} className="flex flex-col items-start gap-3">
            <h2 className="text-lg font-semibold">{t(`nav.${tab}`)}</h2>
            <p className="flex-1 text-sm text-muted">{t(`home.${tab}`)}</p>
            <Button variant="primary" onClick={() => onOpen(tab)}>
              {t('common.start')}
            </Button>
          </Panel>
        ))}
      </div>
    </div>
  )
}
