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
- [x] Station checker against CDEC (`npm run stations:check`): all 88 stations matched on 2026-12-09, all 105 CDEC stations on 2026-12-12
- [x] Confirmed releases: Oroville sensor 85 (= CDEC `THA`), Whiskeytown sensor 85 (≈ Clear Creek near Igo over 30 days), Tulloch daily outflow (≈ Orange Blossom Bridge over 30 days)
- [x] Confirmed: the Butte Slough outfall gates are at Ward's Boat Landing (2701 Butte Slough Rd, Colusa; about 150 m from `BSO`/`SBS`)
- [x] Closed: Knights Landing gate openings are not published as a CDEC sensor (stage only); Longbridge gauge faulty since 2017; RD 1500 pump station shut down 2017; Englebright hourly outflow ended 1995 (daily used); Camp Far West flow ended 2018; Cache Slough at Liberty Island ended 2025-12-31; Battle Creek location (below Coleman hatchery, NOAA COTC1)
- [x] Terms of use read: NWS (public domain; no implied endorsement; do not alter and present as official; limit retries), USGS (provisional data, no liability). DWR's page refused automated reading (see below)
- [x] Amplify builds from `main` succeed; rivers.danefrazier.com is AVAILABLE and serving
- [x] Build settings moved into `amplify.yml` (Node 26 LTS; job 12, 2026-12-10); they used to live only in the Amplify console
- [x] AWS set up for the data service (2026-12-09/10): own account `rivers-data` in the owner's Organization, IAM Identity Center profiles, scoped CDK bootstrap and `RiversDeployer`; the old `cdfw-led-deploy` key is deactivated (`~/projects/aws-accounts/PLAN.md`)

- [x] **Full north, first batch (2026-12-12):** 25 stations: San Joaquin Valley (San Joaquin Friant to Newman, Salt and Mud Sloughs, Merced Falls and Cressy, Kings, Kaweah, Tule, Fresno, Chowchilla) and the Central Coast (Salinas, Arroyo Seco, Carmel, Pajaro, San Benito). USGS-only gauges get `U` IDs (`usgsOnly`). San Joaquin chart is at the 9-line cap, so Stevinson `SJS` was left off
- [x] Closed: Mokelumne below Camanche has no reporting gauge (Camanche `CMN`, `MOK`, `SMR` and `NMR` have no hourly reading on 2026-12-12; the North Fork gauges `M11`, `M38`, `MBT`, `M46` report but are above Pardee)

- [x] **Full north, second batch (2026-12-12):** 23 stations in the Bay Area, Napa, Sonoma and Marin (Russian River with Dry and Mark West Creeks, Napa, Lagunitas, San Lorenzo, Pajaro at Watsonville, Coyote, Guadalupe, Alameda, South Fork Gualala)
- [x] **Full north, third batch (2026-12-12):** 28 stations on the North Coast: Navarro, Noyo, Eel (with Middle and South Forks, Van Duzen), Mad, Redwood Creek, Mattole, Smith, Klamath (with Shasta, Scott, Salmon, Indian), Trinity (with South Fork)
- [x] Sacramento tributaries checked (2026-12-12): added the Battle Creek forks; Vina Bridge `VIN` and the Feather fish barrier `TFB` wait for room on charts at the 9-line cap (split the Feather into Upper and Lower?)
- [x] East slope (2026-12-12): Truckee, Little Truckee, East and West Fork Carson, East Walker (Susan River left out: only 199 daily values)
- [x] Delta channels (2026-12-12): two tidal waterways with reversing flow drawn in red. Dark gauges left out (Georgiana, Steamboat, Sutter Sloughs, North Mokelumne, Mokelumne at Andrus Island, Holland Cut, Quimby, False River)
- [x] Feather split into Upper and Lower, `TFB` added; NOAA gauges for 65 stations; bold ABOVE FLOOD STAGE note (owner, 2026-12-12)

- [x] **Filter feature (owner, 2026-12-12):** "Filter by" toggle: county then waterway (default), or waterway then county (county list limited to the counties the waterway runs through)

## Waiting on the owner

