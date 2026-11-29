type Station = {
  channel?: string;
  video?: string;
  manifest?: string;
  player?: string;
};

type Result = { state: "live"; embed: string } | { state: "offline" | "unknown" };
const unknown: Result = { state: "unknown" };
const offline: Result = { state: "offline" };

async function read(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal, cache: "no-store",
    headers: { "Accept-Language": "en-US,en;q=0.9", "User-Agent": "Mozilla/5.0" },
  });
  if (!response.ok) throw new Error("Broadcast source unavailable");
  return response.text();
}

function initialData(page: string, name: string) {
  const marker = "var " + name + " = ";
  const offset = page.indexOf(marker);
  if (offset < 0) return null;
  const start = offset + marker.length;
  const end = page.indexOf("</script>", start);
  if (end < 0) return null;
  return JSON.parse(page.slice(start, end).trim().replace(/;$/, ""));
}

type StreamTile = {
  richItemRenderer?: { content?: {
    lockupViewModel?: {
      contentId?: string;
      contentImage?: { thumbnailViewModel?: { overlays?: Array<{
        thumbnailBottomOverlayViewModel?: { badges?: Array<{ thumbnailBadgeViewModel?: { badgeStyle?: string } }> };
      }> } };
    };
    videoRenderer?: { videoId?: string; thumbnailOverlays?: Array<{ thumbnailOverlayTimeStatusRenderer?: { style?: string } }> };
  } };
};
type ChannelTab = {
  tabRenderer?: {
    selected?: boolean;
    endpoint?: { commandMetadata?: { webCommandMetadata?: { url?: string } } };
    content?: { richGridRenderer?: { contents?: StreamTile[] } };
  };
};

function currentId(tile: StreamTile) {
  const entry = tile.richItemRenderer?.content;
  const card = entry?.lockupViewModel;
  const badges = card?.contentImage?.thumbnailViewModel?.overlays;
  if (badges?.some(overlay => overlay.thumbnailBottomOverlayViewModel?.badges?.some(
    badge => badge.thumbnailBadgeViewModel?.badgeStyle === "THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE"
  ))) return card?.contentId;
  const video = entry?.videoRenderer;
  if (video?.thumbnailOverlays?.some(overlay => overlay.thumbnailOverlayTimeStatusRenderer?.style === "LIVE")) return video.videoId;
}

function liveVideo(id: string): Result {
  return { state: "live", embed: "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0" };
}

async function checkChannel(station: Station, signal: AbortSignal): Promise<Result> {
  const base = "https://www.youtube.com/channel/" + station.channel;
  // Match the publisher and live state on the same player, not on recommendations.
  const watch = station.video ? "https://www.youtube.com/watch?v=" + station.video : base + "/live";
  const player = initialData(await read(watch, signal), "ytInitialPlayerResponse");
  const video = player?.videoDetails;
  const sameBroadcast = video?.channelId === station.channel && (!station.video || station.video === video.videoId);
  const broadcast = player?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
  const ended = sameBroadcast && (broadcast?.endTimestamp || broadcast?.isLiveNow === false || video.isLiveContent === false);
  if (sameBroadcast && !ended && player.playabilityStatus?.status === "OK" &&
      player.playabilityStatus?.playableInEmbed !== false &&
      (video.isLive === true || broadcast?.isLiveNow === true) && typeof video.videoId === "string" && /^[\w-]{11}$/.test(video.videoId)) {
    return liveVideo(video.videoId);
  }
  if (station.video && ended) return offline;

  // Only accept live badges in the official channel's own Streams tab.
  const page = await read(base + "/streams", signal);
  const data = initialData(page, "ytInitialData");
  const tabs: ChannelTab[] = data?.contents?.twoColumnBrowseResultsRenderer?.tabs ?? [];
  const tab = tabs.find(item => item.tabRenderer?.selected)?.tabRenderer;
  const grid = tab?.content?.richGridRenderer?.contents;
  if (data?.metadata?.channelMetadataRenderer?.externalId === station.channel &&
      tab?.endpoint?.commandMetadata?.webCommandMetadata?.url?.endsWith("/streams") && Array.isArray(grid)) {
    const id = grid.map(currentId).find(id => id && /^[\w-]{11}$/.test(id) && (!station.video || station.video === id));
    if (id && !(ended && id === video.videoId) && !(sameBroadcast && id === video.videoId && player.playabilityStatus?.playableInEmbed === false)) return liveVideo(id);
    return offline;
  }
  return ended ? offline : unknown;
}

async function checkLinearFeed(station: Station, signal: AbortSignal): Promise<Result> {
  const manifest = new URL(station.manifest!);
  let playlist = await read(manifest.href, signal);
  const variant = playlist.match(/#EXT-X-STREAM-INF:[^\n]*\n([^#\s]+)/);
  if (variant) {
    const media = new URL(variant[1], manifest);
    if (media.origin !== manifest.origin) return unknown;
    playlist = await read(media.href, signal);
  }
  if (!playlist.startsWith("#EXTM3U") || !playlist.includes("#EXTINF:")) return unknown;
  if (playlist.includes("#EXT-X-ENDLIST") || playlist.includes("#EXT-X-PLAYLIST-TYPE:VOD")) return offline;
  // Compute the live edge even for stations that stamp only the first segment.
  let edge = NaN;
  for (const line of playlist.split(/\r?\n/)) {
    if (line.startsWith("#EXT-X-PROGRAM-DATE-TIME:")) edge = Date.parse(line.slice(25));
    if (line.startsWith("#EXTINF:")) edge += parseFloat(line.slice(8)) * 1000;
  }
  const age = Date.now() - edge;
  return Number.isFinite(age) && age >= -60_000 && age < 120_000
    ? { state: "live", embed: station.player! } : unknown;
}

export async function checkLive(station: Station): Promise<Result> {
  try {
    const signal = AbortSignal.timeout(8000);
    return station.manifest
      ? await checkLinearFeed(station, signal)
      : await checkChannel(station, signal);
  } catch {
    return unknown;
  }
}
