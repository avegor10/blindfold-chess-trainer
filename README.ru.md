# ♞ Тренажёр шахмат вслепую

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![No API keys](https://img.shields.io/badge/API--%D0%BA%D0%BB%D1%8E%D1%87%D0%B8-%D0%BD%D0%B5%20%D0%BD%D1%83%D0%B6%D0%BD%D1%8B-brightgreen)

Научитесь играть в шахматы вслепую. Всё работает прямо в браузере: без сервера, регистрации и API-ключей. Интерфейс и голосовые команды — на русском и английском.

[English version](README.md)

## Возможности

| Модуль | Что тренирует |
| --- | --- |
| **Координаты и цвет** | Раунды по 30/60 с: назвать цвет поля или найти его на пустой доске без подписей (за белых или чёрных) |
| **Слежение за фигурой** | 3 секунды на позицию, затем 3–6 ходов в уме и вопрос, где сейчас фигура |
| **Плавное ослепление** | Партия против Stockfish в три этапа: *«Туман»* (одинаковые кружки), *«Исчезновение»* (фигуры пропадают после N ходов), *«Полная темнота»* (доски нет, подглядывания считаются) |
| **План на 7 дней** | Чек-лист от географии доски до партии вслепую до 20-го хода |

- **Голос:** Web Speech API для распознавания и озвучки ходов бота; если нативного распознавания нет, можно включить локальную модель Whisper (`@huggingface/transformers`, WebGPU/WASM). Ходы можно вводить и текстом (`Nf3`, `e4`, `O-O`).
- **Звуки** генерируются через Web Audio API.
- Прогресс и настройки хранятся в `localStorage`.

## Запуск

Нужен Node.js 22.12 или новее.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # проверка типов и сборка в dist/
npm run lint
npm test
```

## Деплой

- **GitHub Pages:** запушьте в `main`, затем в *Settings → Pages → Source* выберите **GitHub Actions**. Остальное сделает `.github/workflows/deploy.yml`.
- **Vercel:** импортируйте репозиторий, `vercel.json` уже настроен.

## Архитектура

```
src/
  components/   интерфейс: папка на каждый модуль, общие Board, MoveInput, ui/
  hooks/        useStockfish (UCI через Web Worker), useSpeechChess, useLocalStorage
  utils/        парсер ходов, озвучка нотации, звуки, уровни сложности, клиент Whisper
  workers/      воркер Whisper
  locales/      словари RU/EN, по одному на модуль
  i18n/         контекст и провайдер языка
  types/        общие типы
scripts/        копирует сборку Stockfish из node_modules в public/engine/
```

## Особенности браузеров

- Нативное распознавание речи есть в основном в Chrome, Edge и Safari. Chrome отправляет звук на серверы Google; чтобы звук не покидал устройство, выберите локальную модель Whisper.
- Whisper скачивается с Hugging Face Hub один раз при первом использовании. `whisper-tiny` распознаёт короткие шахматные команды хуже нативного распознавания.
- Голосовой ввод работает только по `https://` или на `localhost`.
- Рейтинг уровней бота приблизительный и не калибровался на живых игроках.

## Лицензии

Код приложения — [MIT](LICENSE).

Шахматный движок [Stockfish.js](https://github.com/nmrugg/stockfish.js) распространяется под **GPL-3.0**. В репозиторий он не входит: ставится из npm и без изменений копируется в сборку, где работает отдельным Web Worker. При распространении сборки сохраняйте текст его лицензии и ссылку на исходный код.

Другие основные зависимости: react-chessboard (MIT), chess.js (BSD-2-Clause), @huggingface/transformers (Apache-2.0).
