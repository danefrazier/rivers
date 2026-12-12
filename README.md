# California Rivers

River levels and flows in California from the Central Coast and San Joaquin Valley north (growing region by region from the south), starting with the anadromous rivers of the Delta watershed. Data from DWR's CDEC, USGS and NOAA's National Water Prediction Service. Sibling of `tides` (https://tides.danefrazier.com).

**Status:** early build. Pick a county and a waterway and the page shows the river level at each station (with NWS flood stages and forecast where NOAA has them), then charts measured flow at every station on it, upstream to downstream, with tributaries where they join and where the water goes next (for example the Feather from Oroville to the Sacramento at Verona, or Butte Creek through Butte Slough and the Sutter Bypass). Choosing a county narrows the waterway list and the level cards to that county; or switch "Filter by" to pick a waterway first and then one of the counties it runs through. 186 stations on 78 waterways (the Sacramento is split into Upper and Lower), including the weirs and the Sutter and Yolo bypasses. 2026-12-12: the list now reaches the San Joaquin Valley (San Joaquin, Kings, Kaweah, Tule, Fresno, Chowchilla) and the Central Coast (Salinas, Carmel, Pajaro, San Benito), then the Bay Area, Napa, Sonoma and Marin (Russian, Dry Creek, Napa, Lagunitas, San Lorenzo, Coyote, Guadalupe, Alameda), then the North Coast (Navarro, Noyo, Eel with its forks, Van Duzen, Mad, Mattole, Redwood, Smith, Klamath with Shasta, Scott, Salmon and Indian, Trinity), the east slope (Truckee and Little Truckee, the Carson forks, East Walker) and the tidal Delta channels (reversing flow drawn in red, with a REVERSING TIDAL FLOW note); NOAA flood stages now show for 65 more stations, with a bold ABOVE FLOOD STAGE note when a river is over minor flood stage. The Feather is split into Upper (Butte) and Lower (Sutter and Yuba) reaches.

Sources: NOAA (levels, flood stages, forecasts) and USGS (Water Data API) are read from the browser, so they work on the deployed site. CDEC cannot be read from a browser: **on localhost** the dev server forwards CDEC requests; **on the deployed site** CDEC readings need the data service (`service/`), which is built and tested but **not yet deployed** (see TODO.md). See [SPEC.md](SPEC.md).

## Run it

Requires Node 26.

```sh
npm install
npm run dev              # local dev server (forwards CDEC on localhost)
npm test                 # unit tests (Vitest)
npm run test:e2e         # browser tests (needs Google Chrome)
npm run test:all         # unit and browser tests, then a production build
npm run test:live        # live check of CDEC, NOAA, USGS (network)
npm run stations:check   # compare stations.json with CDEC
```

Data service (in `service/`, see [service/README.md](service/README.md)):

```sh
cd service && npm install
node job/local-run.js /some/folder   # run the hourly job against live CDEC, no AWS
```

## Documents

- [SPEC.md](SPEC.md): verified facts about the data sources, open questions, proposed design
- [DOCUMENTATION.md](DOCUMENTATION.md): how the code is laid out and how data flows
- [TESTING.md](TESTING.md): automated tests and the hands-on checklist
- [SECURITY.md](SECURITY.md): what outside services see, headers, rules for the backend
- [TODO.md](TODO.md): what's next
- [CLAUDE.md](CLAUDE.md): working rules for Claude Code

Code: https://github.com/danefrazier/rivers. Hosting: AWS Amplify app `d5guxeme731au`, releasing from `main` to rivers.danefrazier.com.
