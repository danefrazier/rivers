# Testing

## Automated

```sh
npm test           # Vitest unit tests
npm run test:all   # unit tests, then production build
```

`src/lib/readings.test.js` covers, using response shapes copied from the live services on 2026-12-09:

- CDEC dates read as Pacific time in winter (UTC-8) and summer (UTC-7); unreadable dates give `null`.
- CDEC `-9998`/`-9999` become unavail; sensor 1 is stage, 20 is flow; grouping and sorting by time; empty or bad input.
- USGS `-999999` becomes unavail; site code keys; sorting; empty answers.
- `latestValue` skips trailing unavail readings; `formatValue` prints numbers and `unavail`.
- CDEC reservoir sensors (7, 23, 76, 85) get the right kind and keep their sensor number.

`src/lib/stations.test.js` checks `stations.json` (unique IDs, every field present and sane, positions inside California, known roles, sensors and duration codes, no two stations at the same place on one river) and the grouping: rivers and counties north to south, stations downstream, each station listed exactly once, one CDEC request per duration code, and the URL format.

Not yet written (see TODO.md): browser tests with CDEC and USGS faked, and a live check that the real services still answer as assumed.

## Hands-on checklist

Run `npm run dev` and open the page.

- [ ] Page loads with the title "California Rivers" and says live flows are not connected yet.
- [ ] "By river" (default) shows Sacramento, Feather, Yuba, Bear, American in that order, each with its counties, stations listed dam first, then downstream.
- [ ] "By county" shows Shasta, Butte, Nevada, Yuba, Placer, Sacramento in that order; Yuba County lists the Yuba River stations, then Camp Far West on the Bear.
- [ ] Each station ID opens its CDEC station page in a new tab.
- [ ] Notes under each station are readable (Keswick's Trinity water, Oroville's two release numbers).
- [ ] No errors in the browser console.
- [ ] `npm run build && npm run preview` serves the same page.

Grow this list with each feature, written from a user's point of view.
