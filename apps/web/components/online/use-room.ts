'use client'

import { IRoomInfo, IView, TClientMsg, TServerMsg } from '@matgo/engine'
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadProfile, wsUrl } from '@/lib/online'

export interface IRoomState {
  room: IRoomInfo
  you: number
  seq: number
  view: IView | null
  due: number | null
  money: number[] | null
}

const MAX_BACKOFF_MS = 5000
const EMOTE_SHOW_MS = 2500

/** 방 소켓 연결. 끊기면 다시 붙고, 서버가 보낸 전체 상태로 화면을 맞춘다 */
export function useRoom(code: string) {
  const [state, setState] = useState<IRoomState | null>(null)
  const [online, setOnline] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [emotes, setEmotes] = useState<Record<number, string>>({})
  const ws = useRef<WebSocket | null>(null)

  useEffect(() => {
    let stop = false
    let tries = 0
    let timer: ReturnType<typeof setTimeout>
    const connect = () => {
      const s = new WebSocket(wsUrl(code, loadProfile()))
      ws.current = s
      s.onopen = () => {
        tries = 0
        setOnline(true)
      }
      s.onmessage = (ev) => {
        let m: TServerMsg
        try {
          m = JSON.parse(String(ev.data))
        } catch {
          return
        }
        if (m.t === 'room') setState({ room: m.room, you: m.you, seq: m.seq, view: m.view, due: m.due, money: m.money })
        else if (m.t === 'balance') setBalance(m.balance)
        else if (m.t === 'error') setError(m.msg)
        else if (m.t === 'emote') {
          setEmotes((e) => ({ ...e, [m.seat]: m.e }))
          setTimeout(() => setEmotes((e) => ({ ...e, [m.seat]: '' })), EMOTE_SHOW_MS)
        }
      }
      s.onclose = (ev) => {
        setOnline(false)
        if (stop) return
        if (ev.code === 4000 || ev.code === 1000) return setFatal(ev.code === 1000 ? '방에서 나왔습니다' : '들어갈 수 없는 방입니다')
        timer = setTimeout(connect, Math.min(MAX_BACKOFF_MS, 500 * 2 ** tries++))
      }
    }
    connect()
    return () => {
      stop = true
      clearTimeout(timer)
      ws.current?.close()
    }
  }, [code])

  const send = useCallback((m: TClientMsg) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(m))
  }, [])

  return { state, online, error, clearError: () => setError(null), fatal, balance, emotes, send }
}
