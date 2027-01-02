# plozz-website

The marketing website for **[Plozz](https://github.com/brandomoore/Plozz)** — a
free, open-source media player for Apple TV, Mac, iPhone, and iPad that plays from
your own Jellyfin, Plex, Emby and Silo servers, network shares and IPTV / Live TV sources.

Live at **[plozz.app](https://plozz.app)**.

Get **[Plozz Player on the App Store](https://apps.apple.com/app/plozz-player/id6782668147)**
or [Plozz for Mac](https://plozz.app/mac/). The native Mac app supports local files,
offline viewing, desktop widgets and music with synced lyrics. The App Store
also offers the iPad app on Apple silicon.

The home, Mac and TestFlight pages link directly to signed Apple silicon and
Intel DMGs. Update `MAC_RELEASE` in [`src/data/site.ts`](src/data/site.ts) when
both installers are available for a new build. GitHub’s `releases/latest`
excludes prereleases, which can be the only builds with Mac installers.

User guides live at **[docs.plozz.app](https://docs.plozz.app)** in the separate
[plozz-docs repository](https://github.com/brandomoore/plozz-docs). Its daily
cloud updater reads app source without adding work or gates to app development.
That repository owns the guide content, freshness checks and updater setup.
Provider, network-share and Live TV pages link directly to the relevant setup
guides; keep those task links distinct from marketing and comparison content.

## Stack

- **[Astro](https://astro.build)** — static output, zero JavaScript shipped by default.
- **[astro-icon](https://github.com/natemoo-re/astro-icon)** + `@astrojs/sitemap` for icons and the sitemap.
- **Production hosting:** [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/) — static assets plus the existing MyAnimeList / AniList OAuth relay.
- **Legacy previews:** Cloudflare Pages still builds the repository, but its `pages.dev` deployment does **not** publish to `plozz.app`.

## Develop

```bash
npm install
npm run dev      # astro dev — http://localhost:4321
```

Add `?edit` to any page on the local dev server, e.g. [Features](http://localhost:4321/features/?edit).
Click wording to edit it in place. Menu and footer labels are shared across pages;
link destinations and navigation order stay fixed. Use the page picker to switch
pages, **Preview** to open the current page without editing, and **⌘Z** or **Ctrl+Z**
in the active field to undo. FAQ answers open automatically.
Clear an optional label or description to remove it. Once saved, it disappears
from both the editor and the preview.
Headings, navigation labels, and other required fields cannot be left blank.

Edits autosave to `src/data/home-copy.json` (homepage fields) or `src/data/site-copy.json`
(wording overrides for the rest of the site, matched to the original text so a
template change won't apply stale wording to a different phrase). **Saved locally** means written to
disk, not published. Failed drafts stay in the tab for retry. The static build
includes the saved wording, not the editor or its write routes. Live data such as
GitHub roadmap cards and content on the separate docs site aren't edited here.

### Design studio

Run `npm run studio` **instead of** `npm run dev` to review the local designs at
[localhost:4321/studio/](http://localhost:4321/studio/). Open a site directly or
compare two side by side at desktop, tablet or phone width. Each concept has
its own page URLs, e.g. `/studio/grok/library/` and `/studio/claude/download/`.
The studio uses a separate development config; it is not part of the public
build or sitemap.

Choose a [light wordmark](http://localhost:4321/studio/wordmarks/) to preview it
on light backgrounds and download the SVG. The choice stays in this browser
and updates other open studio tabs on the same origin. Dark surfaces keep the
original wordmark. Each concept shares its header with its feature pages.

Restore the private review kit under `.build/studio/` before running it. The
kit contains `catalog.json` (48 indexed titles and local WebP artwork as defined
in `src/studio/media.ts`), `frames.json` and `records.json` (chapter, episode
and queue samples for `src/studio/grok/collection.ts`) and their local images.
Optional `previews/<design>.webp` renders replace live gallery thumbnails;
matching `.mp4` recordings play on hover or with the preview button.
`library-tour.mp4` and `library-tour-mobile.mp4` show the interactive prototype,
not native app footage. Keep the kit local, without credentials or personal watch history.
Do not publish this server or move its media into `public/`.

## Build

```bash
npm run build    # astro build → dist/
npm run preview  # preview the production build locally
```

## Deploy

`plozz.app` and `www.plozz.app` are already bound to the **`plozz-website`
production Worker**, configured by [`wrangler.worker.toml`](wrangler.worker.toml).
The request handler is [`worker/index.js`](worker/index.js); it reuses the
unchanged OAuth functions and lets static assets serve existing files first.

Use an already-authorized Wrangler login or deployment token. Do not create new
credentials or paste tokens into source. Check the active Worker version and
bindings before uploading, and retain that version ID as the rollback reference.

```bash
npm ci
npm test
npm run build
npm run worker:check                  # bundle/config validation, no upload
npm run worker:upload                 # rebuild, test, upload an INACTIVE version
npm run worker:deploy -- <version-id>@100 --yes
```

Inspect the uploaded version's bindings before activating it. `keep_vars`
preserves the existing `ANILIST_CLIENT_ID` and `MAL_CLIENT_ID`; Worker version
uploads retain `MAL_CLIENT_SECRET` without reading or replacing its value.
`AUTH_KV` keeps its existing namespace, including in-flight authorizations.
If new production bindings appear, incorporate them before uploading rather
than deleting them with an older config.

Version upload/deploy is deliberate: it doesn't synchronize DNS, custom domains
or route settings. **Do not replace it with `wrangler deploy` or add route/domain
declarations.** `/pair` and `/.well-known/apple-app-site-association` belong to
the separate `plozz-pairing-links` Worker and must remain untouched.

Before activation, check the candidate preview against the active version's
release notes, including `/pmdb` (the short form of `/publicmetadb`).
After activation, verify `https://plozz.app/`, `/silo/`, refreshed pages/assets,
both hostnames, both PublicMetaDB URLs, and the pairing page/association. Test OAuth only with missing
inputs, unsupported methods and OPTIONS; don't complete a real authorization
or redeem a user's code as a deployment check. Local tests use mocked KV.

To roll back, activate the recorded previous version:

```bash
npm run worker:deploy -- <previous-version-id>@100 --yes
```

The existing Pages integration still builds `main` using `npm run build` and
[`wrangler.toml`](wrangler.toml), but its custom-domain binding is deactivated.
A green **Cloudflare Pages** GitHub check proves only that preview deployment
succeeded. Production publication is the explicit Worker upload/activation
above; there is no credentialed Worker GitHub Actions workflow in this repo.
Do not reactivate the Pages domain or change DNS to resolve a stale Worker.

## Structure

### PublicMetaDB browser pairing

`/publicmetadb` lets a user paste their own API key from any modern browser.
`public/publicmetadb-pair.js` encrypts it for the requesting app before sending
it to `/api/publicmetadb/pairing`. The relay never receives the plaintext key.
The website serves the encryption code and is still a trusted party.
No history, playback consent or PublicMetaDB account creation is performed here.
The [official PublicMetaDB icon](https://publicmetadb.com/favicon.svg) is used
with permission and served locally so the pairing page makes no third-party image request.

The non-public `plozz-publicmetadb-pairing` Worker owns the
`PUBLICMETADB_PAIRING` Durable Object and its `publicmetadb-pairing-v1` SQLite
migration. Both initial provisioning and website activation require explicit
production deployment approval. The separate state owner is deliberate:
`wrangler versions upload` cannot apply a new Durable Object migration, and the
website's version-only publishing must not be replaced with a route-synchronizing
deploy. The state Worker has no domains, routes, workers.dev or preview URLs.

After approval, provision only the new state Worker with
`wrangler deploy --config wrangler.pairing.toml`, then use the website's existing
inactive version upload, binding inspection, and explicit activation procedure.
Retain the previous website version as rollback; it does not need the new state
binding. Do not delete the state namespace to roll back the website.
Keep `AUTH_KV`, existing secrets, and the separate pairing-links Worker unchanged.
A missing binding returns 503; do not claim pairing is live before the website
version is activated. Legacy Pages previews do not host this new API.

Sessions expire after ten minutes. Eight-character codes locate only public
keys and encrypted envelopes; a separate random 256-bit app secret authorizes
redemption/cancellation. One Durable Object per code serializes consumption,
submission and revocation. Alarms delete temporary state, and every operation
also checks expiry. Per-client-IP hashed rate objects bound requests and creation;
raw IPs, API keys and app secrets are not stored or logged by this handler.
Body limits, no-store responses, same-origin browser requests, CSP, and no
third-party scripts keep the key-entry surface narrow.

Protocol v1 uses P-256 ECDH, HKDF-SHA256 and AES-256-GCM. Public keys use X9.63,
all binary values use canonical unpadded base64url, HKDF salt is the code,
info is `plozz-publicmetadb-pairing-v1`, and GCM AAD is that info plus `:` and
the code. The envelope combines a 12-byte nonce, 63-byte ciphertext and 16-byte
tag. QR fragments pin the app public key; manually entered codes rely on HTTPS.
The browser clears the field on submission and navigation, uses no persistent
storage, and does not automatically retry a possibly accepted handoff.

`npm test` includes synthetic browser crypto, routing, atomic-replay,
cancellation, expiry, malformed-input and rate-limit checks. These are not
real-account acceptance or evidence of production activation.

```
src/pages/          One .astro file per route (index, features, formats,
                    jellyfin, plex, emby, silo, network-shares,
                    infuse-alternative, apple-tv-media-players, live-tv,
                    testflight, privacy, 404)
src/components/      Reusable page sections
src/data/           Site copy, FAQs, and the screenshot manifest
src/styles/          Shared styles and homepage layouts
public/              Static assets + the generated screenshots/ ladders
functions/           Shared OAuth handlers (also used by legacy Pages previews)
worker/              Production Worker router and static-asset 404 fallback
tests/               Worker routing and mocked OAuth/KV regression tests
screenshots-src/     Pristine screenshot masters (not shipped in the build)
tools/               Build scripts: screenshot encoders, OG image, font sheet
```

## Content

### Roadmap

`/roadmap/` is a five-stage board for bugs and feature requests. Each column
scrolls independently within a browser-height layout. Compact, rounded cards
show the full filtered list. Active columns sort Blocking first, then Major,
then other items, newest first within each group. Delivery columns stay
newest-first. Mobile
uses stage selectors instead of a horizontally scrolling desktop board.

GitHub remains canonical. `tools/export-roadmap.py` calls the reviewed Plozz
authority's receipt, commitment and delivery functions, not a second set of
release heuristics. The executable dependency set is pinned to
`c527a94fa43690873156e343e95a4f4a70f3b5e5`; verification runs against a full,
fresh checkout of Plozz `main` and its release tags. When updating that pin,
review upstream changes and update the exporter, workflow and shared schema
together. `roadmap: planned` and `roadmap: in progress` require the last label
application to be by `brandomoore`. Backlog is not a commitment.

Automatic TestFlight/store stages require the existing authority's source-inclusion
checks for every affected platform. The maintainer can also confirm actual
availability using `roadmap: testflight` or `roadmap: released`. The latest label
application must be by `brandomoore` (user ID `16313090`), after any reopening.
Automatic verification can advance a manual TestFlight confirmation to Released;
a manual choice cannot downgrade verified availability. Historical builds without
a source catalog aren't automatic delivery proof. Missing referenced tags or
corrupt catalogs still fail the run. Closed issues without automatic delivery
evidence or a valid maintainer confirmation and duplicates are excluded. Only
validated bridge metadata supplies Discord links.

#### Editing the board

Use **Edit** to sign in as `brandomoore`, then drag a card between columns or
open its **…** card menu (also available on touch/keyboard). Moving to
**TestFlight** or **Released** confirms availability on every affected platform,
not merely completed code. Available destinations respect automatically verified
delivery; closed issues can only move between delivery columns.
Discord discussions use a compact icon in the card header; multiple discussions
open a named dialog with all links rather than losing secondary threads.
Moves save to GitHub before changing the local board. The public feed catches
up after its next successful sync. Failed or conflicting writes remain visible;
check the linked issue before retrying an uncertain or partially completed save.
Unrelated issue labels are never replaced. No move closes an issue or sends a
delivery announcement. Reopening an issue invalidates earlier delivery confirmations.

The Plozz issue-triage workflow maintains `severity: blocking`, `severity: major`
or `severity: normal` independently of roadmap commitments. Blocking means a
core task cannot be completed; Major means it is seriously impaired. These
describe evidence-backed reported impact, not necessarily a reproduced bug.
No automatic label means unassessed, not normal. Ordinary feature requests
are not blockers merely because the requested capability is missing.

The card menu can set `severity override: blocking`, `severity override: major`
or `severity override: normal` (**No badge**), which always takes precedence.
**Automatic** removes only the override, restoring the latest triage assessment.
The automation cannot change override labels. Conflicting labels fail visibly
instead of choosing an arbitrary priority. Severity saves do not change stages.
Public feed schema v2 adds `severity` and `severity_override`; v3 adds
`automatic_stage` and `issue_state` so editing respects automatic delivery and
closed issues. The reader also accepts v1/v2 during rollout without inventing
missing severity or manual delivery evidence. Deploy the compatible reader
before publishing v3 snapshots. Existing open
browser tabs using the old reader need a reload after the feed upgrade.
Triage fills in older assessments over multiple bounded runs; the board does
not classify issues from title keywords or invent a completed backfill.

Alternatively, open a card's linked issue in `brandomoore/Plozz`. Edit its title to change the
card text; `bug` and `enhancement` select the Bug and Feature types. Cards and
type filters use matching bug and lightbulb icons alongside their text labels.

For an undelivered item, apply one commitment label using the `brandomoore`
GitHub account: `roadmap: planned` or `roadmap: in progress`. Remove the previous
commitment label when changing stages; applying both stops verification rather
than guessing which decision to publish. Remove both to return to Backlog.
For available work missed by automatic tracking, use `roadmap: testflight` or
`roadmap: released` instead. Keep only one of these four roadmap stage labels;
conflicting labels fail verification rather than choosing an arbitrary stage.
Removing a manual delivery label returns to the automatically verified stage,
or Backlog for an open issue without delivery evidence.
Closing an issue does not mark it Released.

Plozz issue changes request a fresh export through its
[`Refresh website roadmap` workflow](https://github.com/brandomoore/Plozz/blob/main/.github/workflows/website-roadmap-refresh.yml).
The scheduled export remains a roughly fifteen-minute fallback for missed events
and external delivery changes. Updates still depend on GitHub runner availability
and successful verification; neither trigger is an immediate-delivery guarantee.
After publication, the Worker rechecks within thirty seconds and visible browser
tabs poll every thirty seconds. Do not edit `roadmap.json` by hand: the next export
replaces it.

#### Maintainer sign-in setup

Register a private **GitHub App**, owned by `brandomoore`, with only repository
**Issues: read and write** (and GitHub's required Metadata read permission).
Install it on **brandomoore/Plozz only**, not all repositories. Keep user token
expiration enabled, disable webhooks, and set the callback URL to
`https://plozz.app/auth/roadmap/callback`. Do not request OAuth during installation:
sign-in must start at the website so its state and PKCE checks are established.
No app private key, installation token, PAT, or broad `repo` scope is needed.

Configure `GITHUB_ROADMAP_CLIENT_ID`, `GITHUB_ROADMAP_CLIENT_SECRET`, and a fresh
32-byte base64url `ROADMAP_SESSION_KEY` as Worker secrets. Bind a **dedicated**
KV namespace as `ROADMAP_AUTH`; never reuse the existing pairing/OAuth `AUTH_KV`.
Do not commit credentials or paste them into chats. Use the reviewed inactive
Worker versions procedure for configuration and activation, preserving all
existing bindings. Until configured, the public board works but editing is
explicitly unavailable.

`worker/roadmap-editor.js` uses PKCE and an encrypted, ten-minute state cookie.
Anonymous sign-in attempts allocate no KV records. Opaque, host-only, HttpOnly,
Secure, SameSite=Lax session cookies reference encrypted server-side tokens
with an eight-hour maximum. Every authenticated request rechecks GitHub's
immutable maintainer ID and expected login. Writes require same-origin requests
and a session-bound CSRF token. Tokens are never returned to the browser or
logged; logout revokes the token before deleting the session. KV replication
can lag, so live GitHub token validation also protects against stale session
reads after revocation. No refresh token is retained; sign in again on expiry.
Preview and `www` hosts direct sign-in to `plozz.app` rather than sharing cookies.

The scheduled or dispatched `Verified roadmap feed` workflow exports a versioned JSON
contract, validates it, and publishes **only `roadmap.json`** to an isolated
`roadmap-data` branch. This data branch deliberately has no website source and
must be excluded from legacy Pages preview builds. It never deploys the site
or changes issues, labels, Discord messages or permissions. Its publication
job has no Apple credentials; its export job cannot write repository contents.
Both trigger paths use the same serialized workflow without cancelling an active
run. A burst can replace a pending run because every export reads current state.
The publisher retries transient GitHub HTTP/network failures up to three times
per request within a two-minute total budget. It respects bounded `Retry-After`
delays, does not retry permission/validation failures, and never force-pushes.
An uncertain reference-write response counts as success only after exact commit
readback. A failed export/publication leaves the last verified feed intact.

`GET /api/roadmap` reads that fixed public feed, using the Worker's edge cache.
The public feed uses no credentials or storage bindings; editor sessions are
separate, and neither uses `AUTH_KV`. Successful feed responses are cached for
thirty seconds internally and fifteen seconds publicly. The upstream URL uses
a server-generated thirty-second bucket so GitHub's raw-content cache does not
add its normal five-minute delay. Caller input cannot select that URL or bucket.
Stale snapshots bypass the fresh-cache shortcut. The page refreshes every thirty
seconds while visible; hidden tabs do not poll.
Failed verification never publishes an empty replacement. A cached last-good
snapshot is explicitly marked delayed after an upstream failure or one hour
without new evidence; its original verification time is preserved. After
seven days it is unavailable rather than presented as current. Edge-cache
eviction can also make an upstream outage unavailable. The UI offers retry
and GitHub links instead of pretending there are zero items.

#### Activation (explicit approval required)

1. Review/merge the website implementation. Provision App Store Connect
   credentials as website repository Actions secrets:
   `TESTFLIGHT_ASC_KEY_ID`, `TESTFLIGHT_ASC_ISSUER_ID`,
   `TESTFLIGHT_ASC_PRIVATE_KEY`. Secrets in the Plozz repository are not
   automatically shared. Never put them in the feed, build, Worker or logs.
   Prefer a dedicated read-only key. Reusing an existing release key requires
   the owner's approval and retains its broader Apple permissions, even though
   this workflow makes only GET requests to Apple.
2. Set repository variable `ROADMAP_FEED_ENABLED=true` and dispatch
   `roadmap-feed.yml` on `main`. Verify the successful export/publication run,
   the data branch, item counts and the feed's provenance. Schedules are
   approximately every 15 minutes and can be delayed by GitHub. Enable Plozz's
   event-driven dispatcher using its
   [dedicated-credential setup](https://github.com/brandomoore/Plozz/blob/main/docs/website-roadmap.md).
   That token is stored only in Plozz Actions, scoped to Actions read/write on
   this website repository, and is not the editor app credential or a code-write
   token. GitHub does not offer a single-workflow permission.
3. Use the existing inactive Worker upload, inspect bindings, then explicitly
   activate the reviewed version. Verify `/roadmap/`, `/api/roadmap`, both
   hostnames and existing OAuth/pairing routes. A Pages preview is not this step.

To pause feed publication, set `ROADMAP_FEED_ENABLED=false`. The last verified
data ages visibly; this does not change commitments or delivery records.
Discord's rejected text roadmap stays disabled. Adding a link to this page in
release announcements belongs to the Plozz repository, after this page is live.

`npm test` covers the feed contract, complete-list filtering, editor authorization,
stage writes, Worker freshness/failure paths and publisher. `python3 -m unittest discover -s tests/roadmap` covers the
structured adapter. `npm run test:site` checks the built page.
For a local, explicitly labeled snapshot preview:

```bash
npm run build
node tools/preview-roadmap.mjs /path/to/verified-roadmap.json 4391
```

The preview helper binds only to localhost. Its snapshot is not the automatic
production feed, and should not be copied into `public/`.

[`PRODUCT.md`](PRODUCT.md) owns the voice and claim boundaries. Provider links
and format data live in [`src/data/site.ts`](src/data/site.ts). The homepage
renders [`src/data/faqs.ts`](src/data/faqs.ts) as both visible answers and
FAQPage structured data; keep those together.

Public Discord links use `https://plozz.app/discord`, never a raw invite.
The destination is owned by the separate `plozz-pairing-links` Worker in
the Plozz app repository (`web/pairing-links`), so changing an invite doesn't
require another website or app link change.

`https://plozz.app/testflight` is the beta information page, not a redirect.
It explains beta reliability, replacement of the installed app, build expiry,
device-specific setup, feedback and returning to the released version.
Its join links use `TESTFLIGHT_URL` in `src/data/site.ts`. The footer and
installation FAQ link to this page; the App Store remains the primary download
elsewhere. Do not restore the former `/testflight` redirect rules: Cloudflare
would apply them before the page and hide the beta explanation.
Primary install buttons and software structured data use `APP_STORE_URL` from
the same file. Keep TestFlight explicitly secondary; do not redirect the beta
page to the store or describe the released app as beta-only.

[`src/pages/features.astro`](src/pages/features.astro) groups the visual tour by
the six user goals in the [app feature map](https://github.com/brandomoore/Plozz/blob/main/docs/features/README.md).
Link to working demos or the relevant docs and preserve incoming feature and
tracker anchors. The full subtitle editor lives here; server pages show shorter examples.
Use real, credited media for playback and episode previews and original vector art
for concepts such as decoding and network selection.
The tour and all five video library guides pair different trailers and features
from [`src/data/previewClips.ts`](src/data/previewClips.ts). Distinguish server
pre-rolls from trailers Plozz picks across libraries, including Silo and shares.
Keep the film credits and adaptation notes on `/media-credits/`.

The homepage HDR card uses the same crop of Greg Zaal’s [Venice Sunset](https://polyhaven.com/a/venice_sunset)
([CC0](https://polyhaven.com/license)) for both displays. Serve the 10-bit Rec. 2020 PQ AVIF
unchanged on HDR-capable browsers and the tone-mapped WebP otherwise. This is a
photograph, not a Dolby Vision output test. The surround image is an offscreen
render of Plozz’s [native speaker test](https://github.com/brandomoore/Plozz/blob/b237dd1e3e4d5137334e17bd85e450f89ad7f59b/Sources/FeatureSettings/SpatialStageView.swift)
using `SpatialStage.metal` and the `Room-lpcm.rms` 7.1 levels at 20.96 seconds.

On [`/network-shares/`](src/pages/network-shares.astro), `ShareLibrary` lets
visitors select a sample MKV to preview a credited film still. The thumbnail
and backdrop share one image URL. The subtitle demo uses the actual WebVTT filenames as
switch labels so visitors can try either track or both together.

[`src/pages/infuse-alternative.astro`](src/pages/infuse-alternative.astro) is the
landing page for free Infuse alternatives on Apple devices. Its visible
questions and FAQ structured data share one list. Keep competitor references
factual, avoid price comparisons and feature-parity promises, and preserve the
internal links from Home and the broader comparison page.

[`src/pages/apple-tv-media-players.astro`](src/pages/apple-tv-media-players.astro)
shows what people switching from Infuse, Native Player, VLC, Plex, Emby and
Swiftfin can do in Plozz. Readers select a player in place. Infuse appears
first; the Native Player FAQ links directly to `#native-player`. Keep the
panels focused on Plozz, with dated official sources below the comparisons.
Distinguish experimental HDMI passthrough in the Apple TV beta from the
App Store release, and the iPad app on Apple silicon from the native macOS beta.

[`src/pages/live-tv.astro`](src/pages/live-tv.astro) covers IPTV / Live TV,
including M3U/Xtream sources, XMLTV, Multiview and scheduled library channels.
Keep it discoverable in the primary navigation and homepage, and include
IPTV / Live TV in social artwork. Plozz supplies the player, not the channels.

Run `npm run test:site` to build and check search/social metadata, canonical
URLs, sitemap discovery, visible FAQ/JSON-LD consistency and comparison wording.

Audio copy must follow the editorial scope in `PRODUCT.md`, even when upstream
source describes additional capabilities. Keep device/output qualifications
beside supported formats and keep visible FAQs consistent with their JSON-LD.

The September 23, 2026 refresh follows app release/041. Platform and provider
limits belong beside their features, especially mobile-only streaming quality
and downloads, native Silo capabilities, server-owned identities and optional
history sync. The App Store is the primary download; the public TestFlight
invitation remains available for beta testing without promising that the
latest internal build has cleared external review.

The 1280 × 640 social card embeds the gradient wordmark, cropped iPad home screen and bundled Manrope font:

```bash
npm run og
node tools/build-og.mjs --check
```

Keep the tagline in [`tools/build-og.mjs`](tools/build-og.mjs) aligned with the
homepage and the image alternative in [`src/data/brand.ts`](src/data/brand.ts).
Regenerate both SVG and PNG after changing it. Manrope is embedded in the SVG
so exports don't depend on installed fonts or an external font service.

`brand.ts` derives content hashes from the committed PNG and SVG artwork at build time.
Open Graph, Twitter and the app's structured data use that same versioned image
URL. Use `public/plozz-wordmark.svg` for the site signature, favicon and
account-linking flows. The former `/logo.svg` URL redirects to the wordmark.
This gives changed artwork a new cache key; existing Discord messages
may still retain their old unfurl until Discord refreshes it.

### Maintainer inbox

`/inbox/` is an unlisted, noindex shell. The roadmap GitHub App sign-in and
owner check protect every data request. While visible, it checks GitHub directly
every 15 seconds, independently of the public roadmap export.

- **Priority** surfaces actionable major and blocking bugs, new replies after
  closure, unassessed bugs and recent unread feedback. Work awaiting verification
  or evidence is grouped separately. **Latest** includes open and closed issues.
- Discord reports and replies appear only when mirrored to GitHub by the public
  forum bridge. Dates come from the original Discord message ID, so mirror
  maintenance and edits don't look like new posts. DMs, unmirrored channels,
  pull requests and GitHub Discussions aren't included.
- **Bug queue** supports dragging or selecting a rank. Order within a severity
  and read timestamps sync privately across sessions. Changing severity writes
  a public GitHub override; Auto removes it. A conflicting save reloads the queue.
  GitHub changes and private order aren't a single transaction.
- The reader separates the public issue-triage comment from human replies.
  Its possible cause, proposed change and regression check appear when available.
  **Copy prompt** copies a short request with the issue reference and title for
  pasting into any session. **Open in Copilot** uses `ghapp://` directly, without a GitHub launcher tab.
  It requires the desktop app and prefills a session for review, not automatic execution.

With explicit deployment approval, deploy `npx wrangler deploy --config wrangler.bugs.toml`
first. This route-free Worker owns only issue IDs, order revisions and read
timestamps. Then follow **Deploy** above for the inactive website upload, checking
the external `BUG_ORDER` binding alongside existing bindings before activation.
Verify the signed-out inbox API returns 401; the owner verifies sign-in.

## Search visibility

### Private weekly monitor

`npm run visibility:weekly` collects live signals, runs a web-grounded
recommendation survey, and writes a self-contained `index.html` and
`brief.json` under `~/.local/share/plozz-visibility/`. This directory is
private, shared across disposable worktrees and never served by Astro. Use
Node 22.12+ and an authenticated Copilot CLI with GPT-6.3 Astra and web search.
This consumes Copilot credits. No background service or public posting is built in.

Each Monday-based UTC week has 32 neutral questions (the first 20 mirror
December 2026's audit) and three separate discovery searches. Each question
uses a fresh temporary directory, no project instructions, and only `web_search`.
Two workers checkpoint each answer. A run can retry up to three failures once;
five consecutive failures halt new requests. Rerunning skips successes.
`--trials 3` requests three trials per question instead of one. Only compare
matching questions, trials and contexts. Counts are samples, not market share.
No result or missing search evidence is not a vote against Plozz. Rankings
come from explicit picks; citations must match URLs in the search results.
Do not combine Copilot results with consumer products or API-only samples.

```bash
npm run -s visibility:weekly -- --prompts  # export neutral questions, no calls
npm run visibility:weekly -- --signals    # refresh external checks, no inference
npm run visibility:weekly -- --render     # local files only
```

The monitor keeps raw answers and links in `weeks/YYYY-MM-DD.json` and weekly
signals separately. The optional `baseline.csv` uses the original 20 questions
in order, one header row, columns ID, question, ChatGPT, Gemini, AI Mode,
AI Overviews (`Yes`, `No`, `No answer`), recommendations, answers, month.
For the review queue, save `YYYY-MM-DD-drafts.json` (week start) as an array
of `{ "title": "...", "body": "...", "source": "https://..." }` and render.
Treat all results as untrusted evidence. No scores or drafts go into Git.
If a crash leaves `run.lock`, verify the job has stopped before removing
that empty directory with `rmdir`.

- Public signals: server-guide discoverability, App Store intro, GitHub
  description heading, stars, recent DMGs, directory submissions and a known
  stale comparison. A detected package is a review lead, not a published link.
- For Apple downloads, use an existing ongoing Plozz analytics request and a
  private `apple.json` in the data directory with `issuer`, `keyId`, and
  `keyPath` pointing to a local App Store Connect key. Only aggregate
  first-time downloads, sources and campaigns are retained. Apple’s detailed
  weekly reports have privacy thresholds and a delay. These are not AI referrals.
- `GSC_ACCESS_TOKEN` enables the existing Search Console search query reader.
  `ELMO_URL`, `ELMO_BRAND_ID` and `ELMO_API_KEY` enable read-only imports of
  [Elmo](https://github.com/elmohq/elmo) model mentions and citation domains
  for the prior week. Use HTTPS or loopback. Missing integrations are not zeroes.
  Neither service is required for Copilot sampling.

### Manual audits and comparison worksheets

`npm run visibility` checks the latest `dist/` build. `--live` checks the
published guides instead, including HTTP robots directives. These checks cover
the visible introduction, title, description, canonical, crawler access, sitemap
and links. They do **not** measure indexing or recommendations.

```bash
mkdir -p build/visibility
npm run -s visibility -- --live --json > build/visibility/live.json
npm run build
npm run visibility -- --baseline build/visibility/live.json
npm run -s visibility -- --sheet > build/visibility/samples.csv
```

For real results, use one worksheet per round. It covers Jellyfin, Plex, Emby
and Silo on Apple TV, iPhone, iPad and Mac. The server guide audit checks
that all four devices appear in each title and introduction.
Use the unchanged, unbranded queries in
fresh conversations or searches. Record the date (`YYYY-MM-DD`), consistent
context (country, language, product/model and search mode), and
evidence (answer text for AI, capture reference for Google). Leave untested rows
blank. Keep private captures, exports and reports under ignored `build/`.

- **Google:** enter the actual organic destination URLs in `ordered_results`,
  separated by `|`, starting at position one. Exclude ads and AI summaries.
  `rank` matches the website, app repository or App Store listing; `siteRank`
  counts only Plozz web properties. A missing match applies only to the recorded depth.
- **ChatGPT, Gemini and Claude:** use `|` between explicitly ranked app names.
  For equally recommended options use `unranked:App A|App B` (no rank). Use
  `none` for no recommendation, including answers that only discuss or rule out
  apps. Use `Plozz` or `Plozz Player` for this app. Record direct citation URLs
  separately with `|`, not all related links. A mention or link isn't a vote.
  Legacy `unranked` with a Plozz mention leaves its recommendation unknown.
- **Search Console:** export the English `Queries.csv` from the [Performance
  report](https://search.google.com/search-console/performance/search-analytics).
  Alternatively, replace `--gsc <file>` with `--gsc-api YYYY-MM-DD:YYYY-MM-DD`
  using a locally configured read-only `GSC_ACCESS_TOKEN` and `GSC_PROPERTY`
  (default `sc-domain:plozz.app`). Dates are inclusive, Pacific time. Results
  include non-brand server queries; `exact` ignores case, spaces and hyphens.
  CTR is a fraction and position is impression-weighted, not a snapshot rank.
  Google may omit low-volume queries. Missing data means unknown.

For a smaller repeated AI pilot, generate a separate worksheet:

```bash
npm run -s visibility -- --ai-sheet > build/visibility/ai-round1.csv
npm run visibility -- --live --observations build/visibility/ai-round1.csv
```

This samples six unbranded prompts, including playback, offline and mixed-source
decisions, three times per assistant. Keep `context` fixed across fresh trials;
the optional `trial` column distinguishes repeated observations (default `1`).
Keep failed requests blank. Use a new file each round. `aiVisibility` reports
recommendations / scored answers per prompt, assistant and context, separately
from first choices, mentions and links to Plozz properties. Three trials are a
pilot, not a stable rank. Don't pool API outputs with consumer answers or Google
AI Mode with Gemini. [Repeated recommendations vary](https://sparktoro.com/blog/new-research-ais-are-highly-inconsistent-when-recommending-brands-or-products-marketers-should-take-care-when-tracking-ai-visibility/).

The [Google-Extended](https://developers.google.com/crawling/docs/google-extended)
robots preference covers both non-Search grounding and training. It is reported
separately from Search eligibility. Google's [generative AI report](https://support.google.com/webmasters/answer/16984139)
covers Search AI Mode and AI Overviews, not the Gemini app. Don't import it as
organic `Queries.csv` or as a recommendation. Robots permission alone doesn't
verify successful crawler requests or indexing.

```bash
npm run -s visibility -- --live --observations build/visibility/samples.csv \
  --gsc build/visibility/Queries.csv --json > build/visibility/round1.json
npm run visibility -- --live --observations build/visibility/next.csv \
  --gsc build/visibility/next/Queries.csv --baseline build/visibility/round1.json
```

All inputs are optional. Compare equal Search Console windows and filters after
recrawling. Snapshot comparisons match earlier observations by engine, query,
context, trial and Google depth. `--json` includes all matching queries, not just the
25 most viewed. `--apple` separately checks the US Apple Search API by server
name and app ID, not device-specific App Store results or web rankings.

`npm run -s visibility -- --live --github --json > build/visibility/github.json`
uses a signed-in [GitHub CLI](https://cli.github.com/) for 16 read-only repository
searches. Each pairs a server and device name in repository names, descriptions
and topics, excluding archived projects. The report retains up to 30 results in
GitHub's best-match order; `null` means the app repository wasn't in that sample.
These results measure GitHub discovery only, not Google or AI recommendations.

## Screenshots

Public credits for the real-film demonstration imagery used on the website and
in App Store assets live at [`/media-credits`](https://plozz.app/media-credits/), backed by
`src/data/media-credits.ts`. Preserve creator credit, source and license links,
and the extraction/cropping notices when updating that selection. These are
artwork-source credits, not claims of service integration or endorsement.
The self-hosted clips in `public/videos/`, film stills and WebVTT tracks are
licensed separately from the site code. The media credits page links the original
editions. Never substitute broadcast footage from development screen recordings.

For each clip, ship a fast-start H.264 MP4 and a smaller encode for screens
up to 767px wide, with identical timing. Name each `name.<hash>.mp4` and
`name-small.<hash>.mp4` using the first 12 hex digits of that file’s SHA-256.
Replace both older files when recutting. These URLs cache for a year.
Only `/videos/*` runs Worker-first for Safari byte ranges; keep each clip
under 3 MB because the Worker buffers the asset for partial responses.

The Now Playing previews in `src/assets/music/` show “Crumbling Castle”
from King Gizzard & the Lizard Wizard’s [Polygondwanaland](https://kinggizzardandthelizardwizard.com/polygondwanaland).
The landscape 11-inch iPad Pro simulator capture uses Plozz revision
`b237dd1e3e4d5137334e17bd85e450f89ad7f59b` with its lyrics panel open.
The web controls and supplied `crumbling-castle.lrc` cues replace the static
transport, time and lyrics. The iPhone still uses `125ae1d21e38a26f21952460d01ba2806a12b5b5`.
Both show Jason Galea’s [original public-domain cover](https://commons.wikimedia.org/wiki/File:Polygondwanaland.jpg)
resized without cropping. `MusicPreview` advances silently in view unless reduced motion
is enabled. Only a visitor’s play action loads the [original MP3](https://archive.org/details/polygondwanaland);
the media clock then drives the current line and scrubber. Keep the
[Bandcamp link](https://kinggizzard.bandcamp.com/track/crumbling-castle) available without JavaScript.
The [CC BY-ND 4.0](https://creativecommons.org/licenses/by-nd/4.0/) credit covers the
unmodified recording. The timed lyrics were provided separately with permission.

Pristine masters live in [`screenshots-src/`](screenshots-src/) and are **not**
shipped as-is — Astro serves the re-encoded ladders under `public/screenshots/`.
Only reviewed real-app captures with documented media reuse rights may be published.
`npm run build` verifies their source and derivative hashes before building pages.
Two scripts drive that:

```bash
npm run images                       # re-encode the masters (only what changed)
npm run images -- --force            # re-encode everything
npm run images -- --only plozz-demo-tv-home
npm run shots -- --from /path/to/reviewed-captures
```

- **`npm run images`** ([`tools/build-images.mjs`](tools/build-images.mjs)) is
  the encoder: it turns each master into a responsive AVIF + WebP width ladder.
  Its encoder settings were tuned by measuring DSSIM against the masters rather
  than by eye.
- **`npm run shots`** ([`tools/sync-shots.mjs`](tools/sync-shots.mjs)) verifies an
  explicitly supplied capture directory and its reviewed provenance before
  copying changed masters and re-encoding. It never defaults to a personal
  media server or an unrelated app checkout.

See [`screenshots-src/README.md`](screenshots-src/README.md) for the master
conventions.

## License

MIT — see [LICENSE](LICENSE).

<!-- app-family:start -->
<!-- Generated by https://github.com/brandomoore/brando — edit apps.json there, not this block. -->

---

<p align="center"><b>More open source</b></p>

<p align="center">
  <a href="https://github.com/brandomoore/Hozz" title="Hozz — Apple Health, exported to storage you own"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/hozz-dark.svg" /><img src="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/hozz-light.svg" height="40" alt="Hozz" /></picture></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://github.com/brandomoore/Mozz" title="Mozz — Your music, wherever it lives"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/mozz-dark.svg" /><img src="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/mozz-light.svg" height="40" alt="Mozz" /></picture></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://github.com/brandomoore/Plozz" title="Plozz — Movies &amp; TV on Apple TV, Mac, iPhone &amp; iPad"><img src="public/plozz-wordmark.svg" height="40" alt="Plozz" /></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://github.com/brandomoore/strozz" title="Strozz — Twitch on Apple TV, with real emotes"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/strozz-dark.svg" /><img src="https://raw.githubusercontent.com/brandomoore/brando/main/logos/lockups/strozz-light.svg" height="40" alt="Strozz" /></picture></a>
</p>

<p align="center">
  <a href="https://brando.page">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/brandomoore/brando/main/logos/brando-white.svg" />
      <img src="https://raw.githubusercontent.com/brandomoore/brando/main/logos/brando-black.svg" height="22" alt="Brandon Moore" />
    </picture>
  </a>
</p>
<!-- app-family:end -->
