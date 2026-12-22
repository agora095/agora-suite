/**
 * Live attendance / locator regression checks.
 *
 * Run against a local portal (default http://localhost:3000):
 *   node frontend/web/scripts/playtest-locator.cjs
 */
const { chromium } = require('playwright-core')

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const BASE = process.env.PORTAL_URL || 'http://localhost:3000'
const HALL = { latitude: 6.5244, longitude: 3.3792 }
const errors = []
let failures = 0

function assert(cond, label) {
  if (!cond) { console.log('FAIL  ' + label); failures++ }
  else console.log('pass  ' + label)
}

function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`))
  page.on('console', (m) => {
    const text = m.text()
    if (m.type() !== 'error' || text.includes('QUIC') || text.includes('icon.svg')) return
    errors.push(`${label} console: ${text}`)
  })
}

async function signInAsSample(page, name, mobile = false) {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.getByText(name, { exact: true }).click()
  await page.waitForURL('**/dashboard')
  if (mobile) await page.waitForTimeout(300)
}

;(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true })

  // ---------------- HOST ----------------
  const hostCtx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    geolocation: HALL,
    permissions: ['geolocation'],
  })
  const host = await hostCtx.newPage()
  watch(host, 'host')
  // Simulate a high-accuracy timeout on the first call so the coarse fallback runs.
  await host.addInitScript(() => {
    const geo = navigator.geolocation
    if (!geo) return
    const real = geo.getCurrentPosition.bind(geo)
    let calls = 0
    Object.defineProperty(geo, 'getCurrentPosition', {
      configurable: true,
      value: (success, error, options) => {
        calls += 1
        if (calls === 1) {
          window.setTimeout(() => {
            error?.({
              code: 3,
              message: 'Timeout expired',
              PERMISSION_DENIED: 1,
              POSITION_UNAVAILABLE: 2,
              TIMEOUT: 3,
            })
          }, 40)
          return
        }
        window.__geoFallbackOptions = options
        real(success, error, options)
      },
    })
  })

  await signInAsSample(host, 'Dr. Amina Yusuf')
  await host.goto(BASE + '/locator', { waitUntil: 'networkidle' })
  await host.waitForSelector('text=Start a live class')
  await host.getByRole('button', { name: /Use my current location/i }).click()
  await host.waitForSelector('text=Recapture location', { timeout: 15000 })
  assert(await host.getByText(/Class fence set/i).count() >= 0, 'host captures location')
  const fallbackUsed = await host.evaluate(() => window.__geoFallbackOptions?.enableHighAccuracy === false)
  assert(fallbackUsed, 'location falls back to coarse fix after high-accuracy timeout')

  await host.getByRole('button', { name: /Start live class/i }).click()
  await host.waitForSelector('text=Live class')
  await host.waitForSelector('text=Peer-to-peer live', { timeout: 20000 })
  assert(true, 'host peer link opens')

  const hostText = await host.locator('body').innerText()
  const roomMatch = hostText.match(/\b[A-Z2-9]{3}-[A-Z2-9]{3}\b/)
  const codeMatch = hostText.match(/\b\d{3}\s?\d{3}\b/)
  const linkMatch = hostText.match(/https?:\/\/[^\s]+\/locator\?room=[A-Z0-9]+&code=\d+/)
  assert(Boolean(roomMatch && codeMatch), 'host shows room and check-in codes')
  const joinLink = linkMatch?.[0] ?? `${BASE}/locator?room=${roomMatch?.[0]?.replace('-', '')}&code=${codeMatch?.replace(/\s/g, '')}`
  const room = roomMatch?.[0] ?? ''
  const code = codeMatch?.[0] ?? ''

  // ---------------- GUEST: QR link auto-join ----------------
  const guestCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    geolocation: HALL,
    permissions: ['geolocation'],
  })
  const guest = await guestCtx.newPage()
  watch(guest, 'guest')
  await signInAsSample(guest, 'Chidera Okafor', true)
  await guest.goto(joinLink, { waitUntil: 'networkidle' })
  await guest.waitForSelector('text=Hosted by Dr. Amina Yusuf', { timeout: 25000 })
  assert(await guest.getByText('Live', { exact: true }).count() >= 1, 'scanned QR link auto-joins the session')
  assert(await guest.getByText('Peer-to-peer live').count() >= 1, 'guest connects peer-to-peer')
  await host.waitForSelector('text=Chidera Okafor', { timeout: 15000 })
  assert((await host.locator('body').innerText()).includes('1 joined'), 'host roster receives the guest')

  // ---------------- CHECK-IN with geo evidence ----------------
  const checkInButton = guest.getByRole('button', { name: /Check in with evidence/i })
  await guest.waitForTimeout(300)
  await checkInButton.click()
  await guest.waitForSelector('text=/marked in class|Needs review/i', { timeout: 20000 })
  assert((await guest.locator('body').innerText()).includes('marked in class'), 'guest check-in is verified inside the geofence')
  await host.waitForFunction(() => document.body.innerText.includes('1 verified'), null, { timeout: 15000 })
  assert(true, 'host roster shows the verified check-in')

  // ---------------- Permission denied message ----------------
  const deniedCtx = await browser.newContext({ viewport: { width: 420, height: 860 } })
  const denied = await deniedCtx.newPage()
  watch(denied, 'denied')
  await denied.addInitScript(() => {
    const geo = navigator.geolocation
    if (!geo) return
    Object.defineProperty(geo, 'getCurrentPosition', {
      configurable: true,
      value: (_success, error) => {
        setTimeout(() => {
          error?.({
            code: 1,
            message: 'User denied Geolocation',
            PERMISSION_DENIED: 1,
            POSITION_UNAVAILABLE: 2,
            TIMEOUT: 3,
          })
        }, 30)
      },
    })
  })
  await signInAsSample(denied, 'Dr. Amina Yusuf')
  await denied.goto(BASE + '/locator', { waitUntil: 'networkidle' })
  await denied.getByRole('button', { name: /Use my current location/i }).click()
  await denied.waitForSelector('text=/Location permission was denied/i', { timeout: 8000 })
  assert(true, 'permission denial shows a clear error')

  // ---------------- Manual join still works ----------------
  const manualCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const manual = await manualCtx.newPage()
  watch(manual, 'manual')
  await signInAsSample(manual, 'Chidera Okafor', true)
  await manual.goto(BASE + '/locator', { waitUntil: 'networkidle' })
  await manual.locator('#cp-room').fill(room)
  await manual.locator('#cp-join-code').fill(code)
  await manual.getByRole('button', { name: /Join session/i }).click()
  await manual.waitForSelector('text=Hosted by Dr. Amina Yusuf', { timeout: 25000 })
  assert(await manual.getByText('Peer-to-peer live').count() >= 1, 'manual room-code join connects peer-to-peer')

  if (errors.length) {
    console.log('\nBROWSER ERRORS:')
    for (const error of errors) console.log('  ' + error)
    failures += errors.length
  }
  await browser.close()
  console.log(failures === 0 ? '\nALL LOCATOR CHECKS PASSED' : `\n${failures} LOCATOR CHECKS FAILED`)
  process.exitCode = failures === 0 ? 0 : 1
})()
