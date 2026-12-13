const { chromium } = require('playwright-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5173'
const errors = []
let failures = 0

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); failures++; }
  else console.log('pass  ' + label)
}

async function openDoc(page) {
  await page.locator('.quick-card').nth(0).click()
  await page.waitForSelector('.doc-content')
}
async function back(page) {
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')
}
async function setCell(page, row, col, value) {
  await page.locator('.sheet-grid tbody tr').nth(row).locator('td').nth(col + 1).click()
  const formula = page.locator('input[aria-label="Formula bar"]')
  await formula.click()
  await formula.fill(value)
  await formula.press('Enter')
  await page.waitForTimeout(120)
}
async function cellText(page, row, col) {
  return (await page.locator('.sheet-grid tbody tr').nth(row).locator('td').nth(col + 1).innerText()).trim()
}

;(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.clear())
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('QUIC')) errors.push('console: ' + m.text()) })

  await page.goto(BASE, { waitUntil: 'networkidle' })

  // =========================================================================
  // DOCUMENTS — page setup, breaks, templates, outline, table editing
  // =========================================================================
  await openDoc(page)
  await page.locator('button[aria-label="Page setup"]').click()
  await page.getByPlaceholder('CSC 301 · Lecture notes').fill('CSC 301 — Software Engineering')
  await page.getByPlaceholder('Dr. Ada Obi · Department of Computer Science').fill('Dr. Ada Obi · 2025/2026')
  await page.locator('.modal').getByRole('button', { name: 'Apply' }).click()
  await page.waitForTimeout(200)
  assert(await page.locator('.doc-header').innerText().then(t => t.includes('CSC 301')), 'page header renders')
  assert(await page.locator('.doc-footer').innerText().then(t => t.includes('Page 1')), 'page numbering renders')

  await page.locator('button[aria-label="Insert page break"]').click()
  await page.waitForTimeout(200)
  assert(await page.locator('.page-break').count() === 1, 'page break inserted')
  assert(await page.locator('.doc-statusbar').innerText().then(t => t.includes('2 pages')), 'page count updates to 2')

  await page.locator('button[aria-label="Templates"]').click()
  await page.locator('.template-card', { hasText: 'Lecture notes' }).click()
  await page.waitForTimeout(250)
  assert(await page.locator('.doc-content h2', { hasText: 'Learning objectives' }).count() > 0, 'template applied')

  await page.locator('button[aria-label="Document outline"]').click()
  assert(await page.locator('.outline-panel').count() === 1, 'outline panel opens')
  assert(await page.locator('.outline-item').count() >= 3, 'outline lists headings')

  await page.locator('button[aria-label="Insert table"]').click()
  await page.locator('.modal').getByRole('button', { name: 'Insert table' }).click()
  await page.waitForTimeout(250)
  assert(await page.locator('.doc-content table').count() >= 1, 'table inserted')
  const rowsBefore = await page.locator('.doc-content table').last().locator('tr').count()
  await page.locator('.doc-content table').last().locator('td').first().click()
  await page.waitForTimeout(150)
  await page.locator('button[aria-label="Add row below"]').click()
  await page.waitForTimeout(150)
  const rowsAfter = await page.locator('.doc-content table').last().locator('tr').count()
  assert(rowsAfter === rowsBefore + 1, 'table row added (' + rowsBefore + '→' + rowsAfter + ')')

  await page.keyboard.press('Control+f')
  await page.waitForTimeout(150)
  await page.locator('input[aria-label="Find text"]').fill('the')
  assert(await page.locator('.modal p').first().innerText().then(t => /\d+ match/.test(t)), 'find shows match count')
  await page.keyboard.press('Escape')
  await page.locator('.modal').getByRole('button', { name: 'Cancel' }).click().catch(() => {})
  await back(page)

  // =========================================================================
  // SHEETS — tabs, range, formulas, copy/paste shifting, undo, merge, CF, filter
  // =========================================================================
  await page.locator('.quick-card').nth(1).click()
  await page.waitForSelector('.sheet-grid')

  await page.locator('.sheet-tab.add').click()
  await page.waitForTimeout(150)
  assert(await page.locator('.sheet-tab.on').innerText() === 'Sheet 2', 'new sheet tab added and active')
  await page.locator('.sheet-tab').nth(0).click()
  await page.waitForTimeout(150)

  await setCell(page, 2, 1, '10')       // B3
  await setCell(page, 3, 1, '20')       // B4
  await setCell(page, 2, 2, '=SUM(B3:B4)') // C3
  assert(await cellText(page, 2, 2) === '30', 'SUM over range computes 30')
  await setCell(page, 3, 2, '=COUNTIF(B3:B4,">15")') // C4
  assert(await cellText(page, 3, 2) === '1', 'COUNTIF computes 1')
  await setCell(page, 2, 3, '=B3*2')    // D3
  assert(await cellText(page, 2, 3) === '20', 'arithmetic formula computes 20')

  // copy D3 → D4, verify relative reference shifts
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(4).click()
  await page.keyboard.press('Control+c')
  await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(4).click()
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(200)
  assert(await cellText(page, 3, 3) === '40', 'pasted formula shifts reference (B4*2=40)')

  // undo the paste
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(200)
  assert(await cellText(page, 3, 3) === '', 'undo clears pasted cell')

  // range select and bold
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).click()
  await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).click({ modifiers: ['Shift'] })
  await page.locator('.toolbar button[aria-label="Bold"]').click()
  await page.waitForTimeout(150)
  const weight = await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).evaluate((el) => getComputedStyle(el).fontWeight)
  assert(Number(weight) >= 600, 'range formatting applies to selection')

  // merge A6:B6
  await page.locator('.sheet-grid tbody tr').nth(5).locator('td').nth(1).click()
  await page.locator('.sheet-grid tbody tr').nth(5).locator('td').nth(2).click({ modifiers: ['Shift'] })
  await page.getByRole('button', { name: 'Merge', exact: true }).click()
  await page.waitForTimeout(150)
  assert(await page.locator('.sheet-grid td[colspan="2"]').count() >= 1, 'cells merge with colspan')

  // conditional formatting on B3:B4
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).click()
  await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).click({ modifiers: ['Shift'] })
  await page.locator('.toolbar button', { hasText: 'Rules' }).click()
  await page.getByPlaceholder('e.g. 75').fill('15')
  await page.locator('.modal').getByRole('button', { name: 'Add rule' }).click()
  await page.waitForTimeout(200)
  const bg = await page.locator('.sheet-grid tbody tr').nth(3).locator('td').nth(2).evaluate((el) => getComputedStyle(el).backgroundColor)
  assert(bg.includes('246, 230, 168'), 'conditional formatting highlights matching cell (' + bg + ')')

  // filter on column B, value 10 → only B3 visible
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).click()
  await page.locator('.toolbar button', { hasText: 'Filter' }).click()
  await page.getByPlaceholder('e.g. CSC/2023 or AT RISK').fill('10')
  await page.locator('.modal').getByRole('button', { name: 'Apply filter' }).click()
  await page.waitForTimeout(200)
  assert(await page.locator('.sheet-filter-bar').count() === 1, 'filter bar appears')
  await page.locator('.sheet-filter-bar').getByRole('button', { name: 'Clear filter' }).click()
  await page.waitForTimeout(150)

  // switch tab and back: data persists
  await page.locator('.sheet-tab').nth(1).click()
  await page.waitForTimeout(150)
  assert((await cellText(page, 2, 1)) === '', 'second sheet is empty')
  await page.locator('.sheet-tab').nth(0).click()
  await page.waitForTimeout(150)
  assert(await cellText(page, 2, 1) === '10', 'data persists across tabs')

  // insert row above B3, then delete it
  await page.locator('.sheet-grid tbody tr').nth(2).locator('td').nth(2).click()
  await page.locator('.toolbar button[title="Insert row above"]').click()
  await page.waitForTimeout(200)
  assert(await cellText(page, 2, 1) === '' && await cellText(page, 3, 1) === '10', 'row inserted and data shifted')
  await page.locator('.toolbar button[title="Delete row"]').click()
  await page.waitForTimeout(200)
  assert(await cellText(page, 2, 1) === '10', 'row deleted and data restored')
  await back(page)

  // =========================================================================
  // SLIDES — elements, drag, notes, transition, sorter
  // =========================================================================
  await page.locator('.quick-card').nth(2).click()
  await page.waitForSelector('.slide-canvas')

  await page.locator('.toolbar button', { hasText: 'Text' }).first().click()
  await page.waitForTimeout(150)
  assert(await page.locator('.slide-canvas .slide-el.text').count() === 1, 'text box element added')

  await page.locator('.toolbar button', { hasText: 'Box' }).first().click()
  await page.waitForTimeout(200)
  assert(await page.locator('.slide-canvas .slide-el.shape').count() === 1, 'shape element added')

  // drag the shape to the right
  const shape = page.locator('.slide-canvas .slide-el.shape').last()
  const before = await shape.boundingBox()
  if (before) {
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
    await page.mouse.down()
    await page.mouse.move(before.x + before.width / 2 + 70, before.y + before.height / 2 + 25, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(250)
    const after = await shape.boundingBox()
    assert(!!after && after.x > before.x + 30, 'shape can be dragged')
  } else {
    assert(false, 'shape can be dragged (no bounding box)')
  }

  // delete selected element
  await page.locator('button[aria-label="Delete element"]').click()
  await page.waitForTimeout(150)
  assert(await page.locator('.slide-canvas .slide-el.shape').count() === 0, 'element deleted')

  // insert an image element
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2n1cAAAAASUVORK5CYII=', 'base64')
  await page.locator('input[accept="image/*"]').setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: png })
  await page.waitForTimeout(250)
  assert(await page.locator('.slide-canvas .slide-el.image').count() === 1, 'image element inserted')

  // speaker notes
  await page.locator('.toolbar button', { hasText: 'Notes' }).click()
  await page.locator('.notes-panel textarea').fill('Explain recursion slowly, then show the base case.')
  await page.waitForTimeout(150)
  assert(await page.locator('.notes-panel textarea').inputValue().then(v => v.includes('recursion')), 'speaker notes saved')

  // transition + present + notes overlay
  await page.locator('select[aria-label="Slide transition"]').selectOption('fade')
  await page.waitForTimeout(100)
  await page.getByRole('button', { name: /Present/i }).click()
  await page.waitForSelector('.present-overlay')
  assert(await page.locator('.present-slide.anim-fade').count() === 1, 'fade transition applied in presentation')
  await page.keyboard.press('n')
  await page.waitForTimeout(150)
  assert(await page.locator('.present-notes').count() === 1, 'speaker notes visible in presenter mode')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(150)

  // sorter
  await page.getByRole('button', { name: /Sorter/i }).first().click()
  await page.waitForTimeout(150)
  assert(await page.locator('.slide-sorter').count() === 1, 'sorter view opens')
  await page.locator('.sorter-card').first().click()
  await page.waitForTimeout(150)
  assert(await page.locator('.slide-canvas').count() === 1, 'sorter card returns to canvas')

  await page.screenshot({ path: 'playtest-shots/10-advanced.png' })

  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const e of errors) console.log('  ' + e)
    failures += errors.length
  } else {
    console.log('\nNo browser console or page errors.')
  }
  console.log(failures === 0 ? '\nALL ADVANCED CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`)
  await browser.close()
  if (failures) process.exitCode = 1
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
