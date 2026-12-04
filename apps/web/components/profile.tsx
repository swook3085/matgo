'use client'

import { NAME_MAX } from '@matgo/engine'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Modal } from '@/components/modal'
import { fetchWallet, IProfile, IServerWallet, loadProfile, saveName } from '@/lib/online'
import { IStats, loadStats } from '@/lib/stats'
import { write } from '@/lib/storage'
import { IWallet, loadWallet } from '@/lib/wallet'

const LOCAL_KEYS = ['matgo:wallet', 'matgo:stats', 'matgo:single', 'matgo:profile', 'matgo:settings']

function StatRow({ s }: { s: IStats }) {
  return (
    <dl className="stats">
      <div>
        <dt>판</dt>
        <dd>{s.played}</dd>
      </div>
      <div>
        <dt>승률</dt>
        <dd>{s.played ? Math.round((s.won / s.played) * 100) : 0}%</dd>
      </div>
      <div>
        <dt>최고 점수</dt>
        <dd>{s.best}</dd>
      </div>
      <div>
        <dt>미션 달성</dt>
        <dd>{s.missions}</dd>
      </div>
    </dl>
  )
}

const when = (at: number) => new Date(at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

/** 내 정보: 이름, 기기 머니·전적, 온라인 머니·전적·내역, 탈퇴 */
export function Profile() {
  const router = useRouter()
  const [me, setMe] = useState<IProfile | null>(null)
  const [name, setName] = useState('')
  const [local, setLocal] = useState<{ w: IWallet; s: IStats } | null>(null)
  const [online, setOnline] = useState<IServerWallet | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const p = loadProfile()
    setMe(p)
    setName(p.name)
    setLocal({ w: loadWallet(), s: loadStats() })
    fetchWallet(p.pid, 'POST')
      .then(setOnline)
      .catch((e: Error) => setErr(e.message))
  }, [])

  async function remove() {
    if (!me) return
    try {
      await fetchWallet(me.pid, 'DELETE')
    } catch {
      return setErr('서버 기록을 지우지 못했습니다. 잠시 후 다시 시도해 주세요')
    }
    LOCAL_KEYS.forEach((k) => write(k, null))
    router.replace('/')
  }

  if (!me || !local) return null

  return (
    <main className="room">
      <Link href="/">← 홈</Link>
      <h1>내 정보</h1>

      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          setMe(saveName(name))
          setSaved(true)
        }}
      >
        <label className="field">
          이름
          <input
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => (setName(e.target.value), setSaved(false))}
            style={{ letterSpacing: 0, textTransform: 'none' }}
          />
        </label>
        <button type="submit" className="btn">
          {saved ? '저장했습니다' : '이름 저장'}
        </button>
        <p className="hint">카카오 계정 연결은 준비 중입니다. 지금은 이 기기에 저장된 게스트 계정으로 플레이합니다.</p>
      </form>

      <section className="panel" aria-labelledby="h-local">
        <h2 id="h-local">컴퓨터 대전</h2>
        <p className="money">
          <b>{local.w.balance.toLocaleString()}</b> 머니 <span className="hint">이 기기에 저장</span>
        </p>
        <StatRow s={local.s} />
      </section>

      <section className="panel" aria-labelledby="h-online">
        <h2 id="h-online">친구 대전</h2>
        {err && <p className="err">{err}</p>}
        {online ? (
          <>
            <p className="money">
              <b>{online.balance.toLocaleString()}</b> 머니 <span className="hint">서버에 저장</span>
            </p>
            <StatRow s={online.stats} />
            <h3>머니 내역</h3>
            <ul className="ledger">
              {online.ledger.map((r, i) => (
                <li key={i}>
                  <span>
                    {r.reason} <span className="hint">{when(r.at)}</span>
                  </span>
                  <b className={r.delta >= 0 ? 'up' : 'down'}>
                    {r.delta >= 0 ? '+' : ''}
                    {r.delta.toLocaleString()}
                  </b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          !err && <p className="hint">불러오는 중…</p>
        )}
      </section>

      <button type="button" className="btn wide danger" onClick={() => setConfirm(true)}>
        탈퇴하고 기록 지우기
      </button>
      {confirm && (
        <Modal
          title="정말 지울까요?"
          actions={
            <>
              <button type="button" className="btn" onClick={() => setConfirm(false)}>
                취소
              </button>
              <button type="button" className="btn pri" onClick={remove}>
                지우기
              </button>
            </>
          }
        >
          <p>머니, 전적, 머니 내역과 이 기기의 저장 내용을 모두 지웁니다. 되돌릴 수 없습니다.</p>
        </Modal>
      )}
    </main>
  )
}
