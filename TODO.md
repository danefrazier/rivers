# TODO

## Done

- [x] Starting stations for the Sacramento, Feather, Yuba, Bear and American (SPEC.md, Owner's direction)
- [x] Track stations by river or stream and by county
- [x] CDEC time zone in winter is Pacific (matched against USGS)

## Waiting on the owner (SPEC.md, Questions)

- [ ] Which other anadromous streams to add (candidate list in SPEC.md); are San Joaquin tributaries in scope
- [ ] What to learn from the flow
- [ ] Flow only, or also stage and water temperature
- [ ] Hostname (e.g. `rivers.danefrazier.com`)
- [ ] How current the data must be

## Verify

- [ ] CDEC's time zone in summer (daylight or standard); adjust `cdecDateToEpoch` if needed
- [ ] Oroville sensor 85 is the Feather's total release (ask DWR)
- [ ] Englebright (ENG 23) and Camp Far West (CFW 20) returned no hourly rows: seasonal, or gone?
- [ ] Station list for the chosen rivers on CDEC's own pages; find the Sacramento Weir; Sutter Bypass (`SBP`) sensors
- [ ] CDEC/DWR and USGS terms of use
- [ ] NOAA CNRFC forecasts and flood stages: coverage, format, browser access

## Build

- [ ] Decide scheduled job vs. live proxy; set up the AWS backend (S3 + CloudFront)
- [ ] Station metadata script producing `stations.json`, with hand corrections
- [ ] Browser tests with CDEC and USGS faked; live check script
- [ ] Set up AWS Amplify hosting from `main`
- [ ] Live latest flow and 24 hour change on the station list
- [ ] Features 1-6 from SPEC.md
