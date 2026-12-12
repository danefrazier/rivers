import { afterEach, describe, expect, it, vi } from 'vitest'
import { belowFlood, loadStages, parseFlood, parseStageflow, planStage, reachedFlood } from './stage.js'
import { STATIONS } from './stations.js'

const byId = (id) => STATIONS.find((s) => s.id === id)

// Shapes copied from api.water.noaa.gov/nwps/v1 on 2026-12-09 (Colusa, CLUC1).
const stageflow = {
  observed: {
    primaryUnits: 'ft',
    data: [
      { validTime: '2026-12-09T22:30:00Z', primary: 40.32, secondary: 4.65 },
      { validTime: '2026-12-09T22:45:00Z', primary: 40.31, secondary: 4.64 },
      { validTime: '2026-12-09T22:15:00Z', primary: -999, secondary: -999 },
    ],
  },
  forecast: {
    primaryUnits: 'ft',
    issuedTime: '2026-12-09T21:00:00Z',
    data: [
      { validTime: '2026-12-09T22:00:00Z', primary: 40.34 },
      { validTime: '2026-12-10T00:00:00Z', primary: 40.3 },
    ],
  },
}
const gauge = { flood: { categories: { major: { stage: 73, flow: -9999 }, moderate: { stage: 72 }, minor: { stage: 70 }, action: { stage: 63 } } } }

describe('stations have level sources', () => {
  it('Colusa and Boyd’s Landing read NOAA; Oroville reads CDEC reservoir elevation', () => {
    expect(byId('COL').stage.nws).toBe('CLUC1')
    expect(byId('FSB').stage.nws).toBe('FBLC1')
    expect(byId('ORO').stage.cdec).toMatchObject({ num: 6, kind: 'elevation' })
  })
  it('the Feather has level gauges at Live Oak, Yuba City and Nicolaus that are not on the flow chart', () => {
    for (const id of ['FLO', 'YWP', 'NIC']) {
      expect(byId(id).river).toBe('Feather River')
      expect(byId(id).sensors).toEqual([])
      expect(byId(id).stage).toBeTruthy()
    }
    expect(byId('YWP').stage.nws).toBe('YWPC1')
    expect(byId('NIC').stage.nws).toBe('NCOC1')
    expect(byId('FLO').note).toMatch(/unreliable/)
  })
  it('every NOAA gauge ID looks like one', () => {
    for (const s of STATIONS) if (s.stage?.nws) expect(s.stage.nws, s.id).toMatch(/^[A-Z]{4}\d$/)
  })
})

describe('planStage', () => {
  it('prefers NOAA, then CDEC when available, else unavail with a reason', () => {
    expect(planStage(byId('COL'), '')).toMatchObject({ via: 'nws', lid: 'CLUC1' })
    expect(planStage(byId('ORO'), '/cdec')).toMatchObject({ via: 'cdec', num: 6, kind: 'elevation' })
    expect(planStage(byId('ORO'), '').reason).toMatch(/data service/)
    expect(planStage(byId('FWB'), '/cdec').reason).toMatch(/No level gauge/)
    expect(planStage(byId('ORO'), '/cdec', 'https://data.example')).toMatchObject({ via: 'service', num: 6, kind: 'elevation' })
    expect(planStage(byId('COL'), '/cdec', 'https://data.example').via).toBe('nws') // NOAA still preferred
  })
})

describe('parsing NOAA', () => {
  it('sorts readings, turns -999 into unavail, keeps the forecast and when it was issued', () => {
    const r = parseStageflow(stageflow)
    expect(r.observed.map((p) => p.v)).toEqual([null, 40.32, 40.31])
    expect(r.forecast).toHaveLength(2)
    expect(r.issued).toBe('2026-12-09T21:00:00Z')
  })
  it('refuses units other than feet', () => {
    expect(() => parseStageflow({ observed: { primaryUnits: 'm', secondaryUnits: 'kcfs', data: [] } })).toThrow(/not feet/)
  })
  it('uses the secondary value when it is the stage in feet (Freeport: primary is discharge in kcfs)', () => {
    const r = parseStageflow({
      observed: { primaryUnits: 'kcfs', secondaryUnits: 'ft', data: [{ validTime: '2026-12-09T23:15:00Z', primary: 3.74, secondary: 101.8 }] },
      forecast: { primaryUnits: 'kcfs', secondaryUnits: 'ft', data: [{ validTime: '2026-12-14T12:00:00Z', primary: 9.43, secondary: 102.9 }] },
    })
    expect(r.observed[0].v).toBe(101.8)
    expect(r.forecast[0].v).toBe(102.9)
  })
  it('reads flood stages and leaves out unset ones', () => {
    expect(parseFlood(gauge)).toEqual({ action: 63, minor: 70, moderate: 72, major: 73 })
    expect(parseFlood({ flood: { categories: { action: { stage: -9999 }, minor: { stage: 12 } } } })).toEqual({ minor: 12 })
    expect(parseFlood({})).toEqual({})
  })
  it('says how far below the lowest flood stage the river is', () => {
    expect(belowFlood(40.31, { action: 63, minor: 70 })).toEqual({ level: 'action', stage: 63, below: 63 - 40.31 })
    expect(belowFlood(40, {})).toBeNull()
    // The highest flood stage reached; null under all of them or with no reading.
    expect(reachedFlood(40, { action: 63, minor: 70 })).toBeNull()
    expect(reachedFlood(65, { action: 63, minor: 70 })).toEqual({ level: 'action', stage: 63, above: 2 })
    expect(reachedFlood(72, { action: 63, minor: 70, moderate: 75 })).toEqual({ level: 'minor', stage: 70, above: 2 })
    expect(reachedFlood(70, { minor: 70 })).toMatchObject({ level: 'minor', above: 0 })
    expect(reachedFlood(80, {})).toBeNull()
    expect(reachedFlood(null, { minor: 70 })).toBeNull()
    expect(belowFlood(40, {})).toBeNull()
    expect(belowFlood(null, { action: 63 })).toBeNull()
  })
})

