import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useI18n } from '../../i18n/context'
import { Board } from '../Board'
import { BoardLayout, Button, Panel } from '../ui'
import { buildPgn, replay, userMoveCount, type GameResult, type SavedGame } from './gameLogic'

interface Props {
  game: SavedGame
  result: GameResult
  onNewGame: () => void
}

export function Review({ game, result, onNewGame }: Props) {
  const { t } = useI18n()
  const chess = useMemo(() => replay(game.moves), [game.moves])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const total = history.length
  const [ply, setPly] = useState(total)
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      if (event.key === 'ArrowRight') setPly((p) => Math.min(total, p + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  const current = ply > 0 ? history[ply - 1] : undefined
  const fen = current ? current.after : (history[0]?.before ?? chess.fen())
  const highlights: Record<string, CSSProperties> = {}
  if (current) highlights[current.from] = highlights[current.to] = { backgroundColor: 'rgba(205, 210, 106, 0.65)' }

  const outcome = result.winner === null ? 'draw' : result.winner === game.settings.color ? 'win' : 'loss'
  const pgn = buildPgn(game)

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(pgn)
      setCopy('done')
    } catch {
      setCopy('failed')
    }
  }

  const steps = [
    { label: '⏮', name: 'blindfold.first', to: 0 },
    { label: '◀', name: 'blindfold.prev', to: Math.max(0, ply - 1) },
    { label: '▶', name: 'blindfold.nextMove', to: Math.min(total, ply + 1) },
    { label: '⏭', name: 'blindfold.last', to: total },
  ]

  return (
    <BoardLayout
      board={<Board fen={fen} orientation={game.settings.color} highlights={highlights} />}
      side={
        <>
          <Panel>
            <h2 className="text-xl font-bold">{t(`blindfold.result.${outcome}`)}</h2>
            <p className="text-sm text-muted">{t(`blindfold.reason.${result.kind}`)}</p>
            <p className="mt-2 text-sm">{t('blindfold.played', { n: userMoveCount(total, game.settings.color) })}</p>
            {game.settings.level === 'pure' && <p className="text-sm">{t('blindfold.peeks', { n: game.peeks })}</p>}
          </Panel>

          <div className="grid grid-cols-4 gap-1">
            {steps.map((step) => (
              <Button key={step.name} aria-label={t(step.name)} title={t(step.name)} onClick={() => setPly(step.to)}>
                {step.label}
              </Button>
            ))}
          </div>

          <Panel className="max-h-56 overflow-y-auto">
            {total === 0 ? (
              <p className="text-sm text-muted">{t('blindfold.noMoves')}</p>
            ) : (
              <ol className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-1 text-sm">
                {history.map((move, i) => (
                  <li key={i} className="contents">
                    {i % 2 === 0 && <span className="text-muted">{i / 2 + 1}.</span>}
                    <button
                      type="button"
                      aria-current={ply === i + 1}
                      onClick={() => setPly(i + 1)}
                      className={`rounded px-2 py-1 text-left ${ply === i + 1 ? 'bg-accent text-black' : 'hover:bg-panel2'}`}
                    >
                      {move.san}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Button onClick={copyPgn}>{t(copy === 'done' ? 'blindfold.copied' : 'blindfold.copyPgn')}</Button>
          {copy === 'failed' && (
            <textarea
              readOnly
              rows={6}
              value={pgn}
              aria-label="PGN"
              onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded-md border border-line bg-panel2 p-2 text-xs"
            />
          )}
          <Button variant="primary" onClick={onNewGame}>
            {t('blindfold.newGame')}
          </Button>
        </>
      }
    />
  )
}
