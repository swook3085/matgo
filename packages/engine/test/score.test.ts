import { describe, expect, it } from "vitest";
import { cardById, score } from "../src";

const sc = (xs: number[]) => score(xs.map(cardById));

describe("score", () => {
  it("광: 삼광 3, 비삼광 2, 사광 4, 오광 15", () => {
    expect(sc([0, 8, 28]).total).toBe(3);
    expect(sc([0, 8, 44]).total).toBe(2);
    expect(sc([0, 8, 28, 44]).total).toBe(4);
    expect(sc([0, 8, 28, 40, 44]).total).toBe(15);
  });
  it("고도리 5, 열끗 5장부터 1점", () => {
    expect(sc([4, 12, 29]).total).toBe(5);
    expect(sc([16, 20, 24, 36, 45]).total).toBe(1);
  });
  it("홍단·청단·초단 3, 띠 5장부터 1점", () => {
    expect(sc([1, 5, 9]).total).toBe(3);
    expect(sc([21, 33, 37]).total).toBe(3);
    expect(sc([13, 17, 25]).total).toBe(3);
    expect(sc([1, 5, 13, 21, 46]).total).toBe(1);
  });
  it("피 10장 1점, 쌍피·쓰리피 계산", () => {
    expect(sc([2, 3, 6, 7, 10, 11, 14, 15, 18, 19]).total).toBe(1);
    expect(sc([41, 47, 48, 49, 2]).pi).toBe(10);
  });
  it("국진은 점수가 높은 쪽으로 센다", () => {
    // 피 8장 + 국진 → 쌍피로 세면 10장, 1점
    expect(sc([2, 3, 6, 7, 10, 11, 14, 15, 32]).total).toBe(1);
    // 열끗 4장 + 국진 → 열끗으로 세면 5장, 1점
    expect(sc([16, 20, 24, 36, 32]).total).toBe(1);
  });
});
