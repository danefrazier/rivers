import { afterEach, describe, expect, it, vi } from 'vitest'
import { STATIONS } from './stations.js'
import { assignColors, COLOR_SLOTS, loadWaterway, MAX_LINES, planSources, rangeWindow, summarize, waterwayLines } from './waterway.js'

const byId = (id) => STATIONS.find((s) => s.id === id)

describe('waterwayLines', () => {
  it('draws the Upper Feather from Oroville to Gridley, then on to the Lower Feather', () => {
    expect(waterwayLines('Upper Feather River').map((l) => `${l.part}:${l.station.id}`)).toEqual(['main:ORO', 'main:TFB', 'main:GRL', 'joins:FLO'])
  })
  it('draws the Lower Feather with the Yuba and Bear where they join, then Verona', () => {
    const lines = waterwayLines('Lower Feather River')
    expect(lines.map((l) => `${l.part}:${l.station.id}`)).toEqual([
      'inflow:GRL',
      'main:FLO',
      'main:YWP',
      'inflow:MRY',
      'main:FSB',
      'inflow:BRW',
      'main:NIC',
      'joins:VON',
    ])
  })
  it('names where a river joins the next', () => {
    expect(waterwayLines('Yuba River').at(-1)).toMatchObject({ part: 'joins', label: expect.stringContaining('Feather') })
  })
  it('follows Butte Creek through Butte Slough (two exits) and the Sutter Bypass', () => {
    const show = (r) => waterwayLines(r).map((l) => `${l.part}:${l.station.id}`)
    expect(show('Butte Creek')).toEqual(['main:BCK', 'main:BCD', 'main:BDH', 'main:BNB', 'main:BTG', 'joins:BSL'])
    expect(show('Butte Slough')).toEqual(['inflow:BTG', 'inflow:MLW', 'inflow:CLW', 'main:BSL', 'main:BSO', 'joins:SBS', 'joins:MPS'])
    expect(show('Sutter Bypass')).toEqual(['inflow:BSL', 'main:MPS', 'main:SB3', 'inflow:TIS', 'main:SB2', 'main:SB1', 'main:WSL', 'joins:VON'])
    expect(waterwayLines('Butte Slough').find((l) => l.station.id === 'SBS').label).toMatch(/outfall gates/)
  })
  it('follows the Colusa Basin Drain to Knights Landing', () => {
    expect(waterwayLines('Colusa Basin Drain').map((l) => `${l.part}:${l.station.id}`)).toEqual([
      'main:CDR',
      'main:RIG',
      'main:KLG',
      'main:RCS',
      'joins:KNL',
      'joins:YBY',
    ])
    expect(waterwayLines('Upper Sacramento River').some((l) => l.station.id === 'KNL')).toBe(false)
  })
  it('weirs are link-only and say their crest', () => {
    for (const id of ['MLW', 'CLW', 'TIS']) {
      const s = STATIONS.find((x) => x.id === id)
      expect(s).toMatchObject({ role: 'weir', river: 'Sacramento River', linkOnly: true })
      expect(s.note).toMatch(/crest/)
    }
    expect(waterwayLines('Upper Sacramento River')).toHaveLength(9)
    expect(waterwayLines('Lower Sacramento River')).toHaveLength(7)
  })
  it('draws the Yolo Bypass from the Fremont Weir to Lisbon, with what feeds it', () => {
    expect(waterwayLines('Yolo Bypass').map((l) => `${l.part}:${l.station.id}`)).toEqual([
      'inflow:FRE',
      'main:FWB',
      'inflow:RCS',
      'inflow:CCY',
      'main:YBY',
      'inflow:SSW',
      'inflow:PTF',
      'main:LIS',
      'main:TOE',
    ])
    expect(waterwayLines('Cache Creek').at(-1)).toMatchObject({ part: 'joins', station: { id: 'YBY' } })
    expect(waterwayLines('Putah Creek').at(-1)).toMatchObject({ part: 'joins', station: { id: 'LIS' } })
    expect(STATIONS.find((s) => s.id === 'FRE')).toMatchObject({ role: 'weir', linkOnly: true })
  })
  it('works for a river with no join information', () => {
    expect(waterwayLines('Cow Creek').map((l) => l.part)).toEqual(['main'])
  })
  it('no chart has more lines than palette colors, and no two lines share a color', () => {
    for (const r of new Set(STATIONS.map((s) => s.river))) {
      const lines = waterwayLines(r)
      expect(lines.length, r).toBeLessThanOrEqual(MAX_LINES)
      const colors = assignColors(lines)
      expect(new Set(colors).size, r).toBe(colors.length)
    }
  })
  it('every inflow and join refers to a real station', () => {
    const rivers = [...new Set(STATIONS.map((s) => s.river))]
    for (const r of rivers) for (const l of waterwayLines(r)) expect(l.station, r).toBeTruthy()
  })
})

