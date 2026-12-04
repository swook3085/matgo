// 봇 두 명이 방을 만들고 끝까지 친다. 사용: node scripts/load.mjs [방 수] [서버]
const ROOMS = Number(process.argv[2] ?? 100)
const BASE = process.argv[3] ?? 'http://localhost:8787'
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
    const t = setTimeout(() => reject(new Error(`${code} 시간 초과`)), 120_000)
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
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
  let readySent = false
  let startSent = false
  const host = bot(code, 'host', (ws, m) => {
    if (m.room.phase === 'lobby' && m.room.seats[1].ready && !startSent) {
      startSent = true
      ws.send(JSON.stringify({ t: 'start' }))
    }
  })
  const guest = bot(code, 'guest', (ws, m) => {
    if (m.room.phase === 'lobby' && !readySent) {
      readySent = true
      ws.send(JSON.stringify({ t: 'ready', ready: true }))
    }
  })
  const [money] = await Promise.all([host, guest])
  if (money.reduce((a, b) => a + b, 0) !== 0) throw new Error(`${code} 머니 합계가 0이 아님`)
  return Date.now() - t0
}

const t0 = Date.now()
const res = await Promise.allSettled(Array.from({ length: ROOMS }, oneRoom))
const ok = res.filter((r) => r.status === 'fulfilled').map((r) => r.value).sort((a, b) => a - b)
const bad = res.filter((r) => r.status === 'rejected').map((r) => r.reason.message)
const pct = (p) => ok[Math.min(ok.length - 1, Math.floor(ok.length * p))]
console.log(JSON.stringify({ rooms: ROOMS, ok: ok.length, failed: bad.length, errors: [...new Set(bad)].slice(0, 5), p50ms: pct(0.5), p95ms: pct(0.95), totalMs: Date.now() - t0 }))
if (bad.length) process.exit(1)
