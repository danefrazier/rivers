# TODO

## Done

- [x] Starting stations for the Sacramento, Feather, Yuba, Bear and American (SPEC.md, Owner's direction)
- [x] All candidate anadromous streams, plus the Stanislaus, Tuolumne, Merced and San Joaquin at Vernalis
- [x] Stations tracked by river or stream and by county, with how rivers join (`rivers` in `stations.json`)
- [x] Waterway and county pickers; flow chart with legend that hides lines, end-of-line IDs, table
- [x] 9-color palette with per-station pinned colors (Colusa orange); chartreuse and blaze orange checked and rejected
- [x] River level cards above the flow chart: NOAA (flood stages, NWS forecast), CDEC (stage, reservoir elevation) or USGS (gage height)
- [x] County choice limits the level cards to that county's stations
- [x] Feather level gauges at Live Oak, Yuba City and Nicolaus
- [x] Butte Creek, Butte Slough (outfall gates) and Sutter Bypass, as linked waterways
- [x] Colusa Basin Drain (incl. RD 108's Riggs Ranch) and Knights Landing gauges
- [x] Moulton, Colusa, Tisdale and Fremont weirs; Yolo Bypass waterway
- [x] Sacramento split into Upper (Shasta to Colusa, with Bend Bridge, Hamilton City, Ord Ferry, Butte City) and Lower (Colusa to Freeport, with I Street) (owner, 2026-12-09)
- [x] Sacramento Weir (`SSW`) on the Yolo Bypass chart; Yolo Bypass outlet: Toe Drain at Liberty Island (`TOE`, tidally filtered flow)
- [x] Clear Lake (`CKL`) on Cache Creek; reservoir levels for Indian Valley, Camanche, Tulloch, Berryessa; Putah Creek level from USGS
- [x] **Fixed: CDEC is Pacific Standard Time all year.** Summer readings were an hour off (July 2026 Keswick flow changes matched USGS only at UTC-8, correlation 0.987)
- [x] **Moved USGS readings to the new Water Data API** (`api.waterdata.usgs.gov`): the legacy `waterservices.usgs.gov` is throttled since 2026-11-16 and shut down on 2027-02-22
- [x] Data service built and tested (`service/`): hourly job, CDK stack (S3, CloudFront, Lambda, schedule); app reads it when `VITE_DATA_SERVICE` is set. Not yet deployed (see Waiting on the owner)
- [x] Browser tests (`npm run test:e2e`, real Chrome, services faked) and a live check of CDEC, NOAA, USGS and the data service (`npm run test:live`)
- [x] Station checker against CDEC (`npm run stations:check`): all 88 stations matched on 2026-12-09
- [x] Confirmed releases: Oroville sensor 85 (= CDEC `THA`), Whiskeytown sensor 85 (≈ Clear Creek near Igo over 30 days), Tulloch daily outflow (≈ Orange Blossom Bridge over 30 days)
- [x] Confirmed: the Butte Slough outfall gates are at Ward's Boat Landing (2701 Butte Slough Rd, Colusa; about 150 m from `BSO`/`SBS`)
- [x] Closed: Knights Landing gate openings are not published as a CDEC sensor (stage only); Longbridge gauge faulty since 2017; RD 1500 pump station shut down 2017; Englebright hourly outflow ended 1995 (daily used); Camp Far West flow ended 2018; Cache Slough at Liberty Island ended 2025-12-31; Battle Creek location (below Coleman hatchery, NOAA COTC1)
- [x] Terms of use read: NWS (public domain; no implied endorsement; do not alter and present as official; limit retries), USGS (provisional data, no liability). DWR's page refused automated reading (see below)
- [x] Amplify builds from `main` succeed; rivers.danefrazier.com is AVAILABLE and serving

## Waiting on the owner

- [ ] **Data service deploy** (planned for its own `rivers-data` account: `~/projects/aws-accounts/PLAN.md`, Phase 4): confirm the AWS account (the CLI's default user is `cdfw-led-deploy`; this is a personal project) and give the deploying user CloudFormation rights. Then: `cdk diff`, owner approves, `cdk deploy`, set `VITE_DATA_SERVICE`, add the URL to `customHttp.yml`. Steps in `service/README.md`. Least-privilege policies for the new IAM user and for CloudFormation are in `service/iam/` (validate with IAM Access Analyzer before applying)
- [ ] Read DWR's Conditions of Use for CDEC data: https://www.water.ca.gov/Conditions-of-Use
- [ ] USGS API key (sign up at https://api.waterdata.usgs.gov/signup) if the keyless limit is hit; then move USGS fetching into the data service so the key is not in the browser
- [ ] What to learn from the flow (migration or spawning flows, flood watch, bypasses)
- [ ] Water temperature: wanted? (CDEC sensor 25 at Butte Creek near Chico and Durham; the Toe Drain also reports it)
- [ ] `tides` also calls `waterservices.usgs.gov` (river flow card): it will stop working on 2027-02-22 unless moved to the new API

## Needs someone outside

- [ ] Live Oak (`FLO`) readings look erratic: ask Sutter County whether the gauge is reliable
- [ ] Local pump sites (Sunset Pumps, Rock Dam, Northgate, Yuba City boat ramp): does a district or county publish readings?
- [ ] Sutter Bypass pumping-plant gauges `SB1`–`SB3`: east or west borrow channel? (CDEC does not say; DWR Sutter Maintenance Yard)
- [ ] Weir spill sensors: does CDEC's placeholder mean "not spilling"? (DWR)
- [ ] Colusa Weir level stuck at 59.5 ft for 30 days on CDEC and NOAA: confirm it is the gauge's floor (DWR)
- [ ] Putah Creek (Solano County Water Agency) `PTF` exact location; Mormon Slough as the Calaveras fish-flow gauge

## Build

- [ ] Data service alarm (email if the hourly job fails), once deployed
- [ ] Flood-watch notes from tides (SPEC.md) once a high-water event happens
