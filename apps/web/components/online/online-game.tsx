'use client'

import { EMOTES } from '@matgo/engine'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Board } from '@/components/game/board'
import { MissionIntro } from '@/components/game/mission-intro'
import { Result } from '@/components/game/result'
import { Modal } from '@/components/modal'
import { playTurnFeedback } from '@/lib/settings'
import { Lobby } from './lobby'
import { useRoom } from './use-room'

/** 친구 대전 화면. 상태는 모두 서버가 보낸 것을 그린다 */
export function OnlineGame({ code }: { code: string }) {
  const { state, online, error, clearError, fatal, balance, emotes, send } = useRoom(code)
  const [now, setNow] = useState(() => Date.now())
  const [introSeen, setIntroSeen] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (state?.view?.turn) playTurnFeedback(state.view.turn.took.length ? 660 : 440)
  }, [state?.seq, state?.view?.turn])

  if (fatal)
    return (
      <main className="room">
        <p>{fatal}</p>
        <Link className="btn pri" href="/room">
          돌아가기
        </Link>
      </main>
    )

  if (!state)
    return (
      <main className="room">
        <p aria-live="polite">{online ? '방 정보를 받는 중…' : '연결 중…'}</p>
        {error && <p className="err">{error}</p>}
      </main>
    )

  const { room, you, view } = state
  const names = room.seats.map((s, i) => (i === you ? '나' : s.name))
  const leave = () => send({ t: 'leave' })
  const banner = !online && (
    <p className="err" role="status">
      연결이 끊겼습니다. 다시 연결하는 중…
    </p>
  )
  const errBox = error && (
    <p className="err" role="alert" onClick={clearError}>
      {error}
    </p>
  )

  if (room.phase === 'lobby' || !view)
    return (
      <main className="room">
        <Link href="/room" onClick={leave}>
          ← 나가기
        </Link>
        {banner}
        <Lobby room={room} you={you} send={send} />
        {balance !== null && <p className="hint">온라인 머니 {balance.toLocaleString()}</p>}
        {errBox}
      </main>
    )

  const showIntro = room.phase === 'playing' && introSeen !== room.round && view.players.every((p) => p.turns === 0)
  const badges = room.seats.map((s, i) => (
    <span key={i} className="badges">
      {s.kind === 'human' && i !== you && (
        <span className={s.connected ? 'dot' : 'dot off'} aria-label={s.connected ? '접속 중' : '끊김'} />
      )}
      {s.away && <span className="tag">컴퓨터가 대신</span>}
      {view.cur === i && state.due && <span className="timer">{Math.max(0, Math.ceil((state.due - now) / 1000))}초</span>}
      {emotes[i] && <span className="ev">{emotes[i]}</span>}
    </span>
  ))

  return (
    <main className="play">
      {banner}
      <Board
        v={view}
        names={names}
        badges={badges}
        onAction={(a) => send({ t: 'act', seq: state.seq, a })}
        top={
          <span className="money">
            {balance !== null && <b>{balance.toLocaleString()}</b>} 머니 · 점당 {room.unit} · 방 {room.code}
          </span>
        }
      />
      <div className="emotes" aria-label="이모티콘">
        {EMOTES.map((e) => (
          <button key={e} type="button" className="btn sm" onClick={() => send({ t: 'emote', e })}>
            {e}
          </button>
        ))}
      </div>
      {errBox}
      {showIntro && <MissionIntro mission={view.mission} onStart={() => setIntroSeen(room.round)} />}
      {room.phase === 'over' && view.result && (
        <Result
          r={view.result}
          me={you}
          names={names}
          delta={state.money?.[you]}
          actions={
            <>
              <button type="button" className="btn pri" disabled={room.seats[you].ready} onClick={() => send({ t: 'rematch' })}>
                {room.seats[you].ready ? '다른 사람 기다리는 중' : '한 판 더'}
              </button>
              <Link className="btn" href="/room" onClick={leave}>
                나가기
              </Link>
            </>
          }
        />
      )}
      {room.phase === 'over' && !view.result && (
        <Modal
          title="판이 끝났습니다"
          actions={
            <Link className="btn" href="/room">
              나가기
            </Link>
          }
        />
      )}
    </main>
  )
}