- [ ] **Data service deploy, blocked on AWS** (CloudFront account verification). Everything is set up in the `rivers-data` account `117409109361` (CDK bootstrapped with the scoped `rivers-cfn-exec` policy; `RiversDeployer` permission set; CLI profile `rivers`; `cdk diff` approved by the owner). The first `cdk deploy` (2026-12-09) failed at CloudFront: "Your account must be verified before you can add new CloudFront resources" (request ID e3ae5e21-07c1-4b72-8c2f-36ae2e446689); stack rolled back cleanly (`ROLLBACK_COMPLETE`, nothing left). To do:
  1. **Done 2026-12-10, waiting on AWS:** owner opened AWS Support case 179692391800997 (from the management account); on 2026-12-10 AWS passed it to its CloudFront team and will reply by email (Account and billing, free) from rivers-data asking to verify it for CloudFront (text in `~/projects/aws-accounts/PLAN.md`, Phase 4)
     - **2026-12-11:** AWS Support resolved the case: CloudFront is enabled on the account, but activation can take up to 24 hours. A deploy the same day still failed with the same error (request ID d9232ad9-03ce-4f5b-ba13-f90930e71610) and rolled back cleanly. Retry after the 24 hours are up, on or after 2026-12-12; AWS says no new case is needed before then
     - **2026-12-12:** five deploys (12-09, 12-11, and three on 12-12) failed with the same 403 after AWS said CloudFront was enabled. The first case (179692391800997) was opened from the management account, so AWS may have enabled the wrong account. Owner opened a second case, **179710392700466, from rivers-data** (117409109361), asking AWS to enable CloudFront there specifically (latest request ID 9fad9bdb-96d5-43a5-8ad8-b62647635a8b). Waiting on AWS's email; first case can be reopened until about 2026-12-25
     - **Decision 2026-12-12:** wait for AWS. Fallbacks if it takes more than about three days (first check whether the SCPs allow a public bucket): B, public S3 over HTTPS with CORS; A, Lambda function URL. Trade-offs in SECURITY.md and SPEC.md
  2. Once verified: `cd service && AWS_PROFILE=rivers npx cdk deploy` (CDK clears the rolled-back stack itself)
  3. Invoke the job once; set `VITE_DATA_SERVICE` on the Amplify branch (account `…738`, profile `sites-deploy`, which may update Amplify branches); add the URL to `customHttp.yml`; `npm run test:live`; ask the owner before committing
  4. Remove the `admin` assignment from rivers-data (owner's least-privilege decision), leaving `RiversDeployer` and `ViewOnly`
- [ ] **Next regions (owner, 2026-12-12):** east slope (Truckee, Carson, Walker, Susan River); the Big and Gualala main stems; Vina Bridge `VIN` (Upper Sacramento is still at the 9-line cap); the Donner, Prosser and Martis Creeks on the Truckee. Tuolumne, Stanislaus and Mokelumne have nothing to add below their dams (the rest feed reservoirs or are tiny). Skip reservoir-feeding rivers (Pit) for now. NOAA gauge list for the new rivers still to do. Notes below are the original plan.
- [ ] **Widen the scope south and to the coast (owner, 2026-12-12):** add the counties along an approximate east-west line through Tulare, Fresno, Merced and Monterey, plus every county north of it that has flow data (San Joaquin, Kings and others). This drops "drains to the Delta" from `SPEC.md` scope. **Decided 2026-12-12: "full north"** (Smith, Klamath, Trinity, Eel, Russian and the rest of the North Coast, Bay Area, Central Coast, east slope, San Joaquin Valley incl. Kings; sources beyond CDEC: NOAA, USGS). **Priority rule (owner): gauges below dams and just above or below confluences with other rivers matter most; pick those first on every river.** Inventory 2026-12-12 (scratch, not committed): about 208 CDEC stations north of the line with an hourly reading in the last 10 days (167 not yet in `stations.json`), and about 361 California USGS gauges reporting discharge (14 already ours), found with the Water Data API `latest-continuous` collection. NOAA gauges (flood stages, NWS forecast) still to list. Plan: (1) inventory script: CDEC station table and the USGS API by county, keep stations with a reading in the last 30 days; (2) group by waterway and mark anadromous ones; (3) add by region in batches, lowest-dam release plus key gauges per river; (4) region grouping in the waterway picker; (5) data service size check, then docs, `stations:check` and tests per batch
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
