/** g 광, y 열끗, r 홍단, b 청단, c 초단, t 띠, p 피, s 쌍피, 3 쓰리피(보너스) */
export type TKind = "g" | "y" | "r" | "b" | "c" | "t" | "p" | "s" | "3";

export interface ICard {
  id: number;
  /** 1~12, 보너스 패는 0 */
  m: number;
  k: TKind;
}

export const MONTH_NAMES = [
  "보너스",
  "송학",
  "매조",
  "벚꽃",
  "흑싸리",
  "난초",
  "모란",
  "홍싸리",
  "공산",
  "국화",
  "단풍",
  "오동",
  "비",
];
export const KIND_NAMES: Record<TKind, string> = {
  g: "광",
  y: "열끗",
  r: "홍단",
  b: "청단",
  c: "초단",
  t: "띠",
  p: "피",
  s: "쌍피",
  "3": "쓰리피",
};

const DEF: TKind[][] = [
  ["g", "r", "p", "p"],
  ["y", "r", "p", "p"],
  ["g", "r", "p", "p"],
  ["y", "c", "p", "p"],
  ["y", "c", "p", "p"],
  ["y", "b", "p", "p"],
  ["y", "c", "p", "p"],
  ["g", "y", "p", "p"],
  ["y", "b", "p", "p"],
  ["y", "b", "p", "p"],
  ["g", "s", "p", "p"],
  ["g", "y", "t", "s"],
];

/** id = (월-1)*4 + 순번, 보너스 패는 48(쌍피), 49(쓰리피) */
export const DECK: readonly ICard[] = [
  ...DEF.flatMap((ks, i) => ks.map((k, j) => ({ id: i * 4 + j, m: i + 1, k }))),
  { id: 48, m: 0, k: "s" },
  { id: 49, m: 0, k: "3" },
];

/** 9월 국화 열끗(국진): 열끗 또는 쌍피로 쓸 수 있다 */
export const GUKJIN = 32;
export const RAIN_GWANG = 44;
export const GODORI = [4, 12, 29];

export const isBonus = (c: ICard): boolean => c.m === 0;
export const isTti = (c: ICard): boolean => "rbct".includes(c.k);
export const piValue = (c: ICard): number =>
  c.k === "p" ? 1 : c.k === "s" ? 2 : c.k === "3" ? 3 : 0;
export const cardName = (c: ICard): string =>
  isBonus(c)
    ? `보너스 ${KIND_NAMES[c.k]}`
    : `${c.m}월 ${MONTH_NAMES[c.m]} ${KIND_NAMES[c.k]}`;
export const cardById = (id: number): ICard => DECK[id];
