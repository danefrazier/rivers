# Testing

## Automated

```sh
npm test                 # Vitest unit tests (src/ and service/), offline
npm run test:e2e         # browser tests in real Chrome (needs Google Chrome); data service, NOAA and USGS faked
npm run test:all         # unit tests, browser tests, then production build: run before every commit
npm run test:live        # live check of CDEC, NOAA, USGS (and the data service if VITE_DATA_SERVICE is set); uses the network
npm run stations:check   # compare stations.json with CDEC's station pages (read-only; about a minute)
```

On 2026-12-12: 267 unit tests and 10 browser tests pass; the live check passed for CDEC, NOAA and USGS; the 140 CDEC stations matched CDEC when last run without throttling (46 USGS-only stations are skipped; see below if `stations:check` shows "fetch failed", which means CDEC is limiting requests, not a mismatch: wait and rerun).

`src/lib/readings.test.js` covers, using response shapes copied from the live services on 2026-12-09:

- CDEC dates read as Pacific Standard Time all year (UTC-8, also in summer), with no gap or double at the daylight-saving changes; unreadable dates give `null`.
- CDEC `-9998`/`-9999` become unavail; sensor 1 is stage, 20 is flow; grouping and sorting by time; empty or bad input.
- `latestValue` skips trailing unavail readings; `formatValue` prints numbers and `unavail`.
- CDEC reservoir sensors (7, 23, 76, 85) get the right kind and keep their sensor number; `-9997` becomes unavail.

`src/lib/stations.test.js` checks `stations.json` (unique IDs, every field present and sane, positions inside California, known roles, sensors and duration codes, no two stations at the same place on one river) USGS-sourced stations have a site number and parameter codes (USGS-only stations also start with `U` and keep `usgsOnly`); the grouping: rivers and counties north to south (checked as a rule, not a fixed list), stations downstream, each station listed exactly once, one CDEC request per duration code with USGS-sourced stations left out, the USGS site list, and the URL format.

