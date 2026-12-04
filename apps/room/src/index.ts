import { CODE_RE, isPid, UNITS } from '@matgo/engine'
import { IEnv } from './room'
import { claimDaily, deleteUser, ensureWallet, ledger, stats } from './wallet'

export { Room } from './room'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('')

function corsHeaders(env: IEnv, req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const ok = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST,DELETE', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {}
}

const json = (data: unknown, headers: Record<string, string>, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } })

export default {
  async fetch(req: Request, env: IEnv): Promise<Response> {
    const url = new URL(req.url)
    const cors = corsHeaders(env, req)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    try {
      if (url.pathname === '/rooms' && req.method === 'POST') {
        const body = (await req.json().catch(() => ({}))) as { players?: unknown; unit?: unknown }
        const players = body.players === 3 ? 3 : body.players === 2 ? 2 : null
        const unit = Number(body.unit)
        if (!players || !UNITS.includes(unit)) return json({ error: '인원 또는 점당 금액이 잘못되었습니다' }, cors, 400)
        for (let i = 0; i < 5; i++) {
          const code = newCode()
          if (await env.ROOM.get(env.ROOM.idFromName(code)).init(code, players, unit)) return json({ code }, cors)
        }
        return json({ error: '방을 만들지 못했습니다' }, cors, 503)
      }

      const ws = url.pathname.match(/^\/rooms\/([A-Z0-9]{6})\/ws$/)
      if (ws) {
        // 브라우저가 보내는 Origin으로 다른 사이트의 접속을 막는다
        if (!Object.keys(cors).length) return new Response('허용되지 않은 출처', { status: 403 })
        if (!CODE_RE.test(ws[1])) return new Response('방 코드가 잘못되었습니다', { status: 400 })
        return env.ROOM.get(env.ROOM.idFromName(ws[1])).fetch(req)
      }

      if (url.pathname === '/wallet') {
        const pid = url.searchParams.get('pid')
        if (!isPid(pid)) return json({ error: '잘못된 사용자' }, cors, 400)
        if (req.method === 'DELETE') {
          await deleteUser(env.DB, pid)
          return json({ ok: true }, cors)
        }
        const w = req.method === 'POST' ? await claimDaily(env.DB, pid) : await ensureWallet(env.DB, pid)
        return json({ balance: w.balance, lastDaily: w.last_daily, ledger: await ledger(env.DB, pid), stats: await stats(env.DB, pid) }, cors)
      }
      return json({ error: '없는 주소' }, cors, 404)
    } catch (e) {
      console.error('request failed', url.pathname, e)
      return json({ error: '서버 오류가 났습니다' }, cors, 500)
    }
  },
}
