import { GODORI, ICard, isBonus, isTti, piValue } from './cards'
import type { IState, TAction } from './engine'
import { score } from './score'

export const cardValue = (c: ICard): number =>
  c.k === 'g' ? 5 : c.k === 'y' ? (GODORI.includes(c.id) ? 4 : 3) : isTti(c) ? 2.5 : piValue(c)

const best = (cs: ICard[]) => cs.reduce((a, b) => (cardValue(b) > cardValue(a) ? b : a))

/** 쉬움 난이도: 낼 수 있는 패 중 아무거나, 고는 하지 않는다 */
export function aiRandom(s: IState, rnd: () => number): TAction {
  const p = s.players[s.cur]
  const any = <T>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]
  if (s.phase === 'choose' && s.pending) return { type: 'choose', target: any(s.pending.options) }
  if (s.phase === 'gostop') return { type: 'stop' }
  if (!p.hand.length) return { type: 'flip' }
  const c = any(p.hand)
  const ms = s.floor.filter((x) => x.m === c.m)
  return { type: 'play', card: c.id, target: ms.length === 2 ? any(ms).id : undefined }
}

/** 탐욕 규칙 AI: 가장 값진 패를 먹는 수, 고는 안전할 때만 */
export function aiAction(s: IState): TAction {
  const p = s.players[s.cur]
  if (s.phase === 'choose' && s.pending) {
    const o = s.pending.options.map((id) => s.floor.find((c) => c.id === id) as ICard)
    return { type: 'choose', target: best(o).id }
  }
  if (s.phase === 'gostop') {
    const opp = Math.max(...s.players.filter((_, i) => i !== s.cur).map((q) => score(q.cap).total))
    return {
      type: p.hand.length >= 3 && opp < s.cfg.winScore - 2 && p.go < 3 ? 'go' : 'stop',
    }
  }
  if (!p.hand.length) return { type: 'flip' }
  const bonus = p.hand.find(isBonus)
  if (bonus) return { type: 'play', card: bonus.id }
  const count = (cs: ICard[], m: number) => cs.filter((c) => c.m === m).length
  const bomb = p.hand.find((c) => count(p.hand, c.m) === 3 && count(s.floor, c.m) === 1)
  if (bomb) return { type: 'bomb', month: bomb.m }

  let pick = p.hand[0]
  let bs = -Infinity
  for (const c of p.hand) {
    const ms = s.floor.filter((x) => x.m === c.m)
    const v =
      ms.length === 3
        ? 30 + ms.reduce((a, x) => a + cardValue(x), 0)
        : ms.length
          ? 10 + cardValue(c) + Math.max(...ms.map(cardValue))
          : -cardValue(c)
    if (v > bs) {
      bs = v
      pick = c
    }
  }
  const ms = s.floor.filter((x) => x.m === pick.m)
  return {
    type: 'play',
    card: pick.id,
    target: ms.length === 2 ? best(ms).id : undefined,
    shake: ms.length === 0 && count(p.hand, pick.m) === 3,
  }
}
