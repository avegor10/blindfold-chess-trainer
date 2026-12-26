import type { Move } from 'chess.js'
import { useI18n } from '../../i18n/context'
import { describeMove } from '../../utils/describeMove'
import { Panel } from '../ui'
import { moveLabel } from './gameLogic'

/** Only the last two half-moves: the player has to remember the rest. */
export function MoveLog({ history }: { history: Move[] }) {
  const { t, lang } = useI18n()
  const first = Math.max(0, history.length - 2)

  return (
    <Panel>
      <div className="mb-2 text-xs uppercase tracking-wide text-muted">{t('blindfold.lastMoves')}</div>
      {history.length === 0 ? (
        <p className="text-sm text-muted">{t('blindfold.noMoves')}</p>
      ) : (
        <ol aria-live="polite" className="flex flex-col gap-1">
          {history.slice(first).map((move, i) => {
            const isLast = first + i === history.length - 1
            return (
              <li key={first + i} className={isLast ? 'text-2xl font-bold' : 'text-muted'}>
                {moveLabel(move, first + i)}
                <span className="ml-2 text-sm font-normal text-muted">{describeMove(move, lang)}</span>
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}
