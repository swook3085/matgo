// 봇 두 명이 방을 만들고 끝까지 친다. 사용: node scripts/load.mjs [방 수] [서버] [방 사이 간격 ms]
const ROOMS = Number(process.argv[2] ?? 100)
const BASE = process.argv[3] ?? 'http://localhost:8787'
const GAP_MS = Number(process.argv[4] ?? 0)
const ORIGIN = 'http://localhost:3100'

/** 서버가 보낸 화면만 보고 둔다: 고를 패가 필요 없는 첫 패, 고/스톱은 스톱 */
function decide(m) {
  const v = m.view
  if (!v || v.cur !== m.you || v.phase === 'over') return null
  const me = v.players[m.you]
  if (v.phase === 'choose') return { type: 'choose', target: v.pending.options[0] }
  if (v.phase === 'gostop') return { type: 'stop' }
  if (!me.hand.length) return { type: 'flip' }
  const c = me.hand[0]
  const same = v.floor.filter((f) => f.m === c.m)
  return { type: 'play', card: c.id, target: same.length === 2 ? same[0].id : undefined }
}

function bot(code, name, onRoom) {
  return new Promise((resolve, reject) => {
    const pid = crypto.randomUUID()
    const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/rooms/${code}/ws?pid=${pid}&name=${name}`, { headers: { Origin: ORIGIN } })
    let last = null
    const t = setTimeout(() => {
      const v = last?.view
      const where = last ? `${name} room=${last.room.phase} seats=${last.room.seats.map((s) => `${s.kind}${s.ready ? '+' : ''}${s.connected ? '' : '!'}`).join(',')} seq=${last.seq} view=${v ? `${v.phase} cur=${v.cur} you=${last.you}` : '-'}` : `${name} 메시지 없음`
      reject(new Error(`${code} 시간 초과: ${where}`))
    }, 60_000)
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.t === 'room') last = m
      if (m.t === 'error') return reject(new Error(`${code} ${m.msg}`))
      if (m.t !== 'room') return
      onRoom(ws, m)
      if (m.room.phase === 'over' && m.money) {
        clearTimeout(t)
        ws.close()
        resolve(m.money)
      }
      const a = m.room.phase === 'playing' && decide(m)
      if (a) ws.send(JSON.stringify({ t: 'act', seq: m.seq, a }))
    }
    ws.onerror = () => reject(new Error(`${code} 소켓 오류`))
  })
}

async function oneRoom() {
  const t0 = Date.now()
  const r = await fetch(`${BASE}/rooms`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ players: 2, unit: 10 }) })
  const { code } = await r.json()
  // 먼저 붙은 쪽이 방장이 되므로, 서버가 알려 주는 방장 표시를 보고 시작·준비를 나눈다
  const lobby = () => {
    let sent = false
    return (ws, m) => {
      if (m.room.phase !== 'lobby' || sent) return
      const me = m.room.seats[m.you]
      const othersReady = m.room.seats.every((s, i) => i === m.you || s.ready)
      if (me.host && othersReady) ws.send(JSON.stringify({ t: 'start' }))
      else if (!me.host) ws.send(JSON.stringify({ t: 'ready', ready: true }))
      else return
      sent = true
    }
  }
  const host = bot(code, 'a', lobby())
  const guest = bot(code, 'b', lobby())
  const [money] = await Promise.all([host, guest])
  if (money.reduce((a, b) => a + b, 0) !== 0) throw new Error(`${code} 머니 합계가 0이 아님`)
  return Date.now() - t0
}

const t0 = Date.now()
const res = await Promise.allSettled(Array.from({ length: ROOMS }, (_, i) => new Promise((r) => setTimeout(r, i * GAP_MS)).then(oneRoom)))
const ok = res.filter((r) => r.status === 'fulfilled').map((r) => r.value).sort((a, b) => a - b)
const bad = res.filter((r) => r.status === 'rejected').map((r) => r.reason.message)
const pct = (p) => ok[Math.min(ok.length - 1, Math.floor(ok.length * p))]
console.log(JSON.stringify({ rooms: ROOMS, ok: ok.length, failed: bad.length, errors: bad.slice(0, 10), p50ms: pct(0.5), p95ms: pct(0.95), totalMs: Date.now() - t0 }))
process.exit(bad.length ? 1 : 0)
