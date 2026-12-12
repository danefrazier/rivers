import { describe, expect, it } from 'vitest'
import { byCounty, byRiver, cdecRequests, cdecUrl, countiesOf, ROLES, STATIONS, usgsRequest } from './stations.js'
import { COLOR_SLOTS } from './waterway.js'

const KINDS = ['flow', 'stage', 'outflow', 'inflow', 'release', 'scheduled', 'spill']
const northMost = (list) => Math.max(...list.map((s) => s.lat))
const isNonIncreasing = (xs) => xs.every((x, i) => i === 0 || x <= xs[i - 1])

describe('stations.json', () => {
  it('USGS-only stations have a USGS site, a U-prefixed ID and no CDEC sensors', () => {
    for (const s of STATIONS.filter((x) => x.usgsOnly)) {
      expect(s.source).toBe('usgs')
      expect(s.usgs).toMatch(/^\d{8}$/)
      expect(s.id).toMatch(/^U/)
    }
  })
  it('has unique IDs', () => {
    const ids = STATIONS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it.each(STATIONS.map((s) => [s.id, s]))('%s has every required field', (_id, s) => {
    expect(s.id).toMatch(/^[A-Z0-9]{3}$/)
    expect(['cdec', 'usgs']).toContain(s.source)
    for (const k of ['name', 'river', 'basin', 'county', 'operator']) expect(s[k], k).toBeTruthy()
    expect(s.county).toBe(s.county.toUpperCase())
    expect(s.lat).toBeGreaterThan(32)
    expect(s.lat).toBeLessThan(42.1)
    expect(s.lng).toBeGreaterThan(-124.5)
    expect(s.lng).toBeLessThan(-114)
    expect(ROLES).toContain(s.role)
    expect(Number.isInteger(s.order)).toBe(true)
    // A level-only station has no flow sensors but must have a level source.
    if (s.sensors.length === 0) expect(s.stage, 'level-only station needs stage').toBeTruthy()
    for (const x of s.sensors) {
      expect(KINDS).toContain(x.kind)
      if (s.source === 'cdec') {
        expect(Number.isInteger(x.num)).toBe(true)
        expect(['H', 'E', 'D']).toContain(x.dur)
      } else {
        expect(x.param).toMatch(/^\d{5}$/)
      }
    }
    if (s.source === 'usgs') expect(s.usgs).toBeTruthy()
    if (s.usgs) expect(s.usgs).toMatch(/^\d{8,15}$/)
    if (s.color) expect(COLOR_SLOTS).toContain(s.color)
  })
  it('has no two stations at the same place on the same river', () => {
    const keys = STATIONS.map((s) => `${s.river}#${s.order}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('keeps the five starting rivers and the San Joaquin side', () => {
    const rivers = new Set(STATIONS.map((s) => s.river))
    for (const r of ['Sacramento River', 'Feather River', 'Yuba River', 'Bear River', 'American River', 'Stanislaus River', 'Tuolumne River', 'Merced River', 'San Joaquin River'])
      expect(rivers.has(r), r).toBe(true)
  })
})

describe('byRiver', () => {
  const rivers = byRiver()
  it('orders rivers north to south', () => {
    expect(isNonIncreasing(rivers.map((r) => northMost(r.stations)))).toBe(true)
    expect(rivers[0].river).toBe('Klamath River')
  })
  it('orders stations downstream and lists counties', () => {
    const upper = rivers.find((r) => r.river === 'Upper Sacramento River')
    expect(upper.stations.map((s) => s.id)).toEqual(['SHA', 'KES', 'KWK', 'BND', 'HMC', 'ORD', 'BTC', 'MLW', 'CLW', 'COL'])
    expect(upper.counties).toEqual(['SHASTA', 'TEHAMA', 'GLENN', 'COLUSA'])
    const lower = rivers.find((r) => r.river === 'Lower Sacramento River')
    expect(lower.stations.map((s) => s.id)).toEqual(['SBS', 'TIS', 'WLK', 'KNL', 'FRE', 'VON', 'SSW', 'IST', 'FPT'])
    // The real river stays "Sacramento River" for every station on either reach.
    for (const s of [...upper.stations, ...lower.stations]) expect(s.river).toBe('Sacramento River')
    expect(rivers.find((r) => r.river === 'Yuba River').counties).toEqual(['NEVADA', 'YUBA'])
    expect(rivers.find((r) => r.river === 'Stanislaus River').stations.map((s) => s.id)).toEqual(['NML', 'TUL', 'OBB', 'RIP'])
  })
})

describe('byCounty', () => {
  const counties = byCounty()
  it('orders counties north to south', () => {
    expect(isNonIncreasing(counties.map((c) => northMost(c.rivers.flatMap((r) => r.stations))))).toBe(true)
    expect(counties[0].county).toBe('SISKIYOU')
  })
  it('groups each county by river', () => {
    const yuba = counties.find((c) => c.county === 'YUBA')
    expect(yuba.rivers.map((r) => r.river)).toEqual(['Yuba River', 'Bear River'])
    expect(yuba.rivers[0].stations.map((s) => s.id)).toEqual(['YRE', 'MRY'])
  })
  it('keeps every station exactly once', () => {
    const ids = counties.flatMap((c) => c.rivers.flatMap((r) => r.stations.map((s) => s.id)))
    expect(ids.sort()).toEqual(STATIONS.map((s) => s.id).sort())
  })
})

describe('countiesOf', () => {
  it('lists the counties a waterway runs through, north to south', () => {
    expect(countiesOf('Upper Feather River')).toEqual(['BUTTE'])
    expect(countiesOf('Lower Feather River')).toEqual(['SUTTER'])
    expect(countiesOf('Upper Sacramento River')).toEqual(['SHASTA', 'TEHAMA', 'GLENN', 'COLUSA'])
  })
  it('matches the counties byRiver reports, for every waterway', () => {
    for (const r of byRiver()) expect(new Set(countiesOf(r.river))).toEqual(new Set(r.counties))
  })
  it('is empty for an unknown waterway', () => {
    expect(countiesOf('No Such River')).toEqual([])
  })
})

describe('requests', () => {
  it('makes one CDEC request per duration code, CDEC stations only', () => {
    const reqs = cdecRequests()
    expect(reqs.map((r) => r.dur)).toEqual(['D', 'E', 'H'])
    const all = reqs.flatMap((r) => r.stations)
    expect(all).toContain('ORO')
    expect(all).not.toContain('PUT')
    expect(reqs.find((r) => r.dur === 'H').sensors).toEqual([20, 23, 76, 85, 327])
  })
  it('lists USGS sites for USGS-sourced stations', () => {
    const { sites, params } = usgsRequest()
    expect(params).toEqual(['00060'])
    expect(sites).toEqual(expect.arrayContaining(['11452500', '11454000', '11251000', '11143250']))
    expect(new Set(sites).size).toBe(sites.length)
  })
  it('builds a JSONDataServlet URL', () => {
    const url = cdecUrl({ stations: ['ORO', 'GRL'], sensors: [20, 85], dur: 'H' }, '2026-12-08', '2026-12-09')
    expect(url).toBe(
      'https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet?Stations=ORO%2CGRL&SensorNums=20%2C85&dur_code=H&Start=2026-12-08&End=2026-12-09',
    )
  })
})
