// Live check: do the real services still answer the way the app assumes? Run: npm run test:live
// Uses the network (CDEC, NOAA, USGS, and the data service if VITE_DATA_SERVICE is set). Not part of test:all.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCdec } from '../src/lib/readings.js'
import { continuousUrl, parseContinuous } from '../src/lib/usgs.js'
import { parseFlood, parseStageflow } from '../src/lib/stage.js'

const DAY = 86400000
const now = Date.now()
const ymd = (t) => new Date(t).toISOString().slice(0, 10)
const getJson = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) })
  assert.ok(res.ok, `${url} answered HTTP ${res.status}`)
  return res.json()
}

test('CDEC: Oroville release and Gridley flow, hourly, with the fields the parser reads', async () => {
  const rows = await getJson(
    `https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet?Stations=ORO,GRL&SensorNums=85,20&dur_code=H&Start=${ymd(now - 2 * DAY)}&End=${ymd(now + DAY)}`,
  )
  assert.ok(rows.length > 10, 'expected hourly rows')
  for (const k of ['stationId', 'SENSOR_NUM', 'date', 'value']) assert.ok(k in rows[0], `missing ${k}`)
  const parsed = parseCdec(rows)
  assert.ok(parsed.ORO?.some((r) => r.v !== null) && parsed.GRL?.some((r) => r.v !== null), 'expected real values')
  const latest = Math.max(...parsed.ORO.filter((r) => r.v !== null).map((r) => r.t))
  assert.ok(now - latest < 12 * 3600000, `Oroville's newest reading is ${((now - latest) / 3600000).toFixed(1)} h old`)
})

test('NOAA: Colusa stage in feet, recent, with flood stages', async () => {
  const flow = parseStageflow(await getJson('https://api.water.noaa.gov/nwps/v1/gauges/CLUC1/stageflow'))
  assert.ok(flow.observed.length > 100)
  assert.ok(now - flow.observed.at(-1).t < 6 * 3600000, 'newest NOAA reading is over 6 hours old')
  const flood = parseFlood(await getJson('https://api.water.noaa.gov/nwps/v1/gauges/CLUC1'))
  assert.equal(flood.action, 63)
})

test('USGS Water Data API: Freeport flow and stage, two sites in one request, CORS open', async () => {
  const url = continuousUrl(['11447650', '11454000'], ['00060', '00065'], now - 6 * 3600000, now)
  const res = await fetch(url, { headers: { Origin: 'https://rivers.danefrazier.com' }, signal: AbortSignal.timeout(120000) })
  assert.ok(res.ok, `USGS answered HTTP ${res.status}`)
  assert.equal(res.headers.get('access-control-allow-origin'), '*')
  const parsed = parseContinuous((await res.json()).features)
  assert.ok(parsed['11447650']?.some((r) => r.kind === 'flow' && r.v !== null), 'no Freeport flow')
  assert.ok(parsed['11454000']?.length, 'no Putah Creek readings')
})

test('Data service: status is recent and a series file reads', { skip: !process.env.VITE_DATA_SERVICE && 'VITE_DATA_SERVICE not set' }, async () => {
  const base = process.env.VITE_DATA_SERVICE.replace(/\/+$/, '')
  const status = await getJson(`${base}/status.json`)
  assert.ok(now - status.generated < 3 * 3600000, 'the hourly job is more than 3 hours behind')
  const oro = await getJson(`${base}/cdec/ORO-85-H.json`)
  assert.ok(oro.points.length > 24)
})
