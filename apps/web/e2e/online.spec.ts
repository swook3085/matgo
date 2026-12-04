import { Browser, expect, Page, test } from '@playwright/test'

const ROOM = 'http://localhost:8787'

async function player(browser: Browser, name: string) {
  const ctx = await browser.newContext()
  await ctx.addInitScript(
    ([n]) => {
      if (!localStorage.getItem('matgo:settings')) localStorage.setItem('matgo:settings', JSON.stringify({ speed: 'fast', sound: false, level: 'normal' }))
      if (!localStorage.getItem('matgo:profile')) localStorage.setItem('matgo:profile', JSON.stringify({ pid: crypto.randomUUID(), name: n }))
    },
    [name],
  )
  const page = await ctx.newPage()
  const hiddenLeak: string[] = []
  // 내게 온 상태에 남의 손패나 더미가 들어 있으면 기록한다
  page.on('websocket', (ws) =>
    ws.on('framereceived', (f) => {
      const m = JSON.parse(String(f.payload))
      if (m.t !== 'room' || !m.view || m.view.phase === 'over') return
      if (m.view.deck.length) hiddenLeak.push('deck')
      m.view.players.forEach((p: { hand: unknown[] }, i: number) => i !== m.you && p.hand.length && hiddenLeak.push(`hand${i}`))
    }),
  )
  return { ctx, page, hiddenLeak }
}

const pidOf = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('matgo:profile') ?? '{}').pid as string)

async function createRoom(page: Page, players: 2 | 3) {
  await page.goto('/room')
  await page.getByRole('radio', { name: players === 2 ? /2인 맞고/ : /3인 고스톱/ }).click()
  await page.getByRole('button', { name: '방 만들기' }).click()
  await page.waitForURL(/\/room\/[A-Z0-9]{6}$/)
  return page.url().split('/').pop() as string
}

/** 결과 창이 뜰 때까지 내 차례마다 첫 패를 낸다 */
async function playOut(page: Page): Promise<string> {
  for (let i = 0; i < 1500; i++) {
    const modal = page.locator('.modal')
    if (await modal.count()) {
      const title = (await modal.locator('h2').textContent().catch(() => '')) ?? ''
      if (/승|나가리|끝났/.test(title)) return title
      const stop = modal.getByRole('button', { name: '스톱' })
      const btn = (await stop.count()) ? stop : modal.locator('.acts button:not([disabled])').first()
      if (await btn.count()) await btn.click({ timeout: 2000 }).catch(() => {})
      else await page.waitForTimeout(100)
      continue
    }
    const flip = page.getByRole('button', { name: /뒤집기만/ })
    if (await flip.count()) await flip.click({ timeout: 2000 }).catch(() => {})
    else if (await page.locator('.me .turn', { hasText: '내 차례' }).count())
      await page.locator('.me .hand button.card').first().click({ timeout: 2000 }).catch(() => {})
    else await page.waitForTimeout(100)
  }
  throw new Error('판이 끝나지 않음')
}

const balance = async (pid: string) => (await (await fetch(`${ROOM}/wallet?pid=${pid}`)).json()).balance as number

test('2인: 두 사람이 끝까지 치고, 머니가 서버 원장에서 오간다, 상대 패는 오지 않는다', async ({ browser }) => {
  const a = await player(browser, '가나')
  const b = await player(browser, '다라')
  const code = await createRoom(a.page, 2)
  await b.page.goto(`/room/${code}`)
  await b.page.getByRole('button', { name: '준비', exact: true }).click()
  await a.page.getByRole('button', { name: '시작' }).click()
  const [ta, tb] = await Promise.all([playOut(a.page), playOut(b.page)])
  expect(ta.length && tb.length).toBeTruthy()
  const [ba, bb] = await Promise.all([balance(await pidOf(a.page)), balance(await pidOf(b.page))])
  expect(ba + bb).toBe(60_000)
  expect(a.hiddenLeak).toEqual([])
  expect(b.hiddenLeak).toEqual([])
  // 한 판 더
  // 다시 연결되는 중에 누르면 서버에 닿지 않으므로, 사용자처럼 다시 누른다
  await expect(async () => {
    for (const p of [a.page, b.page]) {
      const btn = p.locator('.modal').getByRole('button', { name: '한 판 더' })
      if (await btn.isEnabled().catch(() => false)) await btn.click()
    }
    await expect(a.page.locator('.modal h2')).toContainText('이번 판 미션', { timeout: 1000 })
  }).toPass({ timeout: 15_000 })
})

test('3인: 친구 둘 + 컴퓨터 하나', async ({ browser }) => {
  const a = await player(browser, '하나')
  const b = await player(browser, '두울')
  const code = await createRoom(a.page, 3)
  await b.page.goto(`/room/${code}`)
  await b.page.getByRole('button', { name: '준비', exact: true }).click()
  await a.page.getByRole('button', { name: '컴퓨터 넣기' }).click()
  await a.page.screenshot({ path: '/private/tmp/claude-501/s/055884149723/scratchpad/shots/lobby.png' })
  await a.page.getByRole('button', { name: '시작' }).click()
  await a.page.getByRole('button', { name: '시작' }).click({ timeout: 3000 }).catch(() => {})
  await a.page.waitForTimeout(400)
  await a.page.screenshot({ path: '/private/tmp/claude-501/s/055884149723/scratchpad/shots/online3.png' })
  await Promise.all([playOut(a.page), playOut(b.page)])
  await expect(a.page.locator('.bd').first()).toBeVisible()
  expect([...a.hiddenLeak, ...b.hiddenLeak]).toEqual([])
})

