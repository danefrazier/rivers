// The hourly data job: fetch CDEC for every station and sensor the app uses, keep a rolling window,
// and write one small JSON file per series. Pure logic here; the Lambda handler wires in S3.
// The browser cannot read CDEC (no CORS header); it reads these files through CloudFront instead.
import { parseCdec } from '../../src/lib/readings.js'
import { STATIONS } from '../../src/lib/stations.js'

export const CDEC = 'https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet'
export const KEEP_DAYS = 32 // the app's longest range is 31 days
export const REFRESH_DAYS = 3 // each run refetches this much and merges, so CDEC corrections are picked up
const DAY = 86400000
const CHUNK = 20 // stations per CDEC request

/** Every CDEC series the app reads: flow sensors of CDEC stations, plus CDEC level sensors. Sorted, unique. */
export function planSeries(stations = STATIONS) {
  const seen = new Map()
  const add = (id, num, dur) => seen.set(`${id}-${num}-${dur}`, { id, num, dur })
  for (const s of stations) {
    if (s.source === 'cdec') for (const x of s.sensors) add(s.id, x.num, x.dur)
    if (s.stage?.cdec) add(s.id, s.stage.cdec.num, s.stage.cdec.dur)
  }
  return [...seen.values()].sort((a, b) => `${a.id}-${a.num}-${a.dur}`.localeCompare(`${b.id}-${b.num}-${b.dur}`))
}

/** File name for one series. The app builds the same name. */
export const seriesKey = ({ id, num, dur }) => `cdec/${id}-${num}-${dur}.json`

/** Pacific-agnostic yyyy-mm-dd for CDEC's Start/End (a day of slack on each side covers time zones). */
const ymd = (t) => new Date(t).toISOString().slice(0, 10)

/** CDEC request URLs: one per duration code and chunk of stations, covering [from, to]. */
export function requestUrls(series, from, to) {
  const byDur = new Map()
  for (const s of series) {
    if (!byDur.has(s.dur)) byDur.set(s.dur, { ids: new Set(), nums: new Set() })
    byDur.get(s.dur).ids.add(s.id)
    byDur.get(s.dur).nums.add(s.num)
  }
  const urls = []
  for (const [dur, { ids, nums }] of byDur) {
    const list = [...ids].sort()
    for (let i = 0; i < list.length; i += CHUNK) {
      const q = new URLSearchParams({
        Stations: list.slice(i, i + CHUNK).join(','),
        SensorNums: [...nums].sort((a, b) => a - b).join(','),
        dur_code: dur,
        Start: ymd(from - DAY),
        End: ymd(to + DAY),
      })
      urls.push({ dur, url: `${CDEC}?${q}` })
    }
  }
  return urls
}

/** Merge new readings into old ones by time (new wins), drop anything older than `since`, sort. Points are [t, v]. */
export function mergePoints(old, fresh, since) {
  const byT = new Map()
  for (const [t, v] of old ?? []) byT.set(t, v)
  for (const [t, v] of fresh ?? []) byT.set(t, v)
  return [...byT].filter(([t]) => t >= since).sort((a, b) => a[0] - b[0])
}

/**
 * Run once. `fetchJson(url)` gets CDEC rows; `read(key)` returns the stored file or null; `write(key, body)` stores it.
 * Returns a summary. A CDEC request that fails leaves its series' files as they were (the app shows their age).
 */
export async function runJob({ fetchJson, read, write, now = Date.now(), series = planSeries(), refreshDays = REFRESH_DAYS, writeStatus = true }) {
  const since = now - KEEP_DAYS * DAY
  const fetched = new Map() // key → points
  const failures = []
  for (const { dur, url } of requestUrls(series, now - refreshDays * DAY, now)) {
    let rows
    try {
      rows = await fetchJson(url)
    } catch (e) {
      failures.push({ dur, url, error: String(e?.message ?? e) })
      continue
    }
    const parsed = parseCdec(rows)
    for (const s of series.filter((x) => x.dur === dur)) {
      const pts = (parsed[s.id] ?? []).filter((r) => r.sensor === s.num).map((r) => [r.t, r.v])
      if (pts.length) fetched.set(seriesKey(s), (fetched.get(seriesKey(s)) ?? []).concat(pts))
    }
  }
  let written = 0
  for (const s of series) {
    const key = seriesKey(s)
    if (!fetched.has(key)) continue
    const old = await read(key)
    const points = mergePoints(old?.points, fetched.get(key), since)
    await write(key, { id: s.id, num: s.num, dur: s.dur, generated: now, points })
    written++
  }
  const status = { generated: now, series: series.length, written, failures, keepDays: KEEP_DAYS }
  if (writeStatus) await write('status.json', status)
  return status
}

/** Series whose file is missing: these need a full KEEP_DAYS fetch (done by the handler on first run). */
export async function missingSeries(series, read) {
  const out = []
  for (const s of series) if (!(await read(seriesKey(s)))) out.push(s)
  return out
}
