import { DECK, ICard, isBonus } from "./cards";
import { IMission, pickMission } from "./mission";
import { rng, shuffle } from "./rng";
import { score } from "./score";
import { IResult, settle } from "./settle";

export interface IConfig {
  players: 2 | 3;
  hand: number;
  floor: number;
  /** 이 점수부터 고/스톱 */
  winScore: number;
  /** 진 쪽 피가 이 장수 이하면 피박 */
  piBak: number;
  /** 총통·3뻑 즉시 승리 점수 */
  instant: number;
  /** 첫뻑 때 상대마다 받는 점수 */
  firstPpeok: number;
}

export type TMode = "matgo" | "gostop";

export const MODES: Record<TMode, IConfig> = {
  matgo: {
    players: 2,
    hand: 10,
    floor: 8,
    winScore: 7,
    piBak: 7,
    instant: 7,
    firstPpeok: 7,
  },
  gostop: {
    players: 3,
    hand: 7,
    floor: 6,
    winScore: 3,
    piBak: 5,
    instant: 7,
    firstPpeok: 3,
  },
};

export interface IPlayer {
  hand: ICard[];
  cap: ICard[];
  go: number;
  /** 마지막으로 고를 부른 점수. 이보다 높아져야 다시 고/스톱 */
  lastGo: number;
  /** 흔들기·폭탄 횟수, 이길 때 2배씩 */
  shakes: number;
  ppeok: number;
  /** 폭탄 뒤 손패 없이 뒤집기만 하는 차례 수 */
  bombs: number;
  turns: number;
  firstPpeok: boolean;
}

export interface ITurn {
  player: number;
  played: ICard[];
  flipped: ICard[];
  took: ICard[];
  events: string[];
  steal: number;
}

export type TPhase = "play" | "choose" | "gostop" | "over";

export interface IState {
  cfg: IConfig;
  deck: ICard[];
  floor: ICard[];
  players: IPlayer[];
  cur: number;
  phase: TPhase;
  ppeokMonths: number[];
  mission: IMission;
  nagariMul: number;
  turn: ITurn | null;
  /** 뒤집은 패가 바닥 두 장과 맞을 때 고를 후보 */
  pending: { flip: ICard; options: number[] } | null;
  result: IResult | null;
}

export type TAction =
  | { type: "play"; card: number; target?: number; shake?: boolean }
  | { type: "bomb"; month: number }
  | { type: "flip" }
  | { type: "choose"; target: number }
  | { type: "go" }
  | { type: "stop" };

const monthCount = (cs: ICard[], m: number) =>
  cs.filter((c) => c.m === m).length;
const hasFour = (cs: ICard[]) =>
  Array.from({ length: 12 }, (_, i) => monthCount(cs, i + 1)).some(
    (n) => n === 4,
  );

function newPlayer(hand: ICard[]): IPlayer {
  return {
    hand,
    cap: [],
    go: 0,
    lastGo: 0,
    shakes: 0,
    ppeok: 0,
    bombs: 0,
    turns: 0,
    firstPpeok: false,
  };
}

export function newRound(
  cfg: IConfig,
  seed: number,
  first = 0,
  nagariMul = 1,
): IState {
  const rnd = rng(seed);
  for (;;) {
    const d = shuffle([...DECK], rnd);
    const hands = Array.from({ length: cfg.players }, () =>
      d.splice(0, cfg.hand),
    );
    const floor = d.splice(0, cfg.floor);
    // 바닥에 깔린 보너스 패는 선이 가져가고 더미에서 채운다
    const firstCap: ICard[] = [];
    for (let i = 0; i < floor.length; i++) {
      while (isBonus(floor[i])) {
        firstCap.push(floor[i]);
        floor[i] = d.shift() as ICard;
      }
    }
    if (hasFour(floor)) continue;
    const players = hands.map(newPlayer);
    players[first].cap.push(...firstCap);
    const s: IState = {
      cfg,
      deck: d,
      floor,
      players,
      cur: first,
      phase: "play",
      ppeokMonths: [],
      mission: pickMission(rnd),
      nagariMul,
      turn: null,
      pending: null,
      result: null,
    };
    const ct = hands.findIndex(hasFour);
    return ct >= 0 ? end(s, ct, "chongtong") : s;
  }
}

