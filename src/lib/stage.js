// River level (stage) and reservoir elevation, in feet.
// NOAA's National Water Prediction Service is preferred: browsers may read it, and it adds flood stages
// and the NWS forecast. Otherwise CDEC's stage (1) or reservoir elevation (6) sensor, which needs a CDEC
// address (the localhost forwarder for now). Each gauge measures from its own datum, so levels are
// never compared on one axis.
import { parseCdec } from './readings.js'
import { fetchContinuous } from './usgs.js'
import { fetchSeries } from './dataService.js'
import { addDays, startOfDay } from './time.js'

export const NWPS = 'https://api.water.noaa.gov/nwps/v1/gauges'
const FLOOD_LEVELS = ['action', 'minor', 'moderate', 'major']

/** Where a station's level comes from, or a reason it has none. */
export function planStage(station, cdecBase, serviceBase = '') {
  const st = station.stage ?? {}
  if (st.nws) return { id: station.id, via: 'nws', lid: st.nws, kind: 'stage' }
  if (st.usgs && station.usgs) return { id: station.id, via: 'usgs', site: station.usgs, param: st.usgs, kind: 'stage' }
  if (st.cdec && serviceBase) return { id: station.id, via: 'service', ...st.cdec }
  if (st.cdec && cdecBase) return { id: station.id, via: 'cdec', ...st.cdec }
  if (st.cdec) return { id: station.id, via: null, kind: st.cdec.kind, reason: 'CDEC data is not available here (no data service configured)' }
  return { id: station.id, via: null, kind: 'stage', reason: 'No level gauge found for this station' }
}

const value = (v) => (typeof v === 'number' && Number.isFinite(v) && v > -999 ? v : null)

/** NOAA stageflow → observed and forecast stage points [{ t, v }]. */
export function parseStageflow(body) {
  // NOAA gives two values per reading. Usually `primary` is stage in feet, but at some gauges (Freeport, FPOC1)
  // `primary` is discharge in kcfs and the stage is `secondary`. Use whichever is in feet; refuse otherwise.
  const head = body?.observed ?? body?.forecast ?? {}
  const field = head.primaryUnits === 'ft' ? 'primary' : head.secondaryUnits === 'ft' ? 'secondary' : null
  if (!field && (head.primaryUnits || head.secondaryUnits))
    throw new Error(`NOAA level is in ${head.primaryUnits ?? head.secondaryUnits}, not feet`)
  const pts = (series) =>
    (series?.data ?? [])
      .map((d) => ({ t: Date.parse(d.validTime), v: value(d[field ?? 'primary']) }))
      .filter((p) => Number.isFinite(p.t))
      .sort((a, b) => a.t - b.t)
  return { observed: pts(body?.observed), forecast: pts(body?.forecast), issued: body?.forecast?.issuedTime ?? null }
}

/** NOAA gauge → flood stages in feet { action, minor, moderate, major }, leaving out ones not set. */
export function parseFlood(gauge) {
  const cats = gauge?.flood?.categories ?? {}
  const out = {}
  for (const k of FLOOD_LEVELS) {
    const v = value(cats[k]?.stage)
    if (v !== null) out[k] = v
  }
  return out
}

/** The lowest flood stage the level is under, and by how much: { level, stage, below } or null. */
export function belowFlood(latest, flood) {
  if (latest === null || latest === undefined) return null
  for (const k of FLOOD_LEVELS) if (flood[k] !== undefined) return { level: k, stage: flood[k], below: flood[k] - latest }
  return null
}

/**
 * The highest flood stage the level has reached: { level, stage, above } or null when it is under all of them.
 * `above` is how many feet over the stage the level is. Used for the bold "above flood stage" note, which is
 * only for flood categories (minor and up); action stage is a warning level, not a flood.
 */
export function reachedFlood(latest, flood) {
  if (latest === null || latest === undefined) return null
  let hit = null
  for (const k of FLOOD_LEVELS) if (flood[k] !== undefined && latest >= flood[k]) hit = { level: k, stage: flood[k], above: latest - flood[k] }
  return hit
}

async function getJson(url, signal, who) {
  let res
  try {
    res = await fetch(url, { signal })
  } catch {
    signal?.throwIfAborted()
    throw new Error(`${who} could not be reached`)
  }
  if (!res.ok) throw new Error(`${who} answered HTTP ${res.status}`)
  try {
    return await res.json()
  } catch {
    signal?.throwIfAborted()
    throw new Error(`${who} sent something other than data`)
  }
}

// Flood stages rarely change; keep them for the session.
const floodCache = new Map()

