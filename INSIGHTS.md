# Community Insights

The existing site Worker serves `/stats/weekly.json` and `/stats/overview.svg`.
Both use the same 13 UTC weeks through the current week. The Astro dashboard is `/stats`. No scheduled
Git commits, analytics SDK or browser identifiers are needed.

`GET https://plozz.app/stats/weekly.json` needs no credentials. It returns 13
Monday dates in ascending order: `{date, metrics: {key: [adoptionPercent,
frequencyPercent]}}`. Keys are in `shared/insights.js`. Ignore the second value
for platforms. Omitted metrics are unavailable, not zero. The dashboard’s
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

Small JSON delta reports per participating installation for the active UTC week,
flushed on app background, launch, or week rollover (plus legacy prior-week
rollover batches from older builds). Week zero starts 1970-01-05 UTC.
Each device tracks what it already reported for the week so adoption and total
are incremented at most once per week per installation while uses accumulate
incrementally up to 20. Opening the app is enough to send a report, so adoption
divides by active installations. Builds before this change reported only after
a feature was used. The app marks counts sent before transmission and never
retries uncertain writes. No identity or deduplication key: reinstalls, clock
changes, forged reports and network failures can skew results. This is not a
count of people. A single D1 transaction increments only marginal sums; no
submission table or combinations of categories. Weekly expiry keeps the last
15 weeks, deleting older rows at Monday rollover.

`monthly` holds one sum per UTC month and platform. A report with `newMonth`
adds one, using the Worker's clock. Each device sets it once a month, so weekly
totals never need to be added together. The last 13 months are kept.

`npm run insights:active` prints exact weekly and monthly active installations
for the maintainer. It needs Cloudflare access. Never publish these totals.

Each newly adopted counter adds one to adoption and 1–20 to uses; follow-up
deltas in the same week add only to uses. Adoption divides by all reports;
frequency divides uses by 20 times adoption. Video starts, music starts,
completed downloads, live starts, tracker deliveries and secondary subtitle
selections are different actions, not comparable durations. Attribution depends
on available provider and codec metadata. No cross-tabs, query filters or exact
totals. The full platform group is withheld if any platform fails the threshold.
The public feed exposes the last 13 weeks including the current week (cached
for one hour) once thresholds are met. Rounding and thresholds reduce disclosure
risk but are not differential privacy. Never use these figures for marketing.

Run `npm test` and `npm run build` locally. Use synthetic data only.
