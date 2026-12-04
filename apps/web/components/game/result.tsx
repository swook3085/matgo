import { IResult } from '@matgo/engine'
import { ReactNode } from 'react'
import { Modal } from '@/components/modal'

const REASON: Record<IResult['reason'], string> = { stop: '스톱', chongtong: '총통', '3ppeok': '3뻑', nagari: '나가리' }

interface IProps {
  r: IResult
  me: number
  names: string[]
  /** 내 머니 변화, 없으면 표시하지 않음 */
  delta?: number
  actions: ReactNode
}

export function Result({ r, me, names, delta, actions }: IProps) {
  const title =
    r.winner === null ? '나가리' : r.winner === me ? `승리 · ${REASON[r.reason]}` : `${names[r.winner]} 승 · ${REASON[r.reason]}`
  return (
    <Modal title={title} actions={actions}>
      {r.winner === null && <p>아무도 나지 못했습니다. 다음 판은 ×{r.nextNagariMul}입니다.</p>}
      {r.payments.map((p, i) => (
        <table className="bd" key={i}>
          <caption>
            {names[p.from]} → {names[p.to]} <b>{p.points.toLocaleString()}점</b>
          </caption>
          <tbody>
            {i === 0 && r.winner !== null && (
              <tr>
                <td>기본</td>
                <td>{r.base}점</td>
              </tr>
            )}
            {p.detail.map(([k, x]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{k === '첫뻑' ? `${x}점` : `×${x}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {delta !== undefined && (
        <p className={delta >= 0 ? 'delta up' : 'delta down'}>
          {delta >= 0 ? '+' : ''}
          {delta.toLocaleString()} 머니
        </p>
      )}
    </Modal>
  )
}
