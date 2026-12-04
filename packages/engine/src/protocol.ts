import type { IView, TAction } from './engine'

/** 친구 대전 방 서버와 웹이 주고받는 메시지 */
export interface ISeatInfo {
  name: string
  kind: 'empty' | 'human' | 'ai'
  ready: boolean
  connected: boolean
  /** 연결이 끊긴 지 오래되어 컴퓨터가 대신 치는 중 */
  away: boolean
  host: boolean
}

export type TRoomPhase = 'lobby' | 'playing' | 'over'

export interface IRoomInfo {
  code: string
  players: 2 | 3
  unit: number
  phase: TRoomPhase
  /** 시작한 판 수. 판이 바뀌면 화면이 미션 공개를 다시 보여 준다 */
  round: number
  seats: ISeatInfo[]
}

export type TClientMsg =
  | { t: 'ready'; ready: boolean }
  | { t: 'seatAi'; seat: number }
  | { t: 'start' }
  | { t: 'act'; seq: number; a: TAction }
  | { t: 'emote'; e: string }
  | { t: 'rematch' }
  | { t: 'leave' }

export type TServerMsg =
  | {
      t: 'room'
      room: IRoomInfo
      you: number
      /** 이 상태의 순번. act에 그대로 실어 보내야 처리된다 */
      seq: number
      view: IView | null
      /** 지금 차례인 사람이 넘기면 서버가 대신 두는 시각(ms) */
      due: number | null
      /** 판이 끝났을 때 자리별 머니 변화 */
      money: number[] | null
    }
  | { t: 'error'; msg: string }
  | { t: 'balance'; balance: number }
  | { t: 'emote'; seat: number; e: string }

export const EMOTES = ['좋아요', '아이고', '빨리요', '한 판 더']
export const NAME_MAX = 12
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/
export const isPid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)
/** 이름은 화면에 그대로 찍히므로 제어 문자를 빼고 길이를 자른다 */
export const cleanName = (s: unknown): string =>
  (typeof s === 'string' ? s : '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, NAME_MAX) || '손님'
