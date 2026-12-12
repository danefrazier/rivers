# Security

## Data and secrets

- No personal data, no accounts, no storage of anything about visitors.
- No secrets in the repository. `.env*` is ignored by git. AWS credentials stay in the deployer's AWS CLI setup, never here. The data service's address is public (not a secret) and goes in the build settings.
- No sensitive data is kept in this folder (owner confirmed 2026-12-09).

## What outside services see

| Service | Called from | What it sees |
|---|---|---|
| USGS Water Data API (`api.waterdata.usgs.gov`) | the visitor's browser (no API key) | the visitor's IP address and which sites and dates were asked for |
| NOAA National Water Prediction Service (`api.water.noaa.gov`) | the visitor's browser | the visitor's IP address and which gauges were asked for |
| CDEC (`cdec.water.ca.gov`) | the hourly data service job (once deployed); during development, the developer's own Vite dev server | the job's (or developer's) IP address and the stations asked for; never visitors |
| Data service (CloudFront, once deployed) | the visitor's browser | the visitor's IP address and which files were read; CloudFront logging is off |

Terms of use (read 2026-12-09):

- **NWS/NOAA:** public domain; do not imply endorsement by NOAA/NWS, do not alter data and present it as official, use the NWS name and logo only as allowed; "as is", no warranty; request only what is needed and limit retries (about one a minute for an unavailable service). The app labels NWS forecasts and flood stages as NWS's and claims no endorsement.
- **USGS:** recent data are provisional and may be revised; no liability for use. The footer says values are provisional.
- **CDEC/DWR:** DWR's Conditions of Use page refused automated reading; **the owner must read it** (TODO.md) before the data service goes live.

## Headers

`customHttp.yml` sets a Content-Security-Policy (`connect-src` is `'self'`, `api.waterdata.usgs.gov` and `api.water.noaa.gov`), HSTS, `nosniff` and a referrer policy. Add the data service's CloudFront address to `connect-src` after it is deployed, and nothing broader.

## Localhost CDEC forwarder

`vite.config.js` forwards `/cdec` on the **dev server only** (bound to `localhost`) to `https://cdec.water.ca.gov/dynamicapp/req/JSONDataServlet`. Host and path are fixed and only the query string passes, so it cannot be steered to another site. It does not exist in the built site; `vite preview` and Amplify have no proxy.

## Data service (built, not yet deployed)

- No live proxy: an hourly Lambda writes static files; visitors only read them. The upstream (CDEC) and the station and sensor list are fixed in code.
- S3 bucket: all public access blocked, encrypted, TLS only. Only CloudFront reads it (origin access control).
- CloudFront: HTTPS only, GET/HEAD/OPTIONS only; CORS allows only `https://rivers.danefrazier.com`, the Amplify `main` branch address and `http://localhost:5173`; caches vary on `Origin`; nosniff, HSTS, no referrer.
- Lambda permissions: read and write that one bucket; no delete, nothing else.
- Logs kept 14 days. They hold run summaries (counts, failures), nothing about visitors.
- **AWS account:** the data service has its own account (`rivers-data`, `117409109361`) in the owner's AWS Organization, reached through IAM Identity Center (short-lived credentials, MFA), never long-lived keys. CloudFormation there may only create this stack's resources (`service/iam/rivers-cfn-exec.json`), and the deploying role can only use CDK's bootstrap roles, read the stack, run the job and read its logs (`service/iam/rivers-deployer.json`). Organization guardrails (service control policies): region limit (us-west-1/2), CloudTrail protected and logged Organization-wide, no new IAM users or access keys and no attaching admin-level policies (except the SSO admin role).
- **If CloudFront stays blocked, the alternatives and what each gives up (owner asked, 2026-12-12; none is built):**
  - *A, Lambda function URL serving the files:* a public, unauthenticated URL that runs code on every request, so anyone can run up the bill (needs a reserved-concurrency cap), CORS and headers are hand-written, and it is a live code path on the request path rather than static files. Weakest fit with "no live proxy".
  - *B, public S3 bucket (HTTPS REST endpoint with a CORS rule; the S3 website endpoint is HTTP only and the HTTPS site would block it):* no code on the request path, but the bucket is public (the Workloads SCPs may refuse that; not checked), there is no HSTS or compression, no caching, and S3 request and egress charges per visit.
  - Either one needs a new `cdk diff` approved by the owner, an update to this section, `customHttp.yml` `connect-src`, and a later move back to CloudFront (re-privatize the bucket or remove the handler, repoint `VITE_DATA_SERVICE`). CloudFront with a private bucket remains the intended design.
- **Least-privilege IAM** for the deployer and for CloudFormation itself: `service/iam/rivers-deployer.json` and `service/iam/rivers-cfn-exec.json`, explained in `service/README.md` (AWS permissions). The default CDK bootstrap gives CloudFormation AdministratorAccess; the scoped policy replaces that.

## Backend rules

- Preferred: a scheduled job that writes static JSON. Nothing for a visitor to steer.
- Never build an open proxy. If a live proxy is ever used: fixed upstream host, allow-listed station IDs and sensor numbers, caching, rate limiting, CORS only for the app's own hostname.
