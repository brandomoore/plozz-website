# Community Insights

The existing site Worker serves `/stats/weekly.json` and `/stats/overview.svg`.
Both use the same closed UTC weeks. The Astro dashboard is `/stats`. No scheduled
Git commits, analytics SDK or browser identifiers are needed.

## Before enabling

Keep submissions disabled until the privacy policy, consent UI, App Store
disclosures, processor settings and operating budget have been reviewed.
Provision a dedicated D1 database only with approval. Apply `worker/insights.sql`
and bind it as `INSIGHTS` in the production Worker configuration. Confirm the
Monday UTC retention trigger is installed. Without that binding the overview
is empty; without `INSIGHTS_ENABLED=yes` POST always returns 503. Keep the app's
`PlozzInsightsPolicyReady` Boolean absent until those checks are complete.
Do not enable request tracing, payload sampling, SQL parameter logging or
IP-bearing access logs. Verify edge, proxy, security-event and D1 backup
retention with Cloudflare before enabling; Worker code cannot guarantee those
settings. Do not enable collection if IP retention cannot be excluded.

## Measurement

One small JSON body per participating installation per active week, submitted
on its next measured use in the following week. Week zero starts 1970-01-05 UTC.
The app rotates before transmission, drops stale weeks and never retries uncertain
writes. No identity or deduplication key: reinstalls, clock changes, forged
reports, intermittent use and network failures can skew results. This is not a
count of people. A single D1 transaction increments only marginal sums; no
submission table or combinations of categories. Weekly expiry keeps the last
13 closed weeks and the delivery window, deleting older rows at Monday rollover.

Each nonzero counter adds one to adoption and 1–20 to uses. Adoption divides by
all reports; frequency divides uses by 20 times adoption. Video starts, music
starts, completed downloads, live starts, tracker deliveries and secondary
subtitle selections are different actions, not comparable durations. Attribution
depends on available provider and codec metadata. No cross-tabs, query filters,
live partials or exact totals. The full platform group is withheld if any
platform fails the threshold. Weeks freeze before publication; later POSTs
cannot change a published week. Rounding and thresholds reduce disclosure
risk but are not differential privacy. Never use these figures for marketing.

Run `npm test` and `npm run build` locally. Use synthetic data only.
