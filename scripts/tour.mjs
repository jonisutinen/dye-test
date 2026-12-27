// Contact shots of every level, lost and won, at a given width. node scripts/tour.mjs <outdir> <width> <height>
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const [out, w, h] = [process.argv[2], +process.argv[3], +process.argv[4]]
mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const page = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })).newPage()
for (let l = 1; l <= 8; l++) {
  await page.goto(`${process.env.URL ?? 'http://localhost:4631/'}?t#level-${l}`); await page.reload()
  await page.getByRole('button', { name: /^Run the day/ }).click()
  await page.waitForTimeout(150)
  await page.screenshot({ path: `${out}/${w}-${l}-lost.png` })
  await page.getByRole('button', { name: 'Show one that works' }).click()
  await page.waitForTimeout(150)
  await page.screenshot({ path: `${out}/${w}-${l}-won.png`, fullPage: false })
}
await b.close()
