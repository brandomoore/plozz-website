# Product

## Register

brand

## Users

People evaluating Plozz as a free media, music and IPTV player for Apple TV, Mac, iPhone and iPad. They may use Jellyfin, Plex, Emby, Silo, direct network storage, or their own IPTV accounts and playlists. Include Mac as a native platform. Explain the installation channels where people download the app; don't present the iPad listing as native macOS.

## Product Purpose

Explain what Plozz supports, establish trust in the open-source project, and help visitors download Plozz Player from the App Store or view its source on GitHub. TestFlight is a secondary option for trying upcoming changes.

## Brand Personality

Dark, precise, and slightly dry. Plozz is a media player for people who care about
settings, so the site should sound like it was written by the person who built it.
Use the gradient Plozz wordmark wherever the website identifies the app,
including compact contexts. Do not use the former square logo.

## Anti-references

Gradient-heavy SaaS pages, dense marketing-section stacks, excessive accent colors, glassmorphism, generic card grids, and navigation or copy that distracts from the primary actions.

## Site-wide copy and SEO

- Cut before adding. On every page, remove repetition and shorten existing copy
  before adding a new line. If the heading, control or demo already says it, stop.
- Show the feature working. Default to a short heading and, only if needed,
  one sentence about the benefit. Link directly to setup instructions in the
  docs instead of adding walkthroughs to marketing pages.
- Put optional detail in a relevant, expandable FAQ or a linked reference page.
  Keep install choices, material limits, warnings and required disclosures visible
  where people make decisions. Preserve accessible names and text alternatives.
- For search, use specific page titles, accurate descriptions, descriptive links
  and structured data that matches what visitors can read. Never hide keywords
  in CSS, offscreen text, alt text or accessibility labels.

## Design Principles

The whole site uses the same layout system, including the utility pages:

- `public/design.css` owns the color, type, radius and spacing tokens. `--chapter-space`
  separates sections; `--heading-gap` keeps a heading attached to its content.
- Use `--divider-subtle` from `src/styles/sections.css` for dotted dividers within a group, on either axis.
  It uses the same color as the solid section rules.
- Use `PageSection` for editorial sections. `stack` puts content below its
  introduction, `index` pairs a heading with reference material, `pair` groups
  copy with actions, and `showcase` puts an introduction beside a demonstration.
  `PageHero`, `Showcase`, `FactSection`, `FaqSection` and `Closer` compose these
  layouts. Use `DownloadButton` for the main App Store action.
- `src/styles/sections.css` owns the rails, text edges, section title and responsive
  stacking. The homepage's illustrated spreads use the same tokens. Privacy and
  credits use `ReadingFrame` to limit line length. The roadmap keeps a board-sized
  canvas; account-linking pages load the same tokens and `public/account.css`
  without loading the marketing shell or client scripts.

- Give each viewport one dominant idea.
- Use `HeroIntro` for a small category label with the wordmark’s spectrum,
  a short headline on the left and one supporting sentence on the right.
  Stack them on phones. Put the action under the headline, then the demo.
  On Home, keep the free, open-source description and one App Store button.
  Keep the download action a white pill. Layer iPhone and iPad in front of the
  lower corners of the TV, with the box and remote visible between them.
  Let the front arc extend below the remote. Keep the sides in place and the edge gently rising and falling.
  Keep it in the wordmark palette and leave the screens untinted.
  Let the handhelds drift slowly and independently. Offer a pause
  control and a matching still for reduced motion.
  Use the current published app artwork, not older simulator captures, for this hero.
  Immediately below the devices, show the supported servers once in the
  library diagram. Give NAS protocols and live TV their own linked surfaces.
  Keep the hero focused on downloading. Before the optional donation, explain
  why the developer built Plozz in a short signed note. Follow it with a short
  invitation to vote on ideas in Discord, report a bug, or contribute on GitHub.
  Don't feature hand-picked issues as project activity. Keep project links in the footer.
- Use the supplied filled wordmark at the upper left of the navbar. Let its homepage
  pastel bands and pearly highlights meander gently in two dimensions inside
  the fixed letters. Keep some pastel and some pearl visible throughout the drift.
  Keep the original still artwork for reduced motion. Show Features and Mac directly
  and group the secondary pages under Resources.
