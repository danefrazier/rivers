# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Early build (2026-12-12): 186 stations on 78 waterways in `src/data/stations.json` (tracked by river and county, with how waterways join; the Sacramento is split into Upper and Lower reaches), and a page that shows river level per station (NOAA, with flood stages and NWS forecast; else USGS or CDEC) and charts measured flow along a chosen waterway. CDEC needs the data service (`service/`: hourly Lambda → S3 → CloudFront), which is built and tested but **not deployed**; until then the deployed site shows NOAA and USGS readings only, and localhost forwards CDEC through the Vite dev server. Scope (owner, 2026-12-12): "full north", every California river with flow data from the Central Coast and San Joaquin Valley northward, added region by region from the south; gauges below dams and at confluences first, mid-river gauges too if they report all year (a gauge that went dark is noted, not added); rivers that only feed a reservoir (the Pit above Shasta) wait. Done so far: the Delta watershed north of Sacramento County, the San Joaquin Valley, the Central Coast and the Bay Area, the North Coast to the Klamath and Trinity, the east slope and the tidal Delta channels (`tidal: true`: negative flow is drawn in red with a REVERSING TIDAL FLOW note). NOAA gauges are matched to stations by position. The Feather is split into Upper and Lower reaches like the Sacramento. A USGS "latest" value can be years old: always check its timestamp as well as a year of daily values. Read `SPEC.md` first: it holds the verified facts about CDEC and USGS, the open questions for the owner, and the proposed design. Anything marked **[VERIFY]** there is unchecked. `DOCUMENTATION.md` describes the code; `TODO.md` lists what's next.

## Commands

React + Vite, Node 26. `npm run dev`, `npm test` (Vitest), `npm run test:e2e` (Chrome), `npm run test:all` (unit + browser tests, then build; run before every commit), `npm run test:live`, `npm run stations:check`. Data service: `service/` (its own package; CDK).

Facts that bite: CDEC dates are Pacific Standard Time all year; USGS is read from `api.waterdata.usgs.gov` (the legacy `waterservices.usgs.gov` shuts down 2027-02-22); at most 9 lines per chart (palette).

AWS: the data service goes in its own account `rivers-data` (`117409109361`), deployed with the IAM Identity Center profile `rivers` (permission set `RiversDeployer`); never with the CLI's old default credentials (IAM user `cdfw-led-deploy`, keys deactivated 2026-12-10; always pass `--profile`). The site stays in Amplify in account `092724598738`. Status 2026-12-12: owner approved the `cdk diff`; AWS Support says CloudFront is enabled (activation up to 24 h), but deploys on 12-11 and 12-12 still failed at CloudFront and rolled back cleanly; retry later (TODO.md). Before any later stack change, show the owner the `cdk diff`.

No sensitive data is kept in this folder (owner confirmed 2026-12-09).

Code lives at https://github.com/danefrazier/rivers.git (`origin`, branch `main`). Hosting: AWS Amplify app `d5guxeme731au`, domain rivers.danefrazier.com; a push to `main` releases. Build settings are in `amplify.yml` (Node 26 LTS, installed with `libatomic` first), not the Amplify console.

## Why it exists

Split out of `~/projects/tides` on 2026-12-09. Tides keeps tides, waves and water level at the big gauges. This project covers rivers, bypasses and weirs, mainly the anadromous rivers, using DWR's CDEC and USGS.

## The constraint that shapes it

CDEC (DWR) sends no CORS header, so a browser cannot read it directly. A small AWS backend is needed: the data service in `service/` (a scheduled job that writes JSON to S3 behind CloudFront). USGS, NOAA and Open-Meteo can be called from the browser. Never build an open proxy.

## Conventions (from tides)

- Before committing a major change: update every document, run all tests, then ask the owner "Commit and push?" and wait.
- A push to `main` is a release on AWS Amplify (once set up).
- Missing data shows as "unavail" and charts drop to a marked floor; never hide it and never plot CDEC's `-9998` or `-9999` placeholders as numbers.
- Label honestly: say what is measured, forecast, modelled or estimated.
