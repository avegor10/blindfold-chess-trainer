import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useStockfish } from '../../hooks/useStockfish'
import { useI18n } from '../../i18n/context'
import { describeMove } from '../../utils/describeMove'
import { playMoveSound, playSound } from '../../utils/sound'
import { Board } from '../Board'
import { MoveInput } from '../MoveInput'
import { BoardLayout, Button, Panel } from '../ui'
import { getResult, moveFromSquares, pieceMode, replay, type SavedGame } from './gameLogic'
import { MoveLog } from './MoveLog'

const PEEK_MS = 2000
const BOT_DELAY_MS = 350

interface Props {
  game: SavedGame
  setGame: (next: (prev: SavedGame | null) => SavedGame | null) => void
  speak: (text: string) => void
  cancelSpeech: () => void
  /** remounts the screen, which also restarts a failed engine */
  onRetry: () => void
}

export function GameScreen({ game, setGame, speak, cancelSpeech, onRetry }: Props) {
  const { t, lang } = useI18n()
  const engine = useStockfish()
  const [selected, setSelected] = useState<string | null>(null)
  const [peeking, setPeeking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [botFailed, setBotFailed] = useState(false)

  const { settings, moves } = game
  const chess = useMemo(() => replay(moves), [moves])
  const history = useMemo(() => chess.history({ verbose: true }), [chess])
  const fen = chess.fen()
  const userTurn = chess.turn() === settings.color
  const mode = pieceMode(settings, moves.length)

  // Latest values for the async bot reply, so the request effect only restarts on a new position.
  const latest = useRef({ engine, speak, lang, moves })
  useEffect(() => {
    latest.current = { engine, speak, lang, moves }
  })

  /** Appends a move if it is legal and the game has not moved on in the meantime. */
  const commit = (base: string[], input: string | { from: string; to: string; promotion?: string }) => {
    const next = replay(base)
    let move
    try {
      move = next.move(input)
    } catch {
      return null
    }
    setGame((prev) =>
      prev && prev.id === game.id && !prev.resigned && prev.moves.length === base.length
        ? { ...prev, moves: [...base, move.san] }
        : prev,
    )
    playMoveSound(move)
    if (getResult(next, false, settings.color)) playSound('end')
    setSelected(null)
    return move
  }
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  })

  useEffect(() => {
    if (userTurn) return
    let cancelled = false
    const timer = setTimeout(() => {
      latest.current.engine.getMove(fen, settings.difficulty).then(
        (reply) => {
          if (cancelled) return
          const move = commitRef.current(latest.current.moves, reply)
          if (move) latest.current.speak(describeMove(move, latest.current.lang))
          else setBotFailed(true)
        },
        () => {
          if (!cancelled) setBotFailed(true)
        },
      )
    }, BOT_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
      latest.current.engine.stop()
    }
  }, [fen, userTurn, settings.difficulty])

  useEffect(() => {
    if (!peeking) return
    const timer = setTimeout(() => setPeeking(false), PEEK_MS)
    return () => clearTimeout(timer)
  }, [peeking])

  const userMove = (san: string) => {
    if (!userTurn) return
    cancelSpeech()
    commit(moves, san)
  }

  const onDrop = (from: string, to: string) => {
    const san = userTurn ? moveFromSquares(moves, from, to) : null
    if (san) userMove(san)
    return san !== null
  }

  // Selection deliberately ignores what stands on the square, so it cannot leak hidden pieces.
  const onSquareClick = (square: string) => {
    if (!userTurn) return
    if (selected === square) setSelected(null)
    else if (!selected || !onDrop(selected, square)) setSelected(square)
  }

  const peek = () => {
    setPeeking(true)
    setGame((prev) => (prev && prev.id === game.id ? { ...prev, peeks: prev.peeks + 1 } : prev))
  }

  const resign = () => {
    cancelSpeech()
    playSound('end')
    setGame((prev) => (prev && prev.id === game.id ? { ...prev, resigned: true } : prev))
  }

  const highlights: Record<string, CSSProperties> = {}
  const last = history.at(-1)
  if (last && mode !== 'hidden') {
    highlights[last.from] = highlights[last.to] = { backgroundColor: 'rgba(205, 210, 106, 0.65)' }
  }
  if (selected) highlights[selected] = { backgroundColor: 'rgba(129, 182, 76, 0.8)' }

  const failed = !userTurn && (botFailed || Boolean(engine.error))
  const status = failed
    ? t('blindfold.engineError')
    : userTurn
      ? t(chess.isCheck() ? 'blindfold.yourTurnCheck' : 'blindfold.yourTurn')
      : t(engine.ready ? 'blindfold.thinking' : 'blindfold.loading')

  const statusPanel = (
    <Panel className="flex flex-col gap-2">
      <div className="text-xs text-muted">
        {t(`blindfold.mode.${settings.level}`)} · {t(`blindfold.level.${settings.difficulty}`)} ·{' '}
        {t(settings.color === 'w' ? 'common.white' : 'common.black')} ·{' '}
        {t('blindfold.moveNumber', { n: chess.moveNumber() })}
      </div>
      <p role="status" className={`font-semibold ${failed ? 'text-danger' : ''}`}>
        {status}
      </p>
      {failed && (
        <Button onClick={onRetry}>{t('blindfold.retry')}</Button>
      )}
      {settings.level === 'fade' && mode === 'normal' && (
        <p className="text-sm text-muted">
          {t('blindfold.fadeIn', { n: settings.fadeAfter - Math.floor(moves.length / 2) })}
        </p>
      )}
      {mode === 'hidden' && <p className="text-sm text-muted">{t('blindfold.faded')}</p>}
    </Panel>
  )

  const resignControls = confirming ? (
    <Panel className="flex flex-wrap items-center gap-2">
      <span className="w-full text-sm">{t('blindfold.resignConfirm')}</span>
      <Button variant="danger" onClick={resign}>
        {t('blindfold.resignYes')}
      </Button>
      <Button onClick={() => setConfirming(false)}>{t('blindfold.resignNo')}</Button>
    </Panel>
  ) : (
    <Button variant="ghost" onClick={() => setConfirming(true)}>
      {t('blindfold.resign')}
    </Button>
  )

  const controls = (
    <>
      {statusPanel}
      <MoveLog history={history} />
      <MoveInput fen={fen} onMove={userMove} disabled={!userTurn} />
      {settings.level === 'pure' && (
        <>
          <Button onClick={peek} disabled={peeking}>
            {t('blindfold.peek')}
          </Button>
          <p className="text-center text-sm text-muted">{t('blindfold.peeks', { n: game.peeks })}</p>
        </>
      )}
      {resignControls}
    </>
  )

  if (mode === null) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-3">
        {peeking && <Board fen={fen} orientation={settings.color} />}
        {controls}
      </div>
    )
  }

  return (
    <BoardLayout
      board={
        <Board
          fen={fen}
          orientation={settings.color}
          pieces={mode}
          highlights={highlights}
          onSquareClick={onSquareClick}
          onDrop={onDrop}
        />
      }
      side={controls}
    />
  )
}