test('끊기면 컴퓨터가 대신 치고, 다시 들어오면 자리를 돌려받는다. 시간이 지나면 서버가 대신 둔다', async ({ browser }) => {
  const a = await player(browser, '방장')
  const b = await player(browser, '나감')
  const code = await createRoom(a.page, 2)
  await b.page.goto(`/room/${code}`)
  await b.page.getByRole('button', { name: '준비', exact: true }).click()
  await a.page.getByRole('button', { name: '시작' }).click()
  await b.page.close()
  await expect(a.page.locator('.dot.off')).toBeVisible({ timeout: 5000 })
  await expect(a.page.getByText('컴퓨터가 대신')).toBeVisible({ timeout: 8000 })

  // A가 아무것도 안 해도 시간 초과로 서버가 대신 두어 더미가 줄어든다
  await a.page.getByRole('button', { name: '시작' }).click({ timeout: 3000 }).catch(() => {})
  const deck = async () => Number((await a.page.locator('.deck span').last().textContent())?.replace(/\D/g, ''))
  const before = await deck()
  await expect.poll(deck, { timeout: 20_000 }).toBeLessThan(before)

  const back = await b.ctx.newPage()
  await back.goto(`/room/${code}`)
  await expect(back.locator('.me .hand')).toBeVisible({ timeout: 8000 })
  await expect(a.page.getByText('컴퓨터가 대신')).toHaveCount(0, { timeout: 8000 })
})

test('같은 수를 두 번 보내도 한 번만 처리한다', async ({ browser }) => {
  const a = await player(browser, '중복')
  const b = await player(browser, '상대')
  const code = await createRoom(a.page, 2)
  await b.page.goto(`/room/${code}`)
  await b.page.getByRole('button', { name: '준비', exact: true }).click()
  await a.page.getByRole('button', { name: '시작' }).click()
  // 첫 차례(선)인 쪽 화면에서 직접 소켓을 열어 같은 메시지를 두 번 보낸다
  // 첫 판은 방장(0번 자리)이 선이다
  await expect(a.page.locator('.me .turn', { hasText: '내 차례' })).toBeVisible()
  const first = a.page
  const result = await first.evaluate(async (c) => {
    const p = JSON.parse(localStorage.getItem('matgo:profile') ?? '{}')
    const ws = new WebSocket(`ws://localhost:8787/rooms/${c}/ws?pid=${p.pid}&name=x`)
    type TCard = { id: number; m: number }
    const msgs: { seq: number; view: { floor: TCard[]; players: { hand: TCard[] }[] }; you: number }[] = []
    await new Promise<void>((res) => {
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.t === 'room') msgs.push(m)
        if (msgs.length === 1) res()
      }
    })
    const s0 = msgs[0]
    // 바닥 두 장과 맞는 패는 고를 패가 필요하니 피한다
    const card = s0.view.players[s0.you].hand.find((h) => s0.view.floor.filter((f) => f.m === h.m).length !== 2)!.id
    const act = JSON.stringify({ t: 'act', seq: s0.seq, a: { type: 'play', card, target: undefined } })
    ws.send(act)
    ws.send(act)
    await new Promise((r) => setTimeout(r, 1500))
    ws.close()
    return { start: s0.seq, seqs: msgs.map((m) => m.seq) }
  }, code)
  // 두 번째 메시지는 순번이 낡아 무시되므로 상태가 한 번만 바뀐다
  expect(result.seqs).toEqual([result.start, result.start + 1])
})

test('다른 출처에서는 방 소켓에 붙을 수 없다', async () => {
  const { request } = await import('node:http')
  const status = await new Promise<number>((res, rej) => {
    const req = request(`${ROOM}/rooms/ABCDEF/ws`, {
      headers: { Connection: 'Upgrade', Upgrade: 'websocket', Origin: 'https://evil.example', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' },
    })
    req.on('response', (r) => res(r.statusCode ?? 0))
    req.on('upgrade', () => res(101))
    req.on('error', rej)
    req.end()
  })
  expect(status).toBe(403)
})

test('계정: 친구 대전 전적·원장이 쌓이고, 탈퇴하면 서버와 기기 기록이 지워진다', async ({ browser }) => {
  const a = await player(browser, '기록')
  const b = await player(browser, '상대')
  const code = await createRoom(a.page, 2)
  await b.page.goto(`/room/${code}`)
  await b.page.getByRole('button', { name: '준비', exact: true }).click()
  await a.page.getByRole('button', { name: '시작' }).click()
  await Promise.all([playOut(a.page), playOut(b.page)])
  const pid = await pidOf(a.page)
  const w = await (await fetch(`${ROOM}/wallet?pid=${pid}`)).json()
  expect(w.stats.played).toBe(1)
  expect(w.ledger.reduce((s: number, r: { delta: number }) => s + r.delta, 0)).toBe(w.balance)

  await a.page.goto('/me')
  await expect(a.page.getByRole('heading', { name: '친구 대전' })).toBeVisible()
  await expect(a.page.getByText('매일 지급')).toBeVisible()
  await expect(a.page.locator('.stats dd').nth(4)).toHaveText('1')
  await a.page.screenshot({ path: '/private/tmp/claude-501/s/055884149723/scratchpad/shots/me.png', fullPage: true })
  await a.page.getByRole('button', { name: '탈퇴하고 기록 지우기' }).click()
  await a.page.getByRole('button', { name: '지우기', exact: true }).click()
  await a.page.waitForURL('/')
  const after = await (await fetch(`${ROOM}/wallet?pid=${pid}`)).json()
  expect(after.stats.played).toBe(0)
  expect(after.ledger).toHaveLength(1)
  expect(await a.page.evaluate(() => JSON.parse(localStorage.getItem('matgo:profile') ?? '{}').pid)).not.toBe(pid)
})
