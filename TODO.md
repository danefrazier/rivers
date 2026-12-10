# TODO

## Done (2026-12-09)

- [x] Starting stations for the Sacramento, Feather, Yuba, Bear and American (SPEC.md, Owner's direction)
- [x] All candidate anadromous streams, plus the Stanislaus, Tuolumne, Merced and San Joaquin at Vernalis
- [x] Stations tracked by river or stream and by county, with how rivers join (`rivers` in `stations.json`)
- [x] Waterway and county pickers; flow chart with legend that hides lines, end-of-line IDs, table
- [x] 9-color palette with per-station pinned colors (Colusa orange); chartreuse and blaze orange checked and rejected
- [x] River level cards above the flow chart: NOAA (flood stages, NWS forecast) or CDEC (stage, reservoir elevation)
- [x] County choice limits the level cards to that county's stations
- [x] Feather level gauges at Live Oak, Yuba City and Nicolaus
- [x] Butte Creek, Butte Slough (outfall gates) and Sutter Bypass stations, as three linked waterways
- [x] Colusa Basin Drain waterway (Hwy 20, Riggs Ranch (RD 108), Knights Landing gates and Ridge Cut) and Sacramento River at Knights Landing
- [x] Fremont Weir and Yolo Bypass waterway (Big Notch gate, Woodland, Lisbon), linked from Cache Creek, Putah Creek and the Colusa Basin Drain
- [x] Moulton, Colusa and Tisdale weirs (NOAA levels with crest lines, CDEC spill flow) on the Butte Slough and Sutter Bypass charts
- [x] Sacramento Slough at Karnak: no live gauge (CDEC `SSK` ended 2014, USGS 11391100 ended 2004)
- [x] Confirmed: Oroville sensor 85 is the Feather's total release (equals CDEC `THA`)
- [x] Confirmed: CDEC time zone in winter is Pacific (matched against USGS)
- [x] Fixed: daily CDEC values were dated a day late (parser used `obsDate`)
- [x] Fixed: Orange Blossom Bridge position (from NOAA; CDEC's was wrong)
- [x] Amplify app created (`d5guxeme731au`); domain rivers.danefrazier.com assigned by owner

## Waiting on the owner (SPEC.md, Questions)

- [ ] What to learn from the flow (migration or spawning flows, flood watch, bypasses)
- [ ] Water temperature: wanted? (CDEC sensor 25 reports at Butte Creek near Chico and Durham; check other stations)
- [ ] How current the data must be
- [ ] Bend Bridge back on the Sacramento chart (needs a 10th line: swap a station or split the river)

## Verify

- [ ] CDEC's time zone in summer (daylight or standard); adjust `cdecDateToEpoch` if needed
- [ ] Live Oak (`FLO`) readings look erratic: ask Sutter County whether the gauge is reliable
- [ ] Local pump sites (Sunset Pumps, Rock Dam, Northgate, Yuba City boat ramp): does a district or county publish readings?
- [ ] Englebright (ENG 23) and Camp Far West (CFW 20) returned no hourly rows: seasonal, or gone?
- [ ] Stations flagged [VERIFY] in `stations.json` notes: Whiskeytown sensor 85, Tulloch as the Stanislaus release, Battle Creek and Putah (PTF) locations, Mormon Slough for the Calaveras, Berryessa returning no data, Clear Lake for Cache Creek
- [ ] A gauge below Camanche (Mokelumne) and Black Butte (Stony): none found on CDEC, USGS or NOAA
- [ ] Find the Sacramento Weir (spills to the Yolo Bypass at West Sacramento)
- [ ] Yolo Bypass outlet to the Delta (Cache Slough, Liberty Island, Toe Drain): add gauges?
- [ ] Colusa Basin Drain: gate-opening readings at the Knights Landing outfall (CDEC notes % up); which sensor?
- [ ] Butte Slough outfall gates (`BSO`/`SBS`): is this Ward's Landing?
- [ ] Sutter Bypass pumping-plant gauges `SB1`–`SB3`: east or west borrow channel?
- [ ] Sutter Bypass stations with no data: Longbridge (`LNB`), RD 1500 pump (`SBP`)
- [ ] Weir spill sensors: confirm that CDEC's placeholders mean "not spilling"
- [ ] Colusa Weir level stuck at 59.5 ft for 30 days: gauge floor?
- [ ] Terms of use: CDEC/DWR, USGS, NOAA

## Build

- [ ] Confirm the Amplify build from `main` and the domain after the next push
- [ ] Data service (scheduled job writing CDEC JSON to S3 + CloudFront) so the deployed site shows CDEC stations; today it shows NOAA levels and USGS-backed flows only
- [ ] Browser tests with CDEC, USGS and NOAA faked; a live check that the real services still answer as assumed
- [ ] Station metadata script producing `stations.json`, with hand corrections
- [ ] Level for Indian Valley, Putah Creek, Camanche, Tulloch (no gauge found); YRE has CDEC stage only
- [ ] More tributaries on the Sacramento chart (9 lines at most per chart): small multiples or a station picker
- [ ] Flood-watch notes from tides (SPEC.md) once a high-water event happens