- Use rich black, white, and neutral gray as the foundation.
- In the server diagram, bring feathered white paths to one point. A faint
  white thread connects that point to the wordmark without crowding the letters.
  Only the moving light is colored: the head and tail follow the same curve,
  then carry their pastel into the lettering. Let each letter cast its current
  color outward in a broad, faint glow; no separate drifting shapes. Use
  neutral surfaces for the drive and broadcast monitor illustrations. Leave
  screens and provider marks untinted.
- Distinguish media-server support from direct network-share support. For NAS
  owners, lead with 4K Blu-ray remux playback without a media server. Show the
  NAS alongside the Plozz library on Apple TV. Use clips only when they
  demonstrate a player feature, such as pre-rolls or dual subtitles.
- Use authentic provider assets without altering their artwork.
- Vary section treatment by importance instead of repeating the same container pattern.
- Use one content width from navigation to footer. Start chapters with a
  hairline between the text edges and a short, light mark at the left.
  Leave space between rounded demos and keep plain text unboxed.
- Keep each heading closer to what it introduces than to the previous section.
  Align group headings with the first column’s text. For a single demonstration,
  put the title and explanation beside the visual, or directly above it on mobile.
  Reserve the larger gaps for the boundaries between groups. Set section
  titles at roughly twice the size of feature labels rather than shrinking body copy.
- Pair a real library view with a device sync diagram. Give Apple TV profiles
  their own section with a small row of full-bleed avatars and photos on the page background.
  Keep the glass effect at the rim and mark the active profile with a check. Each tvOS user can
  opt into reopening their last-used Plozz profile; this is not an iCloud
  setting or a permanent server-user assignment. Follow with a short introduction
  to lossless audio passthrough and five visual playback examples. Show the
  tracks in an MKV beside a playable clip, then HDR, audio and subtitles.
- Round every surface. The radius scale is --r-xl / --r-lg / --r-md / --r-sm / --r-pill.
- Lead with what sets the free native player apart. Save questions for actual FAQs.
- Real option names belong inside a demo, not in a table of their own.
- Reserve the logo grid for connected services. Use plain text for format names,
  not Dolby logos, certification badges or invented marks. Keep AV1 and Dolby
  Vision limits beside their names on the homepage playback cards.
  Link to categories in `/formats/` for the full list and device limits.
  Keep both pages free of format search fields.
- One keyline. Text inside a panel sits on the same vertical line as text
  outside one, so panels pull outward by their own inset plus their border
  rather than sitting inside the text column. --panel-inset owns both numbers,
  and no panel should ever set padding-inline directly.
- Interactive things need a 44px tap target. Give it with padding and pull the
  box back with a negative margin, so the visible mark stays on the column.
- Follow the natural-writing rules: no promotional verbs, no rule of three, no false
  ranges, sparing em dashes, sentence case headings.
- Use contractions. Copy without them reads like a machine wrote it.
- Vary sentence length. Never three of the same length in a row, and let a short
  one land after a long one.
- Use concise format labels rather than explaining every technical term in
  marketing copy.
- Use “I” for the developer’s purpose or actions, never a team “we.” Use
  “Plozz” for app behavior and “you” for the reader. A little dry humor fits
  the mission; keep privacy disclosures and instructions straightforward.
- Never justify the donation ask. Listing what the money pays for reads as an
  invoice, so stay vague about costs, keep the ask conditional, and always say
  the app is free either way. Brandon's own GitHub Sponsors wording is the
  reference for tone: warm, humble, and easy to walk past.

## Privacy copy

Explain what leaves the device, why, who receives it and what the user controls.
Keep implementation details in the public source and technical guides, not the
policy. Describe current behavior rather than historical beta differences.
Preserve material disclosures about optional diagnostics,
public support posts, credential sync and short-lived account-linking data.
Distinguish inspectable source code from private user data, and Plozz's own
diagnostic use from independently operated services the user connects.

## Alternative-app searches

