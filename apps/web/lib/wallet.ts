import { DAILY_GRANT, SIGNUP_BONUS } from '@matgo/engine'
import { localDate, read, write } from './storage'

export interface ILedgerRow {
  at: number
  delta: number
  reason: string
}

export interface IWallet {
  balance: number
  lastDaily: string
  ledger: ILedgerRow[]
}

const KEY = 'matgo:wallet'
const LEDGER_MAX = 500


export function addMoney(w: IWallet, delta: number, reason: string): IWallet {
  // shortcut: 기기에는 최근 500줄만 남긴다, 4단계 서버 원장으로 옮기면 전부 보관
  const n = { ...w, balance: w.balance + delta, ledger: [{ at: Date.now(), delta, reason }, ...w.ledger].slice(0, LEDGER_MAX) }
  write(KEY, n)
  return n
}

export function loadWallet(): IWallet {
  const w = read<IWallet>(KEY)
  if (w && Number.isFinite(w.balance)) return w
  return addMoney({ balance: 0, lastDaily: '', ledger: [] }, SIGNUP_BONUS, '가입 보너스')
}

export function claimDaily(w: IWallet): IWallet {
  const today = localDate()
  return w.lastDaily === today ? w : addMoney({ ...w, lastDaily: today }, DAILY_GRANT, '매일 지급')
}
