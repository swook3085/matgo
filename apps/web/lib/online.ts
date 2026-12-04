import { cleanName, isPid } from '@matgo/engine'
import { read, write } from './storage'

export const ROOM_URL = process.env.NEXT_PUBLIC_ROOM_URL ?? 'http://localhost:8787'

export interface IProfile {
  /** 기기에 저장한 게스트 ID. 로그인 전까지 이 값이 곧 계정이다 */
  pid: string
  name: string
}

const KEY = 'matgo:profile'

export function loadProfile(): IProfile {
  const p = read<IProfile>(KEY)
  if (p && isPid(p.pid)) return p
  const n = { pid: crypto.randomUUID(), name: `손님${1000 + Math.floor(Math.random() * 9000)}` }
  write(KEY, n)
  return n
}

export function saveName(name: string): IProfile {
  const n = { ...loadProfile(), name: cleanName(name) }
  write(KEY, n)
  return n
}

export async function createRoom(players: 2 | 3, unit: number): Promise<string> {
  const r = await fetch(`${ROOM_URL}/rooms`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ players, unit }) })
  const d = (await r.json().catch(() => ({}))) as { code?: string; error?: string }
  if (!r.ok || !d.code) throw new Error(d.error ?? '방을 만들지 못했습니다')
  return d.code
}

export const wsUrl = (code: string, p: IProfile): string =>
  `${ROOM_URL.replace(/^http/, 'ws')}/rooms/${code}/ws?pid=${p.pid}&name=${encodeURIComponent(p.name)}`

export interface IServerWallet {
  balance: number
  lastDaily: string
  ledger: { delta: number; reason: string; at: number }[]
  stats: { played: number; won: number; best: number; missions: number }
}

/** 온라인 머니·전적. claim이면 오늘 무료 머니를 받는다 */
export async function fetchWallet(pid: string, method: 'GET' | 'POST' | 'DELETE' = 'GET'): Promise<IServerWallet> {
  const r = await fetch(`${ROOM_URL}/wallet?pid=${pid}`, { method })
  if (!r.ok) throw new Error('서버에 연결하지 못했습니다')
  return r.json()
}
