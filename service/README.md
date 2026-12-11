# Data service

CDEC (DWR) sends no CORS header, so a browser cannot read it. This service copies the CDEC readings the site uses to an S3 bucket every hour and serves them through CloudFront. Visitors only ever read static files; there is no live proxy.

```
EventBridge (every hour) → Lambda (service/job/handler.js) → S3 (private) → CloudFront (CORS for the site only) → browser
```

- **What it fetches:** every CDEC series in `src/data/stations.json`: flow sensors of CDEC stations and CDEC level sensors (`planSeries()` in `job/collect.js`). 165 series on 2026-12-09.
- **How:** one CDEC request per duration code (H, E, D) and group of 20 stations. Each run refetches the last 3 days and merges into the stored file (so CDEC corrections are picked up), keeping 32 days. A series with no file yet gets a 32-day backfill first.
- **Files:** `cdec/<station>-<sensor>-<duration>.json` = `{ id, num, dur, generated, points: [[epochMs, value|null], …] }`, and `status.json` = `{ generated, series, written, failures, keepDays }`. About 4 MB in all; the largest file about 72 KB.
- **Measured locally against live CDEC (2026-12-09):** backfill of all 165 series took 14 requests and 27 seconds; each hourly refresh after that, 8 requests and about 5 seconds.
- **If CDEC fails:** that group's files are left as they were. The site warns when `status.json` is more than 3 hours old.
- **Times:** CDEC is Pacific Standard Time all year; files store epoch milliseconds.

## Infrastructure (CDK, `infra/stack.js`)

| Resource | Settings |
|---|---|
| S3 bucket | all public access blocked, S3-managed encryption, TLS only; deleted with the stack (it is only a copy of public data) |
| CloudFront | origin access control to the bucket, HTTPS only, GET/HEAD/OPTIONS, 10-minute cache, CORS for `https://rivers.danefrazier.com`, `https://main.d5guxeme731au.amplifyapp.com` and `http://localhost:5173`, nosniff, HSTS, no referrer |
| Lambda | Node.js 22, arm64, 512 MB, 5-minute timeout; may read and write (not delete) the bucket only |
| Schedule | EventBridge rule, every hour |
| Logs | 14-day retention |

Expected cost: about $1 a month or less at low traffic (Lambda and EventBridge within the free tier; S3 writes about $0.10; logs cents). Check current AWS prices before relying on this.

## AWS permissions (`iam/`)

Written for the **`rivers-data` account `117409109361`** (its own account in the owner's AWS Organization, created 2026-12-09; plan in `~/projects/aws-accounts/PLAN.md`), region `us-west-2` and CDK's default bootstrap qualifier `hnb659fds`; change those three if the stack goes elsewhere. Neither file was checked by IAM Access Analyzer (the current user may not call it): run `aws accessanalyzer validate-policy --policy-type IDENTITY_POLICY --policy-document file://iam/<file>.json` as an administrator before applying.

- **`iam/rivers-deployer.json`**: the IAM user (or SSO permission set) that runs this project. It can only assume CDK's bootstrap roles (for `cdk diff` and `cdk deploy`), read the `RiversData` stack's outputs, invoke the job and read its logs. Used as an IAM Identity Center permission set (`RiversDeployer`) on rivers-data.
- **`iam/rivers-site-amplify.json`**: the site itself stays in account `092724598738` (Amplify app `d5guxeme731au`), so setting `VITE_DATA_SERVICE` (`amplify:UpdateBranch`) and reading builds happen there: use the `sites-deploy` profile (permission set `SitesDeployer`, which already allows this for the existing apps). `iam/rivers-site-amplify.json` is the narrower policy if a rivers-only role is ever wanted. Amplify builds themselves run under Amplify's own service role. The site only reads the public CloudFront address, so the two accounts need nothing else from each other.
- **`iam/rivers-cfn-exec.json`**: what CloudFormation may do when deploying this stack, derived from the synthesized template (bucket and bucket policy, auto-delete helper, CloudFront distribution, origin access control, cache and response-headers policies, two Lambda functions and their roles, log group, hourly rule). The default bootstrap gives CloudFormation **AdministratorAccess** instead, so anyone who can deploy could create anything. To use the scoped policy, an administrator creates it as a managed policy named `rivers-cfn-exec` and re-bootstraps once:

  ```sh
  npx cdk bootstrap aws://117409109361/us-west-2 --cloudformation-execution-policies arn:aws:iam::117409109361:policy/rivers-cfn-exec
  ```

  This replaces the execution policy for **every** CDK app in that account and region. Do not do it in an account where other CDK stacks (for example CDFW work) deploy; use a separate account for rivers instead, where a fresh bootstrap with this policy is clean.
- **Bootstrapping** (first time, or the re-bootstrap above) needs administrator rights once; it is not something the deployer user can do.
- Prefer IAM Identity Center (SSO) or other short-lived credentials over a long-lived access key. Never put keys in this repository.
- The stack's own roles need nothing from you: the job may read and write its one bucket (no delete); CloudFront reads the bucket through origin access control.

## Commands (run in `service/`)

```sh
npm install
node job/local-run.js /some/folder     # run the job against live CDEC, writing files to a folder (no AWS)
CDK_DEFAULT_ACCOUNT=000000000000 npx cdk synth --quiet   # build the CloudFormation template offline
npx cdk diff                           # compare with what is deployed (needs AWS credentials)
npx cdk deploy                         # deploy (needs AWS credentials; the owner approves first)
```

## After the first deploy

1. Note the `DataServiceUrl` output (`https://<id>.cloudfront.net`).
2. Invoke the job once so the files exist before the first hourly run: `aws lambda invoke --function-name <JobName output> /dev/stdout`.
3. Set `VITE_DATA_SERVICE` to that URL for the site build (Amplify environment variable, or `.env.production`).
4. Add the URL to `connect-src` in `customHttp.yml`.
5. `VITE_DATA_SERVICE=<url> npm run test:live` from the repo root.

## Open before deploying

- **Blocked (2026-12-09; support case 179692391800997 passed to AWS's CloudFront team 2026-12-10):** the first deploy failed because AWS requires new accounts to be verified before they can create CloudFront distributions; the owner opens a support case. The stack rolled back with nothing left; `cdk deploy` again once AWS confirms.
- Account decided: `rivers-data` (`117409109361`). Deploy with an IAM Identity Center profile for it (`--profile rivers-data-admin` for the one-time bootstrap, then the `RiversDeployer` permission set), never with the old `cdfw-led-deploy` default credentials.
- CDEC/DWR terms of use: read https://www.water.ca.gov/Conditions-of-Use (automated reading was refused).
