import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useI18n } from '../../i18n/context'
import type { Tab } from '../../types'
import { Button, Panel } from '../ui'
import { DAY_TABS, PLAN_KEY, TASKS_PER_DAY, taskId } from './plan'

export function Roadmap({ onOpen }: { onOpen: (tab: Tab) => void }) {
  const { t } = useI18n()
  const [done, setDone] = useLocalStorage<string[]>(PLAN_KEY, [])
  const [bestBlind] = useLocalStorage<number>('bct.bestBlindMove', 0)
  const total = DAY_TABS.length * TASKS_PER_DAY

  const toggle = (id: string) =>
    setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  return (
    <div className="flex flex-col gap-3">
      <Panel>
        <h1 className="text-xl font-bold">{t('roadmap.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('roadmap.progress', { done: done.length, total })}</p>
        <progress className="mt-2 h-2 w-full accent-accent" value={done.length} max={total} />
        {bestBlind > 0 && <p className="mt-2 text-sm">{t('roadmap.best', { n: bestBlind })}</p>}
        {done.length === total && <p className="mt-2 font-semibold text-accent">{t('roadmap.complete')}</p>}
      </Panel>

      {DAY_TABS.map((tab, d) => {
        const day = d + 1
        const ids = Array.from({ length: TASKS_PER_DAY }, (_, i) => taskId(day, i + 1))
        const complete = ids.every((id) => done.includes(id))
        return (
          <Panel key={day} className={complete ? 'border-accent/60' : ''}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">
                <span className="text-muted">{t('roadmap.day', { n: day })} · </span>
                {t(`roadmap.day${day}.title`)} {complete && <span className="text-accent">✓</span>}
              </h2>
              <Button onClick={() => onOpen(tab)}>{t('roadmap.open')}</Button>
            </div>
            <ul className="mt-2">
              {ids.map((id, i) => (
                <li key={id}>
                  <label className="flex cursor-pointer items-start gap-3 py-1.5 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-4 shrink-0 accent-accent"
                      checked={done.includes(id)}
                      onChange={() => toggle(id)}
                    />
                    <span className={done.includes(id) ? 'text-muted line-through' : ''}>
                      {t(`roadmap.day${day}.task${i + 1}`)}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Panel>
        )
      })}

      <Button
        variant="ghost"
        className="self-start"
        disabled={done.length === 0}
        onClick={() => window.confirm(t('roadmap.confirmReset')) && setDone([])}
      >
        {t('roadmap.reset')}
      </Button>
    </div>
  )
}
