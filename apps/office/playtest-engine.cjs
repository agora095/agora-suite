const { chromium } = require('playwright-core')
const fs = require('fs')
const path = require('path')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5173'
const OUT = path.join(__dirname, 'playtest-shots')
const errors = []
let failures = 0

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); failures++; }
  else console.log('pass  ' + label)
}
function isZip(file) {
  const buffer = fs.readFileSync(file)
  return buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b
}
async function back(page) {
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.clear())
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('QUIC')) errors.push('console: ' + m.text()) })

  await page.goto(BASE, { waitUntil: 'networkidle' })

  // The engine status tag was removed from the header; the engine still powers
  // native XLSX/PPTX and conversion, so verify those capabilities directly.
  assert(await page.locator('.engine-chip').count() === 0, 'engine tag removed from header')

  // ---------------------------------------------------------------- XLSX export
  await page.locator('.quick-card').nth(1).click()
  await page.waitForSelector('.sheet-grid')
  const formula = page.locator('input[aria-label="Formula bar"]')
  await page.locator('.sheet-grid tbody tr').nth(0).locator('td').nth(1).click()
  await formula.click(); await formula.fill('CSC 301 attendance'); await formula.press('Enter')
  await page.locator('.sheet-grid tbody tr').nth(1).locator('td').nth(1).click()
  await formula.click(); await formula.fill('42'); await formula.press('Enter')
  await page.waitForTimeout(200)

  await page.locator('.editor-topbar button', { hasText: 'Export' }).click()
  const xlsxDownloadPromise = page.waitForEvent('download')
  await page.locator('.menu button', { hasText: 'XLSX' }).click()
  const xlsxDownload = await xlsxDownloadPromise
  const xlsxPath = path.join(OUT, 'engine-test.xlsx')
  await xlsxDownload.saveAs(xlsxPath)
  assert(fs.existsSync(xlsxPath) && isZip(xlsxPath), 'XLSX export produces a real ZIP workbook')
  await back(page)

  // ---------------------------------------------------------------- XLSX import
  await page.locator('input[type=file]').first().setInputFiles(xlsxPath)
  await page.waitForSelector('.sheet-grid', { timeout: 30000 })
  await page.waitForTimeout(400)
  const importedA1 = (await page.locator('.sheet-grid tbody tr').nth(0).locator('td').nth(1).innerText()).trim()
  const importedB2 = (await page.locator('.sheet-grid tbody tr').nth(1).locator('td').nth(1).innerText()).trim()
  assert(importedA1 === 'CSC 301 attendance', 'XLSX import restores cell A1')
  assert(importedB2 === '42', 'XLSX import restores numeric cell A2')
  await back(page)

  // ---------------------------------------------------------------- PPTX export
  await page.locator('.quick-card').nth(2).click()
  await page.waitForSelector('.slide-canvas')
  const pptxDownloadPromise = page.waitForEvent('download')
  await page.locator('.editor-topbar button', { hasText: 'PPTX' }).click()
  const pptxDownload = await pptxDownloadPromise
  const pptxPath = path.join(OUT, 'engine-test.pptx')
  await pptxDownload.saveAs(pptxPath)
  assert(fs.existsSync(pptxPath) && isZip(pptxPath), 'PPTX export produces a real ZIP presentation')
  await back(page)

  // ---------------------------------------------------------------- PPTX import
  await page.locator('input[type=file]').first().setInputFiles(pptxPath)
  await page.waitForSelector('.slide-canvas', { timeout: 30000 })
  await page.waitForTimeout(400)
  const importedTitle = (await page.locator('.slide-canvas .s-title').innerText()).trim()
  assert(importedTitle.includes('Your presentation'), 'PPTX import restores slide title')
  await back(page)

  // ---------------------------------------------------------------- DOCX offline path
  const fakeDocx = path.join(OUT, 'fake.docx')
  fs.writeFileSync(fakeDocx, Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]))
  await page.locator('input[type=file]').first().setInputFiles(fakeDocx)
  await page.waitForTimeout(500)
  const toast = await page.locator('.toast').innerText().catch(() => '')
  assert(toast.toLowerCase().includes('engine'), 'DOCX import without a binary explains the engine requirement')
  assert(await page.locator('.dash').count() === 1, 'offline DOCX import does not break the dashboard')

  await page.screenshot({ path: path.join(OUT, '11-engine.png') })
  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const error of errors) console.log('  ' + error)
    failures += errors.length
  } else {
    console.log('\nNo browser console or page errors.')
  }
  console.log(failures === 0 ? '\nALL ENGINE INTEGRATION CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`)
  await browser.close()
  if (failures) process.exitCode = 1
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1) })
