import { describe, expect, it } from "vitest";
import { applyAction, cardById as cardOf, MODES } from "../src";
import { ids, scenario } from "./helpers";

describe("차례 처리", () => {
  it("낸 패와 뒤집은 패가 각각 짝을 먹는다", () => {
    const s = scenario({
      hands: [[0, 40], [2]],
      floor: [1, 21],
      deck: [22, 30],
    });
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(ids(n.players[0].cap)).toEqual([0, 1, 21, 22]);
    expect(n.floor).toEqual([]);
  });

  it("쪽: 빈 자리에 낸 패를 뒤집은 패가 먹으면 피 한 장을 뺏는다", () => {
    const s = scenario({ hands: [[0, 40], [41]], floor: [20], deck: [2, 30] });
    s.players[1].cap = [cardOf(6)];
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.turn?.events).toContain("쪽");
    expect(ids(n.players[0].cap)).toEqual([0, 2, 6]);
    expect(n.players[1].cap).toEqual([]);
  });

  it("뻑: 세 장이 바닥에 남고, 첫 차례면 첫뻑", () => {
    const s = scenario({ hands: [[0, 40], [41]], floor: [1], deck: [2, 30] });
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.turn?.events).toEqual(["뻑", "첫뻑"]);
    expect(ids(n.floor)).toEqual([0, 1, 2]);
    expect(n.ppeokMonths).toEqual([1]);
  });

  it("뻑 먹기: 네 번째 패로 세 장을 먹고 피를 뺏는다", () => {
    const s = scenario({
      hands: [[3, 40], [41]],
      floor: [0, 1, 2],
      deck: [30, 31],
    });
    s.ppeokMonths = [1];
    s.players[1].cap = [cardOf(6)];
    const n = applyAction(s, 0, { type: "play", card: 3 });
    expect(n.turn?.events).toContain("뻑 먹기");
    expect(ids(n.players[0].cap)).toEqual([0, 1, 2, 3, 6]);
  });

  it("따닥: 바닥 두 장 + 낸 패 + 뒤집은 패를 모두 먹는다", () => {
    const s = scenario({
      hands: [[2, 40], [41]],
      floor: [0, 1],
      deck: [3, 30],
    });
    const n = applyAction(s, 0, { type: "play", card: 2, target: 0 });
    expect(n.turn?.events).toContain("따닥");
    expect(ids(n.players[0].cap)).toEqual([0, 1, 2, 3]);
  });

  it("바닥 두 장과 맞으면 target이 없을 때 거부한다", () => {
    const s = scenario({
      hands: [[2, 40], [41]],
      floor: [0, 1],
      deck: [30, 31],
    });
    expect(() => applyAction(s, 0, { type: "play", card: 2 })).toThrow();
    const n = applyAction(s, 0, { type: "play", card: 2, target: 1 });
    expect(ids(n.players[0].cap)).toEqual([1, 2]);
  });

  it("뒤집은 패가 두 장과 맞으면 choose 단계로 간다", () => {
    const s = scenario({
      hands: [[40, 41], [42]],
      floor: [0, 1],
      deck: [2, 30],
    });
    const n = applyAction(s, 0, { type: "play", card: 40 });
    expect(n.phase).toBe("choose");
    expect(n.pending?.options).toEqual([0, 1]);
    const m = applyAction(n, 0, { type: "choose", target: 0 });
    expect(ids(m.players[0].cap)).toEqual([0, 2]);
    expect(m.cur).toBe(1);
  });

  it("쓸: 바닥을 비우면 피를 뺏는다", () => {
    const s = scenario({
      hands: [[0, 40], [41]],
      floor: [1, 28],
      deck: [30, 31],
    });
    s.players[1].cap = [cardOf(6)];
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.turn?.events).toContain("쓸");
    expect(n.floor).toEqual([]);
    expect(ids(n.players[0].cap)).toEqual([0, 1, 6, 28, 30]);
  });

  it("흔들기: 같은 달 세 장 중 하나를 바닥에 없을 때 낸다", () => {
    const s = scenario({
      hands: [[0, 1, 2, 40], [41]],
      floor: [20],
      deck: [30, 31],
    });
    expect(() =>
      applyAction(s, 0, { type: "play", card: 40, shake: true }),
    ).toThrow();
    const n = applyAction(s, 0, { type: "play", card: 0, shake: true });
    expect(n.players[0].shakes).toBe(1);
  });

  it("폭탄: 세 장을 내고 바닥 한 장까지 먹고, 뒤집기만 하는 차례 2번", () => {
    const s = scenario({
      hands: [[0, 1, 2, 40], [41]],
      floor: [3],
      deck: [30, 31],
    });
    s.players[1].cap = [cardOf(6)];
    const n = applyAction(s, 0, { type: "bomb", month: 1 });
    expect(ids(n.players[0].cap)).toEqual([0, 1, 2, 3, 6]);
    expect(n.players[0].bombs).toBe(2);
    expect(n.players[0].shakes).toBe(1);
    const m = applyAction({ ...n, cur: 0 }, 0, { type: "flip" });
    expect(m.players[0].bombs).toBe(1);
  });

  it("보너스 패를 내면 바로 먹고 한 장 받아 다시 낸다", () => {
    const s = scenario({
      hands: [[48, 40], [41]],
      floor: [20],
      deck: [30, 31],
    });
    const n = applyAction(s, 0, { type: "play", card: 48 });
    expect(n.cur).toBe(0);
    expect(ids(n.players[0].hand)).toEqual([30, 40]);
    expect(ids(n.players[0].cap)).toEqual([48]);
  });

  it("뒤집은 보너스 패는 먹고 한 장 더 뒤집는다", () => {
    const s = scenario({ hands: [[0, 40], [41]], floor: [1], deck: [49, 30] });
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(ids(n.players[0].cap)).toEqual([0, 1, 49]);
    expect(ids(n.floor)).toEqual([30]);
  });

  it("3뻑이면 바로 이긴다", () => {
    const s = scenario({ hands: [[0, 40], [41]], floor: [1], deck: [2, 30] });
    s.players[0].ppeok = 2;
    s.players[0].turns = 3;
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.phase).toBe("over");
    expect(n.result?.reason).toBe("3ppeok");
    expect(n.result?.payments[0].points).toBe(MODES.matgo.instant);
  });

  it("7점이 나면 고/스톱, 고 하면 상대 차례", () => {
    const s = scenario({ hands: [[0, 40], [41]], floor: [1], deck: [30, 31] });
    s.players[0].cap = [8, 28, 4, 12, 29].map(cardOf);
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.phase).toBe("gostop");
    expect(() => applyAction(n, 1, { type: "stop" })).toThrow();
    const g = applyAction(n, 0, { type: "go" });
    expect(g.players[0].go).toBe(1);
    expect(g.cur).toBe(1);
  });

  it("3인: 피는 상대 둘에게서 한 장씩 뺏는다", () => {
    const s = scenario({
      cfg: MODES.gostop,
      hands: [[0, 40], [41], [42]],
      floor: [20],
      deck: [2, 30],
    });
    s.players[1].cap = [cardOf(6)];
    s.players[2].cap = [cardOf(7)];
    const n = applyAction(s, 0, { type: "play", card: 0 });
    expect(n.turn?.events).toContain("쪽");
    expect(ids(n.players[0].cap)).toEqual([0, 2, 6, 7]);
    expect(n.cur).toBe(1);
  });
});
