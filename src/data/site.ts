export const GITHUB_URL = 'https://github.com/brandomoore/Plozz';
// GitHub's /latest excludes the prereleases carrying the native installers.
export const MAC_RELEASE = '082.7';
const macAssets = `${GITHUB_URL}/releases/download/release/${MAC_RELEASE}`;
export const MAC_INSTALLERS = [
  { label: 'Apple silicon', href: `${macAssets}/Plozz-AppleSilicon.dmg` },
  { label: 'Intel', href: `${macAssets}/Plozz-Intel.dmg` },
];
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
export const FEATURE_CHAPTERS = {
  library: { label: 'Connections', chapter: 'Setup & connections' },
  profiles: { label: 'Profiles & Home', chapter: 'Profiles & personalization' },
  discovery: { label: 'Discovery', chapter: 'Discovery & browsing' },
  history: { label: 'History & lists', chapter: 'Watch history, lists & tracking' },
  playback: { label: 'Playback', chapter: 'Playback & entertainment' },
  devices: { label: 'Device support', chapter: 'Device integration & support' },
};
export const FEATURE_LINKS = Object.entries(FEATURE_CHAPTERS).map(([id, { label }]) => ({
  href: `/features/#${id}`, label,
}));
export const SOURCE_LINKS = [
  { href: '/network-shares/', label: 'Network shares' },
  { href: '/live-tv/', label: 'Live TV' },
];
export const PLAYBACK_LINKS = [...SOURCE_LINKS, { href: '/formats/', label: 'Formats' }];
export const RESOURCE_GROUPS = [
  { label: 'Project', links: [
    { href: DOCS_URL, label: 'Docs' },
    { href: '/roadmap/', label: 'Roadmap' },
    { href: '/stats/', label: 'Community Insights' },
  ] },
];
export const NAV_LINKS = [FEATURES_LINK, ...PLAYBACK_LINKS, ...RESOURCE_GROUPS.flatMap(group => group.links)];

export const SERVER_MARKS = {
  jellyfin: '/providers/jellyfin.svg',
  plex: '/providers/plex.svg',
  emby: '/providers/emby.png',
  silo: '/providers/silo.svg',
};
export const SERVER_LINKS = [
  { href: '/jellyfin/', label: 'Jellyfin', mark: SERVER_MARKS.jellyfin },
  { href: '/plex/', label: 'Plex', mark: SERVER_MARKS.plex },
  { href: '/emby/', label: 'Emby', mark: SERVER_MARKS.emby },
  { href: '/silo/', label: 'Silo', mark: SERVER_MARKS.silo },
];

/**
 * Read from Plozz's supported formats and AetherEngine's format matrix.
 * https://github.com/brandomoore/Plozz/blob/55ff1d9c0834f83f4ddf76760df34fc92f525c0b/README.md
 * https://github.com/superuser404notfound/AetherEngine/blob/7fb9cfa0f5eb913eb1127746662a4b6d778131ff/docs/formats.md#av1
 * Nothing here is claimed beyond what those docs support.
 */
