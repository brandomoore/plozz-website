export const groups = {
  Platforms: {iphone:"iPhone", ipad:"iPad", mac:"Mac", tv:"Apple TV"},
  Sources: {plex:"Plex", emby:"Emby", jellyfin:"Jellyfin", silo:"Silo", subsonic:"Subsonic", mediaShare:"Media shares", iptv:"IPTV"},
  Protocols: {smb:"SMB", webDAV:"WebDAV", nfs:"NFS", sftp:"SFTP", ftp:"FTP / FTPS"},
  Features: {
    video:"Video", music:"Music", downloads:"Downloads", live:"Live TV", trackers:"Trackers",
    dual:"Dual subtitles", direct:"Direct play", transcode:"Transcoding", hevc:"HEVC", h264:"H.264"
  }
};

export const settings = {
  Navigation: {navPinned:"Pinned Sidebar", navSidebar:"Sidebar", navTopBar:"Top Bar"},
  Theme: {themeSystem:"System", themeLight:"Light", themeDark:"Dark", themeBlack:"Pure Black"},
  Home: {heroCarousel:"Carousel", heroFollowsFocus:"Follows focus", heroShowcase:"Showcase", heroOff:"Off"},
  Cards: {cardsFramed:"Framed", cardsBorderless:"Borderless"},
  "Live TV preview": {livePreviewBehind:"Behind guide", livePreviewCorner:"Top right", livePreviewOff:"Off"},
  "App icon": {iconDefault:"Default", iconPlozzy:"Plozzy", iconClassic:"Classic"},
  Options: {circadian:"Circadian Mode", spoilers:"Spoiler protection", themeMusic:"Theme music"},
};
