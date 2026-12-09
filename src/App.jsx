// Station list by river or by county. No live data yet (see TODO.md).
import { useState } from 'react'
import { byCounty, byRiver } from './lib/stations.js'

const SENSOR_LABEL = {
  flow: 'flow',
  stage: 'stage',
  outflow: 'reservoir outflow',
  inflow: 'reservoir inflow',
  release: 'release to river',
  scheduled: 'scheduled release',
}

const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

function StationTable({ stations, showCounty, showRiver }) {
  return (
    <table className="table table-sm align-middle mb-4">
      <thead>
        <tr>
          <th>ID</th>
          <th>Station</th>
          {showRiver && <th>River</th>}
          {showCounty && <th>County</th>}
          <th>Type</th>
          <th>Measures</th>
          <th>Operator</th>
        </tr>
      </thead>
      <tbody>
        {stations.map((s) => (
          <tr key={s.id}>
            <td>
              <a href={`https://cdec.water.ca.gov/dynamicapp/staMeta?station_id=${s.id}`} target="_blank" rel="noreferrer">
                {s.id}
              </a>
            </td>
            <td>
              {s.name}
              {s.note && <div className="small text-body-secondary">{s.note}</div>}
            </td>
            {showRiver && <td>{s.river}</td>}
            {showCounty && <td>{titleCase(s.county)}</td>}
            <td>{s.role}</td>
            <td>
              {s.sensors.map((x) => SENSOR_LABEL[x.kind] ?? x.kind).join(', ')}
              {s.source === 'usgs' && <div className="small text-body-secondary">from USGS {s.usgs}</div>}
            </td>
            <td className="small">{s.operator}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function App() {
  const [view, setView] = useState('river')

  return (
    <main className="container py-4">
      <h1 className="h3">California Rivers</h1>
      <p className="text-body-secondary">
        Starting stations for Northern California anadromous rivers and streams that drain to the Delta, from DWR (CDEC) and
        USGS: the lowest dam's release where there is one, then the gauges below it.
        Station list only: live flows are not connected yet.
      </p>

      <div className="btn-group mb-3" role="group" aria-label="Group stations by">
        <button type="button" className={`btn btn-outline-primary${view === 'river' ? ' active' : ''}`} aria-pressed={view === 'river'} onClick={() => setView('river')}>
          By river
        </button>
        <button type="button" className={`btn btn-outline-primary${view === 'county' ? ' active' : ''}`} aria-pressed={view === 'county'} onClick={() => setView('county')}>
          By county
        </button>
      </div>

      {view === 'river' &&
        byRiver().map((r) => (
          <section key={r.river}>
            <h2 className="h5">
              {r.river} <span className="text-body-secondary small">({r.counties.map(titleCase).join(', ')})</span>
            </h2>
            <StationTable stations={r.stations} showCounty />
          </section>
        ))}

      {view === 'county' &&
        byCounty().map((c) => (
          <section key={c.county}>
            <h2 className="h5">{titleCase(c.county)} County</h2>
            <StationTable stations={c.rivers.flatMap((r) => r.stations)} showRiver />
          </section>
        ))}
    </main>
  )
}
