# Rivers: spec

Status: **early build**: waterway and county pickers with a measured-flow chart (live on localhost; on the deployed site only USGS-backed stations until the data service exists). Started 2026-12-09. No sensitive data in this folder (owner confirmed).

A web app for river, bypass and weir flows in California, with a focus on the anadromous rivers (fish that migrate from the sea to spawn). It is a sibling of `~/projects/tides` (live at https://tides.danefrazier.com). Tides keeps the big gauges and the tide, wave and water level views; this project takes rivers, bypasses and weirs. Facts below were checked against the live services on 2026-12-09 unless marked **[VERIFY]**.

## Owner's direction (2026-12-09)

- **Scope (widened 2026-12-12 to "full north"):** California rivers with flow data from the Central Coast and San Joaquin Valley northward (Smith, Klamath, Trinity, Eel, Russian and the rest of the North Coast included), added region by region from the south. Before that (2026-12-09): Northern California waterways that end up in the Delta, anadromous rivers and streams first. Order of picking: the gauge below each dam and the gauges just above and below confluences first; mid-river gauges too if they report all year, and a gauge that has gone dark is noted instead (the Mokelumne below Camanche: no hourly reading at Camanche, `MOK`, `SMR` or `NMR` on 2026-12-12; only the PG&E North Fork gauges above Pardee report). Rivers that only feed a reservoir (the Pit above Shasta) wait. Sources beyond CDEC: USGS (Water Data API) and NOAA.
- **Track every station by river or stream, and by county.** CDEC's "river basin" is too broad (Clear, Battle, Mill and Deer creeks are all filed under SACRAMENTO RIVER), so each station carries its own `river` field.
- **Start with the release from the lowest dam on each river:** Shasta for the Sacramento (Shasta County), Oroville for total release to the Feather, Englebright for the Yuba, Camp Far West for the Bear, Nimbus for the American.

### Starting stations (checked on CDEC 2026-12-09, in `src/data/stations.json`)

| River | Dam station | Release sensor | First river gauge below | Values on 2026-12-09 |
|---|---|---|---|---|
| Sacramento | `SHA` Shasta, then `KES` Keswick | 23 outflow (hourly) | `KWK` Sacramento R at Keswick (USGS 11370500) | SHA 1,755; KES 4,128; KWK 3,196 cfs |
| Feather | `ORO` Oroville | 85 control regulating discharge (hourly) | `GRL` Feather R near Gridley | ORO 85: 1,294; ORO 23: 3,369; GRL 1,215 cfs |
| Yuba | `ENG` Englebright | 7 scheduled release (event); 23 returned no rows | `YRE` Yuba R below Englebright; `MRY` near Marysville | ENG sched 783; YRE 779; MRY 581 cfs |
| Bear | `CFW` Camp Far West | 7 scheduled release (event); 20 returned no rows | `BRW` Bear R near Wheatland (USGS 11424000) | CFW sched 25 (12-03); BRW 26 cfs |
| American | `NAT` Nimbus | 85 and 23 (hourly) | `AFO` American R at Fair Oaks (USGS 11446500) | NAT 1,190; AFO 1,221 cfs |

Findings:

- **Shasta's release does not go straight to the river.** It enters Keswick Reservoir, which also takes Trinity River water through Spring Creek. Keswick's release is the Sacramento River's starting flow, so both stations are listed.
- **Oroville has two release numbers.** Sensor 85 is close to Gridley's flow; sensor 23 is about 2.6 times larger, probably including water sent to Thermalito for canals and power. **Confirmed 2026-12-09:** sensor 85 equals CDEC's `THA` "Total release, Feather River below Thermalito" (1,293 cfs), so it is the total release to the Feather.
- Englebright and Camp Far West have no hourly release on CDEC right now, so the measured flow comes from the gauge just below each dam.
- `MRY`, `BRW` and `AFO` report only event (15 minute) data, not hourly.
- Counties are as CDEC lists them: Englebright is NEVADA, Camp Far West is YUBA, Bear River near Wheatland is PLACER.

### Other anadromous streams (owner: add all, including the San Joaquin side, 2026-12-09)

All of these are now in `stations.json`; each station's `note` holds what was found. Data were checked on 2026-12-02 to 12-09. Findings:

- **Clear Creek:** Whiskeytown sensor 85 (299 cfs) matches Igo (302); sensor 23 (550) is larger, likely including the Spring Creek tunnel to Keswick **[VERIFY]**.
- **Stanislaus:** New Melones releases into Tulloch; Tulloch's daily outflow (245) matches Orange Blossom Bridge (242). Goodwin's sensor 85 read 0. CDEC lists Orange Blossom Bridge (`OBB`) at a position near Stockton, which looks wrong **[VERIFY]**.
- **Tuolumne:** Don Pedro reports only daily outflow; the gauge below La Grange (`LGN`) returned **-9997**, a third CDEC placeholder, now treated as unavail.
- **Merced, Mokelumne, Cache (Indian Valley), Putah (Berryessa):** dam outflow is daily only; Berryessa returned only placeholders.
- **Cache Creek at Yolo and Putah Creek near Winters:** CDEC had only placeholders while USGS had real readings (0 and 100 cfs), so those two stations read from USGS.
- **No real-time gauge below Camanche (Mokelumne) or Black Butte (Stony)** on CDEC or USGS; the dam release is the only flow shown.
- **San Joaquin near Vernalis (`VNS`)** stands for the San Joaquin's flow into the Delta.
- Event-only (15 minute, no hourly) stations: `ATC`, `MLM`, `BMA`, `PTF`, plus `MRY`, `BRW`, `AFO` from before.

Original candidate list, kept for reference:

- **Upper Sacramento tributaries (Shasta, Tehama):** Clear Creek `IGO` (below Whiskeytown); Cow Creek `COW`; Battle Creek `BAT`; Cottonwood Creek `COT`, `CWA`; Antelope Creek `ATC`; Mill Creek `MLM`; Deer Creek `DCV`.
- **Butte and Glenn:** Big Chico Creek `BIC`; Butte Creek `BCK` (near Chico), `BCD` (near Durham); Stony Creek (below Black Butte; `BBG` is the generator) **[VERIFY a river gauge]**.
- **Yolo and Solano:** Cache Creek `RUM`, `CCY`; Putah Creek `PUT` (near Winters), `PTF`.
- **Sacramento County and south:** Cosumnes `MHB` (Michigan Bar), `MCC`; Mokelumne below Camanche (not found under flow sensor 20, look for a reservoir release) **[VERIFY]**; Calaveras `MRS` (Mormon Slough at Bellota).
- **San Joaquin tributaries** (they reach the Delta, but are they "Northern California" for this app?): Stanislaus `OBB`, `RIP`; Tuolumne; Merced; San Joaquin near Vernalis (USGS 11303500).

### Flow chart (owner, 2026-12-09)

A Bootstrap 5.3.9 page: pick a waterway and a county, chart flow over hours or days like tides. The Feather should show the flow growing from the Oroville release to the Sacramento at Verona, with the Yuba, Bear and other streams and sloughs adding water. Built that way: each waterway's chart shows its stations, tributaries where they join and the station below the confluence. Added for this: `FSB` Feather at Boyd's Landing (between the Yuba and Bear), and Sacramento mainstem `WLK`, `VON`, `FPT`. On 2026-12-09, Wilkins Slough (4,946) plus the Feather (about 1,700) fell about 2,500 cfs short of Verona (9,128), consistent with the Sutter Bypass, Sacramento Slough and drains entering there. Colusa (`COL`) is a key gauge (owner) and is pinned to orange. The palette grew to 9 colors (wine added after checking it against the other eight in both modes); chartreuse failed the colorblind check and blaze orange duplicated the existing orange. Bend Bridge is left off the Sacramento chart because a 10th distinct color could not be found.

Found while building: **CDEC daily values carry `obsDate` = the next day**; `date` is the day the value is for.

### Feather between Gridley and Yuba City (owner, 2026-12-09)

Asked for a gauge between Gridley and Yuba City (perhaps Sunset Pumps or Rock Dam) and at Yuba City (Northgate pump, Yuba City Boat Ramp, Boyd's Pump). Searched CDEC (stage, flow and release station lists), NOAA and USGS:

- **`FLO` Feather River at Live Oak** (Sutter County, level only) is the only gauge in that stretch. Its readings look unreliable: 49 to 62 ft jumps within 15 minutes while Gridley was steady, then placeholders. Added with a caution note **[VERIFY with Sutter County]**. Not on NOAA or USGS.
- **`YWP` Feather River at Yuba City Water Treatment Plant** (level only; NOAA `YWPC1`, flood stages), above the Yuba confluence. Added.
- **`YUB` Feather River at Yuba City** returned no data. Not added.
- **`NIC` Feather River near Nicolaus** (level only; NOAA `NCOC1`), below the Bear. Added.
- Boyd's Landing (`FSB`, with `FBL` at the same spot run by Sutter County) is most likely "Boyd's Pump".
- **None of the local names** (Sunset Pumps, Rock Dam, Northgate, boat ramp, Boyd's Pump) appear in CDEC, NOAA or USGS. If those sites have readings, they are probably on a district or county system **[VERIFY with owner]**.
- `THA` confirmed Oroville sensor 85 as the Feather's total release (above).

### Butte Creek, Butte Slough and the Sutter Bypass (owner, 2026-12-09)

Owner: Butte Creek / Butte Slough should have more stations, including the outfall to the Sacramento (Ward's Landing) and the Sutter Bypass, perhaps by east and west channel. DWR (CDEC) stations found and checked 2026-12-06 to 12-09:

- **Butte Creek:** `BCK` Chico and `BCD` Durham (flow, level, and **water temperature**, sensor 25, about 45 °F), `BDH` below Gorrill Dam, `BNB` Nelson Rd, `BTG` Colusa–Gridley Rd (level only). `BWC` near Western Canal returned nothing. CDEC's `BCK` stage mixes two reference points (0.8 and 1,621 ft), so its level comes from NOAA.
- **Butte Slough:** `BSL` near Meridian (flow about 490 cfs, level); `BSO` at the outfall gates (level, slough side) and `SBS` Sacramento River at Butte Slough (level, river side), the outfall to the Sacramento. Whether this is Ward's Landing is unconfirmed **[VERIFY]**; that name is not in CDEC, NOAA or USGS.
- **Sutter Bypass:** `MPS` Meridian Pumps (Sutter County), `SB3`, `SB2`, `SB1` channel at pumping plants 3, 2, 1 (level; which borrow channel is not stated **[VERIFY]**), `WSL` Willow Slough at the **West** borrow channel (flow about 494 cfs, level). `LNB` Longbridge, `SBP` RD 1500 pump and `TIS` Tisdale Weir returned no data. **No live gauge at Karnak**, where the bypass drains through Sacramento Slough: CDEC `SSK` has level from 1997 to 2014-01-12 and flow to 2012-01-01 (station page), nothing since; USGS 11391100 (same spot) ended in 2004; NOAA has none. Verona (`VON`) is the nearest gauge downstream.
- Built as three linked waterways (Butte Creek → Butte Slough → Sutter Bypass → Verona) so each chart stays within 9 lines.

### Colusa Basin Drain and Knights Landing (owner, 2026-12-09)

Owner asked whether Reclamation District 108 keeps stations between Grimes and Knights Landing. Of about 1,000 CDEC stations searched, RD 108 operates one: **`RIG` Colusa Basin Drain at Riggs Ranch Pump Station** (level, 15 minute, since 2022-10-27). Only three reclamation districts appear as operators anywhere on CDEC (RD 108, RD 1606, RD 2110). Added as a waterway, **Colusa Basin Drain**: `CDR` near Hwy 20 (flow 349 cfs, level), `RIG`, `KLG` at the Knights Landing outfall gates (level), `RCS` Knights Landing Ridge Cut (flow 30 cfs, level; the drain's second outlet, toward the Yolo Bypass), then `KNL` Sacramento River at Knights Landing (level; link-only, to keep the Sacramento chart within 9 lines). None are on NOAA or USGS.

### Moulton, Colusa and Tisdale weirs (owner, 2026-12-09)

CDEC's `MLW`, `CLW` and `TIS` spill-flow sensors read only placeholders for 2026-11-10 to 12-09 (no spill, meaning unconfirmed), and `TIS` level has gaps. NOAA has all three (`CLSC1`, `CLAC1`, `TISC1`) with **action stage equal to the weir crest** (76.2, 60.9, 44.1 ft, matching the crests in CDEC's station names). On 2026-12-09: Moulton 74 ft (2.2 below crest), Colusa 59.5 ft, Tisdale 42.98 ft (1.1 below). Colusa read exactly 59.5 ft for all 30 days on both NOAA and CDEC, which looks like the gauge's lowest reading; NWS's forecast there was about 60.8 ft. Added as link-only Sacramento River stations: Moulton and Colusa feed the Butte Slough chart (they spill east into the Butte Basin), Tisdale the Sutter Bypass chart (through the Tisdale Bypass, near pumping plant 2).

### Fremont Weir and the Yolo Bypass (owner, 2026-12-09)

Added: `FRE` Sacramento River at Fremont Weir (CDEC level and spill flow; NOAA `FMWC1`, action stage 32 ft = crest 32.0 ft; 13.57 ft on 2026-12-09, about 18 ft below), and a **Yolo Bypass** waterway: `FWB` Big Notch fish passage gate (flow only, event data; 0 cfs, closed), `YBY` near Woodland (flow 35 cfs, level 10.08 ft; USGS 11453000; no NOAA gauge), `LIS` at Lisbon (level, NOAA `LSBC1`; flow is tidal and goes negative, −43 cfs). Inflows drawn: Fremont Weir, the Knights Landing Ridge Cut (Colusa Basin Drain), Cache Creek, Putah Creek. Cache Creek, Putah Creek and the Colusa Basin Drain now end at the bypass. Where the bypass reaches the Delta (Cache Slough near Rio Vista) is not drawn.

### Finishing the to-do list (2026-12-09)

- **Ward's Landing** is Ward's Boat Landing, 2701 Butte Slough Road, Colusa (39.1945, -121.9383 in a state oil-spill response plan), about 150 m from the Butte Slough outfall gauges `BSO`/`SBS`.
- **Sacramento split** into Upper (Shasta to Colusa; adds Bend Bridge `BND`, Hamilton City `HMC`, Ord Ferry `ORD`, Butte City `BTC`, all with NOAA gauges) and Lower (Colusa to Freeport; adds I Street `IST`, NOAA `SACC1`) (owner).
- **Yolo Bypass:** Sacramento Weir `SSW` (gated; level only) and the Toe Drain at Liberty Island `TOE` (CDEC sensor 327 = tidally filtered flow, 104 cfs; raw flow is tidal). Cache Slough at Liberty Island `LIB` ended 2025-12-31; Ryer Island `RYI` and Upper Cache Slough `UCS` returned nothing; Liberty Island `LIY` stage ended 2007.
- **Clear Lake** at Lakeport `CKL` (NOAA `CLKC1`) on the Cache Creek chart. Reservoir levels (sensor 6, daily) for Indian Valley, Camanche, Tulloch; Putah Creek level from USGS gage height.
- **Corrections:** Englebright hourly outflow existed only in 1995 (daily used); Camp Far West flow ended 2018 and stage 2012; Longbridge gauge faulty since 2017; Knights Landing gate openings are not a published sensor.
- **Releases confirmed over 30 days:** Whiskeytown 85 ≈ Clear Creek near Igo; Tulloch daily outflow ≈ Orange Blossom Bridge.
- **Data service** built (`service/`); not deployed.

### River level (owner, 2026-12-09)

A level chart before the flow chart (examples: Sacramento at Colusa, Feather at Boyd's Landing 27.12 ft). Checked 2026-12-09:

- **NOAA's National Water Prediction Service** (`https://api.water.noaa.gov/nwps/v1/gauges/<ID>` and `/stageflow`) **sends `Access-Control-Allow-Origin: *`**, so browsers can read it. It gives about 30 days of observed stage (15 minute), the NWS forecast (about 5 days) and flood stages (Colusa CLUC1: action 63, minor 70, moderate 72, major 73 ft). Values match CDEC: Colusa 40.31, Boyd's Landing (FBLC1, CDEC FSB) 27.08, Verona 12.13.
- **Datums differ between sources and gauges:** Freeport reads 5.77 ft on NOAA and 103.9 ft on CDEC. So levels are never compared across stations, and flood lines are only drawn with NOAA's own readings.
- CDEC has stage (sensor 1) at most river stations and reservoir elevation (sensor 6) at dams.
- NOAA's position for Orange Blossom Bridge (OBBC1, near Oakdale) replaced CDEC's wrong one; readings match (1.98 ft).

## Questions for the owner (answer before building)

1. **What do you want to know from the flow?** (Streams settled 2026-12-09: all of the list above.) For example: is there enough flow for migration or spawning, is a flood starting, are the bypasses taking water. This sets which stations and which numbers matter.
2. **Water temperature?** (Stage settled 2026-12-09: river level is shown, from NOAA or CDEC.) CDEC temperature sensor 25 does report at Butte Creek near Chico and Durham (about 45 °F); other stations not yet checked. Water temperature matters to salmon, but a CDEC temperature sensor was **not** found (sensor 25 returned nothing at two stations) **[VERIFY]**.
3. ~~Hostname~~: rivers.danefrazier.com on Amplify app `d5guxeme731au` (2026-12-09).
4. **How current must it be?** Hourly is what CDEC publishes for most stations; USGS is every 15 minutes.

## What was learned in the tides project (carry over)

- NOAA tides, USGS and Open-Meteo can be called straight from a browser (they send CORS headers). **CDEC (DWR) cannot** (no CORS header, checked twice). Open data on `data.cnra.ca.gov` does allow browsers, but the datasets found there (precipitation, snow) were not river flow **[VERIFY whether DWR publishes streamflow there]**.
- Tides' station county was worked out from Census boundaries because NOAA has no county field. **CDEC records the county and river basin for every station**, so none of that is needed here.
- The owner's convention for missing data: show **unavail** in tables and drop charts to a floor (zero), clearly marked, instead of hiding it.
- Conventions that worked: update every document before each commit, run all tests, then ask "Commit and push?"; a push to `main` is a release on Amplify; headers and a Content-Security-Policy in `customHttp.yml`; honest labels ("model", "estimated", "not buoy readings"); a one-time retry when a government service times out.
- USGS answers slowly (5 to 17 seconds for a few sites); NOAA's gateway sometimes returns an HTML 504.

## Data sources

### CDEC: California Data Exchange Center (DWR)

The main source. Most Sacramento Valley weirs and bypasses are DWR's, and so is most Delta and valley flow.

- **Data:** `https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet?Stations=<IDs, comma separated>&SensorNums=<numbers>&dur_code=<H|E|D>&Start=<yyyy-mm-dd>&End=<yyyy-mm-dd>`. Returns rows with `stationId`, `SENSOR_NUM`, `sensorType`, `date`, `value`, `units`.
- **Sensors confirmed:** `1` river stage (feet), `20` flow (cfs).
- **Duration codes:** `H` hourly, `E` event (the Fremont fish gate answers only to `E`), `D` daily.
- **Missing or dry values:** CDEC returns the placeholders `-9998` and `-9999` (all weirs read this on 2026-12-09, consistent with no spill, unconfirmed). Never chart them as numbers.
- **Station list:** the station search page returns an HTML table with ID, name, river basin, county, longitude, latitude, elevation and operator. On 2026-12-09 a search for flow sensor 20 returned 537 stations in 69 river basins. Reading it means scraping HTML, which is fragile; treat the list as unofficial and re-check each station on its own CDEC page **[VERIFY a documented list exists]**.
  `https://cdec.water.ca.gov/dynamicapp/staSearch?sta=&sensor_chk=on&sensor=20&collect=NONE+SELECTED&dur=&active=&lon1=&lon2=&lat1=&lat2=&elev1=-5&elev2=99000&nearby=&basin=NONE+SELECTED&hydro=NONE+SELECTED&county=NONE+SELECTED&agency_num=160&display=sta`
- **Who operates the stations (537 flow stations):** USGS about 150 (alone or joint), DWR regional and operations offices about 130, US Bureau of Reclamation about 50, Pacific Gas & Electric 32, US Army Corps of Engineers 19, then irrigation districts, power agencies and some counties (Sutter, Sacramento, San Joaquin, Yuba, Yuba Water Agency). **Only one station has a reclamation district as operator (RD 1606).** The station named for RD 1500 ("Sutter Bypass at RD 1500 Pump") is operated by DWR. So the owner's guess holds: reclamation and levee districts do not publish their own flow; it comes through DWR.
- **Sacramento Valley weirs and bypasses on CDEC:**

| ID | Station | Notes |
|---|---|---|
| `MLW` | Sacramento River at Moulton Weir | stage and flow; -9999 on 2026-12-09 |
| `CLW` | Sacramento River at Colusa Weir | same |
| `TIS` | Sacramento River at Tisdale Weir | same |
| `FRE` | Sacramento River at Fremont Weir | same |
| `FWB` | Fremont Weir Big Notch fish passage gate | flow, event duration only; relevant to anadromous fish |
| `YBY` | Yolo Bypass near Woodland | about 33 cfs on 2026-12-09 |
| `LIS` | Yolo Bypass at Lisbon | stage only |
| `SBP` | Sutter Bypass at RD 1500 Pump | shut down 2017-12-01 for lack of funding (CDEC station note) |
| `VON`, `FPT` | Sacramento River at Verona, at Freeport | flow, about 9,500 and 13,500 cfs on 2026-12-09 |
| `CDR` | Colusa Basin Drain near Hwy 20 | 349 cfs. (This row first said `CBD`; corrected 2026-12-09: CDEC's `CBD` is Cherry Creek in Tuolumne County.) |

  The Sacramento Weir: found 2026-12-09 as `SSW` "Sacramento R above Sacramento Weir" (level only, 15 minute); now on the Yolo Bypass chart.
- **No CORS.** A browser on another site cannot read any of this. See Architecture.

### USGS

- **Legacy service, no longer used:** `waterservices.usgs.gov/nwis/iv` is throttled from 2026-11-16 (2-second delay per request, rising to 60 seconds) and **shut down on 2027-02-22** (USGS Water Data blog). The app now uses the **Water Data API**: `https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items?f=json&monitoring_location_id=USGS-<site>,…&parameter_code=00060,00065&datetime=<start>/<end>` (GeoJSON; values are strings, missing is `null`; paging by `next` links; `Access-Control-Allow-Origin: *`, checked 2026-12-09). An API key is recommended beyond a few requests per hour.
- Real-time sites in the Sacramento Valley found so far: Sacramento River at Colusa `11389500`, below Wilkins Slough `11390500`, at Verona `11425500`, at Freeport `11447650`; Yolo Bypass near Woodland `11453000`; Cache Creek at Yolo `11452500`; Cosumnes at Michigan Bar `11335000`; San Joaquin near Vernalis `11303500`; South Mokelumne at New Hope Bridge `11336680` (listed but no readings on 2026-12-09).
- USGS has **no** real-time gauges on the weirs or the Sutter and Tisdale bypasses.
- Delta channels are tidal, so flow swings both ways with the tide; use averages (tides project shows 24 hour averages).

### Not yet looked at

- NOAA river forecasts and flood stages: done, through the National Water Prediction Service API (see River level). Forecasts and flood stage lines would make the app far more useful than current flow alone.
- Water temperature and fish counts (for the anadromous angle) **[VERIFY sources]**.

## Architecture (built 2026-12-09; data service not yet deployed, see `service/README.md`)

- Static React + Vite front end, like tides (Bootstrap 5.3.9 CSS only, SVG charts, Vitest, Playwright tests, Amplify hosting from `main`).
- A **small AWS backend is needed because of CDEC's missing CORS header.** Preferred design: a **scheduled function** fetches the selected CDEC stations every hour or so and writes JSON files to S3 behind CloudFront; the browser reads those static files. This avoids a live proxy, keeps load on DWR low (one fetch for all visitors), allows a short history, and has nothing for an attacker to steer. Alternative: a function behind a URL that proxies CDEC live.
- **If a live proxy is used it must not be an open proxy:** fixed upstream host, an allow-list of station IDs and sensor numbers, caching, rate limiting, and CORS only for the app's own hostname.
- Station metadata (ID, name, basin, county, position, operator) is built by a script from the CDEC station table and committed as JSON, like tides' `stations.json`, with hand corrections in a list.
- USGS can be called straight from the browser, as in tides, or folded into the same scheduled job so the app reads one source. One source is simpler for "unavail" handling.
- Content-Security-Policy in `customHttp.yml` listing only the hosts used.

## Features

Built (2026-12-09): 1 (county picker, plus waterway picker), 2 (as a waterway chart rather than per-basin lists), 4, 5, and from 7 the NOAA flood stages and forecast (river level cards). Still proposed: 3, 6, temperature, and the link from tides.

1. **County picker, north to south**, listing the river stations in each county (the same idea as tides). CDEC's county field drives it.
2. **River view:** stations grouped by river basin in a sensible upstream-to-downstream order, each with latest flow, change over 24 hours, and a small chart.
3. **Bypass and weir system view:** Moulton, Colusa, Tisdale, Fremont (and its Big Notch fish gate), Sutter and Yolo bypasses, with Verona and Freeport for the river itself, so a flood's path is visible: river rising, weirs spilling, bypasses carrying water. The owner notes that bypasses rejoin waterways and ease pressure on levees.
4. **Date range and charts:** same controls as tides, with a hover line and a table beside each chart.
5. **unavail handling** as in tides.
6. **Flood watch notes** from the tides project (see below).
7. Later: river forecasts and flood stage from NOAA, temperature, and a link from tides' Delta cards to the matching river.

### Flood-watch notes carried from tides

The owner will note differences during a flood or large rain event, when the Yolo, Sacramento, Colusa, Tisdale and Sutter bypasses are passing water. On 2026-12-09 rivers were low and there was no rain, so tides' cards have only been seen at baseline. Things to look for: does the Yolo Bypass rise well above its 33 cfs; does Freeport jump or level off while the bypasses carry the excess; does tides' "here minus San Francisco" rise at West Sacramento, Sacramento and Port Chicago, and how long after the peak flow. A month of normal flows (2026-11-09 to 12-09, Sacramento River 7,000 to 19,000 cfs) showed Port Chicago and Martinez tracking San Francisco within about 0.05 ft, so the ocean, not the river, explained most of their difference.

## Data model (draft)

Station (as built in `src/data/stations.json`; DOCUMENTATION.md has the details): `id`, `source` (`cdec` or `usgs`), optional `usgs` site number, `name`, `river` (the river or stream itself), `basin` (CDEC's), `county`, `lat`, `lng`, `operator`, `role` (reservoir, river, weir, bypass, diversion, fish gate), `order` (downstream position within the river), `sensors` for flow (`num`, `dur`, `kind`: flow, outflow, inflow, release, scheduled; empty for a level-only station), `stage` (`nws` NOAA gauge ID and/or `cdec` sensor), optional pinned chart `color`, `note`. Waterway links: `rivers.<name>.inflows` and `.joins`.
Reading: `t` (epoch ms), `v` (number or `null` for unavail), `kind`, and `sensor` for CDEC.
Times are Pacific for display; store epoch milliseconds. CDEC dates have no zone. **Confirmed 2026-12-09: CDEC is Pacific Standard Time all year (UTC-8), with no daylight saving.** Winter: CDEC's 12:45 reading at Fair Oaks matched USGS's 12:45 -08:00. Summer: over 2026-07-08 to 07-15, hour-to-hour flow changes at Keswick (`KWK`) matched USGS 11370500 only at UTC-8 (correlation 0.987; UTC-7 gave -0.37). The parser had assumed daylight time in summer; fixed.

## Tests and documents (same rules as tides)

- Unit tests for parsing (placeholders, missing, event vs hourly), grouping, time handling.
- Browser tests with CDEC and USGS faked; a live check that the real services still behave as assumed.
- Documents kept current before every commit: README, DOCUMENTATION, TESTING (with a hands-on checklist from a user's view), SECURITY, TODO, CLAUDE.md. Then ask "Commit and push?".
- Security notes: what each outside service sees (IP address and what is asked for), terms of use for each data source (NWS and USGS read 2026-12-09, see SECURITY.md; DWR's page refused automated reading, the owner reads it), no secrets in the repository.

## South of the Delta and the Central Coast (added 2026-12-12)

Checked 2026-12-12 with CDEC's station search and the USGS `latest-continuous` and `daily` collections. Added: San Joaquin River Friant (USGS 11251000), Gravelly Ford, Mendota, Fremont Ford, above the Merced (USGS 11273400), Newman; Salt and Mud Sloughs; Merced below Merced Falls and at Cressy; Kings (Pine Flat release, below Army Weir, James Bypass); Kaweah (Terminus) and Tule (Success) releases, which drain to the Tulare Lake basin; Fresno (Hidden) and Chowchilla (Buchanan) releases; Salinas (Bradley, King City, Soledad), Arroyo Seco, Carmel (Robles del Rio, near Carmel), Pajaro (Chittenden), San Benito (Willow Creek School, Hwy 156). Facts and caveats:

- USGS site names settle the order on the San Joaquin: 11273400 is "above Merced R near Newman" and 11274000 is "near Newman", so the Merced joins between them. Where Salt and Mud Sloughs join is approximate **[VERIFY]**.
- Kings River flood water reaching the San Joaquin through the James Bypass is from general knowledge, not from the data **[VERIFY]**. `AMW`, `JBP` (and `SBH`) have recent hourly readings but no CDEC daily series, so a year of coverage could not be shown.
- Over the last year (daily values of about 365): `PNF`, `TRM`, `SCC`, `HID`, `BUC` 361 to 364; `MMF` 364, `NEW` 362, `MEN` 361, `GRF` 358, `CRS` 341, `FFB` 262; the USGS gauges 349 to 365.
- Skipped on purpose: gauges on dry creeks (Cantua, Los Gatos, Panoche, Gabilan, all 0 cfs), and rivers that only feed a reservoir (Kaweah at Three Rivers, Mill Creek near Piedra, San Antonio near Lockwood).
- Nacimiento and San Antonio releases (Salinas) are not tracked.

## Bay Area, Napa, Sonoma and Marin (added 2026-12-12)

Added (23 stations): Russian River (Lake Mendocino release `COY`, Hopland, Cloverdale, Geyserville, near Healdsburg, Hacienda Bridge) with Dry Creek (Warm Springs release `WRS`, mouth) and Mark West Creek joining; Napa River (St Helena, near Napa); Lagunitas Creek (Samuel P Taylor, Point Reyes Station); San Lorenzo River (Big Trees, Santa Cruz); Pajaro at Watsonville; Coyote Creek (below Coyote Reservoir, Milpitas); Guadalupe River; Alameda Creek (below Calaveras Creek, Niles); South Fork Gualala River. Daily values in the last year: 361 to 365 for most; `HEA` 297, `STH` 289, `NAP` 321. The Russian near Windsor (USGS 11465390) had only 184 days and is left out. Skipped: tiny or urban creeks reading under about 5 cfs, the Cache Creek and Putah feeders of lakes (Kelsey, North Fork Cache, Putah near Guenoc), the Delta channels (tidal; their own batch later).

## North Coast (added 2026-12-12)

Added (28 stations): Navarro and Noyo; Eel River (below Van Arsdale Dam, Fort Seward, Scotia) with the Middle Fork (Dos Rios) and South Fork (Leggett, Miranda) and the Van Duzen (Bridgeville); Mad River (Arcata); Redwood Creek (Orick); Mattole (Ettersburg, Petrolia); Smith (Crescent City); Klamath (below Iron Gate, Seiad Valley, Orleans, near Klamath) with Shasta, Scott, Salmon and Indian joining; Trinity (Trinity Dam, Lewiston, Douglas City, Junction City, Hoopa) with the South Fork. All have 327 to 365 daily values in the last year except `SCO` Scotia (270). Left out: Trinity above the North Fork near Helena (USGS 11526400, 37 days) and the North Fork at Helena (no data), which are new or dark. The CDEC dam gauge `EVA` is a 24-hour average. Join points on the Klamath and Eel come from gauge names and general knowledge, so they are marked **[VERIFY]**.

`npm run stations:check` reports "fetch failed" and sometimes "sensor not listed" when CDEC is limiting requests (2026-12-12, after heavy querying); that is throttling, not a mismatch. Wait and rerun.

## Sacramento tributaries checked (2026-12-12)

Most of the Shasta, Tehama, Glenn and Butte tributaries were already in (Clear, Cow, Battle, Cottonwood, Antelope, Mill, Deer, Big Chico, Butte, Stony). Added: North Fork Battle Creek `BTX` and South Fork Battle Creek `BTB`, `BTI` (all below diversions; 350 of 365 daily values), joining Battle Creek below Coleman hatchery. Left out because the chart is at the 9-line cap: Sacramento River at Vina Bridge `VIN` (360 days; Upper Sacramento) and the Feather at the Thermalito Diversion Dam fish barrier `TFB` (251 days; Feather). Splitting the Feather into Upper and Lower reaches, as the Sacramento is, would make room **[owner to decide]**. Left out for lack of a daily record: `BTW`, `SUW` (Stony near Suwanna Ranch), `DCH` (Deer Creek at Hwy 32), and the small Chico-area creeks. USGS gauges on Cow, Cottonwood, Mill, Deer and Butte Creeks are the same places as stations already listed.

## East slope (added 2026-12-12)

Added (9 stations, all USGS; 361 to 365 daily values in the last year): Truckee River at Tahoe City (the Lake Tahoe release), near Truckee, below Martis Creek, at Boca Bridge and at Farad, with the Little Truckee below Boca Dam joining; East Fork Carson below Markleeville Creek; West Fork Carson at Woodfords; East Walker near Bridgeport. These rivers drain to Nevada lakes (Pyramid, Carson Sink, Walker), not to the sea; their notes say so. Left out: the Upper Truckee and Trout Creek (they feed Lake Tahoe), Stampede and Martis Creek reservoirs, Donner and Prosser Creeks (not checked for a year of data), and the Susan River (Susan near Standish `SSD` has only 199 daily values; Susanville `SSU` has no daily series). Where Donner, Prosser and Martis Creeks join the Truckee is not drawn.

## Feather split, NOAA gauges and the Delta (2026-12-12)

- **Feather:** now Upper (Butte: Oroville, the Thermalito fish barrier `TFB`, Gridley) and Lower (Sutter and Yuba: Live Oak to Verona), like the Sacramento. Much of Oroville's release goes through the Thermalito diversion to the Afterbay complex and returns to the river at the Afterbay outlet, so `TFB` does not capture the full flow (owner, 2026-12-12).
- **NOAA gauges:** 65 more stations now have a NOAA gauge (`stage.nws`), matched by position (within about 1.6 km) and by name, so they show flood stages and forecasts where NWS has them. Rejected as the wrong place: Boca Reservoir for the Little Truckee, Lemoncove Ditch for Terminus Dam, Deer Creek near Smartville for the Yuba and Englebright, the lake-level gauge for Warm Springs. Owner's rule: a river at or above minor flood stage is flagged in bold (ABOVE FLOOD STAGE).
- **Delta:** `Sacramento Delta channels` (above the Cross Channel, the Cross Channel, below Georgiana, Threemile Slough) and `South Delta channels` (Grant Line, Old River at Bacon Island, Middle River, Dutch Slough, San Joaquin at Jersey Point). Tidal flow reverses, so the chart runs below zero and negative flow is red (owner, 2026-12-12). Jersey Point swings about 150,000 cfs each way and dwarfs the rest; hide it in the legend to see the others. Four spot checks across the year confirmed data at the USGS ones; `DLC` has no daily series (recent hourly only).
- **A USGS "latest" value can be years old.** Ten Delta gauges looked live in the `latest-continuous` list but last reported in October 2025 (Grant Line in 2005), so they were left out. Every USGS gauge already on the site was re-checked: all fresh. The one exception was USGS 11254000 at Mendota (last reading 2021), which was attached to `MEN`; that link is removed, so `MEN` reads CDEC only.

## If CloudFront stays blocked (2026-12-12)

The Lambda job is the same in every design; only how browsers read its files changes. Current: private S3 + CloudFront (cached, CORS and security headers declared in the stack, no code on the request path). Alternatives, if AWS has not enabled CloudFront on `rivers-data` after about three days: **B**, a public S3 bucket read over HTTPS with a CORS rule (small, temporary debt; may be refused by the Workloads SCPs, so check that first), or **A**, a Lambda function URL (largest debt: public code on the request path, unmetered cost, hand-written CORS). Both need a new `cdk diff`, a SECURITY.md update and a later migration back to CloudFront. Decision (owner, 2026-12-12): wait for AWS (case 179710392700466).

## Out of scope for now

- Reclamation or levee district data: they do not appear to publish their own flows (see above).
- Predicting flows beyond what an agency forecasts.
- Anything that needs accounts or storage of personal data.

## Related folders

`~/projects/tides` (the sibling and source of the conventions). `maps_Feather_River_locs_onX` and `maps_Sac_River_locs_OnX` are existing river location files; not read for this spec **[VERIFY whether useful]**.

## Next steps

1. Deploy the data service (built and tested in `service/`) once AWS verifies the `rivers-data` account for CloudFront (account decided 2026-12-09; TODO.md has the steps). Owner reads DWR's Conditions of Use.
2. Owner answers the remaining questions at the top.
3. Move `tides` off the legacy USGS service before 2027-02-22.
