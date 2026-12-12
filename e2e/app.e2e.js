// What a user does, in real Chrome. The data service, NOAA and USGS are faked, so this runs offline and
// gives the same result every day. Requires Google Chrome. Run: npm run test:e2e
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const SERVICE = 'https://data.test'
const NOW = Date.parse('2026-12-09T20:00:00Z')
const HOUR = 3600000
let server, browser, page, errors, statusAge, missingFiles

// Data service: every series is a flat line whose value comes from the station ID, hourly for 32 days.
const valueFor = (id, num) => (num === 6 ? 700 : num === 1 ? 20 : 1000) + (id.charCodeAt(0) % 7) * 100
function fakeSeries(url) {
  const m = /cdec\/([A-Z0-9]{3})-(\d+)-([HED])\.json$/.exec(url)
  if (!m) return null
  const [, id, num] = m
  const points = []
  for (let t = NOW - 32 * 24 * HOUR; t <= NOW - HOUR; t += HOUR) points.push([t, valueFor(id, Number(num))])
  return { id, num: Number(num), dur: m[3], generated: NOW - HOUR, points }
}

// NOAA: steady 30 ft readings for the last 30 days, a forecast, and flood stages at 40/45/50/55 ft.
let floodStages = { action: 40, minor: 45, moderate: 50, major: 55 }
function fakeNoaa(url) {
  if (url.endsWith('/stageflow')) {
    const observed = []
    for (let t = NOW - 30 * 24 * HOUR; t <= NOW - HOUR; t += HOUR) observed.push({ validTime: new Date(t).toISOString(), primary: 30 })
    const forecast = [1, 12, 24].map((h) => ({ validTime: new Date(NOW + h * HOUR).toISOString(), primary: 31 }))
    return { observed: { primaryUnits: 'ft', data: observed }, forecast: { primaryUnits: 'ft', issuedTime: new Date(NOW).toISOString(), data: forecast } }
  }
  return { flood: { categories: Object.fromEntries(Object.entries(floodStages).map(([k, stage]) => [k, { stage }])) } }
}

// USGS: one reading per site and parameter.
function fakeUsgs(url) {
  const q = new URL(url).searchParams
  const features = []
  for (const site of q.get('monitoring_location_id').split(','))
    for (const code of q.get('parameter_code').split(','))
      features.push({ properties: { monitoring_location_id: site, parameter_code: code, time: new Date(NOW - HOUR).toISOString(), value: code === '00060' ? (site === 'USGS-11337190' ? '-120' : '100') : '6.04' } })
  return { features, links: [] }
}

before(async () => {
  process.env.VITE_DATA_SERVICE = SERVICE
  server = await createServer({ server: { port: 0 }, logLevel: 'error' })
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
})

after(async () => {
  await browser?.close()
  await server?.close()
})

