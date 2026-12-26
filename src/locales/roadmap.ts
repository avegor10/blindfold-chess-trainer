import type { Dict, LocaleModule } from '../types'

// Each day: title, then three tasks.
const days: Record<'en' | 'ru', [string, string, string, string][]> = {
  en: [
    ['Board geography', 'Coordinates, colour mode: 5 rounds of 30 s', 'Say the colour of every square on the a-file and h-file from memory', 'Score 15+ correct in one 60 s round'],
    ['Finding squares', 'Coordinates, click mode as White: 5 rounds', 'Click mode as Black: 5 rounds', 'Recite both long diagonals without a board'],
    ['Following one piece', 'Piece tracking with 3 moves: 10 exercises', 'Name all squares a knight reaches from b1, g1 and d4', 'Get 5 answers right in a row'],
    ['Longer lines', 'Piece tracking with 5–6 moves: 10 exercises', 'Play a game in Fog mode up to move 15', 'Say the colour of any square within 2 seconds'],
    ['Fading board', 'Fade Out mode, pieces visible for 10 moves', 'Fade Out mode, pieces visible for 5 moves', 'After each game replay the moments you got lost'],
    ['Pure blindfold', 'Play a blindfold game up to move 10', 'Use no more than 5 peeks', 'Dictate your moves by voice at least once'],
    ['The exam', 'Warm up: one round of coordinates and 5 tracking exercises', 'Play a blindfold game up to move 20', 'Review the game and note what to train next'],
  ],
  ru: [
    ['География доски', 'Координаты, режим цвета: 5 раундов по 30 с', 'По памяти назовите цвет всех полей вертикалей a и h', 'Наберите 15+ верных ответов за раунд в 60 с'],
    ['Поиск клеток', 'Координаты, клик по клетке за белых: 5 раундов', 'Клик по клетке за чёрных: 5 раундов', 'Назовите поля обеих больших диагоналей без доски'],
    ['Следим за фигурой', 'Слежение на 3 хода: 10 упражнений', 'Назовите все поля, куда конь ходит с b1, g1 и d4', 'Дайте 5 верных ответов подряд'],
    ['Длинные варианты', 'Слежение на 5–6 ходов: 10 упражнений', 'Сыграйте партию в режиме «Туман» до 15-го хода', 'Называйте цвет любого поля за 2 секунды'],
    ['Доска гаснет', 'Режим «Исчезновение»: фигуры видны 10 ходов', 'Режим «Исчезновение»: фигуры видны 5 ходов', 'После партии разберите моменты, где вы сбились'],
    ['Полная темнота', 'Сыграйте вслепую до 10-го хода', 'Используйте не больше 5 подглядываний', 'Хотя бы раз диктуйте ходы голосом'],
    ['Экзамен', 'Разминка: раунд координат и 5 упражнений на слежение', 'Сыграйте вслепую до 20-го хода', 'Разберите партию и запишите, что тренировать дальше'],
  ],
}

function build(lang: 'en' | 'ru'): Dict {
  const dict: Dict = {}
  days[lang].forEach(([title, ...tasks], d) => {
    dict[`roadmap.day${d + 1}.title`] = title
    tasks.forEach((task, i) => (dict[`roadmap.day${d + 1}.task${i + 1}`] = task))
  })
  return dict
}

export const roadmap: LocaleModule = {
  en: {
    ...build('en'),
    'roadmap.title': '7-day training plan',
    'roadmap.day': 'Day {n}',
    'roadmap.progress': '{done} of {total} tasks done',
    'roadmap.open': 'Open trainer',
    'roadmap.reset': 'Reset progress',
    'roadmap.confirmReset': 'Reset all progress?',
    'roadmap.best': 'Longest blindfold game: move {n}',
    'roadmap.complete': 'Plan complete. You can play blindfold!',
  },
  ru: {
    ...build('ru'),
    'roadmap.title': 'План обучения на 7 дней',
    'roadmap.day': 'День {n}',
    'roadmap.progress': 'Выполнено {done} из {total}',
    'roadmap.open': 'Открыть тренажёр',
    'roadmap.reset': 'Сбросить прогресс',
    'roadmap.confirmReset': 'Сбросить весь прогресс?',
    'roadmap.best': 'Самая длинная партия вслепую: {n}-й ход',
    'roadmap.complete': 'План выполнен. Вы играете вслепую!',
  },
}