`src/lib/waterway.test.js` covers which lines each chart shows (the Feather: Oroville, Gridley, Yuba joins, Boyd's Landing, Bear joins, Verona), the Butte path (Butte Creek → Butte Slough with two exits → Sutter Bypass → Verona, with a top-of-chart inflow), the Colusa Basin Drain and Yolo Bypass paths, weirs as link-only stations with crests, the 9-line cap and no shared colors, Colusa keeping its pinned orange while others take free slots, end labels staying 12px apart above the floor, every inflow and join pointing at a real station, source choice with and without CDEC and with the data service (service ahead of the forwarder; a missing file is no data, not an error), the date window, summaries ignoring unavail, loading with `fetch` faked (right sensor kept, placeholders dropped, one failed source not hiding the other), round axis ticks, and how lines split into drawn runs and unavail floor runs (gaps, empty start or end, daily values covering their day). `readings.test.js` also checks that daily CDEC values are dated by their own day.

`src/lib/usgs.test.js` checks the USGS Water Data API URL (several sites and codes in one request, UTC without milliseconds), parsing (string values, `null` as unavail, kind from the parameter code, site number from `USGS-…`), following `next` pages, and a plain message on 429.

`service/job/collect.test.js` checks the data job: which series it fetches (flow and level, no USGS duplicates), request grouping and chunking, merging (new wins, 32-day window), writing files and `status.json`, leaving a failed group's files alone, and finding series that need a backfill.

`e2e/app.e2e.js` (real Chrome): the Feather opens with level cards, flow chart and table from the data service and NOAA; the legend hides and shows a line in the same color; a county narrows the waterway list and level cards; stations with no level gauge are listed on one line; a weir card labels and draws its crest; a late data service shows a warning; a missing service file shows unavail, not an error; a river above flood stage says so in bold and action stage alone does not; reversing Delta flow is marked and drawn below zero; the filter can go waterway first, then county (county list limited to the waterway, a waterway the county does not touch clears it). Nothing may reach CDEC or the retired USGS service.

`src/lib/stage.test.js` checks level sources (Colusa and Boyd's Landing on NOAA, Oroville on CDEC elevation, valid NOAA IDs), the choice NOAA, then USGS, then the data service, then CDEC, then unavail with a reason (Putah Creek level from USGS, Camanche daily elevation), NOAA parsing (sorting, -999 as unavail, feet only, stage from the secondary value when the primary is discharge (Freeport), flood stages with unset ones left out, distance below flood stage), loading with `fetch` faked (forecast only after the last reading and only when the range reaches now, CDEC elevation, one NOAA failure not affecting other stations), and the panel scale (round ticks, flood lines only when the river is near them).

## Hands-on checklist

Run `npm run dev` and open the page.

- [ ] Opens on the Feather River, last 3 days. The chart shows Oroville, Gridley, the Yuba (dashed), Boyd's Landing, the Bear (dashed) and Verona (dotted, far above the rest). The note explains Verona carries the Sacramento too.
- [ ] Select "VON" in the legend: its line hides, the scale drops to about 3,000 and the Feather lines separate; select it again to bring it back in the same color.
- [ ] River level appears above the flow chart: one small chart per station, each with its own scale. Feather: Boyd's Landing (FSB) about 27 ft and "… ft below action stage (57 ft)"; Gridley about 71.7 ft; Oroville shows reservoir elevation about 737 ft (localhost only).
- [ ] With the range ending today, NOAA stations show the NWS forecast dashed in a shaded area after a "now" line; a range in the past shows no forecast.
- [ ] Feather level cards, in order: ORO, GRL, FLO (Live Oak, with an amber ⚠ note that its readings look unreliable), YWP (Yuba City), MRY, FSB, BRW, NIC (Nicolaus), VON. FLO, YWP and NIC are not on the flow chart (level only) and keep the same colors as elsewhere. Gaps in a level card say "unavail".
- [ ] Butte Creek: Chico, Durham, Gorrill Dam, Nelson Rd, Colusa–Gridley Rd, then Butte Slough (dotted). Butte Slough: Butte Creek enters at the top (dashed), Meridian (flow about 490 cfs), outfall gates, then two exits (Sacramento at Butte Slough, Sutter Bypass). Sutter Bypass: Butte Slough at the top, Meridian Pumps, pumping plants 3, 2, 1, Willow Slough (west channel, flow about 494 cfs), then Verona. The Sacramento chart still has 9 lines (Sacramento at Butte Slough is not on it).
- [ ] Butte Slough shows Moulton and Colusa weirs at the top (dashed); Sutter Bypass shows Tisdale Weir after pumping plant 3. Weir cards say "… ft below weir crest (spills above)", always draw the crest line, and show the station note (Colusa: stuck at 59.5 ft). The Sacramento chart still has 9 lines.
- [ ] Yolo Bypass: Fremont Weir (dashed, about 18 ft below its 32 ft crest), Big Notch gate, Ridge Cut and Cache Creek (dashed), Woodland, Putah Creek (dashed), Lisbon. The level section lists "No level gauge: FWB …, PTF …" instead of empty cards. Cache Creek, Putah Creek and Colusa Basin Drain charts end with the Yolo Bypass (dotted).
- [ ] Colusa Basin Drain: Hwy 20 (flow about 350 cfs), Riggs Ranch (RD 108, level), Knights Landing gates (level), Ridge Cut (flow about 30 cfs), then Sacramento River at Knights Landing and Yolo Bypass near Woodland (both dotted). The Sacramento chart still has 9 lines.
- [ ] County "Colusa", Sacramento River: the level section says "Colusa County" and "Showing 1 of 9 stations", with only the Colusa card (about 40.3 ft, about 22.7 ft below action stage 63 ft). The flow chart still has all 9 lines. Back to "All counties": all 9 cards.
- [ ] "Filter by: Waterway, then county": the Waterway list shows every waterway; pick the Russian River and the County list shows only Mendocino and Sonoma (the County list is alphabetical in both modes); pick Sonoma and the level section says "those in Sonoma County". Pick a waterway Sonoma does not touch and the county resets. Switch back to "County, then waterway".
- [ ] Feather: "Upper Feather River" (Butte: Oroville, the Thermalito fish barrier, Gridley) and "Lower Feather River" (Sutter and Yuba: Gridley at the top, Live Oak, Yuba City, the Yuba, Boyd's Landing, the Bear, Nicolaus, Verona). The fish barrier note says it does not show the whole flow (the Afterbay returns water below it).
- [ ] "South Delta channels": the chart caption says **REVERSING TIDAL FLOW**, the axis runs below zero, the part of each line below zero is red, the legend and table repeat REVERSING TIDAL FLOW, and a negative latest value in the table is red with REVERSING. "Lower Feather River" shows none of this.
- [ ] A river above minor flood stage shows a bold red ABOVE FLOOD STAGE line on its level card (hard to see live; the browser test sets it up).
- [ ] The station buttons above the level charts hide and show each one.
- [ ] Hover a level chart: the time and value, "NWS forecast" over the shaded part.
- [ ] Hover the flow chart: a line follows the pointer and a box lists each station's value at that time, or "unavail".
- [ ] County "San Joaquin": the Waterway list shows only Mokelumne, Stanislaus and San Joaquin. Mokelumne: Camanche's daily release draws as steps (Dec 7 365, Dec 8 330 on 2026-12-09), and days CDEC has not posted show as unavail on the floor.
- [ ] Today: x axis shows hours up to now. 30 days: days, and loading takes longer.
- [ ] A From date after To shows a warning instead of a chart.
- [ ] Upper Sacramento: Shasta, Keswick (two), Bend Bridge, Hamilton City, Ord Ferry, Butte City, Colusa (orange), then Wilkins Slough (dotted). Lower Sacramento: Colusa (dashed, orange), Wilkins Slough, Feather, Verona, American, I Street (level only), Freeport.
- [ ] Upper Sacramento, 3 days: 9 lines, all different colors, Colusa (COL) in orange, each with its ID at the right edge and no overlapping labels. Lower Sacramento: Freeport swings with the tide; the note says only the Feather and American are drawn as tributaries.
- [ ] Table: one row per line, upstream to downstream, with latest (and when), low, average, high and source; the chosen county's rows are highlighted; IDs open CDEC's station page.
- [ ] No errors in the browser console.
- [ ] `npm run build && npm run preview` (no CDEC forwarder): a yellow note says CDEC needs the data service; stations with a USGS gauge still chart flow; NOAA level charts still work; the rest say unavail with that reason.

Grow this list with each feature, written from a user's point of view.
