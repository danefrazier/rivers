# California Rivers

River levels and flows in Northern California, focused on the anadromous rivers that drain to the Delta. Data from DWR's CDEC, USGS and NOAA's National Water Prediction Service. Sibling of `tides` (https://tides.danefrazier.com).

**Status:** early build. Pick a county and a waterway and the page shows the river level at each station (with NWS flood stages and forecast where NOAA has them), then charts measured flow at every station on it, upstream to downstream, with tributaries where they join and the river below the confluence (for example the Feather from Oroville to the Sacramento at Verona). Choosing a county narrows the waterway list and the level cards to that county. 73 stations on 27 Northern California anadromous rivers and streams that drain to the Delta. Data come from CDEC, USGS and NOAA's National Water Prediction Service (levels, flood stages, forecasts; readable from the browser, so it works on the deployed site too). **On localhost** the dev server forwards CDEC requests; **on the deployed site** CDEC stations show USGS readings where the station has a USGS gauge, otherwise unavail, until the data service is built. See [SPEC.md](SPEC.md).

## Run it

Requires Node 26.

```sh
npm install
npm run dev        # local dev server
npm test           # unit tests (Vitest)
npm run test:all   # tests, then a production build
```

## Documents

- [SPEC.md](SPEC.md): verified facts about the data sources, open questions, proposed design
- [DOCUMENTATION.md](DOCUMENTATION.md): how the code is laid out and how data flows
- [TESTING.md](TESTING.md): automated tests and the hands-on checklist
- [SECURITY.md](SECURITY.md): what outside services see, headers, rules for the backend
- [TODO.md](TODO.md): what's next
- [CLAUDE.md](CLAUDE.md): working rules for Claude Code

Code: https://github.com/danefrazier/rivers. Hosting: AWS Amplify app `d5guxeme731au`, releasing from `main` to rivers.danefrazier.com.
