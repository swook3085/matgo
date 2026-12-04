'use client'

import { cardName, ICard, isBonus, IView, score, TAction } from '@matgo/engine'
import { ReactNode, useState } from 'react'
import { Card } from '@/components/card'
import { Modal } from '@/components/modal'
import { Caps } from './caps'
import { MissionBar } from './mission-bar'

interface IAsk {
  title: string
  body?: string
  options: { label: string; card?: ICard; run: () => void }[]
}

interface IProps {
  v: IView
  names: string[]
  onAction: (a: TAction) => void
  /** 상단 바 왼쪽(보유 머니 등) */
  top?: ReactNode
  /** 플레이어별 표시(연결 상태, 타이머 등) */
  badges?: ReactNode[]
}

const byMonth = (a: ICard, b: ICard) => a.m - b.m || a.id - b.id

export function Board({ v, names, onAction, top, badges }: IProps) {
  const [ask, setAsk] = useState<IAsk | null>(null)
  const me = v.me
  const mine = v.players[me]
  const myTurn = v.cur === me && v.phase === 'play'
  const others = v.players.map((_, i) => (me + 1 + i) % v.players.length).slice(0, -1)
  const pop = new Set([...(v.turn?.played ?? []), ...(v.turn?.flipped ?? [])].map((c) => c.id))
  const floorMonths = new Set(v.floor.map((c) => c.m))
  const count = (cs: ICard[], m: number) => cs.filter((c) => c.m === m).length

  const act = (a: TAction) => {
    setAsk(null)
    onAction(a)
  }

  function onCard(c: ICard) {
    if (!myTurn) return
    if (isBonus(c)) return act({ type: 'play', card: c.id })
    const fm = v.floor.filter((x) => x.m === c.m)
    const hm = count(mine.hand, c.m)
    const play = (shake?: boolean) => {
      if (fm.length === 2)
        return setAsk({
          title: '어느 패를 먹을까요?',
          options: fm.map((t) => ({ label: cardName(t), card: t, run: () => act({ type: 'play', card: c.id, target: t.id }) })),
        })
      act({ type: 'play', card: c.id, shake })
    }
    if (hm === 3 && fm.length === 1)
      return setAsk({
        title: '폭탄 할까요?',
        body: '같은 달 세 장을 한 번에 내고 바닥 패까지 먹습니다. 이기면 2배, 뒤집기만 하는 차례 2번.',
        options: [
          { label: '폭탄', run: () => act({ type: 'bomb', month: c.m }) },
          { label: '한 장만 내기', run: () => play() },
        ],
      })
    if (hm === 3 && fm.length === 0)
      return setAsk({
        title: '흔들까요?',
        body: '같은 달 세 장을 보여 주고, 이기면 2배가 됩니다.',
        options: [
          { label: '흔들기', run: () => play(true) },
          { label: '그냥 내기', run: () => play(false) },
        ],
      })
    play()
  }

  const myScore = score(mine.cap).total
  const t = v.turn

  return (
    <div className={`board p${v.players.length}`}>
      <div className="topbar">
        {top}
        <MissionBar mission={v.mission} players={v.players} me={me} />
      </div>

      <div className="opps">
        {others.map((i) => {
          const p = v.players[i]
          return (
            <section key={i} className={`opp${v.cur === i && v.phase !== 'over' ? ' active' : ''}`} aria-label={names[i]}>
              <div className="who">
                <b>{names[i]}</b>
                <span className="sc">{score(p.cap).total}점</span>
                {p.go > 0 && <span className="tag">{p.go}고</span>}
                {p.shakes > 0 && <span className="tag">흔듦 {p.shakes}</span>}
                {badges?.[i]}
              </div>
              <div className="hand op" role="img" aria-label={`손패 ${v.handCounts[i]}장`}>
                {Array.from({ length: v.handCounts[i] }, (_, k) => (
                  <Card key={k} size="sm" />
                ))}
              </div>
              <Caps cards={p.cap} compact={v.players.length > 2} />
            </section>
          )
        })}
      </div>

      <section className="mid" aria-label="바닥">
        <div className="deck">
          {v.deckCount > 0 && <Card />}
          <span>더미 {v.deckCount}</span>
        </div>
        <div className="floor">
          {[...floorMonths].map((m) => (
            <div key={m} className={v.ppeokMonths.includes(m) ? 'pile bb' : 'pile'}>
              {v.floor
                .filter((c) => c.m === m)
                .map((c) => (
                  <Card key={c.id} card={c} pop={pop.has(c.id)} />
                ))}
            </div>
          ))}
          {!v.floor.length && <p className="empty">바닥이 비었습니다</p>}
        </div>
      </section>

      <p className="log" aria-live="polite">
        {t &&
          `${names[t.player]}: ${[...t.played, ...t.flipped].map(cardName).join(' → ') || '뒤집기'}${t.took.length ? ` · ${t.took.length}장 먹음` : ''}`}
        {t?.events.map((e, k) => (
          <span key={k} className="ev">
            {e}
          </span>
        ))}
      </p>

      <section className={`me${myTurn ? ' active' : ''}`} aria-label={names[me]}>
        <Caps cards={mine.cap} />
        <div className="who">
          <b>{names[me]}</b>
          <span className="sc">{myScore}점</span>
          {mine.go > 0 && <span className="tag">{mine.go}고</span>}
          {mine.shakes > 0 && <span className="tag">흔듦 {mine.shakes}</span>}
          {badges?.[me]}
          {myTurn && mine.bombs > 0 && (
            <button type="button" className="btn sm" onClick={() => act({ type: 'flip' })}>
              뒤집기만 ({mine.bombs})
            </button>
          )}
          <span className="turn">{myTurn ? '내 차례' : v.phase === 'over' ? '' : `${names[v.cur]} 차례`}</span>
        </div>
        <div className="hand">
          {[...mine.hand].sort(byMonth).map((c) => (
            <Card key={c.id} card={c} hit={myTurn && (floorMonths.has(c.m) || isBonus(c))} onClick={() => onCard(c)} />
          ))}
        </div>
      </section>

      {ask && (
        <Modal
          title={ask.title}
          actions={ask.options.map((o) => (
            <button key={o.label} type="button" className={o.card ? 'card lg' : 'btn'} aria-label={o.label} onClick={o.run}>
              {o.card ? <img src={`/cards/${o.card.id}.svg`} alt="" /> : o.label}
            </button>
          ))}
        >
          {ask.body && <p>{ask.body}</p>}
        </Modal>
      )}

      {v.phase === 'choose' && v.cur === me && v.pending && (
        <Modal
          title="뒤집은 패로 어느 패를 먹을까요?"
          actions={v.pending.options.map((id) => {
            const c = v.floor.find((x) => x.id === id) as ICard
            return (
              <button
                key={id}
                type="button"
                className="card lg"
                aria-label={cardName(c)}
                onClick={() => act({ type: 'choose', target: id })}
              >
                <img src={`/cards/${id}.svg`} alt="" />
              </button>
            )
          })}
        />
      )}

      {v.phase === 'gostop' && v.cur === me && (
        <Modal
          title={`${myScore}점 났습니다`}
          actions={
            <>
              <button type="button" className="btn pri" onClick={() => act({ type: 'go' })}>
                {mine.go + 1}고
              </button>
              <button type="button" className="btn" onClick={() => act({ type: 'stop' })}>
                스톱
              </button>
            </>
          }
        >
          <p>
            고 하면 1점이 더해지고{mine.go >= 2 ? `, 점수가 ${2 ** (mine.go - 1)}배가 됩니다` : ''}. 그러다 지면{' '}
            {v.players.length > 2 ? '독박' : '고박'}입니다.
          </p>
        </Modal>
      )}
    </div>
  )
}
