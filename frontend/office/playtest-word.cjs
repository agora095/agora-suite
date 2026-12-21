const fs = require('fs')
const { chromium } = require('playwright-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = 'http://localhost:5173'
const errors = []
let failures = 0

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); failures++ }
  else console.log('pass  ' + label)
}

function esc(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function clickTab(page, name) {
  await page.getByRole('tab', { name, exact: true }).click()
  await page.waitForTimeout(80)
}

async function selectLine(page, text) {
  const pattern = new RegExp(`^\\s*${esc(text)}\\s*$`)
  const block = page.locator('.doc-content p, .doc-content h1, .doc-content h2, .doc-content h3').filter({ hasText: pattern }).first()
  await block.click()
  await page.keyboard.press('Home')
  await page.keyboard.press('Shift+End')
  await page.waitForTimeout(60)
}

;(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.clear())
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('QUIC')) errors.push('console: ' + m.text()) })

  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.locator('.quick-card').nth(0).click()
  await page.waitForSelector('.doc-content')

  const doc = page.locator('.doc-content')
  const sheet = page.locator('.page-sheet')

  // Build a document with headings, subheading and body paragraphs.
  await doc.click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('Main Title')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Subtitle line')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Introduction')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Body under introduction.')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Methods')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Body under methods.')

  for (const name of ['Home', 'Insert', 'Design', 'Layout', 'References', 'Review', 'View']) {
    assert(await page.getByRole('tab', { name, exact: true }).count() === 1, 'ribbon tab present: ' + name)
  }

  // ---------------- HOME: styles, font, case, format painter, clear ----------------
  await clickTab(page, 'Home')
  await selectLine(page, 'Main Title')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h1')
  assert(await doc.locator('h1', { hasText: 'Main Title' }).count() === 1, 'style preset applies Heading 1')

  await selectLine(page, 'Subtitle line')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('subtitle')
  assert(await doc.locator('p[data-doc-style="subtitle"]').count() === 1, 'Subtitle paragraph style applies')
  await page.locator('select[aria-label="Change case"]').selectOption('upper')
  await page.waitForTimeout(120)
  assert((await doc.innerText()).includes('SUBTITLE LINE'), 'Change case uppercases selection')

  await selectLine(page, 'Introduction')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h2')
  await selectLine(page, 'Methods')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h2')
  assert(await doc.locator('h2').count() >= 2, 'Heading 2 applies to multiple paragraphs')

  // Format painter: bold the introduction body, copy formatting, apply to methods body.
  await selectLine(page, 'Body under introduction.')
  await page.locator('button[aria-label="Bold"]').click()
  await page.locator('button[aria-label="Format painter"]').click()
  await selectLine(page, 'Body under methods.')
  await page.locator('button[aria-label="Format painter"]').click()
  await page.waitForTimeout(120)
  assert(await doc.locator('strong').count() >= 2, 'Format painter copies and applies marks')

  // Font size, grow and clear formatting on the methods body.
  await selectLine(page, 'Body under methods.')
  await page.locator('select[aria-label="Font size"]').selectOption('24px')
  await page.waitForTimeout(100)
  assert(await doc.locator('span[style*="font-size: 24px"]').count() >= 1, 'Font size applies to selection')
  await page.locator('button[aria-label="Clear formatting"]').click()
  await page.waitForTimeout(100)
  assert(await doc.locator('span[style*="font-size: 24px"]').count() === 0, 'Clear formatting removes direct font size')

  await selectLine(page, 'Body under introduction.')
  await page.locator('button[aria-label="Grow font"]').click()
  await page.waitForTimeout(100)
  assert(await doc.locator('span[style*="font-size: 19px"]').count() >= 1, 'Grow font increases the selected text size')

  // ---------------- LAYOUT: indent, columns, hyphenation, line numbers ----------------
  await clickTab(page, 'Layout')
  await selectLine(page, 'Body under introduction.')
  await page.locator('button[aria-label="Increase paragraph indent"]').click()
  await page.waitForTimeout(100)
  assert(await doc.locator('[data-indent="1"]').count() >= 1, 'Paragraph indent applies')
  await page.locator('button[aria-label="Decrease paragraph indent"]').click()
  await page.waitForTimeout(100)
  assert(await doc.locator('[data-indent="1"]').count() === 0, 'Paragraph indent decreases again')

  await page.locator('select[aria-label="Columns"]').selectOption('2')
  assert(await sheet.getAttribute('data-columns') === '2', 'Two-column layout applies')
  assert(await doc.evaluate((el) => getComputedStyle(el).columnCount) === '2', 'Columns compute in CSS')
  await page.locator('button[aria-label="Hyphenation"]').click()
  assert(await sheet.getAttribute('data-hyphenation') === 'true', 'Hyphenation toggles on')
  await page.locator('button[aria-label="Line numbers"]').click()
  assert(await sheet.getAttribute('data-line-numbers') === 'true', 'Line numbers toggle on')

  // ---------------- DESIGN: theme, border, spacing, page colour, watermark ----------------
  await clickTab(page, 'Design')
  await page.locator('select[aria-label="Document theme"]').selectOption('classic')
  assert(await sheet.getAttribute('data-theme') === 'classic', 'Theme changes page style')
  await page.locator('select[aria-label="Page border"]').selectOption('double')
  assert(await sheet.getAttribute('data-border') === 'double', 'Page border applies')
  await page.locator('select[aria-label="Paragraph spacing"]').selectOption('relaxed')
  assert(await sheet.getAttribute('data-spacing') === 'relaxed', 'Paragraph spacing applies')
  await page.locator('input[aria-label="Page colour picker"]').evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(el, '#fdf6e3')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.waitForTimeout(120)
  assert((await sheet.evaluate((el) => getComputedStyle(el).backgroundColor)).includes('253'), 'Page colour applies')
  await page.locator('button[aria-label="Watermark"]').click()
  await page.locator('.modal input[aria-label="Watermark text"]').fill('DRAFT')
  await page.locator('.modal').getByRole('button', { name: 'Apply' }).click()
  await page.waitForTimeout(100)
  assert((await page.locator('.doc-watermark').innerText()).includes('DRAFT'), 'Watermark renders on page')

  // ---------------- INSERT: cover, shape, text box, date, symbol, line ----------------
  await clickTab(page, 'Insert')
  await page.locator('button[aria-label="Cover page"]').click()
  await page.locator('.modal input[aria-label="Cover title"]').fill('Agora Handbook')
  await page.locator('.modal input[aria-label="Cover subtitle"]').fill('Course notes')
  await page.locator('.modal').getByRole('button', { name: 'Insert cover page' }).click()
  await page.waitForTimeout(150)
  assert((await doc.innerText()).includes('Agora Handbook'), 'Cover page inserts title')
  assert(await doc.locator('.page-break').count() >= 1, 'Cover page inserts a page break')

  await page.locator('button[aria-label="Shapes"]').click()
  await page.locator('.modal button[aria-label="Shape Oval"]').click()
  await page.locator('.modal input[aria-label="Shape label"]').fill('Oval note')
  await page.locator('.modal').getByRole('button', { name: 'Insert shape' }).click()
  await page.waitForTimeout(120)
  assert(await doc.locator('.doc-shape-ellipse').count() === 1, 'Oval shape inserts')

  await page.locator('button[aria-label="Text box"]').click()
  await page.locator('.modal select[aria-label="Text box style"]').selectOption('callout')
  await page.locator('.modal').getByRole('button', { name: 'Insert text box' }).click()
  await page.waitForTimeout(120)
  assert(await doc.locator('.doc-textbox[data-variant="callout"]').count() === 1, 'Text box inserts as editable block')
  await doc.locator('.doc-textbox').click()
  await page.keyboard.press('End')
  await page.keyboard.type(' plus typed')
  assert((await doc.locator('.doc-textbox').innerText()).includes('plus typed'), 'Text inside text box is editable')

  await page.locator('button[aria-label="Insert date and time"]').click()
  await page.waitForTimeout(80)
  assert((await doc.innerText()).includes(String(new Date().getFullYear())), 'Date inserts current date')

  await page.locator('button[aria-label="Insert symbol"]').click()
  await page.locator('.modal button[aria-label="Insert ©"]').click()
  await page.waitForTimeout(80)
  assert((await doc.innerText()).includes('©'), 'Symbol inserts at cursor')

  await page.locator('button[aria-label="Insert horizontal line"]').click()
  await page.waitForTimeout(80)
  assert(await doc.locator('hr').count() === 1, 'Horizontal line inserts')

  // ---------------- REFERENCES: TOC, update, footnote, caption ----------------
  await clickTab(page, 'Home')
  await doc.locator(':scope > h3, :scope > p').last().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Results')
  await selectLine(page, 'Results')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h2')
  await selectLine(page, 'Body under methods.')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h3')

  await clickTab(page, 'References')
  await page.locator('button[aria-label="Insert table of contents"]').click()
  await page.waitForTimeout(150)
  assert(await doc.locator('.doc-toc').count() === 1, 'Table of contents inserts')
  const tocBefore = await doc.locator('.doc-toc-row').count()
  assert(tocBefore >= 5, 'TOC lists document headings (' + tocBefore + ')')
  assert((await doc.locator('.doc-toc').innerText()).includes('Introduction'), 'TOC includes heading text')

  // Add another heading and update the TOC.
  await clickTab(page, 'Home')
  await doc.locator(':scope > p').last().click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.type('Conclusion')
  await selectLine(page, 'Conclusion')
  await page.locator('select[aria-label="Paragraph style"]').selectOption('h2')
  await clickTab(page, 'References')
  await page.locator('button[aria-label="Update table of contents"]').click()
  await page.waitForTimeout(120)
  const tocAfter = await doc.locator('.doc-toc-row').count()
  assert(tocAfter === tocBefore + 1, 'Update TOC picks up new heading (' + tocBefore + ' → ' + tocAfter + ')')

  // Footnote insertion and editing.
  await selectLine(page, 'Body under introduction.')
  await page.keyboard.press('End')
  await page.locator('button[aria-label="Insert footnote"]').click()
  await page.locator('.modal textarea[aria-label="Footnote text"]').fill('Footnote for introduction')
  await page.locator('.modal').getByRole('button', { name: 'Insert footnote' }).click()
  await page.waitForTimeout(120)
  assert(await doc.locator('.doc-footnote-ref').count() === 1, 'Footnote reference inserts')
  assert((await page.locator('.doc-footnotes').innerText()).includes('Footnote for introduction'), 'Footnote text lists at page foot')
  await page.locator('.doc-footnote-item').click()
  await page.locator('.modal textarea[aria-label="Footnote text"]').fill('Updated footnote')
  await page.locator('.modal').getByRole('button', { name: 'Save footnote' }).click()
  await page.waitForTimeout(100)
  assert((await page.locator('.doc-footnotes').innerText()).includes('Updated footnote'), 'Footnote can be edited')

  // Caption.
  await page.locator('button[aria-label="Insert caption"]').click()
  await page.locator('.modal input[aria-label="Caption text"]').fill('Attendance chart')
  await page.locator('.modal').getByRole('button', { name: 'Insert caption' }).click()
  await page.waitForTimeout(100)
  assert((await doc.locator('p[data-doc-style="caption"]').innerText()).includes('Figure 1: Attendance chart'), 'Caption inserts with numbering')

  // ---------------- REVIEW: word count, comments, read-only, read aloud control ----------------
  await clickTab(page, 'Review')
  await page.locator('button[aria-label="Word count"]').click()
  assert((await page.locator('.modal .stats-grid').innerText()).includes('Words'), 'Word count dialog opens')
  await page.locator('.modal').getByRole('button', { name: 'Close' }).click()

  await selectLine(page, 'Body under introduction.')
  await page.locator('button[aria-label="New comment"]').click()
  await page.locator('.modal textarea[aria-label="Comment text"]').fill('Tighten this paragraph')
  await page.locator('.modal').getByRole('button', { name: 'Add comment' }).click()
  await page.waitForTimeout(120)
  assert(await doc.locator('.doc-comment-mark').count() >= 1, 'Comment anchors to selected text')
  assert((await page.locator('.comments-panel').innerText()).includes('Tighten this paragraph'), 'Comments sidebar lists comment')
  await page.locator('.comments-panel button[aria-label^="Delete comment"]').first().click()
  await page.waitForTimeout(200)
  assert(await doc.locator('.doc-comment-mark').count() === 0, 'Deleting comment removes anchor')

  await page.locator('button[aria-label="Show comments"]').click()
  assert(await page.locator('.page-sheet.comments-hidden').count() === 1, 'Show comments toggle hides comment marks')
  await page.locator('button[aria-label="Show comments"]').click()
  assert(await page.locator('.page-sheet.comments-hidden').count() === 0, 'Show comments toggle restores comment marks')

  await page.locator('button[aria-label="Read-only mode"]').click()
  await page.waitForTimeout(120)
  assert(await page.locator('.doc-protected-banner').count() === 1, 'Read-only mode shows protected banner')
  assert(await doc.getAttribute('contenteditable') === 'false', 'Read-only mode disables editing')
  await page.locator('.doc-protected-banner').getByRole('button', { name: 'Unlock editing' }).click()
  await page.waitForTimeout(120)
  assert(await page.locator('.doc-protected-banner').count() === 0, 'Unlock editing removes restriction')
  assert(await doc.getAttribute('contenteditable') === 'true', 'Unlock editing restores editing')
  assert(await page.locator('button[aria-label="Read aloud"]').count() === 1, 'Read aloud control is available')

  // ---------------- VIEW: ruler, gridlines, navigation, layouts, zoom ----------------
  await clickTab(page, 'View')
  await page.locator('button[aria-label="Ruler"]').click()
  assert(await page.locator('.doc-ruler').count() === 1, 'Ruler toggles on')
  await page.locator('button[aria-label="Gridlines"]').click()
  assert(await sheet.evaluate((el) => el.classList.contains('show-grid')), 'Gridlines toggle on')
  await page.locator('button[aria-label="Navigation pane"]').click()
  assert(await page.locator('.outline-panel').count() === 1, 'Navigation pane opens outline')
  await page.locator('button[aria-label="Close outline"]').click()

  await page.locator('button[aria-label="Web layout"]').click()
  assert(await page.locator('.editor.view-web').count() === 1, 'Web layout activates')
  await page.locator('button[aria-label="Print layout"]').click()
  assert(await page.locator('.editor.view-print').count() === 1, 'Print layout restores')
  await page.locator('button[aria-label="Read mode"]').click()
  assert(await page.locator('.editor.view-read').count() === 1, 'Read mode activates')
  await page.locator('button[aria-label="Exit read mode"]').click()
  assert(await page.locator('.editor.view-print').count() === 1, 'Read mode exits')

  await page.locator('button[aria-label="Zoom in"]').click()
  assert(await page.locator('select[aria-label="Zoom"]').inputValue() === '110', 'Zoom in changes zoom')
  await page.locator('button[aria-label="Zoom 100%"]').click()
  assert(await page.locator('select[aria-label="Zoom"]').inputValue() === '100', 'Zoom 100% resets zoom')

  // ---------------- PERSISTENCE + EXPORT ----------------
  await page.locator('input[aria-label="Document title"]').fill('Word parity test')
  await page.locator('input[aria-label="Document title"]').press('Enter')
  await page.waitForTimeout(650)
  await page.locator('button[aria-label="Back to files"]').click()
  await page.waitForSelector('.dash')
  await page.waitForTimeout(250)
  const card = page.locator('.file-card').filter({ hasText: 'Word parity test' }).first()
  assert(await card.count() === 1, 'Renamed document persists on dashboard')
  await card.click()
  await page.waitForSelector('.doc-content')
  await page.waitForTimeout(250)
  assert(await page.locator('.page-sheet').getAttribute('data-theme') === 'classic', 'Theme persists after reopen')
  assert(await page.locator('.page-sheet').getAttribute('data-border') === 'double', 'Page border persists after reopen')
  assert(await page.locator('.page-sheet').getAttribute('data-columns') === '2', 'Columns persist after reopen')
  assert((await page.locator('.doc-watermark').innerText()).includes('DRAFT'), 'Watermark persists after reopen')
  assert(await page.locator('.doc-shape-ellipse').count() === 1, 'Shape persists after reopen')
  assert(await page.locator('.doc-textbox').count() === 1, 'Text box persists after reopen')
  assert(await page.locator('.doc-toc').count() === 1, 'TOC persists after reopen')
  assert(await page.locator('.doc-footnote-ref').count() === 1, 'Footnote persists after reopen')
  assert(await page.locator('.doc-footnotes').innerText().then((t) => t.includes('Updated footnote')), 'Footnote text persists')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    (async () => {
      await page.locator('.editor-topbar').getByRole('button', { name: 'Export' }).click()
      await page.locator('.menu button', { hasText: 'HTML' }).click()
    })(),
  ])
  const filePath = await download.path()
  const html = fs.readFileSync(filePath, 'utf8')
  assert(html.includes('doc-toc') && html.includes('doc-footnotes') && html.includes('DRAFT'), 'HTML export carries TOC, footnotes and watermark')
  assert(html.includes('doc-textbox') && html.includes('doc-shape'), 'HTML export carries text box and shape')

  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const error of errors) console.log('  ' + error)
    failures += errors.length
  }
  await browser.close()
  console.log(failures === 0 ? '\nALL WORD EQUIVALENCE CHECKS PASSED' : `\n${failures} WORD EQUIVALENCE CHECKS FAILED`)
  process.exitCode = failures === 0 ? 0 : 1
})()
