# California Rivers

River, bypass and weir flows in California, focused on the anadromous rivers. Data from DWR's CDEC and from USGS. Sibling of `tides` (https://tides.danefrazier.com).

**Status:** early build. 49 starting stations on 24 Northern California anadromous rivers and streams that drain to the Delta (lowest dam's release where there is one, then the gauges below it), listed by river or by county. Live flows are not connected yet. Parsing for CDEC and USGS readings is written and tested. See [SPEC.md](SPEC.md).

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
