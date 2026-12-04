'use client'

import { ICard, isTti, piValue } from '@matgo/engine'
import { useState } from 'react'
import { Card } from '@/components/card'

const GROUPS: [string, (c: ICard) => boolean][] = [
  ['광', (c) => c.k === 'g'],
  ['열끗', (c) => c.k === 'y'],
  ['띠', isTti],
  ['피', (c) => piValue(c) > 0],
]

/** 먹은 패. compact면 개수만 보이고 누르면 펼친다 */
export function Caps({ cards, compact }: { cards: ICard[]; compact?: boolean }) {
  const [open, setOpen] = useState(!compact)
  const pi = cards.reduce((a, c) => a + piValue(c), 0)
  const body = GROUPS.map(([label, f]) => {
    const cs = cards.filter(f)
    return (
      <div className="grp" key={label}>
        <span className="gl">
          {label} {label === '피' ? pi : cs.length}
        </span>
        {open && (
          <div className="row">
            {cs.map((c) => (
              <Card key={c.id} card={c} size="sm" />
            ))}
          </div>
        )}
      </div>
    )
  })
  if (!compact) return <div className="caps">{body}</div>
  return (
    <button type="button" className="caps compact" aria-expanded={open} onClick={() => setOpen(!open)}>
      {body}
    </button>
  )
}
