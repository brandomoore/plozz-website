# Community Insights

The existing site Worker serves `/stats/weekly.json` and `/stats/overview.svg`.
Both use the same 13 UTC weeks through the current week. The Astro dashboard is `/stats`. No scheduled
Git commits, analytics SDK or browser identifiers are needed.

`GET https://plozz.app/stats/weekly.json` needs no credentials. It returns 13
Monday dates in ascending order: `{date, metrics: {key: percent}}`. Keys are in
`shared/insights.js`. Omitted metrics are unavailable, not zero. The dashboard’s
example values exist only in the client preview and never enter this feed.

## Operations

The `INSIGHTS` binding uses the dedicated `plozz-community-insights` D1 database
initialized with `worker/insights.sql`. Verify the Monday UTC retention trigger
separately from Worker version deployment. Without that binding the overview
is empty; without `INSIGHTS_ENABLED=yes` POST always returns 503. Keep the app's
`PlozzInsightsPolicyReady` Boolean off if the service is unavailable for rollout.
Do not enable request tracing, payload sampling, SQL parameter logging or
IP-bearing access logs. Plozz does not store IPs. Cloudflare separately processes
network data for security as disclosed in the privacy policy. D1 Time Travel
can retain aggregate backups for an additional 7 or 30 days depending on plan.

## Measurement

Each installation sends `{platform, week, weekly, month, monthly}`. The two lists
hold keys it has used for the first time that UTC week or month. `open` means
Plozz was opened. Settings appear only in `monthly`: an id means it differs from
the default, `id=choice` names the choice, and `settings` counts reporting devices.
`shared/insight-settings.js` lists them. Unknown names are skipped, so add new
ones here before the app ships them. The device
remembers what it already sent, so every counter rises at most once per device
per period, without an identifier. Week zero starts 1970-01-05. Months are
`year * 12 + month`, with January as 0. Current and previous periods are accepted.

One `device_totals` row per `(period, start, platform)` holds a JSON object of
totals by key. A report raises them in one D1 transaction that writes one row per
period, because D1 bills by rows written. Each key in the report also counts as
about one row read, so never scan the stored totals to add a report. Totals from before platforms were split out have platform
`unknown`. No submission or combination of keys is stored. If D1 refuses a report
over its daily limit or a full queue, the site answers 503 and the app tries again
later. Other failures may have been recorded, so the app doesn't repeat them. Use
counts sent by apps through 82.7 are discarded, and those apps report no months,
settings or opens without feature use. Weeks expire after 15, months after 13.

No deduplication key exists: reinstalls, toggling sharing, clock changes, forged
reports and network failures can skew results. These are devices that opted in,
not people. Attribution depends on available provider and codec metadata.

The public feed shows shares of active devices for the last 13 weeks, cached
at Cloudflare and in browsers for an hour each, once thresholds are met. It has no cross-tabs, query filters, settings,
months or exact totals. All platforms are withheld if any fails the threshold.
Rounding and thresholds reduce disclosure risk but are not differential privacy.
Never use these figures for marketing.

`npm run insights:active` prints exact weekly and monthly active devices per
feature for the maintainer, and settings per platform for the last two months.
Platforms with fewer than five reporting devices are left out of settings. It needs Cloudflare access.
Never publish its output.

Run `npm test` and `npm run build` locally. Use synthetic data only.
