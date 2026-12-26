export type Lang = 'en' | 'ru'

export type Tab = 'home' | 'coordinates' | 'tracking' | 'blindfold' | 'roadmap'

/** Every locale module exports both languages with identical keys. */
export type Dict = Record<string, string>
export interface LocaleModule {
  en: Dict
  ru: Dict
}

export type PlayerColor = 'w' | 'b'

export type BlindLevel = 'fog' | 'fade' | 'pure'

export interface EngineMove {
  from: string
  to: string
  promotion?: string
}

/** Difficulty step shown in the UI; elo is approximate. */
export interface Difficulty {
  id: number
  elo: number
}
