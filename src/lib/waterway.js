// What a waterway's chart shows, and loading its readings from CDEC and USGS.
import data from '../data/stations.json' with { type: 'json' }
import { parseCdec } from './readings.js'
import { fetchContinuous } from './usgs.js'
import { fetchSeries } from './dataService.js'
import { STATIONS, waterwayOf } from './stations.js'
import { addDays, startOfDay } from './time.js'

const BY_ID = new Map(STATIONS.map((s) => [s.id, s]))
export const RIVERS = data.rivers ?? {}

/** Where a waterway's water goes: `rivers.<name>.joins` is one link or a list (Butte Slough has two exits). */
export const joinsOf = (info) => (info?.joins ? [].concat(info.joins) : [])

/**
 * The stations drawn for a waterway, in downstream order:
 * tributaries that feed its top (`after: null`), its own stations with tributaries where they join
 * (after the named station), and the station(s) below where it joins the next river.
 * Returns [{ station, part: 'main' | 'inflow' | 'joins', label }].
 */
export function waterwayLines(river, stations = STATIONS, rivers = RIVERS) {
  const info = rivers[river] ?? {}
  // `linkOnly` stations appear only where another waterway links to them.
  const own = stations.filter((s) => waterwayOf(s) === river && !s.linkOnly).sort((a, b) => a.order - b.order)
  const lines = []
  const inflow = (after) => {
    for (const f of info.inflows ?? []) {
      if ((f.after ?? null) !== after) continue
      const t = BY_ID.get(f.station)
      if (t) lines.push({ station: t, part: 'inflow', label: f.label ?? `${f.river} joins: ${t.name}` })
    }
  }
  inflow(null)
  for (const s of own) {
    lines.push({ station: s, part: 'main', label: s.name })
    inflow(s.id)
  }
  for (const j of joinsOf(info)) {
    const t = BY_ID.get(j.station)
    if (t && !own.includes(t)) lines.push({ station: t, part: 'joins', label: j.label ?? `Joins the ${j.river}: ${t.name}` })
  }
  return lines
}

/** Chart palette slots, in the fixed order unpinned stations receive them. CSS: --s1 … --s9. */
export const COLOR_SLOTS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red', 'wine']
export const MAX_LINES = COLOR_SLOTS.length

/**
 * A color for each chart line: a station's pinned `color` if it has one, otherwise the next free slot in order.
 * Colors follow the station, so hiding a line never repaints the others.
 * Returns CSS color values in the order of `lines`.
 */
export function assignColors(lines) {
  const pinned = new Set(lines.map((l) => l.station.color).filter(Boolean))
  const free = COLOR_SLOTS.filter((c) => !pinned.has(c))
  let next = 0
  return lines.map((l) => {
    const name = l.station.color ?? free[next++] ?? null
    const i = COLOR_SLOTS.indexOf(name)
    return i === -1 ? 'var(--bs-secondary-color)' : `var(--s${i + 1})`
  })
}

/** The sensor a chart line plots: the first one listed for the station. */
export const primarySensor = (s) => s.sensors[0]

/**
 * Decide where each station's readings come from.
 * CDEC needs a base URL (the local dev proxy); without one, a station with a USGS number reads USGS,
 * and anything else is unavail with a reason.
 */
export function planSources(stations, cdecBase, serviceBase = '') {
  return stations.map((s) => {
    const sensor = primarySensor(s)
    if (s.source === 'usgs') return { id: s.id, via: 'usgs', site: s.usgs, param: sensor.param, kind: sensor.kind }
    // CDEC readings: the data service first, then the localhost forwarder.
    if (serviceBase) return { id: s.id, via: 'service', num: sensor.num, dur: sensor.dur, kind: sensor.kind }
    if (cdecBase) return { id: s.id, via: 'cdec', num: sensor.num, dur: sensor.dur, kind: sensor.kind }
    if (s.usgs && sensor.kind === 'flow') return { id: s.id, via: 'usgs', site: s.usgs, param: '00060', kind: 'flow' }
    return { id: s.id, via: null, kind: sensor.kind, reason: 'CDEC data is not available here (no data service configured)' }
  })
}