describe('planSources', () => {
  const stations = ['ORO', 'KWK', 'PUT'].map(byId)
  it('uses CDEC when a CDEC base is set, USGS for USGS-sourced stations', () => {
    expect(planSources(stations, '/cdec').map((p) => p.via)).toEqual(['cdec', 'cdec', 'usgs'])
  })
  it('without CDEC, falls back to USGS where a station has a USGS number, else unavail with a reason', () => {
    const plans = planSources(stations, '')
    expect(plans.map((p) => p.via)).toEqual([null, 'usgs', 'usgs'])
    expect(plans[0].reason).toMatch(/no data service/)
    expect(plans[1].site).toBe('11370500')
  })
})

describe('planSources with the data service', () => {
  it('reads CDEC stations from the data service ahead of the localhost forwarder', () => {
    const plans = planSources(['ORO', 'PUT'].map(byId), '/cdec', 'https://data.example')
    expect(plans.map((p) => p.via)).toEqual(['service', 'usgs'])
    expect(plans[0]).toMatchObject({ num: 85, dur: 'H' })
  })
  it('loads service files, keeping only readings in the range', async () => {
    const urls = []
    vi.stubGlobal('fetch', async (url) => {
      urls.push(url)
      return Response.json({ generated: 1, points: [[Date.parse('2026-12-01T12:00:00Z'), 1], [Date.parse('2026-12-09T12:00:00Z'), 1294]] })
    })
    const out = await loadWaterway([byId('ORO')], '2026-12-09', '2026-12-09', { serviceBase: 'https://data.example', now: Date.parse('2026-12-10T08:00:00Z') })
    expect(urls).toEqual(['https://data.example/cdec/ORO-85-H.json'])
    expect(out.series[0]).toMatchObject({ via: 'service', error: null, points: [{ v: 1294 }] })
    vi.unstubAllGlobals()
  })
  it('treats a missing service file as no data yet, not an error', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 403 }))
    const out = await loadWaterway([byId('ORO')], '2026-12-09', '2026-12-09', { serviceBase: 'https://data.example', now: Date.parse('2026-12-10T08:00:00Z') })
    expect(out.series[0]).toMatchObject({ error: null, points: [] })
    vi.unstubAllGlobals()
  })
})

describe('rangeWindow', () => {
  it('runs from Pacific midnight of the start to midnight after the end, capped at now', () => {
    const { from, to } = rangeWindow('2026-12-08', '2026-12-08', Date.parse('2026-12-20T00:00:00Z'))
    expect(from).toBe(Date.parse('2026-12-08T08:00:00Z'))
    expect(to).toBe(Date.parse('2026-12-09T08:00:00Z'))
    const now = Date.parse('2026-12-09T20:00:00Z')
    expect(rangeWindow('2026-12-09', '2026-12-09', now).to).toBe(now)
  })
})

describe('summarize', () => {
  it('ignores unavail readings', () => {
    const s = summarize([
      { t: 1, v: 10 },
      { t: 2, v: null },
      { t: 3, v: 30 },
    ])
    expect(s).toMatchObject({ min: 10, max: 30, avg: 20, missing: 1, latest: { t: 3, v: 30 } })
  })
  it('returns null when everything is unavail', () => {
    expect(summarize([{ t: 1, v: null }])).toBeNull()
    expect(summarize([])).toBeNull()
  })
})

describe('loadWaterway', () => {
  afterEach(() => vi.unstubAllGlobals())
  const now = Date.parse('2026-12-10T08:00:00Z')

  it('loads CDEC and USGS, keeps the right sensor, and drops placeholders', async () => {
    const calls = []
    vi.stubGlobal('fetch', async (url) => {
      calls.push(url)
      if (url.startsWith('/cdec')) {
        return Response.json([
          { stationId: 'ORO', SENSOR_NUM: 85, date: '2026-12-9 1:00', value: 1294 },
          { stationId: 'ORO', SENSOR_NUM: 85, date: '2026-12-9 2:00', value: -9999 },
          { stationId: 'GRL', SENSOR_NUM: 20, date: '2026-12-9 1:00', value: 1215 },
        ])
      }
      return Response.json({
        features: [{ properties: { monitoring_location_id: 'USGS-11454000', parameter_code: '00060', time: '2026-12-09T09:00:00+00:00', value: '100' } }],
        links: [],
      })
    })
    const out = await loadWaterway(['ORO', 'GRL', 'PUT'].map(byId), '2026-12-09', '2026-12-09', { cdecBase: '/cdec', now })
    expect(calls).toHaveLength(2)
    expect(calls[0]).toContain('dur_code=H')
    expect(calls[0]).toContain('End=2026-12-10')
    const [oro, grl, put] = out.series
    expect(oro.points.map((p) => p.v)).toEqual([1294, null])
    expect(grl.points[0].v).toBe(1215)
    expect(put).toMatchObject({ via: 'usgs', points: [{ v: 100 }] })
  })

  it('marks only the failed source unavail', async () => {
    vi.stubGlobal('fetch', async (url) => (url.startsWith('/cdec') ? new Response('busy', { status: 503 }) : Response.json({ features: [], links: [] })))
    const out = await loadWaterway(['ORO', 'PUT'].map(byId), '2026-12-09', '2026-12-09', { cdecBase: '/cdec', now })
    expect(out.series[0].error).toMatch(/CDEC answered HTTP 503/)
    expect(out.series[1]).toMatchObject({ error: null, points: [] })
  })
})

