import { useId, useState, type FormEvent } from 'react'
import { useSpeechChess } from '../hooks/useSpeechChess'
import { useI18n } from '../i18n/context'
import { parseMove } from '../utils/moveParser'
import { Button, Segmented } from './ui'

export interface MoveInputProps {
  /** position in which the typed/spoken move must be legal */
  fen: string
  onMove: (san: string) => void
  disabled?: boolean
}

interface Feedback {
  fen: string
  heard?: string
  illegal?: string
  candidates?: string[]
}

/** Text field + mic button + voice settings. */
export function MoveInput({ fen, onMove, disabled = false }: MoveInputProps) {
  const { lang, t } = useI18n()
  const [text, setText] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const inputId = useId()

  /** Returns true when a move was played. */
  const submit = (alternatives: string[], heard?: string): boolean => {
    if (disabled) return false
    const result = parseMove(alternatives, fen, lang)
    if (result.status === 'ok') {
      setFeedback({ fen, heard })
      onMove(result.san)
      return true
    }
    setFeedback(
      result.status === 'ambiguous'
        ? { fen, heard, candidates: result.candidates }
        : { fen, heard, illegal: alternatives[0] },
    )
    return false
  }

  const speech = useSpeechChess(lang, (alternatives) => submit(alternatives, alternatives[0]))

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() && submit([text.trim()])) setText('')
  }

  const pick = (san: string) => {
    setFeedback(null)
    setText('')
    onMove(san)
  }

  // Errors and choices belong to the position they were made in.
  const current = feedback?.fen === fen ? feedback : null
  const busy = speech.processing || (speech.engine === 'whisper' && speech.modelStatus === 'loading')

  return (
    <div className="flex flex-col gap-2">
      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          {t('voice.input.label')}
        </label>
        <input
          id={inputId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={disabled}
          placeholder={t('voice.input.placeholder')}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="min-h-10 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 py-2 text-base text-ink placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-40"
        />
        <Button type="submit" variant="primary" disabled={disabled || !text.trim()}>
          {t('voice.input.submit')}
        </Button>
        <Button
          variant={speech.listening ? 'danger' : 'secondary'}
          onClick={speech.listening ? speech.stop : speech.start}
          disabled={disabled || speech.processing || !speech.supported.recognition}
          aria-pressed={speech.listening}
          aria-label={t(speech.listening ? 'voice.mic.stop' : 'voice.mic.start')}
          title={t(speech.listening ? 'voice.mic.stop' : 'voice.mic.start')}
        >
          <span aria-hidden="true">{speech.listening ? '■' : '🎤'}</span>
        </Button>
      </form>

      <div aria-live="polite" className="flex flex-col gap-1 text-sm">
        {speech.listening && <p className="text-accent">{t('voice.status.listening')}</p>}
        {speech.processing && <p className="text-muted">{t('voice.status.processing')}</p>}
        {feedback?.heard && (
          <p className="text-muted">{t('voice.heard', { text: feedback.heard })}</p>
        )}
        {current?.illegal !== undefined && (
          <p className="text-danger">{t('voice.illegal', { text: current.illegal })}</p>
        )}
        {current?.candidates && (
          <div>
            <p className="mb-1">{t('voice.ambiguous')}</p>
            <div className="flex flex-wrap gap-1">
              {current.candidates.map((san) => (
                <Button key={san} onClick={() => pick(san)} disabled={disabled}>
                  {san}
                </Button>
              ))}
            </div>
          </div>
        )}
        {speech.error && <p className="text-danger">{t(speech.error)}</p>}
        {speech.engine === 'whisper' && speech.modelStatus === 'loading' && (
          <div className="text-muted">
            <p>{t('voice.model.loading', { progress: speech.progress })}</p>
            <progress className="w-full accent-accent" max={100} value={speech.progress} />
          </div>
        )}
      </div>

      <details className="rounded-md border border-line bg-panel2 px-3 py-2 text-sm">
        <summary className="cursor-pointer text-muted">{t('voice.settings.title')}</summary>
        <div className="mt-2 flex flex-col gap-3">
          <Segmented
            label={t('voice.settings.engine')}
            value={speech.engine}
            onChange={speech.setEngine}
            options={[
              { value: 'native', label: t('voice.settings.native') },
              { value: 'whisper', label: t('voice.settings.whisper') },
            ]}
          />
          <p className="text-muted">
            {t(speech.engine === 'whisper' ? 'voice.settings.whisperNote' : 'voice.settings.nativeNote')}
          </p>
          {!speech.supported.recognition && <p className="text-danger">{t('voice.error.unsupported')}</p>}
          {speech.engine === 'whisper' && speech.modelStatus === 'ready' && !busy && (
            <p className="text-accent">{t('voice.model.ready')}</p>
          )}
          <label className="flex min-h-10 items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={speech.ttsEnabled}
              disabled={!speech.supported.synthesis}
              onChange={(event) => speech.setTtsEnabled(event.target.checked)}
            />
            {t('voice.settings.tts')}
          </label>
        </div>
      </details>
    </div>
  )
}
