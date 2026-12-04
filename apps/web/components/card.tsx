import { cardName, ICard } from '@matgo/engine'

interface IProps {
  /** 없으면 뒷면 */
  card?: ICard
  size?: 'sm' | 'md' | 'lg'
  hit?: boolean
  pop?: boolean
  onClick?: () => void
}

export function Card({ card, size = 'md', hit, pop, onClick }: IProps) {
  const cls = ['card', size, hit && 'hit', pop && 'pop', !card && 'back'].filter(Boolean).join(' ')
  const img = card ? <img src={`/cards/${card.id}.svg`} alt="" draggable={false} /> : null
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick} aria-label={card ? cardName(card) : '뒷면'}>
        {img}
      </button>
    )
  return (
    <span className={cls} role={card ? 'img' : undefined} aria-label={card ? cardName(card) : undefined}>
      {img}
    </span>
  )
}
