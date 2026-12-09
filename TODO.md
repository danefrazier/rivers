# TODO

## Done

- [x] Starting stations for the Sacramento, Feather, Yuba, Bear and American (SPEC.md, Owner's direction)
- [x] Track stations by river or stream and by county
- [x] CDEC time zone in winter is Pacific (matched against USGS)
- [x] Added all candidate anadromous streams plus the Stanislaus, Tuolumne, Merced and San Joaquin at Vernalis (owner, 2026-12-09)
- [x] Amplify app created (`d5guxeme731au`); domain rivers.danefrazier.com being assigned by owner

## Waiting on the owner (SPEC.md, Questions)

- [ ] What to learn from the flow
- [ ] Flow only, or also stage and water temperature
- [ ] How current the data must be

## Verify

- [ ] CDEC's time zone in summer (daylight or standard); adjust `cdecDateToEpoch` if needed
- [ ] Oroville sensor 85 is the Feather's total release (ask DWR)
- [ ] Englebright (ENG 23) and Camp Far West (CFW 20) returned no hourly rows: seasonal, or gone?
- [ ] Stations flagged [VERIFY] in `stations.json` notes: Whiskeytown sensor 85, Tulloch as the Stanislaus release, OBB's position (CDEC puts it near Stockton), Battle Creek and Putah (PTF) locations, Mormon Slough for the Calaveras, Berryessa returning no data, Clear Lake for Cache Creek
- [ ] A gauge below Camanche (Mokelumne) and Black Butte (Stony): none found on CDEC or USGS
- [ ] Station list for the chosen rivers on CDEC's own pages; find the Sacramento Weir; Sutter Bypass (`SBP`) sensors
- [ ] CDEC/DWR and USGS terms of use
- [ ] NOAA CNRFC forecasts and flood stages: coverage, format, browser access

## Build

- [ ] Decide scheduled job vs. live proxy; set up the AWS backend (S3 + CloudFront)
- [ ] Station metadata script producing `stations.json`, with hand corrections
- [ ] Browser tests with CDEC and USGS faked; live check script
- [ ] Confirm the first Amplify build from `main` and the domain
- [ ] Live latest flow and 24 hour change on the station list
- [ ] Features 1-6 from SPEC.md
