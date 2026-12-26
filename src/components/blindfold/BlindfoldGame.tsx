import { useEffect, useMemo, useState } from 'react'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useSpeechChess } from '../../hooks/useSpeechChess'
import { useI18n } from '../../i18n/context'
import { getResult, replay, sanitizeGame, userMoveCount, type SavedGame } from './gameLogic'
import { GameScreen } from './GameScreen'
import { Review } from './Review'
import { SetupScreen } from './SetupScreen'

const BEST_KEY = 'bct.bestBlindMove'

function saveBestBlindMove(moveNumber: number) {
  try {
    const best = Number(JSON.parse(localStorage.getItem(BEST_KEY) ?? '0')) || 0
    if (moveNumber > best) localStorage.setItem(BEST_KEY, JSON.stringify(moveNumber))
  } catch {
    // storage blocked: the record is simply not kept
  }
}

export function BlindfoldGame() {
  const { lang } = useI18n()
  // Lives here so speech is not cut off when the game screen gives way to the review.
  const { speak, cancelSpeech } = useSpeechChess(lang)
  const [retries, setRetries] = useState(0)
  const [stored, setGame] = useLocalStorage<SavedGame | null>('bct.blindfoldGame', null)
  const game = useMemo(() => sanitizeGame(stored), [stored])
  const chess = useMemo(() => replay(game?.moves ?? []), [game])
  const result = game ? getResult(chess, game.resigned, game.settings.color) : null

  useEffect(() => {
    if (game?.settings.level === 'pure') saveBestBlindMove(userMoveCount(game.moves.length, game.settings.color))
  }, [game])

  const leave = () => {
    cancelSpeech()
    setGame(null)
  }

  if (!game) {
    return (
      <SetupScreen
        onStart={(settings) => setGame({ id: Date.now(), settings, moves: [], peeks: 0, resigned: false })}
      />
    )
  }
  if (result) return <Review key={game.id} game={game} result={result} onNewGame={leave} />
  return (
    <GameScreen
      key={`${game.id}-${retries}`}
      game={game}
      setGame={setGame}
      speak={speak}
      cancelSpeech={cancelSpeech}
      onRetry={() => setRetries((n) => n + 1)}
    />
  )
}
