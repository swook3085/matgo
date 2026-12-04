import { cardById, IConfig, IState, MODES, newRound } from "../src";

/** 카드 id로 판을 직접 짠다. 나머지 카드는 더미 뒤에 붙지 않는다(필요한 것만 넣는다) */
export function scenario(o: {
  hands: number[][];
  floor: number[];
  deck: number[];
  cfg?: IConfig;
  mission?: number[];
}): IState {
  const cfg = o.cfg ?? MODES.matgo;
  const s = newRound(cfg, 1);
  s.phase = "play";
  s.result = null;
  s.cur = 0;
  s.players = s.players.map((p, i) => ({
    ...p,
    hand: (o.hands[i] ?? []).map(cardById),
    cap: [],
  }));
  s.floor = o.floor.map(cardById);
  s.deck = o.deck.map(cardById);
  s.mission = { id: "t", label: "테스트", ids: o.mission ?? [99], mul: 3 };
  return s;
}

export const ids = (cs: { id: number }[]) =>
  cs.map((c) => c.id).sort((a, b) => a - b);
