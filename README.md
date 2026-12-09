# California Rivers

River, bypass and weir flows in California, focused on the anadromous rivers. Data from DWR's CDEC and from USGS. Sibling of `tides` (https://tides.danefrazier.com).

**Status:** early build. Starting stations are chosen for the Sacramento, Feather, Yuba, Bear and American rivers (lowest dam's release plus the first gauge below it), and the page lists them by river or by county. Live flows are not connected yet. Parsing for CDEC and USGS readings is written and tested. See [SPEC.md](SPEC.md).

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

Code: https://github.com/danefrazier/rivers
