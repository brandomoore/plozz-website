export const GITHUB_URL = 'https://github.com/brandomoore/Plozz';
export const DONATE_URL = 'https://github.com/sponsors/brandomoore';
export const DISCORD_URL = 'https://plozz.app/discord';
export const DOCS_URL = 'https://docs.plozz.app';
export const APP_STORE_URL = 'https://apps.apple.com/app/plozz-player/id6782668147';
export const TESTFLIGHT_URL = 'https://testflight.apple.com/join/EKfReNMu';
export const SITE = 'https://plozz.app';
export const GITHUB_STARS_SEED = 26;

export const SOFTWARE_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': `${SITE}/#app`,
  name: 'Plozz',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'tvOS, macOS, iOS, iPadOS',
  url: SITE,
  downloadUrl: APP_STORE_URL,
  installUrl: APP_STORE_URL,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  license: 'https://www.gnu.org/licenses/gpl-3.0.html',
  isAccessibleForFree: true,
  sameAs: [GITHUB_URL, APP_STORE_URL],
};

export const FEATURES_LINK = { href: '/features/', label: 'Features' };
export const RESOURCE_GROUPS = [
  { label: 'Playback', links: [
    { href: '/live-tv/', label: 'IPTV / Live TV' },
    { href: '/formats/', label: 'Formats' },
    { href: '/network-shares/', label: 'Network shares' },
  ] },
  { label: 'Project', links: [
    { href: DOCS_URL, label: 'Docs' },
    { href: '/roadmap/', label: 'Roadmap' },
  ] },
];
export const NAV_LINKS = [FEATURES_LINK, ...RESOURCE_GROUPS.flatMap(group => group.links)];

export const SERVER_LINKS = [
  { href: '/jellyfin/', label: 'Jellyfin' },
  { href: '/plex/', label: 'Plex' },
  { href: '/emby/', label: 'Emby' },
  { href: '/silo/', label: 'Silo' },
];

/**
 * Read from Plozz's supported formats and AetherEngine's format matrix.
 * https://github.com/brandomoore/Plozz#supported-formats
 * https://github.com/superuser404notfound/AetherEngine/blob/main/docs/formats.md
 * Nothing here is claimed beyond what those docs support.
 */
export const HEADLINE_BADGES = [
  { label: 'HDR', value: 'Dolby Vision · HDR10 · HDR10+ · HLG' },
  { label: 'Video', value: 'HEVC · H.264 · AV1 · VP9' },
  { label: 'Lossless audio', value: 'TrueHD · DTS-HD MA' },
  { label: 'Discs', value: 'DVD · Blu-ray ISO' },
];

export const FORMAT_TABLE = [
  {
    group: 'Video',
    rows: [
      { name: 'HEVC / H.265', note: 'Main and Main10, hardware decoded' },
      { name: 'H.264 / AVC', note: 'Including interlaced and High 4:2:2, 4:4:4 and 10-bit' },
      { name: 'AV1', note: 'Hardware where the chip has it, software everywhere else' },
      { name: 'VP9 and VP8', note: '' },
      { name: 'MPEG-2', note: 'DVD rips and broadcast recordings' },
      { name: 'MPEG-4 Part 2', note: 'XVID and DIVX' },
      { name: 'VC-1', note: '' },
    ],
  },
  {
    group: 'High dynamic range',
    rows: [
      { name: 'Dolby Vision', note: 'Profiles 5, 8.1, 8.4 and AV1 10.1 play in Dolby Vision on compatible devices and displays.' },
      { name: 'Dolby Vision with hardware AV1 decoding', note: 'AV1 profiles 10.0 and 10.4 also play in Dolby Vision if the device has a hardware AV1 decoder. Without one, 10.4 plays in HLG and 10.0 won’t play correctly.' },
      { name: 'Dolby Vision fallbacks', note: 'Profile 7 (MEL and FEL) plays in HDR10, not Dolby Vision. Profiles 8.2 and AV1 10.2 play in SDR.' },
      { name: 'HDR10', note: '' },
      { name: 'HDR10+', note: 'Per-frame ST 2094-40 metadata passed through' },
      { name: 'HLG', note: '' },
    ],
  },
  {
    group: 'Audio',
    rows: [
      { name: 'Dolby Digital Plus (E-AC-3)', note: 'Compatible native playback preserves the original stream, including JOC metadata' },
      { name: 'Dolby TrueHD and MLP', note: 'Channel-based playback to surround or lossless FLAC. Optional TrueHD passthrough in the Apple TV beta.' },
      { name: 'DTS, DTS-HD MA', note: 'Channel-based playback to surround or lossless FLAC. Separate DTS core and DTS-HD passthrough options in the Apple TV beta.' },
      { name: 'Dolby Digital (AC-3)', note: 'Copied without re-encoding on compatible paths' },
      { name: 'FLAC and ALAC', note: 'Copied without re-encoding' },
      { name: 'AAC, HE-AAC, HE-AACv2', note: '' },
      { name: 'MP3, MP2, Opus, Vorbis, PCM', note: '' },
      { name: '5.1 and 7.1', note: 'Channel layout preserved' },
    ],
  },
  {
    group: 'Subtitles',
    rows: [
      { name: 'SRT, ASS, SSA, WebVTT', note: 'Styling and positioning honoured' },
      { name: 'PGS', note: 'Blu-ray image subtitles, rendered on device' },
      { name: 'DVB and DVD', note: 'Image subtitles' },
      { name: 'CEA-608', note: 'Broadcast closed captions, including captions buried in the video stream' },
      { name: 'DVB teletext', note: 'Broadcaster colours preserved' },
      { name: 'Sidecar files', note: 'Picked up from the same folder or a Subs folder beside it' },
    ],
  },
  {
    group: 'Containers and sources',
    rows: [
      { name: 'MKV', note: 'Including 4K Blu-ray remuxes with multiple audio and subtitle tracks' },
      { name: 'MP4 and MOV', note: '' },
      { name: 'WebM, AVI, OGG, FLV', note: '' },
      { name: 'MPEG-TS', note: 'Including live broadcast' },
      { name: 'DVD and Blu-ray images', note: 'Decrypted ISO, with titles and chapters' },
    ],
  },
];

/** Stated plainly, because a support list nobody can trust is worth nothing. */
export const FORMAT_CAVEATS = [
  {
    name: 'Output depends on the whole playback chain',
    note: 'The file, device, display and audio equipment all matter. Format badges describe media, not proof of HDMI output. A server conversion can change HDR, codecs and audio.',
  },
  {
    name: 'Quality limits can ask your server to transcode',
    note: 'On iPhone and iPad, movie and episode quality controls keep the original when it fits and request conversion when needed. Server capabilities, settings and entitlements still apply.',
  },
  {
    name: 'AV1 is software decoded on Apple TV',
    note: 'No Apple TV chip has AV1 in hardware yet. It plays, but it works the processor harder than HEVC does.',
  },
];

// GitHub Sponsors prefills its checkout from these, so one tap is one donation.
export const DONATION_AMOUNTS = [3, 5, 10, 25];
