'use client'

import { CODE_RE, NAME_MAX, UNITS } from '@matgo/engine'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createRoom, loadProfile, saveName } from '@/lib/online'

/** 방 만들기 · 코드로 입장 */
export function RoomEntry() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [players, setPlayers] = useState<2 | 3>(2)
  const [unit, setUnit] = useState(UNITS[0])
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => setName(loadProfile().name), [])

  async function create() {
    setBusy(true)
    setErr(null)
    try {
      saveName(name)
      router.push(`/room/${await createRoom(players, unit)}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : '방을 만들지 못했습니다')
      setBusy(false)
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault()
    const c = code.trim().toUpperCase()
    if (!CODE_RE.test(c)) return setErr('방 코드는 영문·숫자 6자리입니다')
    saveName(name)
    router.push(`/room/${c}`)
  }

  return (
    <main className="room">
      <Link href="/">← 홈</Link>
      <h1>친구와 치기</h1>
      <label className="field">
        내 이름
        <input
          value={name}
          maxLength={NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          style={{ letterSpacing: 0, textTransform: 'none' }}
        />
      </label>

      <section className="panel" aria-labelledby="h-new">
        <h2 id="h-new">방 만들기</h2>
        <div className="choices" role="radiogroup" aria-label="인원">
          {([2, 3] as const).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={players === n} className="choice" onClick={() => setPlayers(n)}>
              <b>{n === 2 ? '2인 맞고' : '3인 고스톱'}</b>
              <span>빈 자리는 컴퓨터로 채울 수 있어요</span>
            </button>
          ))}
        </div>
        <div className="units" role="radiogroup" aria-label="점당 금액">
          {UNITS.map((u) => (
            <button key={u} type="button" role="radio" aria-checked={unit === u} className="unit" onClick={() => setUnit(u)}>
              점당 {u}
            </button>
          ))}
        </div>
        <button type="button" className="btn pri wide" disabled={busy} onClick={create}>
          {busy ? '만드는 중…' : '방 만들기'}
        </button>
      </section>

      <form className="panel" onSubmit={join} aria-labelledby="h-join">
        <h2 id="h-join">코드로 입장</h2>
        <label className="field">
          방 코드
          <input value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value)} />
        </label>
        <button type="submit" className="btn wide">
          입장
        </button>
      </form>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
    </main>
  )
}
