// Station list helpers: grouping by river and by county, and the CDEC requests a fetch job needs.
import data from '../data/stations.json' with { type: 'json' }

export const STATIONS = data.stations

export const ROLES = ['reservoir', 'river', 'weir', 'bypass', 'gates', 'diversion', 'fish gate']

/** Northernmost latitude of a group, used to order groups north to south. */
const northMost = (list) => Math.max(...list.map((s) => s.lat))

/**
 * The chart (waterway) a station belongs to: its river, or "Upper …"/"Lower …" when the river is split
 * into reaches (the Sacramento). The station's `river` field always stays the real river.
 */
export const waterwayOf = (s) => (s.reach ? `${s.reach} ${s.river}` : s.river)

function groupBy(stations, keyOf) {
  const map = new Map()
  for (const s of stations) {
    const k = keyOf(s)
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(s)
  }
  return map
}

/**
 * Waterways (rivers, or river reaches) ordered north to south (by their northernmost station), each with its
 * stations in downstream order. Returns [{ river, counties, stations }], where `river` is the waterway name.
 */
export function byRiver(stations = STATIONS) {
  return [...groupBy(stations, waterwayOf)]
    .map(([river, list]) => {
      const sorted = [...list].sort((a, b) => a.order - b.order)
      return { river, counties: [...new Set(sorted.map((s) => s.county))], stations: sorted }
    })
    .sort((a, b) => northMost(b.stations) - northMost(a.stations))
}

/**
 * Counties a waterway runs through, north to south (by each county's northernmost station on that waterway).
 * Used when the filter goes waterway first, then county.
 */
export function countiesOf(waterway, stations = STATIONS) {
  const list = stations.filter((s) => waterwayOf(s) === waterway)
  const latest = new Map()
  for (const s of list) latest.set(s.county, Math.max(latest.get(s.county) ?? -Infinity, s.lat))
  return [...latest].sort((a, b) => b[1] - a[1]).map(([county]) => county)
}

/**
 * Counties ordered north to south, each with its stations grouped by river.
 * Returns [{ county, rivers: [{ river, stations }] }].
 */
export function byCounty(stations = STATIONS) {
  return [...groupBy(stations, (s) => s.county)]
    .sort((a, b) => northMost(b[1]) - northMost(a[1]))
    .map(([county, list]) => ({
      county,
      rivers: byRiver(list).map(({ river, stations: s }) => ({ river, stations: s })),
    }))
}

/**
 * CDEC requests needed to fetch every listed sensor, one per duration code.
 * Returns [{ dur, stations: [...ids], sensors: [...nums] }], sorted for stable output.
 */
export function cdecRequests(stations = STATIONS) {
  const byDur = new Map()
  for (const s of stations) {
    if (s.source !== 'cdec') continue
    for (const { num, dur } of s.sensors) {
      if (!byDur.has(dur)) byDur.set(dur, { ids: new Set(), nums: new Set() })
      byDur.get(dur).ids.add(s.id)
      byDur.get(dur).nums.add(num)
    }
  }
  return [...byDur]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dur, { ids, nums }]) => ({
      dur,
      stations: [...ids].sort(),
      sensors: [...nums].sort((a, b) => a - b),
    }))
}

/** USGS site numbers and parameter codes for stations whose readings come from USGS. */
export function usgsRequest(stations = STATIONS) {
  const sites = new Set()
  const params = new Set()
  for (const s of stations) {
    if (s.source !== 'usgs') continue
    sites.add(s.usgs)
    for (const x of s.sensors) params.add(x.param)
  }
  return { sites: [...sites].sort(), params: [...params].sort() }
}

/** Build a CDEC JSONDataServlet URL. Dates are yyyy-mm-dd. */
export function cdecUrl({ stations, sensors, dur }, start, end) {
  const q = new URLSearchParams({
    Stations: stations.join(','),
    SensorNums: sensors.join(','),
    dur_code: dur,
    Start: start,
    End: end,
  })
  return `https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet?${q}`
}
