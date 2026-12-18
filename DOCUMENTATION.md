# Documentation

## Layout

| Path | What it is |
|---|---|
| `index.html`, `src/main.jsx` | Entry point; loads Bootstrap 5.3.9 CSS (no Bootstrap JS) |
| `src/App.jsx` | The page: filter-order, county and waterway pickers, date range, chart and table |
| `src/components/StagePanels.jsx` | River level: one small chart per station, own scale, flood stage lines, NWS forecast, buttons to hide or show each |
| `src/lib/stage.js` | Where each station's level comes from (NOAA, USGS, the data service or CDEC) and loading it |
| `src/lib/usgs.js` | USGS Water Data API (`api.waterdata.usgs.gov`, continuous readings): URL, paging, parsing |
| `src/lib/dataService.js` | Reading the data service's files (`VITE_DATA_SERVICE`) and its status |
| `src/components/FlowChart.jsx` | SVG flow chart: one line per station, hover readout, legend that hides or shows lines |
| `src/components/FlowTable.jsx` | Table beside the chart: latest, low, average, high, source; unavail with the reason |
| `src/components/chartUtil.js` | Chart width and time ticks (from tides) |
| `src/lib/time.js` | Pacific dates and formatting (from tides) |
| `src/lib/waterway.js` | Which stations a waterway's chart shows, and loading their readings |
| `src/styles.css` | Chart styles, the series palette and `.bg-greenline` (the title bar's Greenline Apps green, `#1f7a4d`, same as greenlineapps.com) |
| `src/data/stations.json` | Hand-picked stations, checked on CDEC (date in its `checked` field) |
| `src/lib/stations.js` | Grouping by waterway (`waterwayOf`: river, or Upper/Lower reach) and county; CDEC request helpers |
| `src/lib/readings.js` | Parses CDEC answers (Pacific Standard Time all year) into the reading shape |
| `src/lib/*.test.js`, `service/job/*.test.js` | Unit tests (Vitest) |
| `e2e/app.e2e.js` | Browser tests in real Chrome, all services faked |
| `e2e/live.js` | Live check of CDEC, NOAA, USGS and the data service |
| `scripts/check-stations.js` | Compares `stations.json` with CDEC's station pages (read-only) |
| `service/` | The data service: hourly job (`job/`) and CDK stack (`infra/`); see `service/README.md` |
| `amplify.yml` | Amplify build settings: Node 26 LTS (installs `libatomic`, which the build image lacks), `npm ci`, `npm run build`, publish `dist/` |
| `customHttp.yml` | Response headers for AWS Amplify (CSP and others) |
| `vite.config.js` | Vite with the React plugin, and the localhost-only CDEC forwarder |

## Stations

`src/data/stations.json` is edited by hand (186 stations on 78 waterways as of 2026-12-12; `stage` gives each one's level source). A **level-only** station has `"sensors": []` and a `stage`: it appears in the level cards (with its note shown on the card) but not on the flow chart or its table. Colors are assigned over all of a waterway's stations, so a station has the same color in both. Each station has its CDEC ID, a `source` (`cdec`, or `usgs` when CDEC's copy of the data is broken; the CDEC ID is kept for linking; a gauge that has no CDEC page at all is `usgsOnly: true`, gets a three-letter ID starting with `U` and is skipped by `stations:check`), an optional USGS site number (a CDEC station that also has one reads USGS when no data service is set up), the `river` or stream it measures (CDEC's `basin` is kept too but is broader), `county` as CDEC lists it, position, operator, `role` (reservoir, river, weir, bypass, gates, diversion, fish gate), `order` (downstream position within its river, smallest first; leave gaps such as 10, 20, 30 so new stations fit between), the `sensors` to fetch (CDEC: `num`, `dur`, `kind`; USGS: `param`, `kind`), an optional pinned chart `color`, `tidal: true` for Delta channels with reversing flow (the chart axis runs below zero, flow below zero is drawn in red, and the legend, table and chart caption say REVERSING TIDAL FLOW), `reach` (`Upper` or `Lower`, which splits a river into two charts: Sacramento and, since 2026-12-12, Feather), and a `note`. River names must be unique: if two streams share a name (there are several Deer Creeks), the `note` or name says which. SPEC.md explains why each starting station was chosen.

`src/lib/stations.js`:

- `byRiver()`: rivers north to south (by their northernmost station), stations in downstream order, plus the counties each river passes through.
- `countiesOf(waterway)`: the counties a waterway runs through, north to south.
- `byCounty()`: counties north to south, each with its stations grouped by river.
- `cdecRequests()`: one request per duration code (`H` hourly, `E` event) covering every listed station and sensor.
- `usgsRequest()`: site numbers and parameter codes for USGS-sourced stations.
- `cdecUrl()`: builds the `JSONDataServlet` URL for one request.

To add a station: a CDEC station: look it up on `https://cdec.water.ca.gov/dynamicapp/staMeta?station_id=<ID>`, copy name, county, position and operator, pick sensors that actually return data, set `river` and `order`, then run `npm test`. A USGS-only gauge: find it with the Water Data API (`latest-continuous`, parameter `00060`), copy the name, county and position from `monitoring-locations`, and use a `U` ID. Before adding any gauge, check that it reports now and across the last year (CDEC sensor 41 daily, or the USGS `daily` collection); a gauge that went dark is written down in TODO.md, not added. A waterway chart holds at most 9 lines (the palette), counting tributaries that join and the station below the confluence.

## The page

- **Filter by** (owner, 2026-12-12): "County, then waterway" (the default) or "Waterway, then county". In the second mode the Waterway list shows every waterway north to south, and the County list shows only the counties that waterway runs through (`countiesOf()` in `stations.js`, shown alphabetically; "All counties on this waterway" first). Picking a waterway the chosen county does not touch clears the county; switching the order clears the county. Everything below about the county applies in both modes.
- **County** (alphabetical since 2026-12-12; the waterway list stays north to south) narrows the **Waterway** list to waterways with a station in that county, and **limits the river level cards to that county's stations** (owner, 2026-12-09: too many cards when drilling down), with a note saying how many of the waterway's stations are shown. The flow chart still shows the whole waterway, since flow only makes sense along a river; the county's rows are highlighted in its table.
- **Range:** From/To dates, or Today, 3 days, 7 days, 30 days ending today (31 days at most; flows are measured, so no future dates). Today shows hours; longer ranges show days.
- **Chart lines,** upstream to downstream (`waterwayLines()` in `waterway.js`): the waterway's own stations (solid), each tributary where it joins (dashed, from `rivers.<name>.inflows` in `stations.json`, placed after the station named in `after`, or at the top when `after` is `null`), and the station(s) where the waterway's water goes next (dotted, from `rivers.<name>.joins`, one link or a list; Butte Slough has two exits). Inflows and joins may carry their own `label`. A river-level `note` explains what is not drawn, such as ungauged sloughs.
- **Flood stage:** a level card says in bold **ABOVE FLOOD STAGE** (red) when the latest reading is at or above NWS minor, moderate or major flood stage (`reachedFlood()` in `stage.js`); action stage alone is a warning level, not a flood, so it keeps the older badge. At a weir the action stage is the crest and gets no flood note.
- **Linked waterways:** a long path is split into waterways that link to each other, so each chart stays within 9 lines and every station stays filed under its real channel. Butte Creek → Butte Slough (→ outfall gates to the Sacramento, or →) Sutter Bypass → Sacramento at Verona.
- **`linkOnly` stations** appear only on charts that link to them, not on their own river's chart (Sacramento River at Butte Slough, `SBS`, shows on the Butte Slough chart as the river side of the outfall gates; Sacramento River at Knights Landing, `KNL`, on the Colusa Basin Drain chart; the Moulton and Colusa weirs on the Butte Slough chart, Tisdale Weir on the Sutter Bypass chart and the Fremont Weir on the Yolo Bypass chart, as the weirs that spill into them).
- **The Sacramento is two charts** (owner, 2026-12-09): **Upper Sacramento River** (Shasta, Keswick, Bend Bridge, Hamilton City, Ord Ferry, Butte City, Colusa, then continuing below Wilkins Slough) and **Lower Sacramento River** (from Colusa: Wilkins Slough, Feather joins, Verona, American joins, I Street, Freeport). Stations carry `reach: "Upper"` or `"Lower"`; `waterwayOf()` names the chart; `river` stays "Sacramento River". Vina Bridge and the upper tributary creeks are left off the Upper chart (9-line limit); each creek has its own chart.
- **Bypass system:** Sacramento River → Moulton and Colusa weirs → Butte Basin → Butte Slough → Sutter Bypass (+ Tisdale Weir) → Sacramento at Verona; and Sacramento River → Fremont Weir and Big Notch gate → Yolo Bypass (+ Colusa Basin Drain through the Knights Landing Ridge Cut, Cache Creek, Putah Creek) (+ Sacramento Weir, gated) → Lisbon (tidal) → Toe Drain at Liberty Island (tidally filtered flow) → Delta. Cache Creek, Putah Creek and the Colusa Basin Drain charts end at the Yolo Bypass.
- **Colors:** 9 palette colors (`COLOR_SLOTS` in `waterway.js`; CSS `--s1` … `--s9` in `styles.css`): blue, orange, aqua, yellow, magenta, green, violet, red, wine. A station can pin one with `"color": "<name>"` in `stations.json` (Colusa is pinned to orange); the rest take the free colors in that order. **At most 9 lines per chart, and no two lines share a color** (a test enforces both). Colors follow the station, not its rank: hiding a line in the legend never repaints the others, and the y axis rescales to what is shown.
- **Station IDs at the right edge** label every line at its last reading, nudged apart so they never overlap, so lines can be told apart without relying on color.
- **Adding a color:** check it against all nine in light and dark mode with the palette validator first. On 2026-12-09 chartreuse failed (looks like the yellow and orange to red-green colorblind viewers), blaze orange duplicated the existing orange, and no tenth color (browns, teals) passed.
- **Missing data:** placeholders, gaps longer than 3 hours (2 days for daily data), and empty starts or ends of the range are drawn as a dotted line on the floor in the station's color, labelled "unavail". The table says "unavail" with the reason.
- **Daily values** (several dam releases) are drawn as steps that cover their day.

## River level

Above the flow chart, one small chart per station, upstream to downstream, in the station's flow-chart color, on the same timeline. **Each has its own scale**: every gauge measures from its own reference point (Colusa about 40 ft, the Yuba below Englebright about 7 ft; NOAA's Freeport reads 5.8 ft where CDEC's reads 103.9 ft), so levels are compared over time at one station, never across stations.

- **Source** (`stage` in `stations.json`, chosen by `planStage()`): `nws` = a NOAA National Water Prediction Service gauge ID (preferred; browsers may read it, so it works on the deployed site; about 30 days of 15-minute readings, flood stages, and a forecast where NWS issues one), else `cdec` = CDEC sensor 1 (river stage) or 6 (reservoir elevation), which needs a CDEC address like flow does. 28 stations have a NOAA gauge, 21 more CDEC only; Indian Valley, Putah Creek (both), Camanche and Tulloch have none.
- **Weirs:** at Moulton, Colusa and Tisdale, NWS's action stage equals the weir crest (76.2, 60.9, 44.1 ft), so weir cards call it "weir crest (spills above)" and always draw it. Weirs also carry CDEC's spill flow (sensor 20, kind `spill`, "weir spill"), which reads placeholders, shown as unavail, when not spilling. Weir cards show the station note. The same applies to the Fremont Weir (crest 32.0 ft).
- **Flood stages** (action, minor, moderate, major) are NWS's. The header says how far below the lowest one the river is, or shows a warning badge at or above it. A line is drawn only when the river is near it (within half the readings' span), so a low river keeps a readable scale.
- **Forecast:** when the range runs to now, the NWS forecast follows as a dashed line in a shaded area, no longer than the measured range. Labelled as a forecast, never as a measurement.
- Missing readings drop to the panel's floor, marked, as on the flow chart. The buttons above the panels hide or show each one.
- Stations with no level gauge at all (no `stage`, e.g. the Big Notch gate) get no card, only a one-line "No level gauge: …" list.

NOAA station IDs were matched on 2026-12-09 by position and checked by name; two nearest matches were wrong and left out (YRE's nearest is Deer Creek; OBB's was a Delta gauge because CDEC's OBB position is wrong; OBB now uses NOAA's `OBBC1` and its position).

## Where readings come from

Flow (`planSources()` in `waterway.js`) and level (`planStage()` in `stage.js`) pick a source per station:

1. **USGS** for `source: "usgs"` stations (and Putah Creek's level, `stage.usgs`): the Water Data API, `api.waterdata.usgs.gov/ogcapi/v1/collections/continuous`, read from the browser (it allows any origin). One request per chart for all USGS sites and parameter codes, following `next` page links. No API key yet: USGS allows only a modest number of keyless requests per hour; a 429 answer shows as "USGS is limiting requests". The legacy `waterservices.usgs.gov` was dropped (shut down 2027-02-22).
2. **NOAA** for level where a station has `stage.nws` (preferred for level: flood stages and forecast).
3. **The data service** for CDEC readings when `VITE_DATA_SERVICE` is set at build time: one static file per series, `cdec/<id>-<sensor>-<dur>.json`. A missing file reads as "no data yet", not an error. The page warns when `status.json` is over 3 hours old.
4. **The localhost forwarder** (`/cdec` on the Vite dev server) for CDEC when there is no data service.
5. Otherwise a CDEC flow station with a `usgs` number reads USGS flow; anything else is unavail, "CDEC data is not available here (no data service configured)".

`loadWaterway()` and `loadStages()` batch requests per source, trim to the range, and mark only the stations of a failed source as unavail.

## Reading shape

Every source is turned into `{ t, v, kind }`:

- `t`: epoch milliseconds.
- `v`: a number, or `null` meaning **unavail**. Placeholders are never kept as numbers.
- `kind`: `flow`, `outflow`, `inflow`, `release`, `scheduled`, `spill` (all cfs), `stage` or `elevation` (feet); unknown sensors become `sensor<N>` or `param<code>`. Charted flow at the Toe Drain is CDEC sensor 327, tidally filtered discharge.
- `sensor`: the CDEC sensor number (CDEC readings only), since one dam can report several kinds of flow.

Results are grouped by station ID (CDEC) or site code (USGS) and sorted by time.

## Sources and quirks handled

**CDEC** (`parseCdec`): rows from `JSONDataServlet`. Placeholders `-9997` (seen 2026-12-09), `-9998` and `-9999` become `null`. Sensors: `1` stage, `7` scheduled release, `20` river flow, `23` reservoir outflow, `76` reservoir inflow, `85` control regulating discharge (release to the river). Dates look like `2026-12-9 0:00` with no zone. **They are Pacific Standard Time all year (UTC-8), with no daylight saving**: checked 2026-12-09 against USGS in winter and in July (hour-to-hour flow changes at Keswick matched only at UTC-8, correlation 0.987). Before that fix, summer readings were plotted an hour late. Uses `date`, not `obsDate`: for daily values `obsDate` is the next day (when CDEC recorded it), which shifted daily values a day late until 2026-12-09; for hourly and event values the two are equal.

**USGS** (`parseContinuous` in `usgs.js`): GeoJSON features with `monitoring_location_id` (`USGS-<site>`), `parameter_code` (`00060` flow, `00065` gage height), `time` (ISO 8601, UTC), `value` (a string, or `null` = unavail).

**NOAA** (`parseStageflow`, `parseFlood` in `stage.js`): stage in feet, from whichever of `primary`/`secondary` is in feet (at Freeport, FPOC1, `primary` is discharge in kcfs and stage is `secondary`); anything else is refused, not guessed. Values of -999 or below are unavail; flood stages of -9999 are left out.

**Helpers:** `latestValue` returns the newest reading with a value (or `null`); `formatValue` prints `13,505 cfs` or `unavail`.

## Hosting

AWS Amplify app `d5guxeme731au` (us-west-2, account `092724598738`), deploying from `main`; rivers.danefrazier.com is AVAILABLE. `amplify.yml` holds the build settings (Node 26 LTS); `customHttp.yml` sets the response headers; its `connect-src` must list the data service's address once deployed.

## Data service

Until it deploys, every CDEC-only station (all of the Upper Feather, for instance) shows `unavail` on the deployed site; USGS and NOAA stations are unaffected, and localhost works because the dev server forwards CDEC. Fallback designs if CloudFront stays blocked are in SECURITY.md (Data service).

Built and tested, **not yet deployed** (2026-12-09; waiting on the owner, see TODO.md). An hourly Lambda copies every CDEC series the app uses (165) to S3, keeping 32 days; CloudFront serves the files to the site only. Details, costs and deploy steps: `service/README.md`.
