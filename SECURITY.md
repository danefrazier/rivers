# Security

## Data and secrets

- No personal data, no accounts, no storage of anything about visitors.
- No secrets in the repository. `.env*` is ignored by git. AWS credentials for the future backend live in AWS, never here.
- No sensitive data is kept in this folder (owner confirmed 2026-12-09).

## What outside services see

| Service | Called from | What it sees |
|---|---|---|
| USGS (`waterservices.usgs.gov`) | the visitor's browser (planned) | the visitor's IP address and which sites and dates were asked for |
| CDEC (`cdec.water.ca.gov`) | the scheduled AWS job only (planned) | the AWS job's IP address and the allow-listed stations; never visitors |

Terms of use for CDEC/DWR and USGS: **[VERIFY]** before release.

## Headers

`customHttp.yml` sets a Content-Security-Policy (`connect-src` is `'self'` and USGS only), HSTS, `nosniff` and a referrer policy. Add the app's CloudFront host to `connect-src` when the backend exists, and nothing broader.

## Backend rules

- Preferred: a scheduled job that writes static JSON. Nothing for a visitor to steer.
- Never build an open proxy. If a live proxy is ever used: fixed upstream host, allow-listed station IDs and sensor numbers, caching, rate limiting, CORS only for the app's own hostname.
