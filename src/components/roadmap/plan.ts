import type { Tab } from '../../types'

export const TASKS_PER_DAY = 3

/** Which trainer each day's button opens. */
export const DAY_TABS: Tab[] = ['coordinates', 'coordinates', 'tracking', 'tracking', 'blindfold', 'blindfold', 'blindfold']

export const PLAN_KEY = 'bct.plan'

export const taskId = (day: number, task: number) => `${day}.${task}`
