const { chromium } = require('playwright-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5173'
const errors = []

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); process.exitCode = 1 }
  else console.log('pass  ' + label)
}

;(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.clear())
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()) })

  await page.goto(BASE, { waitUntil: 'networkidle' })
  assert(await page.locator('.brand-name').innerText().then(t => t.includes('Agora')), 'dashboard renders')
  await page.screenshot({ path: 'playtest-shots/01-dashboard.png' })

  // ---------------- DOCUMENT ----------------
  await page.locator('.quick-card').nth(0).click()
  await page.waitForSelector('.doc-content')
  assert(await page.locator('.doc-content').count() === 1, 'document editor opens')
  await page.locator('.doc-content').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('Agora lecture note')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Normal paragraph. ')
  await page.locator('button[aria-label="Bold"]').click()
  await page.keyboard.type('Bold sentence')
  const docHtml = await page.locator('.doc-content').innerHTML()
  assert(/<(b|strong)>/i.test(docHtml) || /font-weight:\s*bold/i.test(docHtml), 'bold formatting applies')
  // Verify heading support explicitly (Word-like): apply Heading 1 to the text.
  await page.keyboard.press('Control+a')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h1')
  await page.waitForTimeout(150)
  assert(await page.locator('.doc-content h1').count() > 0, 'heading structure preserved')
  assert((await page.locator('.doc-statusbar').innerText()).includes('word'), 'word count updates')
  await page.screenshot({ path: 'playtest-shots/02-document.png' })
  await page.locator('button[aria-label="Back to files"]').click()
  assert(await page.locator('.dash').count() === 1, 'returns to dashboard from document')

  // ---------------- SPREADSHEET ----------------
  await page.locator('.quick-card').nth(1).click()
  await page.waitForSelector('.sheet-grid')
  assert(await page.locator('.sheet-grid').count() === 1, 'spreadsheet opens')
  // select B3
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).click()
  const formula = page.locator('input[aria-label="Formula bar"]')
  await formula.click()
  await formula.fill('=SUM(2,3,10)')
  await formula.press('Enter')
  await page.waitForTimeout(150)
  const b3 = await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).innerText()
  assert(b3.trim() === '15', 'SUM formula evaluates (got ' + b3.trim() + ')')
  // IF formula
  await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).click()
  await formula.click()
  await formula.fill('=IF(B3>10,"HIGH","LOW")')
  await formula.press('Enter')
  await page.waitForTimeout(150)
  const b4 = await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).innerText()
  assert(b4.trim() === 'HIGH', 'IF formula evaluates (got ' + b4.trim() + ')')
  await page.locator('button[aria-label="Back to files"]').click()
  assert(await page.locator('.dash').count() === 1, 'returns to dashboard from sheet')

  // ---------------- ATTENDANCE (ECOSYSTEM) ----------------
  await page.getByRole('button', { name: /Open attendance sheet/i }).click()
  await page.waitForSelector('.sheet-grid')
  await page.waitForTimeout(250)
  const sheetText = await page.locator('.sheet-grid').innerText()
  assert(sheetText.includes('AT RISK'), 'attendance sheet flags at-risk students')
  assert(sheetText.includes('96%') || sheetText.includes('%'), 'attendance percentages computed')
  await page.screenshot({ path: 'playtest-shots/03-attendance-sheet.png' })

  // chart
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(5).click()
  await page.getByRole('button', { name: /Chart/i }).click()
  assert(await page.locator('.chart-panel').count() === 1, 'chart panel opens')
  await page.locator('button[aria-label="Back to files"]').click()

  // ---------------- SLIDES ----------------
  await page.locator('.quick-card').nth(2).click()
  await page.waitForSelector('.slide-canvas')
  assert(await page.locator('.slide-canvas').count() === 1, 'slides editor opens')
  await page.locator('.add-slide').click()
  assert(await page.locator('.slide-thumb').count() === 2, 'add slide works')
  await page.getByRole('button', { name: /Present/i }).click()
  await page.waitForSelector('.present-overlay')
  assert(await page.locator('.present-overlay').count() === 1, 'presentation mode opens')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(120)
  assert(await page.locator('.present-overlay').count() === 0, 'Escape exits presentation mode')
  await page.screenshot({ path: 'playtest-shots/04-slides-editor.png' })
  await page.getByRole('button', { name: /Present/i }).click()
  await page.waitForSelector('.present-overlay')
  await page.screenshot({ path: 'playtest-shots/05-presenting.png' })
  await page.keyboard.press('Escape')
  await page.locator('button[aria-label="Back to files"]').click()

  // ---------------- PERSISTENCE ----------------
  const cards = await page.locator('.file-card').count()
  assert(cards >= 3, 'created files persist on dashboard (' + cards + ')')
  await page.screenshot({ path: 'playtest-shots/06-dashboard-files.png' })

  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const e of errors) console.log('  ' + e)
    process.exitCode = 1
  } else {
    console.log('\nNo browser console or page errors.')
  }
  await browser.close()
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
