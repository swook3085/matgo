'use client'

import { IRoomInfo, TClientMsg } from '@matgo/engine'
import { useState } from 'react'

interface IProps {
  room: IRoomInfo
  you: number
  send: (m: TClientMsg) => void
}

/** 대기실: 자리, 준비, 컴퓨터 넣기, 시작 */
export function Lobby({ room, you, send }: IProps) {
  const [copied, setCopied] = useState(false)
  const me = room.seats[you]
  const link = typeof location === 'undefined' ? '' : `${location.origin}/room/${room.code}`
  const canStart = room.seats.every((s, i) => s.kind === 'ai' || (s.kind === 'human' && (s.ready || i === you)))

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: '맞고 한 판', text: `방 코드 ${room.code}`, url: link })
      else {
        await navigator.clipboard.writeText(link)
        setCopied(true)
      }
    } catch {
      // 공유 창을 닫은 경우
    }
  }

  return (
    <section className="panel" aria-label="대기실">
      <p className="hint">
        {room.players === 2 ? '2인 맞고' : '3인 고스톱'} · 점당 {room.unit}
      </p>
      <p className="code" aria-label={`방 코드 ${room.code.split('').join(' ')}`}>
        {room.code}
      </p>
      <button type="button" className="btn wide" onClick={share}>
        {copied ? '링크를 복사했습니다' : '초대 링크 보내기'}
      </button>
      <ul className="seats">
        {room.seats.map((s, i) => (
          <li key={i}>
            <span>
              {s.kind === 'human' && <span className={s.connected ? 'dot' : 'dot off'} aria-label={s.connected ? '접속 중' : '끊김'} />}{' '}
              {s.name}
              {i === you && ' (나)'}
            </span>
            {s.kind === 'human' ? (
              <span className="tag">{s.host ? '방장' : s.ready ? '준비 완료' : '대기 중'}</span>
            ) : me.host ? (
              <button type="button" className="btn sm" onClick={() => send({ t: 'seatAi', seat: i })}>
                {s.kind === 'ai' ? '컴퓨터 빼기' : '컴퓨터 넣기'}
              </button>
            ) : (
              <span className="tag">{s.kind === 'ai' ? '컴퓨터' : '빈 자리'}</span>
            )}
          </li>
        ))}
      </ul>
      {me.host ? (
        <button type="button" className="btn pri wide" disabled={!canStart} onClick={() => send({ t: 'start' })}>
          {canStart ? '시작' : '모두 준비하면 시작할 수 있어요'}
        </button>
      ) : (
        <button type="button" className={me.ready ? 'btn wide' : 'btn pri wide'} onClick={() => send({ t: 'ready', ready: !me.ready })}>
          {me.ready ? '준비 취소' : '준비'}
        </button>
      )}
    </section>
  )
}
