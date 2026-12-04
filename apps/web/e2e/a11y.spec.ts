import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

for (const path of ['/', '/rules', '/room', '/me', '/play?mode=gostop&unit=10']) {
  test(`접근성 ${path}`, async ({ page }) => {
    await page.goto(path)
    await page.waitForTimeout(800)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    const v = r.violations.map((x) => `${x.id}: ${x.nodes.length}개 ${x.nodes[0]?.target.join(' ')}`)
    expect(v).toEqual([])
  })
}
