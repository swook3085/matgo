'use client'

import { AI_BALANCE, aiAction, aiRandom, applyAction, IState, MODES, newRound, settleMoney, TAction, TMode, viewFor } from '@matgo/engine'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Board } from '@/components/game/board'
import { MissionIntro } from '@/components/game/mission-intro'
import { Result } from '@/components/game/result'
import { Modal } from '@/components/modal'
import { aiDelay, playTurnFeedback, loadSettings } from '@/lib/settings'
import { recordGame } from '@/lib/stats'
import { read, write } from '@/lib/storage'
import { addMoney, IWallet, loadWallet } from '@/lib/wallet'

const SAVE_KEY = 'matgo:single'

interface ISaved {
  mode: TMode
  unit: number
  state: IState
}

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

export function SingleGame({ mode, unit }: { mode: TMode; unit: number }) {
  const [s, setS] = useState<IState | null>(null)
  const [wallet, setWallet] = useState<IWallet | null>(null)
  const [intro, setIntro] = useState(false)
  const [delta, setDelta] = useState<number | undefined>()
  const names = mode === 'matgo' ? ['나', '컴퓨터'] : ['나', '컴퓨터 1', '컴퓨터 2']

  /** 판이 끝났으면 머니를 한 번만 정산한다 */
  function commit(n: IState, w: IWallet) {
    if (n.phase === 'over' && n.result) {
      const bal = n.players.map((_, i) => (i === 0 ? w.balance : AI_BALANCE))
      const d = settleMoney(n.result.payments, bal, unit)[0]
      setWallet(d ? addMoney(w, d, `${mode === 'matgo' ? '맞고' : '고스톱'} 판 결과`) : w)
      setDelta(d)
      const r = n.result
      const won = r.winner === 0
      recordGame(won, won ? r.payments.reduce((a, p) => a + (p.to === 0 ? p.points : 0), 0) : 0, won && r.missionDone)
      write(SAVE_KEY, null)
    } else write(SAVE_KEY, { mode, unit, state: n } satisfies ISaved)
    setS(n)
  }

  function start(prev: IState | null, w: IWallet) {
    const first = prev?.result?.winner ?? 0
    setDelta(undefined)
    setIntro(true)
    commit(newRound(MODES[mode], newSeed(), first, prev?.result?.nextNagariMul ?? 1), w)
  }

  useEffect(() => {
    const w = loadWallet()
    setWallet(w)
    const saved = read<ISaved>(SAVE_KEY)
    if (saved && saved.mode === mode && saved.unit === unit && saved.state.phase !== 'over') setS(saved.state)
    else if (w.balance > 0) start(null, w)
  }, [])

  function step(player: number, a: TAction) {
    if (!s || !wallet) return
    try {
      const n = applyAction(s, player, a)
      playTurnFeedback(n.turn?.took.length ? 660 : 440)
      commit(n, wallet)
    } catch (e) {
      // 화면이 막아야 하는 입력이 들어온 경우. 상태는 그대로 둔다
      console.error(e)
    }
  }

  useEffect(() => {
    if (!s || intro || s.phase === 'over' || s.cur === 0) return
    const st = loadSettings()
    const id = setTimeout(() => step(s.cur, st.level === 'easy' ? aiRandom(s, Math.random) : aiAction(s)), aiDelay(st))
    return () => clearTimeout(id)
  })

  if (!wallet) return null
  if (!s)
    return (
      <Modal
        title="머니가 부족합니다"
        actions={
          <Link className="btn pri" href="/">
            홈으로
          </Link>
        }
      >
        <p>매일 첫 접속 때 무료 머니를 드립니다. 내일 다시 와 주세요.</p>
      </Modal>
    )

  return (
    <>
      <Board
        v={viewFor(s, 0)}
        names={names}
        onAction={(a) => step(0, a)}
        top={
          <span className="money">
            <b>{wallet.balance.toLocaleString()}</b> 머니 · 점당 {unit}
          </span>
        }
      />
      {intro && <MissionIntro mission={s.mission} onStart={() => setIntro(false)} />}
      {!intro && s.phase === 'over' && s.result && (
        <Result
          r={s.result}
          me={0}
          names={names}
          delta={delta}
          actions={
            <>
              {wallet.balance > 0 && (
                <button type="button" className="btn pri" onClick={() => start(s, wallet)}>
                  다음 판
                </button>
              )}
              <Link className="btn" href="/">
                홈으로
              </Link>
            </>
          }
        />
      )}
    </>
  )
}