Use natural, factual mentions of other Apple TV media apps when they help a
visitor understand what they can do in Plozz. The `/infuse-alternative` page
owns the "free, open-source Infuse alternative" positioning. Link to it instead of
creating near-duplicate pages for every competitor or repeating names everywhere.
`/apple-tv-media-players` answers “best Apple TV client” searches, with
Infuse first and a link to its focused page. Show what makes the interface
different. Keep design preferences in the developer’s signed voice and name
specific shared features instead of promising parity. Lead each comparison with what
Plozz offers someone switching players and what they can keep. Don’t recommend
another player or speculate about a vendor’s business or licensing. Keep dated
official sources together, separate from Plozz’s calls to action.
Distinguish clients from servers and acknowledge that VLC and Swiftfin are also
free and open source. Never imply affiliation, universal feature parity,
automatic migration or guaranteed search rankings.

### Never name a competitor's price

Say what Plozz does and that every feature is free. A free download with
in-app purchases is not a paid-only app. Do not quote prices, name another
app’s paid tier, frame a feature as "they charge for this" or run a comparison
table. Mentioning an alternative is not a claim that it lacks those features.

## Claims we must not make

- "Never transcodes." Mobile movie/episode quality limits can request server
  conversion. Originals play when they fit; capabilities and entitlements apply.
