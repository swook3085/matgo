import { cardById, cardName, IMission, IPlayer } from '@matgo/engine'

/** 미션 목표 카드와 진행 상태. 내가 먹으면 체크, 남이 먹으면 흐리게 */
export function MissionBar({ mission, players, me }: { mission: IMission; players: IPlayer[]; me: number }) {
  const owner = (id: number) => players.findIndex((p) => p.cap.some((c) => c.id === id))
  return (
    <div className="mission">
      <span className="mlabel">
        미션 <b>×{mission.mul}</b> {mission.label}
      </span>
      <span className="mcards">
        {mission.ids.map((id) => {
          const o = owner(id)
          const state = o === me ? '먹음' : o >= 0 ? '상대가 먹음' : '남음'
          return (
            <span key={id} className={o === me ? 'mc done' : o >= 0 ? 'mc lost' : 'mc'}>
              <img src={`/cards/${id}.svg`} alt={`${cardName(cardById(id))} ${state}`} />
            </span>
          )
        })}
      </span>
    </div>
  )
}
