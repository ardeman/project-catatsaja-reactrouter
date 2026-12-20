// Draws the 1200×630 picture chat apps show when someone pastes a link
// (`public/og.png`). Run it after the landing page changes:
//   pnpm preview
//   pnpm generate:og
// Optional first argument: the landing page URL (default http://localhost:4173/).
// Chrome through Playwright, like the icons.

import { writeFile } from 'node:fs/promises'

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:4173/'
const publicFile = new URL('../public/og.png', import.meta.url)
const width = 1200
const height = 630
// Wider than 1200×630 so the four preview cards fit; then scaled down.
const capture = { width: 1440, height: 756 }

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: capture,
    deviceScaleFactor: 2,
  })
  const response = await page.goto(url, { waitUntil: 'networkidle' })
  if (!response?.ok()) {
    throw new Error(
      `Could not open ${url} (${response?.status() ?? 'no response'})`,
    )
  }
  // The sticky bar is for using the site, not for the preview picture.
  await page.addStyleTag({ content: 'header { display: none !important }' })
  await page.evaluate(() => document.fonts.ready)
  const shot = await page.screenshot({ type: 'png' })

  const out = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  })
  await out.setContent(
    `<style>html,body{margin:0;background:#fff}img{display:block;width:${width}px;height:${height}px}</style><img src="data:image/png;base64,${shot.toString('base64')}">`,
  )
  await out.locator('img').evaluate((image) => image.decode())
  await writeFile(publicFile, await out.screenshot({ type: 'png' }))
} finally {
  await browser.close()
}

console.log(`Wrote public/og.png (${width}×${height})`)
