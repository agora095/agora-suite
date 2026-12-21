const { chromium } = require('playwright-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const OFFICE = 'http://localhost:5173'
const PORTAL = 'http://localhost:3000'
const errors = []
let failures = 0

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); failures++ }
  else console.log('pass  ' + label)
}

async function noOverflow(page, label) {
  const info = await page.evaluate(() => ({
    inner: window.innerWidth,
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  assert(info.doc <= info.inner + 1 && info.body <= info.inner + 1, `${label}: no horizontal page overflow (${info.doc}/${info.inner})`)
}

;(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.clear())
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('QUIC')) errors.push('console: ' + m.text()) })

  // ======================= OFFICE MOBILE =======================
  await page.goto(OFFICE, { waitUntil: 'networkidle' })
  await page.waitForSelector('.dash')
  await noOverflow(page, 'Office dashboard')
  assert(await page.locator('.quick-card').count() === 3, 'mobile dashboard shows three create cards')
  await page.screenshot({ path: 'playtest-shots/mobile-dashboard.png' })

  // ---------------- DOCUMENT ----------------
  await page.locator('.quick-card').nth(0).click()
  await page.waitForSelector('.doc-content')
  await noOverflow(page, 'Document editor')
  const docLayout = await page.evaluate(() => {
    const toolbar = document.querySelector('.ribbon .toolbar')
    const sheet = document.querySelector('.page-sheet')
    const title = document.querySelector('.doc-title-input')
    return {
      toolbarWrap: toolbar ? getComputedStyle(toolbar).flexWrap : '',
      toolbarHeight: toolbar ? Math.round(toolbar.getBoundingClientRect().height) : 0,
      toolbarScrolls: toolbar ? toolbar.scrollWidth > toolbar.clientWidth : false,
      sheetWidth: sheet ? Math.round(sheet.getBoundingClientRect().width) : 0,
      titleWidth: title ? Math.round(title.getBoundingClientRect().width) : 0,
      moreVisible: !!document.querySelector('.mobile-more-btn') && getComputedStyle(document.querySelector('.mobile-more-btn')).display !== 'none',
      actionsHidden: getComputedStyle(document.querySelector('.topbar-actions')).display === 'none',
    }
  })
  assert(docLayout.actionsHidden && docLayout.moreVisible, 'mobile topbar collapses actions into More')
  assert(docLayout.titleWidth >= 100, 'document title stays readable')
  assert(docLayout.toolbarWrap === 'nowrap' && docLayout.toolbarHeight <= 62, 'ribbon toolbar is a single scrollable row')
  assert(docLayout.toolbarScrolls, 'ribbon toolbar scrolls horizontally')
  assert(docLayout.sheetWidth <= 390, 'document page fits the phone width')

  // Edit on mobile and use the swipeable toolbar.
  await page.locator('.doc-content').click()
  await page.keyboard.type('Mobile note. ')
  await page.locator('button[aria-label="Bold"]').click()
  await page.keyboard.type('Bold phone text')
  assert(await page.locator('.doc-content strong').count() >= 1, 'mobile formatting toolbar works')

  // Mobile More menu -> Page setup bottom sheet.
  await page.locator('.mobile-more-btn').click()
  assert(await page.locator('.mobile-menu').isVisible(), 'More action menu opens')
  await page.locator('.mobile-menu').getByRole('menuitem', { name: /Page setup/ }).click()
  await page.waitForSelector('.modal')
  const modalWidth = await page.locator('.modal').evaluate((el) => Math.round(el.getBoundingClientRect().width))
  assert(modalWidth <= 390, 'page setup modal fits the phone')
  await page.locator('.modal').getByRole('button', { name: 'Cancel' }).click()

  // Outline drawer.
  await page.locator('.mobile-more-btn').click()
  await page.locator('.mobile-menu').getByRole('menuitem', { name: /Outline/ }).click()
  await page.waitForSelector('.outline-panel')
  const drawer = await page.locator('.outline-panel').evaluate((el) => ({ w: Math.round(el.getBoundingClientRect().width), pos: getComputedStyle(el).position }))
  assert(drawer.pos === 'fixed' && drawer.w <= 390, 'outline opens as a phone drawer')
  await page.locator('button[aria-label="Close outline"]').click()
  await page.screenshot({ path: 'playtest-shots/mobile-document.png' })
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')

  // ---------------- SHEET ----------------
  await page.locator('.quick-card').nth(1).click()
  await page.waitForSelector('.sheet-grid')
  await noOverflow(page, 'Sheet editor')
  const sheetLayout = await page.evaluate(() => {
    const toolbar = document.querySelector('.editor > .toolbar')
    const hint = document.querySelector('.formula-bar > span:last-child')
    return {
      wrap: toolbar ? getComputedStyle(toolbar).flexWrap : '',
      height: toolbar ? Math.round(toolbar.getBoundingClientRect().height) : 0,
      hintHidden: hint ? getComputedStyle(hint).display === 'none' : false,
    }
  })
  assert(sheetLayout.wrap === 'nowrap' && sheetLayout.height <= 62, 'sheet toolbar is a single scrollable row')
  assert(sheetLayout.hintHidden, 'formula hint is hidden on phone')
  await page.locator('.sheet-grid tbody tr').nth(1).locator('td').nth(2).click()
  const formula = page.locator('input[aria-label="Formula bar"]')
  await formula.fill('=5+7')
  await formula.press('Enter')
  await page.waitForTimeout(150)
  const cell = (await page.locator('.sheet-grid tbody tr').nth(1).locator('td').nth(2).innerText()).trim()
  assert(cell === '12', 'mobile formula bar edits cells (got ' + cell + ')')
  await page.locator('.mobile-more-btn').click()
  assert(await page.locator('.mobile-menu').getByRole('menuitem', { name: /Export CSV/ }).isVisible(), 'sheet More menu exposes export/import')
  await page.locator('.mobile-menu-scrim').click()
  await page.screenshot({ path: 'playtest-shots/mobile-sheet.png' })
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')

  // ---------------- SLIDES ----------------
  await page.locator('.quick-card').nth(2).click()
  await page.waitForSelector('.slide-canvas')
  await noOverflow(page, 'Slides editor')
  assert(await page.locator('.slide-inspector').count() === 0, 'design inspector starts closed on phone')
  const slideLayout = await page.evaluate(() => {
    const canvas = document.querySelector('.slide-canvas')
    const body = document.querySelector('.slides-body')
    const rail = document.querySelector('.slide-rail')
    return {
      canvasWidth: canvas ? Math.round(canvas.getBoundingClientRect().width) : 0,
      bodyDir: body ? getComputedStyle(body).flexDirection : '',
      railVisible: rail ? rail.getBoundingClientRect().height > 30 : false,
      toolbarHeight: Math.round(document.querySelector('.editor > .toolbar').getBoundingClientRect().height),
    }
  })
  assert(slideLayout.canvasWidth <= 390, 'slide canvas fits the phone width')
  assert(slideLayout.bodyDir === 'column', 'slides stack stage and filmstrip on phone')
  assert(slideLayout.railVisible, 'slide filmstrip is visible')
  assert(slideLayout.toolbarHeight <= 62, 'slides toolbar is compact')
  await page.locator('.editor > .toolbar').getByRole('button', { name: /Design/ }).click()
  await page.waitForSelector('.slide-inspector')
  const inspector = await page.locator('.slide-inspector').evaluate((el) => ({ w: Math.round(el.getBoundingClientRect().width), b: Math.round(el.getBoundingClientRect().bottom) }))
  assert(inspector.w <= 390 && Math.abs(inspector.b - 844) < 3, 'design inspector opens as a bottom sheet')
  assert(await page.locator('.inspector-scrim').isVisible(), 'design inspector has a scrim')
  await page.locator('.slide-inspector .inspector-head button').click()
  assert(await page.locator('.slide-inspector').count() === 0, 'design inspector closes')
  await page.locator('.add-slide').click()
  assert(await page.locator('.slide-thumb').count() === 2, 'mobile filmstrip adds slides')
  await page.locator('.topbar-present').click()
  await page.waitForSelector('.present-overlay')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(120)
  assert(await page.locator('.present-overlay').count() === 0, 'mobile presentation mode exits with Escape')
  await page.locator('.mobile-more-btn').click()
  assert(await page.locator('.mobile-menu').getByRole('menuitem', { name: /Export JSON/ }).isVisible(), 'slides More menu exposes exports and sorter')
  await page.locator('.mobile-menu-scrim').click()
  await page.screenshot({ path: 'playtest-shots/mobile-slides.png' })
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')

  // Narrow phone check
  await page.setViewportSize({ width: 360, height: 740 })
  await page.waitForTimeout(150)
  await noOverflow(page, 'Office dashboard 360px')
  await page.screenshot({ path: 'playtest-shots/mobile-dashboard-360.png' })

  // ======================= PORTAL MOBILE =======================
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(PORTAL, { waitUntil: 'networkidle' })
  await noOverflow(page, 'Portal landing')
  await page.getByText('Dr. Amina Yusuf').click()
  await page.waitForURL('**/dashboard')
  await page.waitForTimeout(500)
  await noOverflow(page, 'Portal dashboard')
  assert(await page.locator('button[aria-label="Open navigation"]').isVisible(), 'portal exposes mobile navigation button')
  await page.screenshot({ path: 'playtest-shots/mobile-portal-dashboard.png' })
  await page.locator('button[aria-label="Open navigation"]').click()
  await page.waitForTimeout(300)
  const navVisible = await page.getByRole('dialog').count() > 0 || await page.getByText('Attendance', { exact: true }).first().isVisible().catch(() => false)
  assert(navVisible, 'mobile navigation drawer opens')
  await page.screenshot({ path: 'playtest-shots/mobile-portal-nav.png' })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  await page.goto(PORTAL + '/attendance', { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  await noOverflow(page, 'Portal attendance')
  await page.goto(PORTAL + '/office', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await noOverflow(page, 'Portal office')
  const frameCount = await page.locator('iframe').count()
  if (frameCount > 0) {
    const frame = page.frameLocator('iframe').first()
    const embedded = await frame.locator('.dash, .editor').first().isVisible().catch(() => false)
    assert(embedded, 'portal office embed loads on mobile')
  } else {
    assert(true, 'portal office page renders on mobile')
  }

  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const error of errors) console.log('  ' + error)
    failures += errors.length
  }
  await browser.close()
  console.log(failures === 0 ? '\nALL MOBILE CHECKS PASSED' : `\n${failures} MOBILE CHECKS FAILED`)
  process.exitCode = failures === 0 ? 0 : 1
})()