beforeEach(async () => {
  statusAge = HOUR
  missingFiles = false
  errors = []
  page = await browser.newPage({ viewport: { width: 1300, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.clock.setFixedTime(new Date(NOW))
  const cors = { 'access-control-allow-origin': '*' }
  await page.route(`${SERVICE}/**`, (route) => {
    const url = route.request().url()
    if (url.endsWith('/status.json')) return route.fulfill({ json: { generated: NOW - statusAge, failures: [] }, headers: cors })
    const body = missingFiles ? null : fakeSeries(url)
    return body ? route.fulfill({ json: body, headers: cors }) : route.fulfill({ status: 403, body: '', headers: cors })
  })
  await page.route('https://api.water.noaa.gov/**', (route) => route.fulfill({ json: fakeNoaa(route.request().url()), headers: cors }))
  await page.route('https://api.waterdata.usgs.gov/**', (route) => route.fulfill({ json: fakeUsgs(route.request().url()), headers: cors }))
  // Nothing may reach CDEC or the retired USGS service.
  await page.route('https://cdec.water.ca.gov/**', (route) => route.abort())
  await page.route('https://waterservices.usgs.gov/**', (route) => route.abort())
  await page.goto(server.resolvedUrls.local[0])
})

const chooseWaterway = (name) => page.getByLabel('Waterway', { exact: true }).selectOption(name)
const legend = (id) => page.locator('.legend li button', { hasText: id })

describe('rivers', () => {
  it('opens on the Feather with level cards, a flow chart and a table, all from the data service and NOAA', async () => {
    await page.getByRole('heading', { name: 'River level (ft)' }).waitFor()
    await page.locator('figure.chart svg').first().waitFor()
    assert.equal(await page.getByRole('heading', { level: 2 }).first().textContent(), 'Upper Feather River')
    // Oroville's elevation comes from the data service (CDEC sensor 6).
    assert.match(await page.locator('.card', { hasText: 'Oroville Dam (Lake Oroville)' }).first().textContent(), /Reservoir elevation/)
    // The Lower Feather: a NOAA gauge shows its distance below action stage.
    await chooseWaterway('Lower Feather River')
    await page.getByText(/10\.0 ft below action stage/).first().waitFor()
    assert.match(await page.locator('.card', { hasText: 'Feather River at Boyd' }).first().textContent(), /10\.0 ft below action stage \(40 ft\)/)
    const rows = await page.locator('table.flow-table tbody tr').count()
    assert.equal(rows, 5) // GRL, MRY, FSB, BRW, VON (level-only stations are not in the flow table)
    assert.doesNotMatch(await page.locator('table.flow-table').textContent(), /unavail/)
    assert.deepEqual(errors, [])
  })

  it('hides and shows a line from the legend, keeping its color', async () => {
    await chooseWaterway('Lower Feather River')
    await page.locator('figure.chart svg').first().waitFor()
    const button = legend('VON')
    const color = await button.locator('.swatch').evaluate((e) => e.style.borderColor)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'false')
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal(await button.locator('.swatch').evaluate((e) => e.style.borderColor), color)
  })

  it('narrows the waterway list and the level cards to a county', async () => {
    await page.getByLabel('County', { exact: true }).selectOption('COLUSA')
    const options = await page.getByLabel('Waterway', { exact: true }).locator('option').allTextContents()
    assert.ok(options.includes('Upper Sacramento River') && options.includes('Colusa Basin Drain'), options.join(', '))
    await chooseWaterway('Upper Sacramento River')
    await page.getByText(/Showing \d+ of 9 stations on this waterway: those in Colusa County/).waitFor()
  })

  it('can filter waterway first, then county', async () => {
    await page.getByLabel('Filter by', { exact: true }).selectOption('waterway')
    await chooseWaterway('Lower Feather River')
    const counties = await page.getByLabel('County', { exact: true }).locator('option').allTextContents()
    assert.deepEqual(counties, ['All counties on this waterway', 'Sutter'])
    await page.getByLabel('Filter by', { exact: true }).selectOption('county')
    const all = (await page.getByLabel('County', { exact: true }).locator('option').allTextContents()).slice(1)
    assert.deepEqual(all, [...all].sort((a, b) => a.localeCompare(b)), 'counties are alphabetical')
    await page.getByLabel('Filter by', { exact: true }).selectOption('waterway')
    await chooseWaterway('Lower Feather River')
    const waterways = await page.getByLabel('Waterway', { exact: true }).locator('option').allTextContents()
    assert.ok(waterways.includes('Klamath River') && waterways.includes('Salinas River'), 'all waterways are listed')
    await page.getByLabel('County', { exact: true }).selectOption('SUTTER')
    await page.getByText(/Showing \d+ of \d+ stations on this waterway: those in Sutter County/).waitFor()
    // A waterway the chosen county does not touch clears the county.
    await chooseWaterway('Yolo Bypass')
    assert.equal(await page.getByLabel('County', { exact: true }).inputValue(), '')
    await page.getByLabel('Filter by', { exact: true }).selectOption('county')
    assert.equal(await page.getByLabel('County', { exact: true }).inputValue(), '')
  })

  it('lists stations with no level gauge on one line instead of empty cards', async () => {
    await chooseWaterway('Yolo Bypass')
    await page.getByText(/No level gauge: FWB Fremont Weir Big Notch/).waitFor()
  })

  it('labels a weir crest and draws it', async () => {
    await chooseWaterway('Sutter Bypass')
    const card = page.locator('.card', { hasText: 'Sacramento River at Tisdale Weir' }).first()
    await card.waitFor()
    assert.match(await card.textContent(), /below weir crest \(spills above\) \(40 ft\)/)
    assert.equal(await card.locator('line.flood-action').count(), 1)
  })

  it('says in bold when a river is above flood stage, but not for action stage alone', async () => {
    await chooseWaterway('Lower Feather River')
    await page.getByText(/10\.0 ft below action stage/).first().waitFor()
    assert.equal(await page.getByText(/ABOVE FLOOD STAGE/).count(), 0)
    floodStages = { action: 20, minor: 25, moderate: 50, major: 55 } // readings are steady at 30 ft
    await page.reload()
    await chooseWaterway('Lower Feather River')
    const note = page.getByText(/ABOVE FLOOD STAGE: 5\.0 ft over minor flood stage \(25 ft\)/).first()
    await note.waitFor()
    assert.equal(await note.evaluate((e) => getComputedStyle(e).fontWeight >= 600), true)
    floodStages = { action: 20, minor: 45, moderate: 50, major: 55 } // action stage alone is not a flood
    await page.reload()
    await chooseWaterway('Lower Feather River')
    await page.getByText(/ft above action stage|At or above action stage/).first().waitFor()
    assert.equal(await page.getByText(/ABOVE FLOOD STAGE/).count(), 0)
    floodStages = { action: 40, minor: 45, moderate: 50, major: 55 }
  })

  it('marks reversing tidal flow in red on the Delta channels', async () => {
    await chooseWaterway('South Delta channels')
    await page.locator('figure.chart svg').first().waitFor()
    assert.match(await page.locator('figure.chart figcaption').textContent(), /REVERSING TIDAL FLOW/)
    // The latest reading at Jersey Point is -120 cfs: a red dot, a negative axis, and a REVERSING label in the table.
    await page.locator('figure.chart svg circle.dot[fill="var(--bs-danger)"]').first().waitFor()
    assert.match(await page.locator('table.flow-table tr', { hasText: 'Jersey Point' }).textContent(), /-120[\s\S]*REVERSING/)
    const ticks = await page.locator('figure.chart svg text').allTextContents()
    assert.ok(ticks.some((t) => /^-\d/.test(t.trim())), `no negative tick in: ${ticks.join(' ')}`)
    // A river that does not reverse shows none of this.
    await chooseWaterway('Lower Feather River')
    await page.locator('figure.chart svg').first().waitFor()
    assert.doesNotMatch(await page.locator('figure.chart figcaption').textContent(), /REVERSING/)
  })

  it('warns when the data service is more than 3 hours behind', async () => {
    statusAge = 5 * HOUR
    await page.reload()
    await page.getByText(/the hourly update is late/).waitFor()
  })

  it('shows unavail, not an error, when the data service has no file yet', async () => {
    missingFiles = true
    await page.reload()
    await page.locator('table.flow-table').waitFor()
    assert.match(await page.locator('table.flow-table tr', { hasText: 'Oroville Dam' }).textContent(), /unavail/)
    assert.equal(await page.locator('.alert-danger').count(), 0)
  })
})
