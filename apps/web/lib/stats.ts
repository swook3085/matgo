import { read, write } from './storage'

export interface IStats {
  played: number
  won: number
  best: number
  missions: number
}

const KEY = 'matgo:stats'
const EMPTY: IStats = { played: 0, won: 0, best: 0, missions: 0 }

export const loadStats = (): IStats => ({ ...EMPTY, ...read<Partial<IStats>>(KEY) })

export function recordGame(won: boolean, points: number, mission: boolean): IStats {
  const s = loadStats()
  const n = { played: s.played + 1, won: s.won + (won ? 1 : 0), best: won ? Math.max(s.best, points) : s.best, missions: s.missions + (mission ? 1 : 0) }
  write(KEY, n)
  return n
}
