/** 게임 머니 규칙. 무료 지급만 있고 구매·선물·환전은 없다 */
export const SIGNUP_BONUS = 30_000
export const DAILY_GRANT = 10_000
export const UNITS = [10, 50, 100, 500]
/** 점당 금액의 100배 이상 있어야 그 판을 열 수 있다 */
export const UNIT_OPEN_RATIO = 100
/** 컴퓨터는 돈이 바닥나지 않는다 */
export const AI_BALANCE = 1e12

export const unitOpen = (balance: number, unit: number): boolean => balance >= unit * UNIT_OPEN_RATIO || unit === UNITS[0]
