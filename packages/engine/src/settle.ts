import type { IState } from "./engine";
import { piCount, score } from "./score";

export interface IPayment {
  from: number;
  to: number;
  points: number;
  /** [항목, 배수 또는 점수] */
  detail: [string, number][];
}

export interface IResult {
  reason: "stop" | "chongtong" | "3ppeok" | "nagari";
  winner: number | null;
  base: number;
  payments: IPayment[];
  missionDone: boolean;
  /** 다음 판에 곱할 나가리 배수 */
  nextNagariMul: number;
}

export const MAX_NAGARI_MUL = 8;

export function settle(
  s: IState,
  winner: number | null,
  reason: IResult["reason"],
): IResult {
  const idx = s.players.map((_, i) => i);
  const bonus: IPayment[] = [];
  s.players.forEach((p, i) => {
    if (p.firstPpeok)
      for (const o of idx)
        if (o !== i)
          bonus.push({
            from: o,
            to: i,
            points: s.cfg.firstPpeok,
            detail: [["첫뻑", s.cfg.firstPpeok]],
          });
  });
  if (winner === null)
    return {
      reason,
      winner,
      base: 0,
      payments: bonus,
      missionDone: false,
      nextNagariMul: Math.min(s.nagariMul * 2, MAX_NAGARI_MUL),
    };

  const W = s.players[winner];
  const ws = score(W.cap);
  const stop = reason === "stop";
  const base = stop ? ws.total + W.go : s.cfg.instant;
  const common: [string, number][] = [];
  if (stop && W.go >= 3) common.push([`${W.go}고`, 2 ** (W.go - 2)]);
  if (stop && ws.yeol >= 7) common.push(["멍따", 2]);
  if (W.shakes) common.push(["흔들기·폭탄", 2 ** W.shakes]);
  if (s.nagariMul > 1) common.push(["나가리", s.nagariMul]);
  const missionDone = s.mission.ids.every((id) =>
    W.cap.some((c) => c.id === id),
  );
  if (missionDone) common.push([`미션 ${s.mission.label}`, s.mission.mul]);

  const losers = idx.filter((i) => i !== winner);
  // 3인에서 고를 부르고 진 사람이 진 사람 몫을 모두 낸다(독박)
  const goer =
    s.players.length > 2 ? losers.find((l) => s.players[l].go > 0) : undefined;
  const main = losers.map((l): IPayment => {
    const L = s.players[l];
    const d: [string, number][] = [...common];
    if (
      stop &&
      ws.parts.some(([k]) => k === "피") &&
      piCount(L.cap) <= s.cfg.piBak
    )
      d.push(["피박", 2]);
    if (stop && ws.gwang >= 3 && !L.cap.some((c) => c.k === "g"))
      d.push(["광박", 2]);
    if (stop && s.players.length === 2 && L.go > 0) d.push(["고박", 2]);
    if (goer !== undefined && goer !== l) d.push(["독박", 1]);
    return {
      from: goer ?? l,
      to: winner,
      points: d.reduce((t, [, x]) => t * x, base),
      detail: d,
    };
  });
  return {
    reason,
    winner,
    base,
    payments: [...main, ...bonus],
    missionDone,
    nextNagariMul: 1,
  };
}