describe('loadStages', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('loads NOAA stage, flood stages and the forecast after the last reading when the range reaches now', async () => {
    vi.stubGlobal('fetch', async (url) => Response.json(url.endsWith('/stageflow') ? stageflow : gauge))
    const now = Date.parse('2026-12-09T23:00:00Z')
    const [col] = await loadStages([byId('COL')], '2026-12-09', '2026-12-09', { now })
    expect(col.via).toBe('nws')
    expect(col.points.map((p) => p.v)).toEqual([null, 40.32, 40.31])
    expect(col.forecast.map((p) => p.v)).toEqual([40.3])
    expect(col.flood.action).toBe(63)
  })

  it('drops the forecast for a range in the past, and reads CDEC elevation for reservoirs', async () => {
    vi.stubGlobal('fetch', async (url) =>
      url.startsWith('/cdec')
        ? Response.json([{ stationId: 'ORO', SENSOR_NUM: 6, date: '2026-12-1 1:00', value: 737.34 }])
        : Response.json(url.endsWith('/stageflow') ? stageflow : gauge),
    )
    const now = Date.parse('2026-12-09T23:00:00Z')
    const [col, oro] = await loadStages([byId('COL'), byId('ORO')], '2026-12-01', '2026-12-02', { cdecBase: '/cdec', now })
    expect(col.forecast).toEqual([])
    expect(col.points).toEqual([])
    expect(oro).toMatchObject({ via: 'cdec', kind: 'elevation', points: [{ v: 737.34 }] })
  })

  it('reads Putah Creek level from USGS gage height, and Camanche from CDEC daily elevation', async () => {
    expect(planStage(byId('PUT'), '')).toMatchObject({ via: 'usgs', site: '11454000', param: '00065' })
    expect(planStage(byId('CMN'), '/cdec')).toMatchObject({ via: 'cdec', num: 6, dur: 'D', kind: 'elevation' })
    vi.stubGlobal('fetch', async (url) =>
      url.includes('api.waterdata.usgs.gov')
        ? Response.json({
            features: [{ properties: { monitoring_location_id: 'USGS-11454000', parameter_code: '00065', time: '2026-12-09T18:00:00+00:00', value: '6.04' } }],
            links: [],
          })
        : Response.json([{ stationId: 'CMN', SENSOR_NUM: 6, date: '2026-12-8 00:00', value: 220.72 }]),
    )
    const now = Date.parse('2026-12-09T23:00:00Z')
    const [put, cmn] = await loadStages([byId('PUT'), byId('CMN')], '2026-12-08', '2026-12-09', { cdecBase: '/cdec', now })
    expect(put).toMatchObject({ via: 'usgs', points: [{ v: 6.04 }] })
    expect(cmn).toMatchObject({ via: 'cdec', dur: 'D', points: [{ v: 220.72 }] })
  })
  it('marks a NOAA failure on that station only', async () => {
    vi.stubGlobal('fetch', async (url) => (url.includes('CLUC1') ? new Response('', { status: 502 }) : Response.json(url.endsWith('/stageflow') ? stageflow : gauge)))
    const now = Date.parse('2026-12-09T23:00:00Z')
    const [col, von] = await loadStages([byId('COL'), byId('VON')], '2026-12-09', '2026-12-09', { now })
    expect(col.error).toMatch(/NOAA answered HTTP 502/)
    expect(von.error).toBeNull()
  })
})

describe('panel scale', async () => {
  const { panelDomain, rangeTicks } = await import('../components/StagePanels.jsx')
  it('makes round ticks around the readings', () => {
    expect(rangeTicks(40.2, 40.4)).toEqual([40.2, 40.3, 40.4])
    expect(rangeTicks(0, 10)).toEqual([0, 5, 10])
    expect(rangeTicks(5, 5)[0]).toBeLessThan(5)
  })
  it('shows a flood stage only when the river is near it', () => {
    expect(panelDomain([40.3, 40.4], { action: 63 }).shown).toEqual([])
    const d = panelDomain([58, 62], { action: 63, minor: 70 })
    expect(d.shown.map((s) => s.k)).toEqual(['action'])
    expect(d.hi).toBeGreaterThanOrEqual(63)
  })
  it('always shows a weir crest when asked, however far away', () => {
    expect(panelDomain([42.9, 43], { action: 44.1, minor: 51.6 }, ['action']).shown.map((s) => s.k)).toEqual(['action'])
  })
})
