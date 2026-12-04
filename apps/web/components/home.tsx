'use client'

import { TMode, UNIT_OPEN_RATIO, unitOpen, UNITS } from '@matgo/engine'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ISettings, loadSettings, saveSettings } from '@/lib/settings'
import { read } from '@/lib/storage'
import { claimDaily, IWallet, loadWallet } from '@/lib/wallet'

const MODES: { id: TMode; label: string; desc: string }[] = [
  { id: 'matgo', label: '2인 맞고', desc: '컴퓨터 1명 · 7점부터 고/스톱' },
  { id: 'gostop', label: '3인 고스톱', desc: '컴퓨터 2명 · 3점부터 고/스톱' },
]

export function Home() {
  const [wallet, setWallet] = useState<IWallet | null>(null)
  const [granted, setGranted] = useState(false)
  const [mode, setMode] = useState<TMode>('matgo')
  const [unit, setUnit] = useState(UNITS[0])
  const [st, setSt] = useState<ISettings | null>(null)
  const [saved, setSaved] = useState<{ mode: TMode; unit: number } | null>(null)

  useEffect(() => {
    const w = loadWallet()
    const d = claimDaily(w)
    setGranted(d !== w)
    setWallet(d)
    setSt(loadSettings())
    setSaved(read<{ mode: TMode; unit: number }>('matgo:single'))
  }, [])

  const set = (p: Partial<ISettings>) => {
    if (!st) return
    const n = { ...st, ...p }
    saveSettings(n)
    setSt(n)
  }

  if (!wallet || !st) return null
  const canPlay = unitOpen(wallet.balance, unit)

  return (
    <main className="home">
      <header className="hero">
        <h1>맞고 · 고스톱</h1>
        <p className="money">
          <b>{wallet.balance.toLocaleString()}</b> 머니
          {granted && <span className="tag">오늘의 무료 머니 받음</span>}
        </p>
      </header>

      {saved && (
        <Link className="btn pri wide" href={`/play?mode=${saved.mode}&unit=${saved.unit}`}>
          이어하기
        </Link>
      )}

      <section className="panel" aria-labelledby="h-ai">
        <h2 id="h-ai">컴퓨터와 치기</h2>
        <div className="choices" role="radiogroup" aria-label="게임 종류">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className="choice" onClick={() => setMode(m.id)}>
              <b>{m.label}</b>
              <span>{m.desc}</span>
            </button>
          ))}
        </div>
        <div className="units" role="radiogroup" aria-label="점당 금액">
          {UNITS.map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={unit === u}
              disabled={!unitOpen(wallet.balance, u)}
              className="unit"
              onClick={() => setUnit(u)}
            >
              점당 {u}
            </button>
          ))}
        </div>
        <p className="hint">점당 금액의 {UNIT_OPEN_RATIO}배 이상 있어야 열립니다.</p>
        {canPlay && wallet.balance > 0 ? (
          <Link className="btn pri wide" href={`/play?mode=${mode}&unit=${unit}`}>
            시작
          </Link>
        ) : (
          <p className="hint">머니가 없습니다. 내일 무료 머니를 드립니다.</p>
        )}
      </section>

      <section className="panel" aria-labelledby="h-friend">
        <h2 id="h-friend">친구와 치기</h2>
        <Link className="btn wide" href="/room">
          방 만들기 · 코드로 입장
        </Link>
      </section>

      <section className="panel" aria-labelledby="h-set">
        <h2 id="h-set">설정</h2>
        <label className="row-set">
          효과음
          <input type="checkbox" checked={st.sound} onChange={(e) => set({ sound: e.target.checked })} />
        </label>
        <label className="row-set">
          진동
          <input type="checkbox" checked={st.vibration} onChange={(e) => set({ vibration: e.target.checked })} />
        </label>
        <label className="row-set">
          빠르게 진행
          <input type="checkbox" checked={st.speed === 'fast'} onChange={(e) => set({ speed: e.target.checked ? 'fast' : 'normal' })} />
        </label>
        <label className="row-set">
          컴퓨터 난이도
          <select value={st.level} onChange={(e) => set({ level: e.target.value as ISettings['level'] })}>
            <option value="easy">쉬움</option>
            <option value="normal">보통</option>
          </select>
        </label>
      </section>

      <footer className="foot">
        <Link href="/me">내 정보 · 전적</Link>
        <Link href="/rules">규칙 · 크레딧</Link>
        <span>게임 머니는 무료로만 지급되며 구매·선물·환전할 수 없습니다.</span>
      </footer>
    </main>
  )
}
