import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useI18n } from '../../i18n/context'
import type { BlindLevel } from '../../types'
import { DIFFICULTIES } from '../../utils/difficulty'
import { Button, Panel, Segmented } from '../ui'
import { resolveColor, type ColorChoice, type FadeAfter, type GameSettings } from './gameLogic'

interface SetupState {
  color: ColorChoice
  difficulty: number
  level: BlindLevel
  fadeAfter: FadeAfter
}

const LEVELS: BlindLevel[] = ['fog', 'fade', 'pure']

export function SetupScreen({ onStart }: { onStart: (settings: GameSettings) => void }) {
  const { t } = useI18n()
  const [setup, setSetup] = useLocalStorage<SetupState>('bct.blindfoldSetup', {
    color: 'w',
    difficulty: DIFFICULTIES[0].id,
    level: 'fog',
    fadeAfter: 10,
  })
  const [best] = useLocalStorage<number>('bct.bestBlindMove', 0)
  const update = (patch: Partial<SetupState>) => setSetup((prev) => ({ ...prev, ...patch }))

  return (
    <Panel className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div>
        <h2 className="text-xl font-bold">{t('blindfold.title')}</h2>
        <p className="text-sm text-muted">{t('blindfold.subtitle')}</p>
        {best > 0 && <p className="mt-1 text-sm text-accent">{t('blindfold.best', { n: best })}</p>}
      </div>

      <Segmented<ColorChoice>
        label={t('blindfold.color')}
        value={setup.color}
        onChange={(color) => update({ color })}
        options={[
          { value: 'w', label: t('common.white') },
          { value: 'b', label: t('common.black') },
          { value: 'random', label: t('blindfold.random') },
        ]}
      />

      <Segmented<number>
        label={t('blindfold.difficulty')}
        value={setup.difficulty}
        onChange={(difficulty) => update({ difficulty })}
        options={DIFFICULTIES.map((d) => ({
          value: d.id,
          label: `${t(`blindfold.level.${d.id}`)} · ~${d.elo}`,
        }))}
      />

      <div>
        <div className="mb-1 text-xs uppercase tracking-wide text-muted">{t('blindfold.blindness')}</div>
        <div role="group" aria-label={t('blindfold.blindness')} className="grid gap-2 sm:grid-cols-3">
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={setup.level === level}
              onClick={() => update({ level })}
              className={`rounded-lg border p-3 text-left transition ${
                setup.level === level ? 'border-accent bg-panel2' : 'border-line hover:bg-panel2'
              }`}
            >
              <span className="block font-semibold">{t(`blindfold.mode.${level}`)}</span>
              <span className="block text-xs text-muted">{t(`blindfold.mode.${level}.hint`)}</span>
            </button>
          ))}
        </div>
      </div>

      {setup.level === 'fade' && (
        <Segmented<FadeAfter>
          label={t('blindfold.fadeAfter')}
          value={setup.fadeAfter}
          onChange={(fadeAfter) => update({ fadeAfter })}
          options={([5, 10, 15] as const).map((n) => ({ value: n, label: String(n) }))}
        />
      )}

      <Button variant="primary" onClick={() => onStart({ ...setup, color: resolveColor(setup.color) })}>
        {t('common.start')}
      </Button>
    </Panel>
  )
}
