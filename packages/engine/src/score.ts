import { GODORI, GUKJIN, ICard, isTti, piValue, RAIN_GWANG } from "./cards";

export interface IScore {
  total: number;
  parts: [string, number][];
  gwang: number;
  yeol: number;
  tti: number;
  pi: number;
}

function calc(cs: ICard[], gukjinAsPi: boolean): IScore {
  const hasGuk = gukjinAsPi && cs.some((c) => c.id === GUKJIN);
  const G = cs.filter((c) => c.k === "g");
  const Y = cs.filter((c) => c.k === "y" && !(hasGuk && c.id === GUKJIN));
  const T = cs.filter(isTti);
  const pi = cs.reduce((a, c) => a + piValue(c), 0) + (hasGuk ? 2 : 0);
  const parts: [string, number][] = [];
  const add = (label: string, v: number) => v > 0 && parts.push([label, v]);

  const gn = G.length;
  const rain = G.some((c) => c.id === RAIN_GWANG);
  add(
    gn === 5 ? "오광" : gn === 4 ? "사광" : rain ? "비삼광" : "삼광",
    gn === 5 ? 15 : gn === 4 ? 4 : gn === 3 ? (rain ? 2 : 3) : 0,
  );
  add("고도리", GODORI.every((id) => Y.some((c) => c.id === id)) ? 5 : 0);
  add("열끗", Y.length >= 5 ? Y.length - 4 : 0);
  const set = (k: string, ms: number[]) =>
    ms.every((m) => T.some((c) => c.m === m && c.k === k));
  add("홍단", set("r", [1, 2, 3]) ? 3 : 0);
  add("청단", set("b", [6, 9, 10]) ? 3 : 0);
  add("초단", set("c", [4, 5, 7]) ? 3 : 0);
  add("띠", T.length >= 5 ? T.length - 4 : 0);
  add("피", pi >= 10 ? pi - 9 : 0);

  return {
    total: parts.reduce((a, [, v]) => a + v, 0),
    parts,
    gwang: gn,
    yeol: Y.length,
    tti: T.length,
    pi,
  };
}

/** 국진은 점수가 더 높은 쪽으로 자동 선택한다 */
export function score(cs: ICard[]): IScore {
  const a = calc(cs, false);
  if (!cs.some((c) => c.id === GUKJIN)) return a;
  const b = calc(cs, true);
  return b.total > a.total ? b : a;
}

/** 피박 판정용: 진 쪽에 유리하게 국진을 피로 센다 */
export const piCount = (cs: ICard[]): number => calc(cs, true).pi;