function fail(msg: string): never {
  throw new Error(msg);
}

export function applyAction(prev: IState, player: number, a: TAction): IState {
  if (prev.phase === "over") fail("판이 끝났습니다");
  if (player !== prev.cur) fail("차례가 아닙니다");
  const s = structuredClone(prev);
  const p = s.players[player];
  const need = (ph: TPhase) =>
    s.phase === ph || fail(`지금은 ${a.type}을 할 수 없습니다`);

  switch (a.type) {
    case "play": {
      need("play");
      const card =
        p.hand.find((c) => c.id === a.card) ?? fail("손에 없는 패입니다");
      p.hand = p.hand.filter((c) => c.id !== card.id);
      s.turn = {
        player,
        played: [card],
        flipped: [],
        took: [],
        events: [],
        steal: 0,
      };
      if (isBonus(card)) {
        // 보너스 패는 바로 먹고 더미에서 한 장 받아 다시 낸다
        p.cap.push(card);
        s.turn.events.push("보너스");
        const d = s.deck.shift();
        if (d) p.hand.push(d);
        return p.hand.length ? s : advance(s);
      }
      const n = monthCount(s.floor, card.m);
      if (a.shake) {
        if (n !== 0 || monthCount(p.hand, card.m) !== 2)
          fail("흔들 수 없습니다");
        p.shakes++;
        s.turn.events.push("흔들기");
      }
      if (n === 2 && !s.floor.some((c) => c.m === card.m && c.id === a.target))
        fail("먹을 패를 골라야 합니다");
      s.floor.push(card);
      return flipAndResolve(s, player, card, n, a.target);
    }
    case "bomb": {
      need("play");
      const three = p.hand.filter((c) => c.m === a.month);
      const one = s.floor.filter((c) => c.m === a.month);
      if (three.length !== 3 || one.length !== 1) fail("폭탄을 할 수 없습니다");
      p.hand = p.hand.filter((c) => c.m !== a.month);
      s.floor.push(...three);
      p.shakes++;
      p.bombs += 2;
      s.turn = {
        player,
        played: three,
        flipped: [],
        took: [...three, ...one],
        events: ["폭탄"],
        steal: 1,
      };
      return flipAndResolve(s, player, null, 0);
    }
    case "flip": {
      need("play");
      if (p.bombs < 1) fail("뒤집기만 할 수 없습니다");
      p.bombs--;
      s.turn = {
        player,
        played: [],
        flipped: [],
        took: [],
        events: [],
        steal: 0,
      };
      return flipAndResolve(s, player, null, 0);
    }
    case "choose": {
      need("choose");
      const pd = s.pending ?? fail("고를 패가 없습니다");
      if (!pd.options.includes(a.target)) fail("고를 수 없는 패입니다");
      const t = s.floor.find((c) => c.id === a.target) as ICard;
      s.turn?.took.push(pd.flip, t);
      s.pending = null;
      s.phase = "play";
      return finishTurn(s, player);
    }
    case "go": {
      need("gostop");
      p.go++;
      p.lastGo = score(p.cap).total;
      s.turn?.events.push(`${p.go}고`);
      return advance(s);
    }
    case "stop": {
      need("gostop");
      return end(s, player, "stop");
    }
  }
}

