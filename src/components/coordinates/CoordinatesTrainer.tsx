import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useI18n } from '../../i18n/context'
import type { PlayerColor } from '../../types'
import { playSound } from '../../utils/sound'
import { Board } from '../Board'
import { BoardLayout, Button, Panel, Segmented } from '../ui'
import { accuracy, randomColor, randomSquare, remainingMs, squareShade, type SquareShade } from './logic'

type Mode = 'color' | 'click'
type Side = PlayerColor | 'random'
type Status = 'idle' | 'running' | 'done'

interface Round {
  square: string
  score: number
  mistakes: number
}

interface Flash {
  ok: boolean
  square: string
  clicked?: string
  id: number
}

const good: CSSProperties = { backgroundColor: 'rgba(129, 182, 76, 0.85)' }
const bad: CSSProperties = { backgroundColor: 'rgba(214, 92, 79, 0.85)' }

export function CoordinatesTrainer() {
  const { t } = useI18n()
  const [mode, setMode] = useState<Mode>('color')
  const [duration, setDuration] = useState<30 | 60>(30)
  const [side, setSide] = useState<Side>('w')
  const [orientation, setOrientation] = useState<PlayerColor>('w')
  const [status, setStatus] = useState<Status>('idle')
  const [timeLeft, setTimeLeft] = useState(0)
  const [round, setRound] = useState<Round>({ square: 'a1', score: 0, mistakes: 0 })
  const [flash, setFlash] = useState<Flash | null>(null)
  const [newBest, setNewBest] = useState(false)
  const [best, setBest] = useLocalStorage<Record<string, number>>('bct.coords.best', {})

  // Mirrors of state for the timer and key handlers, which must never read stale values.
  const roundRef = useRef(round)
  const deadlineRef = useRef(0)
  const bestKey = `${mode}-${duration}`

  const finish = useCallback(() => {
    const { score } = roundRef.current
    setStatus('done')
    setTimeLeft(0)
    setFlash(null)
    setNewBest(score > (best[bestKey] ?? 0))
    if (score > (best[bestKey] ?? 0)) setBest((prev) => ({ ...prev, [bestKey]: score }))
    playSound('end')
  }, [best, bestKey, setBest])

  useEffect(() => {
    if (status !== 'running') return
    const timer = window.setInterval(() => {
      const left = remainingMs(deadlineRef.current, performance.now())
      if (left === 0) finish()
      else setTimeLeft(left)
    }, 100)
    return () => window.clearInterval(timer)
  }, [status, finish])

  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(null), 600)
    return () => window.clearTimeout(timer)
  }, [flash])

  const update = (next: Round) => {
    roundRef.current = next
    setRound(next)
  }

  const start = () => {
    update({ square: randomSquare(), score: 0, mistakes: 0 })
    setOrientation(side === 'random' ? randomColor() : side)
    deadlineRef.current = performance.now() + duration * 1000
    setTimeLeft(duration * 1000)
    setFlash(null)
    setNewBest(false)
    setStatus('running')
  }

  const stop = () => {
    setStatus('idle')
    setFlash(null)
  }

  const answer = useCallback((ok: boolean, clicked?: string) => {
    const current = roundRef.current
    const next = {
      square: randomSquare(current.square),
      score: current.score + (ok ? 1 : 0),
      mistakes: current.mistakes + (ok ? 0 : 1),
    }
    roundRef.current = next
    setRound(next)
    setFlash({ ok, square: current.square, clicked, id: performance.now() })
    playSound(ok ? 'success' : 'error')
  }, [])

  const answerShade = useCallback(
    (shade: SquareShade) => {
      if (performance.now() >= deadlineRef.current) return
      answer(squareShade(roundRef.current.square) === shade)
    },
    [answer],
  )

  const answerClick = (square: string) => {
    if (status !== 'running' || performance.now() >= deadlineRef.current) return
    answer(square === roundRef.current.square, square)
  }

  useEffect(() => {
    if (status !== 'running' || mode !== 'color') return
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      // event.code is layout independent, so L / D also work with a Russian layout.
      const light = event.code === 'KeyL' || event.code === 'ArrowLeft'
      const dark = event.code === 'KeyD' || event.code === 'ArrowRight'
      if (!light && !dark) return
      event.preventDefault()
      answerShade(light ? 'light' : 'dark')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, mode, answerShade])

  const running = status === 'running'

  const highlights: Record<string, CSSProperties> = {}
  if (flash && mode === 'click') {
    if (flash.clicked && !flash.ok) highlights[flash.clicked] = bad
    highlights[flash.square] = good
  }

  const prompt = (
    <div className="text-center">
      <div className="text-xs uppercase tracking-wide text-muted">
        {t(mode === 'color' ? 'coords.askColor' : 'coords.askClick')}
      </div>
      <div className="font-mono text-6xl font-bold">{running ? round.square : '–'}</div>
    </div>
  )

  const flashRing = flash ? (flash.ok ? 'ring-4 ring-accent' : 'ring-4 ring-danger') : ''

  const board =
    mode === 'click' ? (
      <div className={`rounded-md ${flashRing}`}>
        <Board orientation={orientation} notation={false} onSquareClick={answerClick} highlights={highlights} />
      </div>
    ) : (
      <Panel className={`flex min-h-64 flex-col items-center justify-center gap-6 ${flashRing}`}>
        {prompt}
        <div className="grid w-full max-w-sm grid-cols-2 gap-3">
          <Button
            className="min-h-16 bg-[#f0d9b5]! text-lg text-black!"
            disabled={!running}
            onClick={() => answerShade('light')}
          >
            {t('coords.light')}
          </Button>
          <Button
            className="min-h-16 bg-[#b58863]! text-lg text-black!"
            disabled={!running}
            onClick={() => answerShade('dark')}
          >
            {t('coords.dark')}
          </Button>
        </div>
        <div className="text-center text-xs text-muted">{t('coords.keys')}</div>
        <div className="min-h-5 text-sm font-semibold" aria-live="polite">
          {flash && (
            <span className={flash.ok ? 'text-accent' : 'text-danger'}>
              {t(`coords.was.${squareShade(flash.square)}`, { square: flash.square })}
            </span>
          )}
        </div>
      </Panel>
    )

  return (
    <BoardLayout
      board={board}
      side={
        <>
          {mode === 'click' && (
            <Panel>
              {prompt}
              {running && (
                <div className="mt-1 text-center text-sm text-muted">
                  {t(orientation === 'w' ? 'coords.viewWhite' : 'coords.viewBlack')}
                </div>
              )}
            </Panel>
          )}
          <Panel className="grid grid-cols-4 gap-2 text-center">
            {(
              [
                ['coords.time', status === 'idle' ? duration : Math.ceil(timeLeft / 1000)],
                ['coords.score', round.score],
                ['coords.mistakes', round.mistakes],
                ['coords.accuracy', `${accuracy(round.score, round.mistakes)}%`],
              ] as const
            ).map(([key, value]) => (
              <div key={key}>
                <div className="font-mono text-2xl font-bold">{value}</div>
                <div className="text-xs text-muted">{t(key)}</div>
              </div>
            ))}
          </Panel>
          {status === 'done' && (
            <Panel className="text-center">
              <div className="text-lg font-semibold">{t('coords.over', { score: round.score })}</div>
              {newBest && <div className="text-accent">{t('coords.newBest')}</div>}
            </Panel>
          )}
          <Panel className="flex flex-col gap-3">
            {!running && (
              <>
                <Segmented
                  label={t('coords.mode')}
                  value={mode}
                  options={[
                    { value: 'color', label: t('coords.mode.color') },
                    { value: 'click', label: t('coords.mode.click') },
                  ]}
                  onChange={(value) => {
                    setMode(value)
                    setStatus('idle')
                  }}
                />
                <Segmented
                  label={t('coords.duration')}
                  value={duration}
                  options={[
                    { value: 30, label: t('coords.seconds', { n: 30 }) },
                    { value: 60, label: t('coords.seconds', { n: 60 }) },
                  ]}
                  onChange={(value) => {
                    setDuration(value)
                    setStatus('idle')
                  }}
                />
                {mode === 'click' && (
                  <Segmented<Side>
                    label={t('coords.side')}
                    value={side}
                    options={[
                      { value: 'w', label: t('common.white') },
                      { value: 'b', label: t('common.black') },
                      { value: 'random', label: t('coords.side.random') },
                    ]}
                    onChange={(value) => {
                      setSide(value)
                      if (value !== 'random') setOrientation(value)
                    }}
                  />
                )}
              </>
            )}
            <Button variant={running ? 'danger' : 'primary'} onClick={running ? stop : start}>
              {t(running ? 'common.stop' : 'common.start')}
            </Button>
            <div className="text-center text-sm text-muted">{t('coords.best', { score: best[bestKey] ?? 0 })}</div>
          </Panel>
        </>
      }
    />
  )
}
