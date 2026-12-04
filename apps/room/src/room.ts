import {
  AI_BALANCE,
  aiAction,
  applyAction,
  cleanName,
  EMOTES,
  IRoomInfo,
  isPid,
  IState,
  MODES,
  newRound,
  settleMoney,
  TAction,
  TClientMsg,
  TRoomPhase,
  TServerMsg,
  viewFor,
} from '@matgo/engine'
import { DurableObject } from 'cloudflare:workers'
import { applyDeltas, ensureWallet, recordGames } from './wallet'

export interface IEnv {
  ROOM: DurableObjectNamespace<Room>
  DB: D1Database
  ALLOWED_ORIGINS: string
  TURN_MS: string
  AWAY_MS: string
}

interface ISeat {
  pid: string | null
  name: string
  ai: boolean
  ready: boolean
  connected: boolean
  leftAt: number | null
  away: boolean
  lastEmote: number
}

interface IRoom {
  code: string
  players: 2 | 3
  unit: number
  host: string | null
  phase: TRoomPhase
  seats: ISeat[]
  state: IState | null
  seq: number
  round: number
  due: number | null
  money: number[] | null
}

const AI_DELAY_MS = 900
const EMOTE_GAP_MS = 1000

const emptySeat = (): ISeat => ({ pid: null, name: '', ai: false, ready: false, connected: false, leftAt: null, away: false, lastEmote: 0 })
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** 방 하나 = Durable Object 하나. 판 상태와 모든 손패는 여기만 안다 */
export class Room extends DurableObject<IEnv> {
  room: IRoom | null = null
  sockets = new Map<WebSocket, string>()

