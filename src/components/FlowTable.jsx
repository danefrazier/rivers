import { summarize } from '../lib/waterway.js'
import { formatDay, formatTime } from '../lib/time.js'
import { fmt } from './FlowChart.jsx'

const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

const WHAT = {
  flow: 'river flow',
  release: 'release to river',
  outflow: 'reservoir outflow',
  inflow: 'reservoir inflow',
  scheduled: 'scheduled release',
  spill: 'weir spill',
  stage: 'stage',
}

const sourceText = (l) =>
  l.via === 'cdec' || l.via === 'service' ? `CDEC${l.dur === 'D' ? ', daily' : l.dur === 'E' ? ', 15 min' : ', hourly'}` : l.via === 'usgs' ? 'USGS' : '—'

export default function FlowTable({ lines, county }) {
  return (
    <div className="card mb-3">
      <div className="table-responsive">
        <table className="table table-sm align-middle mb-0 flow-table">
          <thead>
            <tr>
              <th>Station, upstream to downstream</th>
              <th>County</th>
              <th>Measures</th>
              <th className="text-end">Latest (cfs)</th>
              <th className="text-end">Low</th>
              <th className="text-end">Average</th>
              <th className="text-end">High</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const s = summarize(l.points)
              const here = county && l.station.county === county
              return (
                <tr key={l.id} className={here ? 'table-active' : undefined}>
                  <td>
                    <span className={`swatch ${l.part}`} style={{ borderColor: l.color }} />
                    <a href={`https://cdec.water.ca.gov/dynamicapp/staMeta?station_id=${l.id}`} target="_blank" rel="noreferrer">
                      {l.id}
                    </a>{' '}
                    {l.label}
                    {l.station.tidal && <div className="small fw-bold text-danger">REVERSING TIDAL FLOW</div>}
                    {l.station.note && <div className="small text-body-secondary">{l.station.note}</div>}
                  </td>
                  <td>{titleCase(l.station.county)}</td>
                  <td>{WHAT[l.kind] ?? l.kind}</td>
                  {s ? (
                    <>
                      <td className="text-end">
                        <strong className={l.station.tidal && s.latest.v < 0 ? 'text-danger' : undefined}>{fmt(s.latest.v)}</strong>
                        {l.station.tidal && s.latest.v < 0 && <div className="small text-danger fw-bold">REVERSING</div>}
                        <div className="small text-body-secondary">
                          {formatDay(s.latest.t)}, {formatTime(s.latest.t)}
                        </div>
                      </td>
                      <td className="text-end">{fmt(s.min)}</td>
                      <td className="text-end">{fmt(s.avg)}</td>
                      <td className="text-end">{fmt(s.max)}</td>
                    </>
                  ) : (
                    <td colSpan={4} className="text-end">
                      unavail
                      {l.error && <div className="small text-body-secondary">{l.error}</div>}
                    </td>
                  )}
                  <td className="small">{sourceText(l)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
