# dotaReport pre-deploy rollback record

- Environment: `travel-d1g72cksx1d28d676`
- Function: `dotaReport`
- Qualifier: `$LATEST`
- Captured: 2026-09-06 (Asia/Shanghai)
- Runtime: `Nodejs18.15`
- Memory: `256 MB`
- Timeout: `90 s`
- Handler: `index.main`
- Type: `Event`
- Status: `Active / Available`
- InstallDependency: `TRUE`
- CodeSize: `8851588`
- Cloud ModTime before deploy: `2026-08-22 15:13:43`
- Environment variable names: none
- Rollback snapshot: `tests/cloud-dotaReport-latest/`

## Snapshot SHA-256

- `index.js`: `c34f115427750b49569ebe406efd44006833eab81942834df4e1aeba1d6ad1f3`
- `build-data.js`: `040e87b0a42b9dec10907027a027c192d4d3df8fbf90e5ab026feb6ac597d38e`
- `package.json`: `ca720b35d1c490e695c37e61bd428f060b0fe9821146c7d7994bf4fdf4a52182`
- `od_heroes.json`: `5fe8f41250b5f705232f58d3238eaf89720e554958191ba3f323187803b73650`
- `official_hero_names.json`: `b99ed2a542e5d96c311abb966974c8e1113993b49f8da180ef62e0fcf7d26696`

The downloaded pre-deploy snapshot does not contain a root `package-lock.json`.
# Deployment attempt result (2026-09-06/07)

- Result: failed; no retry or rollback was executed.
- Function status: `UpdateFailed`; availability remained `Available`.
- CloudBase reason: `ResourceNotFound.File` / `ResourceNotFound.Entryfile` (`entryFile did not find in code or layers`).
- Post-attempt modification time: `2026-09-06 21:07:27`.
- Configuration remained: `Nodejs18.15`, `256 MB`, `90 s`, handler `index.main`, qualifier `$LATEST`.
- Environment variable names remained empty.
- Online `CodeInfo` still contained the previous implementation (`REQUEST_TIMEOUT_MS` default `45000`, matches limit `10000`), so the production-candidate business code did not become active.
- Per the release stop condition, online invocation, post-deploy download/diff, and log smoke checks were not run.

## Corrected retry result (2026-09-07)

- The candidate was repackaged as `tests/cloud-deploy-root-v2/dotaReport/index.js`, with six root business/package files and no uploaded `node_modules`.
- The staged `dotaReport/` directory was byte-identical to the local candidate when excluding local `node_modules`.
- CloudBase CLI 3.7.3 reported `Function code updated successfully`, but the authoritative function detail subsequently settled on `UpdateFailed / Available`.
- The authoritative failure remained `ResourceNotFound.File` / `ResourceNotFound.Entryfile` (`entryFile did not find in code or layers`).
- Post-retry modification time: `2026-09-07 19:07:28`.
- Runtime/config remained `Nodejs18.15`, `256 MB`, `90 s`, `index.main`; environment variable names remained empty.
- Online `CodeInfo` still showed the previous implementation, so the production candidate did not become active.
- No third upload, invocation, post-deploy download/diff, or log smoke check was performed.
- Recommended next attempt: stage the exact six files under a short ASCII-only Windows path and use an explicitly verified upload mode/package layout; treat it as a new deployment attempt with the same rollback gate.

## Deployment-chain fix and authoritative result (2026-09-07)

- Root cause in CloudBase CLI 3.7.3: in the no-config `fn code update --dir` branch, `functionPath` remained the relative path `.`, so the packer resolved it against the CLI launch working directory and packed the entire project instead of the requested function directory. The rejected diagnostic ZIP was 78 MB and contained project-root files.
- Fix: launch the CLI with its working directory set directly to the verified ASCII-only six-file candidate directory; omit `--dir`; use `--deployMode zip`.
- Upload mode confirmed by CLI: `ZIP base64`.
- Deployment status: `Active / Available`.
- Post-deploy ModTime: `2026-09-07 19:17:54`.
- Post-deploy configuration: `Nodejs18.15`, `256 MB`, `90 s`, `index.main`, `$LATEST`; environment variable names remained empty.
- Downloaded `$LATEST`: `C:\Users\ocean\AppData\Local\Temp\cloud-dotaReport-postdeploy-20260907`.
- Exact match confirmed for `index.js`, `build-data.js`, `package.json`, `package-lock.json`, `od_heroes.json`, and `official_hero_names.json`.
- Two-account online invocation request ID: `4fa9f4c5-7694-433f-af49-cc5f7efc1498`.
- CLI wall time: `21.46 s`; CloudBase function duration: `18.725 s`; memory usage: `26.656250 MB` of `256 MB`.
- Invocation transport result: success (`InvokeResult: 0`); business result: failure (`code: -1`).
- Failure: account `185716598` player request timed out after the configured retry budget; returned actively before the 90-second platform timeout.
- The embedded invocation log contained only the redacted endpoint path `/api/players/185716598`; no API key or complete sensitive URL was present.
- Per stop condition, the five-account invocation and subsequent log query were not run.
