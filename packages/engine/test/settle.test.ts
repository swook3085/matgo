import { describe, expect, it } from "vitest";
import { applyAction, cardById as cardOf, MODES, settleMoney } from "../src";
import { scenario } from "./helpers";

const GWANG3 = [0, 8, 28];
const GODORI = [4, 12, 29];
const PI10 = [2, 3, 6, 7, 10, 11, 14, 15, 18, 19];

/** 플레이어 0이 cap을 가진 채로 스톱 */
function stopWith(
  cap: number[],
  opts: {
    loserCap?: number[];
    go?: number;
    loserGo?: number;
    mission?: number[];
    nagariMul?: number;
  } = {},
) {
  const s = scenario({
    hands: [[40, 41], [42]],
    floor: [],
    deck: [30, 31, 23],
    mission: opts.mission,
  });
  s.players[0].cap = cap.map(cardOf);
  s.players[1].cap = (opts.loserCap ?? [22]).map(cardOf);
  s.players[0].go = opts.go ?? 0;
  s.players[1].go = opts.loserGo ?? 0;
  s.nagariMul = opts.nagariMul ?? 1;
  s.phase = "gostop";
  return applyAction(s, 0, { type: "stop" }).result!;
}

describe("정산", () => {
  it("기본 점수 + 고 점수", () => {
    const r = stopWith([...GWANG3, ...GODORI], {
      go: 1,
      loserCap: [22, 0 + 44],
    });
    expect(r.base).toBe(9);
    expect(r.payments[0].points).toBe(9);
  });

  it("광박: 삼광으로 났는데 상대 광이 없으면 2배", () => {
    const r = stopWith([...GWANG3, ...GODORI]);
    expect(r.payments[0].detail).toContainEqual(["광박", 2]);
    expect(r.payments[0].points).toBe(16);
  });

  it("피박: 피로 났는데 상대 피가 7장 이하면 2배, 국진은 진 쪽 피로 센다", () => {
    const cap = [...PI10, 22, 23, 26, 27, ...GODORI]; // 피 14 → 5점 + 고도리 5
    expect(
      stopWith(cap, { loserCap: [30, 31, 34] }).payments[0].detail,
    ).toContainEqual(["피박", 2]);
    // 피 6장 + 국진(쌍피 2) = 8장 → 피박 아님
    expect(
      stopWith(cap, { loserCap: [30, 31, 34, 35, 38, 39, 32] }).payments[0]
        .detail,
    ).not.toContainEqual(["피박", 2]);
  });

  it("고박(2인): 고를 부른 쪽이 지면 2배", () => {
    const r = stopWith([...GODORI, 44, 8, 28], { loserGo: 1, loserCap: [0] });
    expect(r.payments[0].detail).toContainEqual(["고박", 2]);
  });

  it("3고부터 2배씩", () => {
    const r = stopWith([...GODORI, 13, 17, 25], { go: 4, loserCap: [0] });
    expect(r.payments[0].detail).toContainEqual(["4고", 4]);
    expect(r.payments[0].points).toBe((8 + 4) * 4);
  });

  it("미션 달성 시 미션 배수, 나가리 배수도 곱한다", () => {
    const r = stopWith([...GODORI, 13, 17, 25], {
      mission: [4, 12],
      nagariMul: 2,
      loserCap: [0],
    });
    expect(r.missionDone).toBe(true);
    expect(r.payments[0].points).toBe(8 * 3 * 2);
  });

  it("3인 독박: 고를 부르고 진 사람이 두 사람 몫을 낸다", () => {
    const s = scenario({
      cfg: MODES.gostop,
      hands: [[40], [41], [42]],
      floor: [],
      deck: [30],
      mission: [],
    });
    s.mission.ids = [99];
    s.players[0].cap = GODORI.map(cardOf);
    s.players[1].cap = [0].map(cardOf);
    s.players[2].cap = [8].map(cardOf);
    s.players[1].go = 1;
    s.phase = "gostop";
    const r = applyAction(s, 0, { type: "stop" }).result!;
    expect(r.payments.every((p) => p.from === 1)).toBe(true);
    expect(r.payments).toHaveLength(2);
  });

  it("나가리면 다음 판 배수가 두 배", () => {
    const s = scenario({ hands: [[40], [41]], floor: [], deck: [] });
    s.nagariMul = 2;
    const a = applyAction(s, 0, { type: "play", card: 40 });
    const b = applyAction(a, 1, { type: "play", card: 41 });
    expect(b.result?.reason).toBe("nagari");
    expect(b.result?.nextNagariMul).toBe(4);
  });
});

describe("머니", () => {
  it("점수 × 점당 금액, 합계 0", () => {
    const d = settleMoney(
      [{ from: 1, to: 0, points: 10, detail: [] }],
      [1000, 1000],
      50,
    );
    expect(d).toEqual([500, -500]);
  });
  it("가진 돈보다 많이 잃지 않는다", () => {
    const d = settleMoney(
      [
        { from: 1, to: 0, points: 10, detail: [] },
        { from: 2, to: 0, points: 10, detail: [] },
      ],
      [0, 300, 1000],
      100,
    );
    expect(d).toEqual([1300, -300, -1000]);
    expect(d.reduce((a, b) => a + b)).toBe(0);
  });
});
