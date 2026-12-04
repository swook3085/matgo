import type { IPayment } from "./settle";

/** 점수를 머니로 바꿔 주고받는다. 가진 돈보다 많이 잃지 않는다. 합계는 항상 0 */
export function settleMoney(
  payments: IPayment[],
  balances: number[],
  unit: number,
): number[] {
  const bal = [...balances];
  const delta = balances.map(() => 0);
  for (const p of payments) {
    const amt = Math.max(0, Math.min(p.points * unit, bal[p.from]));
    bal[p.from] -= amt;
    bal[p.to] += amt;
    delta[p.from] -= amt;
    delta[p.to] += amt;
  }
  return delta;
}
