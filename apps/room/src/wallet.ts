import { DAILY_GRANT, SIGNUP_BONUS } from '@matgo/engine'

export interface IWalletRow {
  balance: number
  last_daily: string
}

/** 지갑이 없으면 가입 보너스와 함께 만든다 */
export async function ensureWallet(db: D1Database, pid: string): Promise<IWalletRow> {
  const row = await db.prepare('SELECT balance, last_daily FROM wallets WHERE pid = ?').bind(pid).first<IWalletRow>()
  if (row) return row
  const now = Date.now()
  const ins = await db
    .prepare('INSERT OR IGNORE INTO wallets (pid, balance, created_at) VALUES (?, ?, ?)')
    .bind(pid, SIGNUP_BONUS, now)
    .run()
  if (ins.meta.changes === 1)
    await db.prepare('INSERT INTO ledger (pid, delta, reason, at) VALUES (?, ?, ?, ?)').bind(pid, SIGNUP_BONUS, '가입 보너스', now).run()
  return (await db.prepare('SELECT balance, last_daily FROM wallets WHERE pid = ?').bind(pid).first<IWalletRow>()) as IWalletRow
}

/** 잔액 변경과 원장 기록을 한 배치로 */
export async function applyDeltas(db: D1Database, rows: { pid: string; delta: number; reason: string }[]): Promise<void> {
  const now = Date.now()
  const stmts = rows
    .filter((r) => r.delta !== 0)
    .flatMap((r) => [
      db.prepare('UPDATE wallets SET balance = balance + ? WHERE pid = ?').bind(r.delta, r.pid),
      db.prepare('INSERT INTO ledger (pid, delta, reason, at) VALUES (?, ?, ?, ?)').bind(r.pid, r.delta, r.reason, now),
    ])
  if (stmts.length) await db.batch(stmts)
}

/** 하루 한 번 무료 지급. 날짜는 한국 시간 기준 */
export async function claimDaily(db: D1Database, pid: string): Promise<IWalletRow> {
  const w = await ensureWallet(db, pid)
  const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
  if (w.last_daily === today) return w
  const upd = await db.prepare('UPDATE wallets SET last_daily = ? WHERE pid = ? AND last_daily <> ?').bind(today, pid, today).run()
  if (upd.meta.changes === 1) await applyDeltas(db, [{ pid, delta: DAILY_GRANT, reason: '매일 지급' }])
  return ensureWallet(db, pid)
}

export async function ledger(db: D1Database, pid: string, limit = 50) {
  const r = await db.prepare('SELECT delta, reason, at FROM ledger WHERE pid = ? ORDER BY at DESC, id DESC LIMIT ?').bind(pid, limit).all()
  return r.results
}

export interface IGameRow {
  pid: string
  mode: string
  won: boolean
  points: number
  delta: number
  mission: boolean
}

export async function recordGames(db: D1Database, rows: IGameRow[]): Promise<void> {
  const now = Date.now()
  if (!rows.length) return
  await db.batch(
    rows.map((r) =>
      db
        .prepare('INSERT INTO games (pid, mode, won, points, delta, mission, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(r.pid, r.mode, r.won ? 1 : 0, r.points, r.delta, r.mission ? 1 : 0, now),
    ),
  )
}

export async function stats(db: D1Database, pid: string) {
  return db
    .prepare(
      'SELECT COUNT(*) AS played, COALESCE(SUM(won), 0) AS won, COALESCE(MAX(CASE WHEN won = 1 THEN points END), 0) AS best, COALESCE(SUM(mission), 0) AS missions FROM games WHERE pid = ?',
    )
    .bind(pid)
    .first<{ played: number; won: number; best: number; missions: number }>()
}

/** 탈퇴: 이 사용자의 모든 기록을 지운다 */
export async function deleteUser(db: D1Database, pid: string): Promise<void> {
  await db.batch(['wallets', 'ledger', 'games'].map((t) => db.prepare(`DELETE FROM ${t} WHERE pid = ?`).bind(pid)))
}