export const FORMAT_TABLE = [
  {
    id: 'containers-and-sources', group: 'Files and discs',
    rows: [
      { id: 'mkv', name: 'MKV', note: '4K Blu-ray remuxes, multiple audio tracks and subtitles' },
      { name: 'MP4, M4V, MOV', note: '' },
      { id: 'webm', name: 'WebM, AVI, OGG, OGV, FLV', note: '' },
      { name: 'MPEG-TS', note: 'TS, M2TS, MTS, M2T' },
      { name: 'MPEG-PS', note: 'MPG, VOB' },
      { name: '3GP, 3G2, ASF, WMV, RM, RMVB', note: '' },
      { name: 'Blu-ray and DVD', note: 'Decrypted ISO images and Blu-ray folders, with titles and chapters' },
    ],
  },
  {
    id: 'video', group: 'Video codecs',
    rows: [
      { id: 'av1', name: 'AV1 on Apple TV', note: 'Software decoding on all models, including Apple TV 4K (1st gen). Demanding 4K files may stutter.' },
      { name: 'AV1 on Mac, iPhone and iPad', note: 'Main profile uses hardware decoding where available. High and Professional use software.' },
      { id: 'hevc', name: 'HEVC / H.265', note: 'Main and Main 10' },
      { name: 'H.264 / AVC', note: 'Includes interlaced, 10-bit, 4:2:2 and 4:4:4 video' },
      { name: 'VP9, VP8, MPEG-2, VC-1', note: '' },
      { name: 'MPEG-4 Part 2', note: 'Xvid and DivX' },
      { name: 'WMV 1–3, MS-MPEG4 v1–3, H.263, VP6, Theora', note: '' },
      { name: 'QuickTime RLE, FLV1, RealVideo 1–4', note: 'FLV1 is also called Sorenson Spark.' },
    ],
  },
  {
    id: 'high-dynamic-range', group: 'HDR',
    rows: [
      { name: 'Dolby Vision', note: 'Profiles 5, 8.1, 8.4 and AV1 10.1 on compatible devices and displays.' },
      { name: 'Dolby Vision Profile 7', note: 'MEL and FEL play in HDR10, not Dolby Vision.' },
      { name: 'Dolby Vision on AV1', note: 'Profiles 10.0 and 10.4 need hardware AV1 decoding. On Apple TV and other software decoders, 10.4 plays in HLG and 10.0 won’t play correctly.' },
      { name: 'Dolby Vision in SDR', note: 'Profiles 8.2 and AV1 10.2 play in SDR.' },
      { id: 'hdr10-plus', name: 'HDR10, HDR10+, HLG', note: 'HDR10+ preserves dynamic metadata on compatible setups.' },
    ],
  },
  {
    id: 'audio', group: 'Audio',
    rows: [
      { name: 'Dolby Digital Plus (E-AC-3)', note: 'Compatible native playback keeps the original stream, including JOC metadata.' },
      { id: 'truehd', name: 'Dolby TrueHD and MLP', note: 'Channel-based playback or lossless FLAC. TrueHD passthrough in the Apple TV beta.' },
      { id: 'dts-hd', name: 'DTS, DTS-HD MA', note: 'Channel-based playback or lossless FLAC. Separate DTS core and DTS-HD passthrough in the Apple TV beta.' },
      { name: 'Dolby Digital (AC-3)', note: 'Copied without re-encoding on compatible paths' },
      { id: 'flac', name: 'FLAC and ALAC', note: 'Copied without re-encoding' },
      { name: 'AAC, HE-AAC, HE-AACv2', note: '' },
      { name: 'MP3, MP2, Opus, Vorbis, PCM, LPCM', note: 'Includes G.711' },
      { name: 'WMA', note: 'Standard, Pro, Lossless and Voice' },
      { name: 'RealAudio', note: 'Cook, ATRAC3, Sipro, Lossless, 14.4 and 28.8' },
      { name: 'AMR-NB, AMR-WB, Speex, Nellymoser, ADPCM-SWF', note: '' },
      { name: '5.1 and 7.1', note: 'Channel layout preserved' },
    ],
  },
  {
    id: 'subtitles', group: 'Subtitles',
    rows: [
      { name: 'SRT, ASS, SSA, WebVTT', note: 'Text subtitles with styling and positioning' },
      { name: 'PGS', note: 'Blu-ray image subtitles, rendered on device' },
      { name: 'DVB and DVD', note: 'Image subtitles' },
      { name: 'CEA-608', note: 'Broadcast closed captions, including captions buried in the video stream' },
      { name: 'DVB teletext', note: 'Broadcaster colours preserved' },
      { name: 'Sidecar files', note: 'Picked up from the same folder or a Subs folder beside it' },
    ],
  },
] as const;

/** Stated plainly, because a support list nobody can trust is worth nothing. */
export const FORMAT_CAVEATS = [
  {
    name: 'Output depends on the whole playback chain',
    note: 'Badges identify the file, not HDMI output. Your device, display and audio equipment matter.',
  },
  {
    name: 'Quality limits can ask your server to transcode',
    note: 'iPhone and iPad can request conversion for movies and episodes if the server allows it. HDR and audio may change.',
  },
];

// GitHub Sponsors prefills its checkout from these, so one tap is one donation.
export const DONATION_AMOUNTS = [3, 5, 10, 25];
