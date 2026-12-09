import { describe, expect, it } from 'vitest'
import { byCounty, byRiver, cdecRequests, cdecUrl, ROLES, STATIONS } from './stations.js'

const KINDS = ['flow', 'stage', 'outflow', 'inflow', 'release', 'scheduled']

describe('stations.json', () => {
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
    expect(s.sensors.length).toBeGreaterThan(0)
    for (const x of s.sensors) {
      expect(Number.isInteger(x.num)).toBe(true)
      expect(['H', 'E', 'D']).toContain(x.dur)
      expect(KINDS).toContain(x.kind)
    }
    if (s.usgs) expect(s.usgs).toMatch(/^\d{8,15}$/)
  })
  it('has no two stations at the same place on the same river', () => {
    const keys = STATIONS.map((s) => `${s.river}#${s.order}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('byRiver', () => {
  const rivers = byRiver()
  it('orders rivers north to south', () => {
    expect(rivers.map((r) => r.river)).toEqual([
      'Sacramento River',
      'Feather River',
      'Yuba River',
      'Bear River',
      'American River',
    ])
  })
  it('orders stations downstream and lists counties', () => {
    const sac = rivers.find((r) => r.river === 'Sacramento River')
    expect(sac.stations.map((s) => s.id)).toEqual(['SHA', 'KES', 'KWK'])
    expect(sac.counties).toEqual(['SHASTA'])
    expect(rivers.find((r) => r.river === 'Yuba River').counties).toEqual(['NEVADA', 'YUBA'])
  })
})

describe('byCounty', () => {
  const counties = byCounty()
  it('orders counties north to south', () => {
    expect(counties.map((c) => c.county)).toEqual(['SHASTA', 'BUTTE', 'NEVADA', 'YUBA', 'PLACER', 'SACRAMENTO'])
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

describe('cdecRequests and cdecUrl', () => {
  it('makes one request per duration code', () => {
    const reqs = cdecRequests()
    expect(reqs.map((r) => r.dur)).toEqual(['E', 'H'])
    const h = reqs.find((r) => r.dur === 'H')
    expect(h.stations).toContain('ORO')
    expect(h.sensors).toEqual([20, 23, 76, 85])
  })
  it('builds a JSONDataServlet URL', () => {
    const url = cdecUrl({ stations: ['ORO', 'GRL'], sensors: [20, 85], dur: 'H' }, '2026-12-08', '2026-12-09')
    expect(url).toBe(
      'https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet?Stations=ORO%2CGRL&SensorNums=20%2C85&dur_code=H&Start=2026-12-08&End=2026-12-09',
    )
  })
})