async function loadNws(plan, from, to, signal) {
  const [flow, flood] = await Promise.all([
    getJson(`${NWPS}/${plan.lid}/stageflow`, signal, 'NOAA'),
    floodCache.has(plan.lid)
      ? floodCache.get(plan.lid)
      : getJson(`${NWPS}/${plan.lid}`, signal, 'NOAA').then(
          (g) => {
            const f = parseFlood(g)
            floodCache.set(plan.lid, f)
            return f
          },
          () => ({}),
        ),
  ])
  const { observed, forecast, issued } = parseStageflow(flow)
  const lastObs = observed.at(-1)?.t ?? -Infinity
  return {
    points: observed.filter((p) => p.t >= from && p.t <= to),
    // Forecast only after the last reading, and only when the range runs to now.
    forecast: forecast.filter((p) => p.t > lastObs),
    issued,
    flood,
  }
}

/**
 * Load levels for a chart's stations.
 * Returns [{ id, via, kind, points, forecast, flood, issued, error }] in the order of `stations`.
 * `now` marks the end of measured data; the forecast is kept only when the range reaches now.
 */
export async function loadStages(stations, start, end, { cdecBase, serviceBase = '', signal, now = Date.now() } = {}) {
  const from = startOfDay(start)
  const to = Math.min(startOfDay(addDays(end, 1)), now)
  const reachesNow = startOfDay(addDays(end, 1)) >= now
  const plans = stations.map((s) => planStage(s, cdecBase, serviceBase))
  const out = new Map(plans.map((p) => [p.id, { points: [], forecast: [], flood: {}, issued: null, error: p.reason ?? null }]))
  const jobs = []

  for (const p of plans.filter((x) => x.via === 'service')) {
    jobs.push(
      fetchSeries(serviceBase, p, from, to, signal).then(
        (r) => out.set(p.id, { points: r.points, forecast: [], flood: {}, issued: null, error: null }),
        (e) => {
          signal?.throwIfAborted()
          out.set(p.id, { points: [], forecast: [], flood: {}, issued: null, error: e.message })
        },
      ),
    )
  }

  for (const p of plans.filter((x) => x.via === 'nws')) {
    jobs.push(
      loadNws(p, from, to, signal).then(
        (r) => out.set(p.id, { ...r, forecast: reachesNow ? r.forecast : [], error: null }),
        (e) => {
          signal?.throwIfAborted()
          out.set(p.id, { points: [], forecast: [], flood: {}, issued: null, error: e.message })
        },
      ),
    )
  }

  const byDur = new Map()
  for (const p of plans.filter((x) => x.via === 'cdec')) {
    if (!byDur.has(p.dur)) byDur.set(p.dur, [])
    byDur.get(p.dur).push(p)
  }
  for (const [dur, group] of byDur) {
    const q = new URLSearchParams({
      Stations: group.map((p) => p.id).join(','),
      SensorNums: [...new Set(group.map((p) => p.num))].join(','),
      dur_code: dur,
      Start: start,
      End: addDays(end, 1),
    })
    jobs.push(
      getJson(`${cdecBase}?${q}`, signal, 'CDEC').then(
        (rows) => {
          const parsed = parseCdec(rows)
          for (const p of group) {
            const pts = (parsed[p.id] ?? []).filter((r) => r.sensor === p.num && r.t >= from && r.t <= to)
            out.set(p.id, { points: pts.map(({ t, v }) => ({ t, v })), forecast: [], flood: {}, issued: null, error: null })
          }
        },
        (e) => {
          signal?.throwIfAborted()
          for (const p of group) out.set(p.id, { points: [], forecast: [], flood: {}, issued: null, error: e.message })
        },
      ),
    )
  }

  const usgs = plans.filter((x) => x.via === 'usgs')
  if (usgs.length) {
    jobs.push(
      fetchContinuous([...new Set(usgs.map((p) => p.site))], [...new Set(usgs.map((p) => p.param))], from, to, signal).then(
        (parsed) => {
          for (const p of usgs) {
            const pts = (parsed[p.site] ?? []).filter((r) => r.kind === 'stage')
            out.set(p.id, { points: pts.map(({ t, v }) => ({ t, v })), forecast: [], flood: {}, issued: null, error: null })
          }
        },
        (e) => {
          signal?.throwIfAborted()
          for (const p of usgs) out.set(p.id, { points: [], forecast: [], flood: {}, issued: null, error: e.message })
        },
      ),
    )
  }

  await Promise.all(jobs)
  // `dur` tells the chart how far apart readings are expected (daily reservoir levels are not gaps).
  return plans.map((p) => ({ id: p.id, via: p.via, kind: p.kind, dur: p.dur ?? null, ...out.get(p.id) }))
}
