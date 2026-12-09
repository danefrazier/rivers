# Documentation

## Layout

| Path | What it is |
|---|---|
| `index.html`, `src/main.jsx` | Entry point; loads Bootstrap 5.3.9 CSS (no Bootstrap JS) |
| `src/App.jsx` | Station list page, switchable between "By river" and "By county" |
| `src/data/stations.json` | Hand-picked stations, checked on CDEC (date in its `checked` field) |
| `src/lib/stations.js` | Grouping by river and county; the CDEC requests a fetch job needs |
| `src/lib/readings.js` | Parses CDEC and USGS answers into one reading shape |
| `src/lib/*.test.js` | Unit tests |
| `customHttp.yml` | Response headers for AWS Amplify (CSP and others) |
| `vite.config.js` | Vite with the React plugin |

## Stations

`src/data/stations.json` is edited by hand (49 stations on 24 rivers and streams as of 2026-12-09). Each station has its CDEC ID, a `source` (`cdec`, or `usgs` when CDEC's copy of the data is broken; the CDEC ID is kept for linking), an optional USGS site number, the `river` or stream it measures (CDEC's `basin` is kept too but is broader), `county` as CDEC lists it, position, operator, `role` (reservoir, river, weir, bypass, diversion, fish gate), `order` (downstream position within its river, smallest first; leave gaps such as 10, 20, 30 so new stations fit between), the `sensors` to fetch (CDEC: `num`, `dur`, `kind`; USGS: `param`, `kind`), and a `note`. River names must be unique: if two streams share a name (there are several Deer Creeks), the `note` or name says which. SPEC.md explains why each starting station was chosen.

`src/lib/stations.js`:

- `byRiver()`: rivers north to south (by their northernmost station), stations in downstream order, plus the counties each river passes through.
- `byCounty()`: counties north to south, each with its stations grouped by river.
- `cdecRequests()`: one request per duration code (`H` hourly, `E` event) covering every listed station and sensor.
- `usgsRequest()`: site numbers and parameter codes for USGS-sourced stations.
- `cdecUrl()`: builds the `JSONDataServlet` URL for one request.

To add a station: look it up on `https://cdec.water.ca.gov/dynamicapp/staMeta?station_id=<ID>`, copy name, county, position and operator, pick sensors that actually return data, set `river` and `order`, then run `npm test`.

## Reading shape

Every source is turned into `{ t, v, kind }`:

- `t`: epoch milliseconds.
- `v`: a number, or `null` meaning **unavail**. Placeholders are never kept as numbers.
- `kind`: `flow`, `outflow`, `inflow`, `release`, `scheduled` (all cfs) or `stage` (feet); unknown sensors become `sensor<N>` or `param<code>`.
- `sensor`: the CDEC sensor number (CDEC readings only), since one dam can report several kinds of flow.

Results are grouped by station ID (CDEC) or site code (USGS) and sorted by time.

## Sources and quirks handled

**CDEC** (`parseCdec`): rows from `JSONDataServlet`. Placeholders `-9997` (seen 2026-12-09), `-9998` and `-9999` become `null`. Sensors: `1` stage, `7` scheduled release, `20` river flow, `23` reservoir outflow, `76` reservoir inflow, `85` control regulating discharge (release to the river). Dates look like `2026-12-9 0:00` with no zone; `cdecDateToEpoch` treats them as Pacific local time, daylight saving included. Winter readings were confirmed against USGS on 2026-12-09. **[VERIFY]** summer: if CDEC uses Pacific standard time all year, this function must change. Prefers `obsDate`, falls back to `date`.

**USGS** (`parseUsgs`): the `nwis/iv` JSON. Parameter `00060` is flow, `00065` is gage height. The series' `noDataValue` (normally `-999999`) becomes `null`. Times carry their own offset.

**Helpers:** `latestValue` returns the newest reading with a value (or `null`); `formatValue` prints `13,505 cfs` or `unavail`.

## Hosting

AWS Amplify app `d5guxeme731au`, deploying from `main`, with the domain rivers.danefrazier.com being assigned (2026-12-09). `customHttp.yml` sets the response headers.

## Data flow (planned)

The browser cannot call CDEC (no CORS header). Plan: a scheduled AWS job fetches CDEC for an allow-listed set of stations and writes JSON to S3 behind CloudFront; the page reads those files. USGS can be read straight from the browser. See SPEC.md, Architecture.