describe('chart helpers', async () => {
  const { axisTicks, niceTicks, pieces } = await import('../components/FlowChart.jsx')
  it('makes round axis ticks from zero', () => {
    expect(niceTicks(10000)).toEqual([0, 2500, 5000, 7500, 10000])
    expect(niceTicks(9128)).toEqual([0, 2500, 5000, 7500, 10000])
    expect(niceTicks(1378)).toEqual([0, 500, 1000, 1500])
    expect(niceTicks(0)).toEqual([0, 25, 50, 75, 100])
  })
  it('extends the axis below zero for reversing flow, and is unchanged otherwise', () => {
    expect(axisTicks(9128, 0)).toEqual(niceTicks(9128))
    expect(axisTicks(9128)).toEqual(niceTicks(9128))
    expect(axisTicks(10000, -2000)).toEqual([-2500, 0, 2500, 5000, 7500, 10000])
    expect(axisTicks(0, -400)).toEqual([-400, -300, -200, -100, 0, 100])
    const t = axisTicks(3000, -29000)
    expect(t[0]).toBeLessThanOrEqual(-29000)
    expect(t.at(-1)).toBeGreaterThanOrEqual(3000)
    expect(t).toContain(0)
  })
  it('splits a series into lines and unavail floor runs, breaking at long gaps', () => {
    const h = 3600000
    const runs = pieces(
      [
        { t: 0, v: 1 },
        { t: h, v: 2 },
        { t: 2 * h, v: null },
        { t: 3 * h, v: 3 },
        { t: 10 * h, v: 4 },
      ],
      'H',
    )
    expect(runs.map((r) => (r.type === 'line' ? `line:${r.pts.length}` : `floor:${r.from / h}-${r.to / h}`))).toEqual([
      'line:2',
      'floor:1-3',
      'line:1',
      'floor:3-10',
      'line:1',
    ])
  })
  it('marks an empty start, an empty end and a series with no readings as unavail', () => {
    const h = 3600000
    const show = (runs) => runs.map((r) => (r.type === 'line' ? `line:${r.pts.length}` : `floor:${r.from / h}-${r.to / h}`))
    expect(show(pieces([{ t: 10 * h, v: 1 }, { t: 11 * h, v: 2 }], 'H', 0, 20 * h))).toEqual(['floor:0-10', 'line:2', 'floor:11-20'])
    expect(show(pieces([], 'H', 0, 20 * h))).toEqual(['floor:0-20'])
    // A daily value covers its day, so the day after it is not a gap.
    expect(show(pieces([{ t: 0, v: 5 }], 'D', 0, 24 * h))).toEqual(['line:1'])
    expect(show(pieces([{ t: 0, v: 5 }, { t: 24 * h, v: null }], 'D', 0, 30 * h))).toEqual(['line:1', 'floor:24-30'])
  })
})

describe('assignColors', () => {
  it('keeps Colusa orange and gives everyone else the free slots in order', () => {
    const lines = waterwayLines('Upper Sacramento River')
    const colors = assignColors(lines)
    const byStation = Object.fromEntries(lines.map((l, i) => [l.station.id, colors[i]]))
    expect(byStation.COL).toBe(`var(--s${COLOR_SLOTS.indexOf('orange') + 1})`)
    expect(byStation.SHA).toBe('var(--s1)')
    expect(byStation.KES).toBe('var(--s3)') // orange is taken by Colusa, so Keswick gets the next free slot
    expect(lines).toHaveLength(9)
  })
})

describe('endLabels', async () => {
  const { endLabels } = await import('../components/FlowChart.jsx')
  const y = (v) => 300 - v / 10
  it('labels each line at its last reading and keeps labels at least 12px apart, above the floor', () => {
    const lines = [
      { id: 'A', color: 'c', points: [{ t: 1, v: 1000 }, { t: 2, v: null }] },
      { id: 'B', color: 'c', points: [{ t: 2, v: 1010 }] },
      { id: 'C', color: 'c', points: [{ t: 2, v: 20 }] },
      { id: 'D', color: 'c', points: [{ t: 2, v: 10 }] },
      { id: 'E', color: 'c', points: [] },
    ]
    const labs = endLabels(lines, y, 300)
    expect(labs.map((l) => l.id)).toEqual(['B', 'A', 'C', 'D'])
    expect(labs.find((l) => l.id === 'A').t).toBe(1)
    for (let i = 1; i < labs.length; i++) expect(labs[i].y - labs[i - 1].y).toBeGreaterThanOrEqual(12)
    expect(labs.at(-1).y).toBeLessThanOrEqual(300)
  })
})