  constructor(ctx: DurableObjectState, env: IEnv) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<IRoom>('room')) ?? null
    })
  }

  get turnMs() {
    return Number(this.env.TURN_MS) || 20_000
  }
  get awayMs() {
    return Number(this.env.AWAY_MS) || 60_000
  }

  async init(code: string, players: 2 | 3, unit: number): Promise<boolean> {
    if (this.room) return false
    this.room = {
      code,
      players,
      unit,
      host: null,
      phase: 'lobby',
      seats: Array.from({ length: players }, emptySeat),
      state: null,
      seq: 0,
      round: 0,
      due: null,
      money: null,
    }
    await this.save()
    return true
  }

  async fetch(req: Request): Promise<Response> {
    const r = this.room
    if (!r) return new Response('방이 없습니다', { status: 404 })
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket만 받습니다', { status: 426 })
    const url = new URL(req.url)
    const pid = url.searchParams.get('pid')
    if (!isPid(pid)) return new Response('잘못된 사용자', { status: 400 })
    const pair = new WebSocketPair()
    const [client, ws] = [pair[0], pair[1]]
    ws.accept()
    ws.addEventListener('message', (ev) => this.onMessage(ws, ev.data).catch((e) => this.fail(ws, e)))
    ws.addEventListener('close', () => this.onClose(ws))
    ws.addEventListener('error', () => this.onClose(ws))
    await this.join(ws, pid, cleanName(url.searchParams.get('name')))
    return new Response(null, { status: 101, webSocket: client })
  }

  private async join(ws: WebSocket, pid: string, name: string) {
    const r = this.room as IRoom
    let i = r.seats.findIndex((s) => s.pid === pid)
    if (i < 0 && r.phase === 'lobby') i = r.seats.findIndex((s) => !s.pid && !s.ai)
    if (i < 0) {
      this.send(ws, { t: 'error', msg: r.phase === 'lobby' ? '방이 꽉 찼습니다' : '이미 시작한 방입니다' })
      ws.close(4000, 'full')
      return
    }
    const s = r.seats[i]
    Object.assign(s, { pid, name, connected: true, leftAt: null, away: false })
    r.host ??= pid
    this.sockets.set(ws, pid)
    await ensureWallet(this.env.DB, pid)
    await this.commit()
  }

  private onClose(ws: WebSocket) {
    const pid = this.sockets.get(ws)
    if (!pid) return
    this.sockets.delete(ws)
    if ([...this.sockets.values()].includes(pid)) return
    this.leaveSeat(pid, false)
    this.commit().catch(() => {})
  }

  /** 대기실에서 나가면 자리를 비우고, 판 중이면 끊긴 것으로 표시한다 */
  private leaveSeat(pid: string, explicit: boolean) {
    const r = this.room as IRoom
    const i = r.seats.findIndex((s) => s.pid === pid)
    if (i < 0) return
    if (r.phase === 'lobby') {
      r.seats[i] = emptySeat()
      if (r.host === pid) r.host = r.seats.find((s) => s.pid)?.pid ?? null
      return
    }
    Object.assign(r.seats[i], { connected: false, leftAt: Date.now(), away: explicit || r.seats[i].away })
  }

  private async onMessage(ws: WebSocket, raw: unknown) {
    const r = this.room as IRoom
    const pid = this.sockets.get(ws)
    if (!pid || typeof raw !== 'string' || raw.length > 2000) return
    let m: TClientMsg
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    const me = r.seats.findIndex((s) => s.pid === pid)
    const seat = r.seats[me]
    if (!seat) return
    const isHost = r.host === pid

    switch (m.t) {
      case 'ready':
        if (r.phase !== 'lobby') return
        seat.ready = !!m.ready
        break
      case 'seatAi': {
        const s = r.seats[m.seat]
        if (r.phase !== 'lobby' || !isHost || !s || s.pid) return
        Object.assign(s, { ai: !s.ai, name: s.ai ? '' : `컴퓨터 ${m.seat + 1}`, ready: !s.ai })
        break
      }
      case 'start':
        if (r.phase !== 'lobby' || !isHost) return
        if (r.seats.some((s) => !s.pid && !s.ai))
          return this.send(ws, { t: 'error', msg: '빈 자리에 친구를 부르거나 컴퓨터를 넣어 주세요' })
        if (r.seats.some((s) => s.pid && s.pid !== pid && !s.ready))
          return this.send(ws, { t: 'error', msg: '모두 준비해야 시작할 수 있습니다' })
        await this.startRound(null)
        break
      case 'act': {
        if (r.phase !== 'playing' || !r.state || r.state.cur !== me || m.seq !== r.seq) return
        this.act(me, m.a)
        break
      }
      case 'emote': {
        const now = Date.now()
        if (!EMOTES.includes(m.e) || now - seat.lastEmote < EMOTE_GAP_MS) return
        seat.lastEmote = now
        for (const w of this.sockets.keys()) this.send(w, { t: 'emote', seat: me, e: m.e })
        return
      }
      case 'rematch':
        if (r.phase !== 'over') return
        seat.ready = true
        if (r.seats.every((s) => s.ai || s.away || s.ready)) await this.startRound(r.state)
        break
      case 'leave':
        this.sockets.delete(ws)
        this.leaveSeat(pid, true)
        ws.close(1000, 'leave')
        break
      default:
        return
    }
    await this.commit()
  }

  private async startRound(prev: IState | null) {
    const r = this.room as IRoom
    for (const s of r.seats.filter((x) => x.pid)) {
      const w = await ensureWallet(this.env.DB, s.pid as string)
      if (w.balance <= 0) {
        r.phase = 'lobby'
        return this.broadcastError(`${s.name}님의 머니가 없습니다`)
      }
    }
    const mode = r.players === 2 ? MODES.matgo : MODES.gostop
    r.state = newRound(mode, seed(), prev?.result?.winner ?? 0, prev?.result?.nextNagariMul ?? 1)
    r.phase = 'playing'
    r.round++
    r.seq++
    r.money = null
    r.seats.forEach((s) => (s.ready = s.ai))
    await this.afterChange()
  }

  /** 서버만 판 상태를 바꾼다. 잘못된 수는 무시한다 */
  private act(seat: number, a: TAction) {
    const r = this.room as IRoom
    try {
      r.state = applyAction(r.state as IState, seat, a)
    } catch {
      return
    }
    r.seq++
    this.changed = true
  }

  private async afterChange() {
    const r = this.room as IRoom
    const s = r.state
    if (!s) return
    if (s.phase === 'over' && r.phase === 'playing') {
      r.phase = 'over'
      r.due = null
      await this.settle()
      return
    }
    if (s.phase === 'over') return
    const cur = r.seats[s.cur]
    r.due = Date.now() + (cur.ai || cur.away ? AI_DELAY_MS : this.turnMs)
  }

  /** 판이 끝나면 머니를 D1 원장에 반영한다 */
  private async settle() {
    const r = this.room as IRoom
    const res = r.state?.result
    if (!res) return
    const bal = await Promise.all(r.seats.map((s) => (s.pid ? ensureWallet(this.env.DB, s.pid).then((w) => w.balance) : AI_BALANCE)))
    r.money = settleMoney(res.payments, bal, r.unit)
    const money = r.money
    const humans = r.seats.flatMap((s, i) => (s.pid ? [{ pid: s.pid, i }] : []))
    await applyDeltas(
      this.env.DB,
      humans.map(({ pid, i }) => ({ pid, delta: money[i], reason: `친구 대전 ${r.code}` })),
    )
    // 판 점수는 받은 점수 − 낸 점수
    const net = (i: number) => res.payments.reduce((a, p) => a + (p.to === i ? p.points : 0) - (p.from === i ? p.points : 0), 0)
    await recordGames(
      this.env.DB,
      humans.map(({ pid, i }) => ({
        pid,
        mode: r.players === 2 ? 'matgo' : 'gostop',
        won: res.winner === i,
        points: net(i),
        delta: money[i],
        mission: res.winner === i && res.missionDone,
      })),
    )
  }

  async alarm() {
    await this.tick()
  }

  /** 시간 초과·끊김·컴퓨터 차례를 처리한다 */
  private async tick() {
    const r = this.room
    if (!r) return
    const now = Date.now()
    for (const s of r.seats) if (s.pid && !s.connected && s.leftAt && now - s.leftAt >= this.awayMs) s.away = true
    const st = r.state
    if (r.phase === 'playing' && st && st.phase !== 'over' && r.due !== null && now >= r.due) {
      const cur = r.seats[st.cur]
      const a: TAction = !(cur.ai || cur.away) && st.phase === 'gostop' ? { type: 'stop' } : aiAction(st)
      this.act(st.cur, a)
    }
    await this.commit()
  }

  private async commit() {
    await this.afterChangeIfNeeded()
    await this.save()
    this.broadcast()
    await this.schedule()
  }

  private changed = false
  private async afterChangeIfNeeded() {
    if (!this.changed) return
    this.changed = false
    await this.afterChange()
  }

  private async schedule() {
    const r = this.room as IRoom
    const times: number[] = []
    if (r.phase === 'playing' && r.due) times.push(r.due)
    for (const s of r.seats) if (s.pid && !s.connected && !s.away && s.leftAt) times.push(s.leftAt + this.awayMs)
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times))
    else await this.ctx.storage.deleteAlarm()
  }

  private async save() {
    await this.ctx.storage.put('room', this.room)
  }

  private info(): IRoomInfo {
    const r = this.room as IRoom
    return {
      code: r.code,
      players: r.players,
      unit: r.unit,
      phase: r.phase,
      round: r.round,
      seats: r.seats.map((s) => ({
        name: s.ai ? s.name : s.name || '빈 자리',
        kind: s.ai ? 'ai' : s.pid ? 'human' : 'empty',
        ready: s.ready,
        connected: s.connected,
        away: s.away,
        host: !!s.pid && s.pid === r.host,
      })),
    }
  }

  private broadcast() {
    const r = this.room as IRoom
    const info = this.info()
    for (const [ws, pid] of this.sockets) {
      const you = r.seats.findIndex((s) => s.pid === pid)
      if (you < 0) continue
      const cur = r.state ? r.seats[r.state.cur] : null
      this.send(ws, {
        t: 'room',
        room: info,
        you,
        seq: r.seq,
        view: r.state ? viewFor(r.state, you) : null,
        due: cur && !cur.ai && !cur.away && r.phase === 'playing' ? r.due : null,
        money: r.money,
      })
    }
    this.fillBalances().catch(() => {})
  }

  /** 잔액은 따로 읽어 보낸다(방송을 DB 조회로 막지 않으려고) */
  private async fillBalances() {
    for (const [ws, pid] of this.sockets) {
      const w = await ensureWallet(this.env.DB, pid)
      this.send(ws, { t: 'balance', balance: w.balance })
    }
  }

  private broadcastError(msg: string) {
    for (const ws of this.sockets.keys()) this.send(ws, { t: 'error', msg })
  }

  private send(ws: WebSocket, m: TServerMsg) {
    try {
      ws.send(JSON.stringify(m))
    } catch {
      // 닫힌 소켓
    }
  }

  private fail(ws: WebSocket, e: unknown) {
    console.error('room error', e)
    this.send(ws, { t: 'error', msg: '서버 오류가 났습니다. 잠시 후 다시 시도해 주세요' })
  }
}
