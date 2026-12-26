import type { Dict, Lang } from '../types'
import { blindfold } from './blindfold'
import { common } from './common'
import { coordinates } from './coordinates'
import { roadmap } from './roadmap'
import { tracking } from './tracking'
import { voice } from './voice'

const modules = [common, voice, coordinates, tracking, blindfold, roadmap]

export const dictionaries: Record<Lang, Dict> = {
  en: Object.assign({}, ...modules.map((m) => m.en)),
  ru: Object.assign({}, ...modules.map((m) => m.ru)),
}