/** Time window for a date range (inclusive Pacific dates), never past `now`. */
export function rangeWindow(start, end, now = Date.now()) {
  const from = startOfDay(start)
  const to = Math.min(startOfDay(addDays(end, 1)), now)
  return { from, to }
}

function cdecUrlFor(base, plans, start, end) {
  const q = new URLSearchParams({
    Stations: [...new Set(plans.map((p) => p.id))].join(','),
    SensorNums: [...new Set(plans.map((p) => p.num))].join(','),
    dur_code: plans[0].dur,
    Start: start,
    // CDEC's End date stops at midnight, so ask for one more day and trim.
    End: addDays(end, 1),
  })
  return `${base}?${q}`
}

async function getJson(url, signal, who) {
  let res
  try {
    res = await fetch(url, { signal })
  } catch (e) {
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

/**
 * Load one waterway's readings for a date range.
 * Returns { from, to, series: [{ id, via, kind, dur, points: [{t, v}], error? }] } in the order of `stations`.
 * One source failing marks its stations unavail; the others still load.
 */
export async function loadWaterway(stations, start, end, { cdecBase, serviceBase = '', signal, now } = {}) {
  const { from, to } = rangeWindow(start, end, now)
  const plans = planSources(stations, cdecBase, serviceBase)
  const results = new Map(plans.map((p) => [p.id, { points: [], error: p.reason ?? null }]))
  const jobs = []

  for (const p of plans.filter((x) => x.via === 'service')) {
    jobs.push(
      fetchSeries(serviceBase, p, from, to, signal).then(
        (r) => results.set(p.id, { points: r.points, error: null }),
        (e) => {
          signal?.throwIfAborted()
          results.set(p.id, { points: [], error: e.message })
        },
      ),
    )
  }

  const cdecGroups = new Map()
  for (const p of plans.filter((x) => x.via === 'cdec')) {
    if (!cdecGroups.has(p.dur)) cdecGroups.set(p.dur, [])
    cdecGroups.get(p.dur).push(p)
  }
  for (const group of cdecGroups.values()) {
    jobs.push(
      getJson(cdecUrlFor(cdecBase, group, start, end), signal, 'CDEC').then(
        (rows) => {
          const parsed = parseCdec(rows)
          for (const p of group) {
            const pts = (parsed[p.id] ?? []).filter((r) => r.sensor === p.num)
            results.set(p.id, { points: pts.map(({ t, v }) => ({ t, v })), error: null })
          }
        },
        (e) => {
          signal?.throwIfAborted()
          for (const p of group) results.set(p.id, { points: [], error: e.message })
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
            const pts = (parsed[p.site] ?? []).filter((r) => r.kind === p.kind)
            results.set(p.id, { points: pts.map(({ t, v }) => ({ t, v })), error: null })
          }
        },
        (e) => {
          signal?.throwIfAborted()
          for (const p of usgs) results.set(p.id, { points: [], error: e.message })
        },
      ),
    )
  }

  await Promise.all(jobs)
  return {
    from,
    to,
    series: plans.map((p) => {
      const r = results.get(p.id)
      const points = r.points.filter((x) => x.t >= from && x.t <= to)
      return { id: p.id, via: p.via, kind: p.kind, dur: p.dur ?? null, points, error: r.error }
    }),
  }
}

/** Latest, low, high and average of the readings that have values; null when none do. */
export function summarize(points) {
  const good = points.filter((p) => p.v !== null)
  if (!good.length) return null
  const vs = good.map((p) => p.v)
  return {
    latest: good.at(-1),
    min: Math.min(...vs),
    max: Math.max(...vs),
    avg: vs.reduce((a, b) => a + b, 0) / vs.length,
    missing: points.length - good.length,
  }
}