- "The same features on every platform/provider." Offline video downloads
  include [native Mac](https://github.com/brandomoore/Plozz/releases/tag/release/080),
  iPhone and iPad. Cellular streaming controls are mobile features. Quality controls do not
  apply to Apple TV, music, Live TV, downloads or network shares.
- "Silo uses Jellyfin compatibility." It uses the native v2 API. Current native
  conversion supports 480p, 720p, 1080p and 2160p with H.264, not 240p, 1440p or
  HEVC conversion. Original HEVC playback is a separate capability.
- "Switch servers in the player." File/version/edition changes stay on the
  active server/account. Position carries over, not frame-exact scene matching
  across different cuts.
- "Every login follows through iCloud." Profiles and setup sync; eligible
  sign-ins can also transfer through iCloud Keychain on iPhone/iPad or approved
  device setup. Apple TV does not use that Keychain path. Silo always pairs anew.
- "Common Sense Media on every provider." It is Plex-only; detailed topics need
  eligible active-user/Plex Pass access. Ages are separate from review scores.
- "Ratings with no API key." AniList scores are keyless; optional OMDb
  enrichment needs the user's own key.
- "Every Dolby Vision file plays in Dolby Vision." Follow the
  [app's supported profiles and fallbacks](https://github.com/brandomoore/Plozz#supported-formats);
  Profile 7 plays in HDR10, not Dolby Vision.
- Height-channel rendering, TrueHD Atmos, DTS:X, Apple Positional Audio and
  Dolby MAT are outside the website's editorial scope. Do not mention these
  features, their settings or their availability in public copy or metadata,
  even if app or engine source still describes them. Do not add a notice about
  this scope decision. Ordinary channel-based audio and E-AC-3 JOC are separate.
- "Professionally localized." The 36 languages ship, but they are machine
  translated and machine reviewed, and every string is tagged needs_review.
- Sign-in flows as a selling point. Quick Connect, Plex Link and discovery are
  real, but people set them up once and never think about them again. Lead with
  what someone touches every session.
- "A format badge proves HDMI output." Current-stream facts, original metadata
  and selected quality limits are distinct. HDR conversions may fail or change
  HDR/audio, and throughput is not stream bitrate.
- "Guaranteed lossless output." [Experimental HDMI passthrough](https://github.com/brandomoore/Plozz/blob/75760e49022c50e8cfafb7c3f55b912c473ba415/docs/playback-engines.md#experimental-hdmi-audio-passthrough)
  is opt-in for on-demand playback in the Apple TV beta. Lead with receiver
  decoding and the five independent format tests, not the retired presets.
  Keep the low-volume warning, receiver input check and DTS core fallback
  in `/apple-tv-audio-passthrough/`. The 7.1 LPCM reference is not passthrough.
- "The latest build is available to all testers." Keep the public invitation;
  external availability depends on Apple's beta review.

## Verified against source

Refreshed against brandomoore/Plozz commit
3aeb310846905d4e1fcb4641a5365d3d2b3d2156, release/041
(2026.9.23, build 41): `App/Resources/ReleaseNotes.json`,
`Sources/ProviderSilo/README.md` and `Sources/FeaturePlayback/README.md`,
plus the maintained app README and `docs/live-tv-prototype.md` (the production
Live TV documentation despite its historical filename).

[Trackers](https://docs.plozz.app/trackers/) are profile-specific: Trakt, Simkl,
WeTrakr, PublicMetaDB and [MDBList](https://github.com/brandomoore/Plozz/blob/accbd9d36522c5dc3032d422fab70e74de315adc/Sources/MDBListService/README.md)
for movies and TV, AniList and MyAnimeList for anime, and Last.fm for music on
Apple TV. A public MDBList link can populate a Home row without sign-in.
Connecting starts playback reporting, while watchlist sync needs separate
confirmation. The homepage services grid links to the eight tracker entries
on Features and to subtitle search for OpenSubtitles, not a tracker account.
Preserve network-share matching and sidecars,
watchlists, Seerr season requests, collections/extras, Live TV where supported,
profile-scoped presentation, dual subtitles, themes/layout and circadian mode.
Plozz profiles do not replace server users or their restrictions/history.
Present music as a shared feature on Apple TV, Mac, iPhone and iPad, not a
Mac exclusive. Don't label the iPhone and iPad music player as beta. Music libraries
use Plex/Jellyfin/Emby, not Silo or shares. On Mac,
[Navidrome setup is debug-only](https://github.com/brandomoore/Plozz/blob/125ae1d21e38a26f21952460d01ba2806a12b5b5/Sources/AppShellMac/MacOnboarding.swift#L211-L217).
Describe the Apple Music comparison as interface familiarity, not integration.
Live TV supports
user-supplied M3U playlists, Xtream accounts, XMLTV guides, authorized
Plex/Jellyfin/Emby channels and scheduled library channels. It supplies no public
channels or channel subscription. Source setup carries an Experimental note on
both TV and mobile; navigation is simply Live TV.

[Trailers before playback](https://github.com/brandomoore/Plozz/releases/tag/release/079.1)
shipped to TestFlight on Apple TV, iPhone and iPad. Distinguish the playing
server’s queue from Plozz’s library picks. [Emby Cinema Intros](https://emby.media/support/articles/Cinema-Intros.html)
and Jellyfin intros can precede movies and episodes; Plex supplies movie
pre-rolls. Plozz can separately select local trailers across Plex, Jellyfin,
Emby, Silo and network shares. Resuming skips the previews. Don’t claim
Apple TV exclusivity.

IPTV / Live TV is a first-class supported source: include it in navigation,
the sources section below the hero and social artwork, not in extra hero paragraphs.
`/live-tv` owns the details. Current capabilities were checked against
[`docs/live-tv-prototype.md` at e95ccd6](https://github.com/brandomoore/Plozz/blob/e95ccd6c907cfbac64b3c3ee8aca902a266c7428/docs/live-tv-prototype.md)
on October 17, 2026: up to four-channel Multiview, guide/search, favorites,
recents, Home channel shortcuts and generated library channels. [Build 77.0](https://github.com/brandomoore/Plozz/releases/tag/release/077.0)
adds [local rewind and IPTV replay](https://docs.plozz.app/live-tv-replay/).
Distinguish up to 30 minutes of temporary full-screen history from provider
catch-up with matching listings. Neither is DVR recording management.
Imported M3U files and saved Multiview
compositions stay device-local. Provider limits and permissions still apply.

## Accessibility & Inclusion

Maintain WCAG AA contrast for body text and controls, semantic structure and image alternatives, visible keyboard focus, and reduced-motion behavior.

## Screenshot media

Publish real Plozz captures only. Every visible film frame, poster, backdrop,
avatar, description and subtitle must have recorded reuse permission. A free
app, a purchased film or metadata-provider access is not permission to reproduce
someone else's promotional art. Use a varied selection of real films and authentic
artwork with documented public-domain status or a license permitting the intended
promotional use and cropping. Prefer beautiful, readable imagery over filling a
quota. Match each backdrop to its film and use full-bleed covers, not black-padded
scans. Procedural fixtures may remain useful for testing but are not the marketing
baseline. Keep online artwork/metadata disabled for captures.
Do not retouch a screenshot to disguise its media, labels or app behavior.
Keep source and capture hashes with the approved screenshot inventory. New or
changed screenshots must fail publication until their provenance is recorded.
Rights records reduce uncertainty; they do not guarantee legal clearance or
App Store approval.