function flipAndResolve(
  s: IState,
  pi: number,
  card: ICard | null,
  n: number,
  target?: number,
): IState {
  const p = s.players[pi];
  const t = s.turn as ITurn;
  let f = s.deck.shift();
  while (f && isBonus(f)) {
    p.cap.push(f);
    t.flipped.push(f);
    t.events.push("보너스");
    f = s.deck.shift();
  }
  if (f) {
    s.floor.push(f);
    t.flipped.push(f);
  }

  if (card && f && f.m === card.m) {
    if (n === 0) {
      t.took.push(card, f);
      t.steal++;
      t.events.push("쪽");
    } else if (n === 1) {
      s.ppeokMonths.push(card.m);
      p.ppeok++;
      t.events.push("뻑");
      if (p.turns === 0) {
        p.firstPpeok = true;
        t.events.push("첫뻑");
      }
      if (p.ppeok === 3) return end(s, pi, "3ppeok");
    } else {
      t.took.push(...s.floor.filter((c) => c.m === card.m));
      t.steal++;
      t.events.push("따닥");
    }
    return finishTurn(s, pi);
  }

  if (card) grab(s, card, target);
  if (f) {
    const o = s.floor.filter((c) => c.m === f.m && c.id !== f.id);
    if (o.length === 2) {
      s.pending = { flip: f, options: o.map((c) => c.id) };
      s.phase = "choose";
      return s;
    }
    grab(s, f);
  }
  return finishTurn(s, pi);
}

function grab(s: IState, c: ICard, target?: number) {
  const t = s.turn as ITurn;
  const o = s.floor.filter(
    (x) => x.m === c.m && x.id !== c.id && !t.took.some((y) => y.id === x.id),
  );
  if (o.length === 1) t.took.push(c, o[0]);
  else if (o.length === 2)
    t.took.push(c, o.find((x) => x.id === target) as ICard);
  else if (o.length === 3) {
    t.took.push(c, ...o);
    t.steal++;
    t.events.push(s.ppeokMonths.includes(c.m) ? "뻑 먹기" : "네 장 먹기");
    s.ppeokMonths = s.ppeokMonths.filter((m) => m !== c.m);
  }
}

function stealPi(s: IState, from: number, to: number) {
  const cap = s.players[from].cap;
  const i = ["p", "s", "3"]
    .map((k) => cap.findIndex((c) => c.k === k))
    .find((x) => x >= 0);
  if (i !== undefined) s.players[to].cap.push(...cap.splice(i, 1));
}

function finishTurn(s: IState, pi: number): IState {
  const t = s.turn as ITurn;
  const p = s.players[pi];
  const ids = new Set(t.took.map((c) => c.id));
  s.floor = s.floor.filter((c) => !ids.has(c.id));
  p.cap.push(...t.took);
  if (t.took.length && !s.floor.length && s.deck.length) {
    t.steal++;
    t.events.push("쓸");
  }
  s.players.forEach((_, o) => {
    if (o !== pi) for (let i = 0; i < t.steal; i++) stealPi(s, o, pi);
  });
  p.turns++;

  const sc = score(p.cap).total;
  if (sc >= s.cfg.winScore && sc > p.lastGo) {
    if ((!p.hand.length && !p.bombs) || !s.deck.length)
      return end(s, pi, "stop");
    s.phase = "gostop";
    return s;
  }
  return advance(s);
}

function advance(s: IState): IState {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (s.cur + k) % n;
    const q = s.players[i];
    if (q.hand.length || q.bombs) {
      s.cur = i;
      s.phase = "play";
      return s;
    }
  }
  return end(s, null, "nagari");
}

function end(
  s: IState,
  winner: number | null,
  reason: IResult["reason"],
): IState {
  s.phase = "over";
  s.pending = null;
  s.result = settle(s, winner, reason);
  return s;
}

/** 상대 손패와 더미 순서를 지운 상태. 서버가 각 플레이어에게 보낸다 */
export interface IView extends IState {
  me: number;
  handCounts: number[];
  deckCount: number;
}

export function viewFor(s: IState, me: number): IView {
  const c = structuredClone(s);
  return {
    ...c,
    deck: [],
    players: c.players.map((p, i) =>
      i === me || s.phase === "over" ? p : { ...p, hand: [] },
    ),
    me,
    handCounts: s.players.map((p) => p.hand.length),
    deckCount: s.deck.length,
  };
}
