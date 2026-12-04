'use client'

import { cardById, cardName, IMission, MISSION_MULS } from '@matgo/engine'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/modal'

const SPIN_MS = 900
const TICK_MS = 80

/** 판 시작 때 미션 공개. 배수가 잠깐 돌다가 멈춘다 */
export function MissionIntro({ mission, onStart }: { mission: IMission; onStart: () => void }) {
  const [shown, setShown] = useState<number | null>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(mission.mul)
    let k = 0
    const id = setInterval(() => setShown(MISSION_MULS[k++ % MISSION_MULS.length]), TICK_MS)
    const stop = setTimeout(() => {
      clearInterval(id)
      setShown(mission.mul)
    }, SPIN_MS)
    return () => {
      clearInterval(id)
      clearTimeout(stop)
    }
  }, [mission])
  const done = shown === mission.mul
  return (
    <Modal
      title={`이번 판 미션: ${mission.label}`}
      actions={
        <button type="button" className="btn pri" onClick={onStart} disabled={!done}>
          시작
        </button>
      }
    >
      <div className="intro-cards">
        {mission.ids.map((id) => (
          <img key={id} src={`/cards/${id}.svg`} alt={cardName(cardById(id))} />
        ))}
      </div>
      <p className={done ? 'mul done' : 'mul'} aria-live="polite">
        ×{shown ?? '?'}
      </p>
      <p>이 패를 모두 먹고 이기면 점수가 {mission.mul}배가 됩니다.</p>
    </Modal>
  )
}
