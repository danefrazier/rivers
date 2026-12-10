import { describe, expect, it } from 'vitest'
import { cdecDateToEpoch, formatValue, latestValue, parseCdec } from './readings.js'
import { parseContinuous } from './usgs.js'

// Shapes copied from live responses on 2026-12-09.
const cdecRows = [
  { stationId: 'FPT', durCode: 'H', SENSOR_NUM: 20, sensorType: 'FLOW', date: '2026-12-9 1:00', obsDate: '2026-12-9 1:00', value: 13600, dataFlag: ' ', units: 'CFS' },
  { stationId: 'FPT', durCode: 'H', SENSOR_NUM: 20, sensorType: 'FLOW', date: '2026-12-9 0:00', obsDate: '2026-12-9 0:00', value: 13505, dataFlag: ' ', units: 'CFS' },
  { stationId: 'MLW', durCode: 'H', SENSOR_NUM: 20, sensorType: 'FLOW', date: '2026-12-9 0:00', obsDate: '2026-12-9 0:00', value: -9999, dataFlag: ' ', units: 'CFS' },
  { stationId: 'MLW', durCode: 'H', SENSOR_NUM: 1, sensorType: 'RIV STG', date: '2026-12-9 0:00', obsDate: '2026-12-9 0:00', value: -9998, dataFlag: ' ', units: 'FEET' },
]

// Shape copied from api.waterdata.usgs.gov/ogcapi/v1/collections/continuous on 2026-12-09.
const usgsFeatures = [
  { properties: { monitoring_location_id: 'USGS-11447650', parameter_code: '00060', time: '2026-12-09T19:15:00+00:00', value: '11600' } },
  { properties: { monitoring_location_id: 'USGS-11447650', parameter_code: '00060', time: '2026-12-09T19:30:00+00:00', value: null } },
  { properties: { monitoring_location_id: 'USGS-11447650', parameter_code: '00060', time: '2026-12-09T19:00:00+00:00', value: '11600' } },
]

describe('cdecDateToEpoch', () => {
  it('reads a winter date as Pacific standard time (UTC-8)', () => {
    expect(cdecDateToEpoch('2026-12-9 0:00')).toBe(Date.parse('2026-12-09T08:00:00Z'))
  })
  it('reads a summer date as Pacific standard time too: CDEC does not use daylight saving', () => {
    expect(cdecDateToEpoch('2026-07-04 13:30')).toBe(Date.parse('2026-07-04T21:30:00Z'))
  })
  it('handles the hour daylight saving skips and repeats without gaps or doubles', () => {
    expect(cdecDateToEpoch('2026-3-8 2:00') - cdecDateToEpoch('2026-3-8 1:00')).toBe(3600000)
    expect(cdecDateToEpoch('2026-11-1 2:00') - cdecDateToEpoch('2026-11-1 1:00')).toBe(3600000)
  })
  it('returns null for anything it cannot read', () => {
    expect(cdecDateToEpoch('')).toBeNull()
    expect(cdecDateToEpoch(undefined)).toBeNull()
    expect(cdecDateToEpoch('12/9/2026')).toBeNull()
  })
})

describe('parseCdec', () => {
  const out = parseCdec(cdecRows)
  it('groups by station and sorts by time', () => {
    expect(Object.keys(out).sort()).toEqual(['FPT', 'MLW'])
    expect(out.FPT.map((r) => r.v)).toEqual([13505, 13600])
  })
  it('turns -9998 and -9999 into null (unavail), never a number', () => {
    expect(out.MLW.every((r) => r.v === null)).toBe(true)
  })
  it('turns -9997 into null too', () => {
    expect(parseCdec([{ stationId: 'LGN', SENSOR_NUM: 20, date: '2026-12-9 13:00', value: -9997 }]).LGN[0].v).toBeNull()
  })
  it('labels sensor 1 as stage and 20 as flow', () => {
    expect(out.MLW.map((r) => r.kind).sort()).toEqual(['flow', 'stage'])
  })
  it('labels reservoir sensors and keeps the sensor number', () => {
    const oro = parseCdec([
      { stationId: 'ORO', SENSOR_NUM: 85, date: '2026-12-9 0:00', value: 1294 },
      { stationId: 'ORO', SENSOR_NUM: 23, date: '2026-12-9 0:00', value: 3369 },
      { stationId: 'ORO', SENSOR_NUM: 76, date: '2026-12-9 0:00', value: 2950 },
      { stationId: 'ORO', SENSOR_NUM: 7, date: '2026-12-9 0:00', value: 1300 },
      { stationId: 'ORO', SENSOR_NUM: 15, date: '2026-12-9 0:00', value: 1 },
    ]).ORO
    expect(oro.map((r) => `${r.sensor}:${r.kind}`)).toEqual(['85:release', '23:outflow', '76:inflow', '7:scheduled', '15:sensor15'])
  })
  it('dates a daily value by its own day, not the next day CDEC recorded it', () => {
    const [r] = parseCdec([{ stationId: 'CMN', SENSOR_NUM: 23, durCode: 'D', date: '2026-12-7 00:00', obsDate: '2026-12-8 00:00', value: 365 }]).CMN
    expect(r.t).toBe(Date.parse('2026-12-07T08:00:00Z'))
  })
  it('tolerates empty or bad input', () => {
    expect(parseCdec(null)).toEqual({})
    expect(parseCdec([{ stationId: 'X', date: 'garbage', value: 1 }])).toEqual({})
  })
})

describe('latestValue and formatValue', () => {
  it('skips trailing unavail readings', () => {
    expect(latestValue(parseContinuous(usgsFeatures)['11447650']).v).toBe(11600)
  })
  it('returns null when everything is unavail', () => {
    expect(latestValue(parseCdec(cdecRows).MLW)).toBeNull()
    expect(latestValue([])).toBeNull()
  })
  it('formats numbers and unavail', () => {
    expect(formatValue(13505, 'cfs')).toBe('13,505 cfs')
    expect(formatValue(null, 'cfs')).toBe('unavail')
  })
})
