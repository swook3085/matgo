import { describe, expect, it } from "vitest";
import {
  aiAction,
  applyAction,
  IState,
  MISSION_MULS,
  MODES,
  newRound,
  rng,
  pickMission,
  TMode,
  viewFor,
} from "../src";

function allIds(s: IState): number[] {
  return [
    ...s.deck,
    ...s.floor,
    ...s.players.flatMap((p) => [...p.hand, ...p.cap]),
  ].map((c) => c.id);
}

function play(mode: TMode, seed: number): IState {
  let s = newRound(MODES[mode], seed, seed % MODES[mode].players);
  for (let guard = 0; s.phase !== "over"; guard++) {
    if (guard > 500) throw new Error(`seed ${seed}: 끝나지 않음`);
    s = applyAction(s, s.cur, aiAction(s));
    const xs = allIds(s);
    if (xs.length !== 50 || new Set(xs).size !== 50)
      throw new Error(`seed ${seed}: 카드 수 ${xs.length}`);
  }
  return s;
}

describe.each(["matgo", "gostop"] as TMode[])("%s AI 대전", (mode) => {
  it("1만 판이 오류 없이 끝나고 카드는 항상 50장", () => {
    const reasons: Record<string, number> = {};
    for (let seed = 1; seed <= 10000; seed++) {
      const r = play(mode, seed).result!;
      reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
      for (const p of r.payments) expect(p.points).toBeGreaterThan(0);
    }
    expect(reasons.stop).toBeGreaterThan(5000);
  }, 120_000);

  it("같은 시드면 같은 판", () => {
    expect(play(mode, 42)).toEqual(play(mode, 42));
  });
});

describe("미션", () => {
  it("배수는 2~4가 고르게 나온다", () => {
    const r = rng(7);
    const n: Record<number, number> = {};
    for (let i = 0; i < 3000; i++) {
      const m = pickMission(r).mul;
      n[m] = (n[m] ?? 0) + 1;
    }
    expect(Object.keys(n).map(Number).sort()).toEqual(MISSION_MULS);
    for (const k of MISSION_MULS) expect(n[k]).toBeGreaterThan(850);
  });
});

describe("viewFor", () => {
  it("상대 손패와 더미를 숨긴다", () => {
    const s = newRound(MODES.gostop, 3);
    const v = viewFor(s, 1);
    expect(v.deck).toEqual([]);
    expect(v.players[0].hand).toEqual([]);
    expect(v.players[2].hand).toEqual([]);
    expect(v.players[1].hand).toEqual(s.players[1].hand);
    expect(v.handCounts).toEqual(s.players.map((p) => p.hand.length));
  });
});
