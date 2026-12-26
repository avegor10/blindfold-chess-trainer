import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useSpeechChess } from '../../hooks/useSpeechChess'
import { useI18n } from '../../i18n/context'
import { describeMove } from '../../utils/describeMove'
import { parseSquare } from '../../utils/moveParser'
import { playMoveSound, playSound } from '../../utils/sound'
import { Board } from '../Board'
import { BoardLayout, Button, Panel, Segmented } from '../ui'
import { generateSeries, type Series } from './logic'
import { questionText, spokenSquare } from './phrases'

type Phase = 'idle' | 'memorize' | 'dictate' | 'question' | 'result'

const MEMORIZE_MS = 3000
const MOVE_MS = 3200

const good: CSSProperties = { backgroundColor: 'rgba(129, 182, 76, 0.85)' }
const bad: CSSProperties = { backgroundColor: 'rgba(214, 92, 79, 0.85)' }

export function PieceTracking() {
  const { t, lang } = useI18n()
  const [length, setLength] = useLocalStorage('bct.tracking.length', 4)
  const [stats, setStats] = useLocalStorage('bct.tracking.stats', { streak: 0, best: 0, correct: 0, total: 0 })
  const [phase, setPhase] = useState<Phase>('idle')
  const [series, setSeries] = useState<Series | null>(null)
  const [step, setStep] = useState(0)
  const [answer, setAnswer] = useState('')
  const [input, setInput] = useState('')
  const [unknown, setUnknown] = useState(false)

  // Guards against a second answer (click + voice) before the re-render.
  const openRef = useRef(false)

  const submit = (square: string) => {
    if (phase !== 'question' || !openRef.current || !series) return
    openRef.current = false
    const ok = square === series.target.square
    speech.stop()
    speech.cancelSpeech()
    playSound(ok ? 'success' : 'error')
    setStats((prev) => {
      const streak = ok ? prev.streak + 1 : 0
      return { streak, best: Math.max(prev.best, streak), correct: prev.correct + (ok ? 1 : 0), total: prev.total + 1 }
    })
    setAnswer(square)
    setPhase('result')
  }

  const submitText = (text: string | string[]) => {
    if (phase !== 'question') return
    const square = parseSquare(text, lang)
    setUnknown(!square)
    if (square) submit(square)
  }

  const speech = useSpeechChess(lang, submitText)

  // The hook's functions may change identity on every render; timers must not restart because of that.
  const speechRef = useRef(speech)
  useEffect(() => {
    speechRef.current = speech
  })

  const silence = useCallback(() => {
    speechRef.current.stop()
    speechRef.current.cancelSpeech()
  }, [])

  useEffect(() => silence, [silence])

  useEffect(() => {
    if (phase !== 'memorize') return
    const timer = window.setTimeout(() => setPhase('dictate'), MEMORIZE_MS)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'dictate' || !series) return
    const move = series.moves[step]
    speechRef.current.cancelSpeech()
    speechRef.current.speak(`${t(`tracking.side.${move.color}`)}: ${describeMove(move, lang)}`)
    playMoveSound(move)
    const timer = window.setTimeout(() => {
      if (step + 1 < series.moves.length) setStep(step + 1)
      else {
        openRef.current = true
        setPhase('question')
      }
    }, MOVE_MS)
    return () => window.clearTimeout(timer)
  }, [phase, step, series, lang, t])

  useEffect(() => {
    if (phase !== 'question' || !series) return
    speechRef.current.cancelSpeech()
    speechRef.current.speak(questionText(series.target, t, spokenSquare(series.target.start, lang)))
  }, [phase, series, lang, t])

  const reset = () => {
    silence()
    setStep(0)
    setAnswer('')
    setInput('')
    setUnknown(false)
  }

  const start = () => {
    reset()
    setSeries(generateSeries(length))
    setPhase('memorize')
  }

  const stop = () => {
    reset()
    setPhase('idle')
  }

  const replay = () => {
    reset()
    setPhase('dictate')
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!input.trim()) return
    submitText(input)
    setInput('')
  }

  const target = series?.target
  const correct = answer === target?.square

  const highlights: Record<string, CSSProperties> = {}
  if (phase === 'result' && target?.square) {
    if (!correct) highlights[answer] = bad
    highlights[target.square] = good
  }

  let board
  if (phase === 'memorize') board = <Board fen={series?.startFen} />
  else if (phase === 'question') board = <Board notation={false} onSquareClick={submit} />
  else if (phase === 'result') board = <Board fen={series?.finalFen} highlights={highlights} />
  else if (phase === 'dictate' && series) {
    const move = series.moves[step]
    board = (
      <Panel className="flex aspect-square w-full flex-col items-center justify-center gap-3 text-center">
        <div className="text-sm text-muted">{t('tracking.moveOf', { n: step + 1, total: series.moves.length })}</div>
        <div className="text-lg text-muted">{t(`tracking.side.${move.color}`)}</div>
        <div className="text-3xl font-bold" aria-live="assertive">
          {describeMove(move, lang)}
        </div>
      </Panel>
    )
  } else board = <Board />

  return (
    <BoardLayout
      board={board}
      side={
        <>
          <Panel>
            <h2 className="text-lg font-bold">{t('tracking.title')}</h2>
            {phase === 'idle' && <p className="mt-1 text-sm text-muted">{t('tracking.intro')}</p>}
            {phase === 'memorize' && <p className="mt-1 text-accent">{t('tracking.memorize')}</p>}
          </Panel>

          {phase === 'question' && target && (
            <Panel className="flex flex-col gap-3">
              <p className="text-lg font-semibold">{questionText(target, t)}</p>
              <p className="text-sm text-muted">{t('tracking.answerHint')}</p>
              <form className="flex gap-2" onSubmit={onSubmit}>
                <input
                  className="min-h-10 min-w-0 flex-1 rounded-md border border-line bg-panel2 px-3 text-base"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={t('tracking.placeholder')}
                  aria-label={t('tracking.answerHint')}
                  autoComplete="off"
                  autoCapitalize="off"
                />
                <Button type="submit" variant="primary">
                  {t('tracking.check')}
                </Button>
              </form>
              {(speech.supported.recognition || speech.engine === 'whisper') && (
                <Button
                  disabled={speech.processing}
                  onClick={() => {
                    if (speech.listening) speech.stop()
                    else {
                      speech.cancelSpeech()
                      speech.start()
                    }
                  }}
                >
                  {t(speech.listening ? 'tracking.listening' : 'tracking.listen')}
                </Button>
              )}
              {unknown && <p className="text-sm text-danger">{t('tracking.unknown')}</p>}
              {speech.error && <p className="text-sm text-danger">{t(speech.error)}</p>}
              <Button onClick={replay}>{t('tracking.replay')}</Button>
            </Panel>
          )}

          {phase === 'result' && target?.square && series && (
            <Panel className="flex flex-col gap-2">
              <p className="text-sm text-muted">{questionText(target, t)}</p>
              <p className={`text-lg font-semibold ${correct ? 'text-accent' : 'text-danger'}`} aria-live="polite">
                {t(correct ? 'tracking.correct' : 'tracking.wrong', { answer, square: target.square })}
              </p>
              <div className="text-xs uppercase tracking-wide text-muted">{t('tracking.moves')}</div>
              <ol className="list-decimal pl-5 text-sm">
                {series.moves.map((move, i) => (
                  <li key={i}>
                    {t(`tracking.side.${move.color}`)}: {describeMove(move, lang)}{' '}
                    <span className="font-mono text-muted">({move.san})</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}

          <Panel className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['tracking.streak', stats.streak],
                ['tracking.best', stats.best],
                ['tracking.total', `${stats.correct}/${stats.total}`],
              ] as const
            ).map(([key, value]) => (
              <div key={key}>
                <div className="font-mono text-2xl font-bold">{value}</div>
                <div className="text-xs text-muted">{t(key)}</div>
              </div>
            ))}
          </Panel>

          <Panel className="flex flex-col gap-3">
            {(phase === 'idle' || phase === 'result') && (
              <Segmented
                label={t('tracking.length')}
                value={length}
                options={[3, 4, 5, 6].map((n) => ({ value: n, label: n }))}
                onChange={setLength}
              />
            )}
            {speech.supported.synthesis && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={speech.ttsEnabled}
                  onChange={(event) => speech.setTtsEnabled(event.target.checked)}
                />
                {t('tracking.voiceOn')}
              </label>
            )}
            {phase === 'idle' && (
              <Button variant="primary" onClick={start}>
                {t('common.start')}
              </Button>
            )}
            {phase === 'result' && (
              <Button variant="primary" onClick={start}>
                {t('common.next')}
              </Button>
            )}
            {phase !== 'idle' && (
              <Button variant="danger" onClick={stop}>
                {t('common.stop')}
              </Button>
            )}
          </Panel>
        </>
      }
    />
  )
}
