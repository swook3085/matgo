import { expect, Page, test } from '@playwright/test'

const SHOTS = '/private/tmp/claude-501/s/055884149723/scratchpad/shots'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('matgo:settings')) localStorage.setItem('matgo:settings', JSON.stringify({ speed: 'fast', sound: false, level: 'normal' }))
  })
})

/** 한 판을 끝까지 친다. 창이 뜨면 첫 버튼(고/스톱이면 스톱), 내 차례면 첫 손패 */
async function playOut(page: Page): Promise<string> {
  for (let i = 0; i < 600; i++) {
    const modal = page.locator('.modal')
    if (await modal.count()) {
      const title = (await modal.locator('h2').textContent()) ?? ''
      if (/승|나가리/.test(title)) return title
      const stop = modal.getByRole('button', { name: '스톱' })
      const btn = (await stop.count()) ? stop : modal.locator('.acts button:not([disabled])').first()
      if (await btn.count()) await btn.click()
      else await page.waitForTimeout(100)
      continue
    }
    const flip = page.getByRole('button', { name: /뒤집기만/ })
    if (await flip.count()) {
      await flip.click()
      continue
    }
    if (await page.locator('.me .turn', { hasText: '내 차례' }).count()) {
      await page.locator('.me .hand button.card').first().click()
      continue
    }
    await page.waitForTimeout(100)
  }
  throw new Error('판이 끝나지 않음')
}

for (const mode of ['matgo', 'gostop']) {
  test(`${mode}: 한 판 끝까지, 머니 정산이 원장과 맞는다`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '맞고 · 고스톱' })).toBeVisible()
    await page.getByRole('radio', { name: mode === 'matgo' ? /2인 맞고/ : /3인 고스톱/ }).click()
    await page.getByRole('link', { name: '시작' }).click()
    await expect(page.locator('.modal h2')).toContainText('이번 판 미션')
    await page.screenshot({ path: `${SHOTS}/${mode}-intro.png` })
    await page.getByRole('button', { name: '시작' }).click({ timeout: 5000 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${SHOTS}/${mode}-board.png` })
    const title = await playOut(page)
    await page.screenshot({ path: `${SHOTS}/${mode}-result.png` })
    const w = await page.evaluate(() => JSON.parse(localStorage.getItem('matgo:wallet') ?? '{}'))
    expect(w.ledger.reduce((a: number, r: { delta: number }) => a + r.delta, 0)).toBe(w.balance)
    expect(errors).toEqual([])
    console.log(mode, title, w.balance)
  })
}

test('다음 판, 새로고침 후 이어하기', async ({ page }) => {
  await page.goto('/play?mode=matgo&unit=10')
  await page.getByRole('button', { name: '시작' }).click({ timeout: 5000 })
  await page.locator('.me .hand button.card').first().click()
  await page.waitForTimeout(1500)
  const before = await page.locator('.me .hand button.card').count()
  await page.reload()
  await expect(page.locator('.me .hand button.card')).toHaveCount(before)
  await page.goto('/')
  await expect(page.getByRole('link', { name: '이어하기' })).toBeVisible()
})

for (const [name, size] of [
  ['phone360', { width: 360, height: 780 }],
  ['tablet', { width: 820, height: 1180 }],
  ['desktop', { width: 1440, height: 900 }],
] as const) {
  test(`화면 ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    await page.screenshot({ path: `${SHOTS}/home-${name}.png`, fullPage: true })
    await page.goto('/play?mode=gostop&unit=10')
    await page.getByRole('button', { name: '시작' }).click({ timeout: 5000 })
    await page.waitForTimeout(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: `${SHOTS}/gostop-${name}.png`, fullPage: true })
  })
}

test('PWA: 서비스 워커 설치 후 오프라인에서도 싱글 판이 열린다', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.goto('/play?mode=matgo&unit=10')
  await page.getByRole('button', { name: '시작' }).click({ timeout: 5000 })
  await page.waitForTimeout(500)
  const manifest = await page.request.get('/manifest.webmanifest')
  expect((await manifest.json()).display).toBe('standalone')
  await context.setOffline(true)
  await page.goto('/play?mode=gostop&unit=10')
  await expect(page.locator('.me .hand button.card').first()).toBeVisible({ timeout: 10_000 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '맞고 · 고스톱' })).toBeVisible()
})
