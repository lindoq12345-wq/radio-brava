type Station = {
  section?: string;
  channel?: string;
  video?: string;
  manifest?: string;
  player?: string;
};

type Result = { state: "live"; embed: string } | { state: "offline" | "unknown" | "blocked" };
const unknown: Result = { state: "unknown" };
const offline: Result = { state: "offline" };
const blocked: Result = { state: "blocked" };

async function read(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal, cache: "no-store",
    headers: { "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.7", "User-Agent": "Mozilla/5.0" },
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

type PlayerMetadata = {
  videoDetails?: { videoId?: string; channelId?: string; title?: string; isLiveContent?: boolean; isLive?: boolean; isUpcoming?: boolean };
  microformat?: { playerMicroformatRenderer?: { liveBroadcastDetails?: { endTimestamp?: string; isLiveNow?: boolean } } };
  playabilityStatus?: { playableInEmbed?: boolean; status?: string };
};

export function inspectPlayer(player: PlayerMetadata | null, station: Station, expectedId?: string): Result {
  if (!player) return unknown;
  const video = player.videoDetails;
  if (!video || video.channelId !== station.channel || (expectedId && video.videoId !== expectedId)
      || typeof video.videoId !== "string" || !/^[\w-]{11}$/.test(video.videoId)) return unknown;
  const broadcast = player?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
  if (broadcast?.endTimestamp || broadcast?.isLiveNow === false || video.isLiveContent === false) return offline;
  if (video.isUpcoming === true) return offline;
  if (video.isLive !== true && broadcast?.isLiveNow !== true) return unknown;
  const title = (video.title ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if ((station.section === "esportes" || station.section === "games")
      && /\b(reprise|rerun|replay|sem image(?:m|ns)|s imagens|so narracao)\b/.test(title)) return offline;
  if (player.playabilityStatus?.playableInEmbed === false) return blocked;
  if (player.playabilityStatus?.status !== "OK") return unknown;
  return liveVideo(video.videoId);
}

async function inspectWatch(url: string, station: Station, signal: AbortSignal, id?: string) {
  try {
    return inspectPlayer(initialData(await read(url, signal), "ytInitialPlayerResponse"), station, id);
  } catch {
    return unknown;
  }
}

async function checkChannel(station: Station, signal: AbortSignal): Promise<Result> {
  const base = "https://www.youtube.com/channel/" + station.channel;
  const first = await inspectWatch(station.video ? "https://www.youtube.com/watch?v=" + station.video : base + "/live", station, signal, station.video);
  if (first.state === "live" || first.state === "blocked" || station.video) return first;

  // O selo da lista serve apenas para encontrar candidatos. A página exata do vídeo
  // precisa confirmar emissora, transmissão ativa e possibilidade de incorporação.
  const data = initialData(await read(base + "/streams", signal), "ytInitialData");
  const tabs: ChannelTab[] = data?.contents?.twoColumnBrowseResultsRenderer?.tabs ?? [];
  const tab = tabs.find(item => item.tabRenderer?.selected)?.tabRenderer;
  const grid = tab?.content?.richGridRenderer?.contents;
  if (data?.metadata?.channelMetadataRenderer?.externalId !== station.channel ||
      !tab?.endpoint?.commandMetadata?.webCommandMetadata?.url?.endsWith("/streams") || !Array.isArray(grid)) return first;
  const ids = [...new Set(grid.map(currentId).filter((id): id is string => typeof id === "string" && /^[\w-]{11}$/.test(id)))].slice(0, 3);
  if (!ids.length) return offline;
  const attempts = await Promise.all(ids.map(id => inspectWatch("https://www.youtube.com/watch?v=" + id, station, signal, id)));
  return attempts.find(item => item.state === "live")
    ?? (attempts.some(item => item.state === "unknown") ? unknown : attempts.includes(blocked) ? blocked : offline);
}

export function allowsExternalFrame(headers: Headers) {
  if (/\b(deny|sameorigin)\b/i.test(headers.get("x-frame-options") ?? "")) return false;
  const policy = headers.get("content-security-policy") ?? "";
  for (const directive of policy.split(/[;,]/)) {
    const [name, ...origins] = directive.trim().toLowerCase().split(/\s+/);
    if (name === "frame-ancestors" && origins.length &&
        origins.every(origin => origin === "'none'" || origin === "'self'")) return false;
  }
  return true;
}

async function checkOfficialPlayer(player: string, signal: AbortSignal): Promise<Result> {
  const response = await fetch(player, { signal, cache: "no-store" });
  if (response.body) void response.body.cancel().catch(() => {});
  if (!response.ok) return unknown;
  // Do not replace an explicitly blocked official embed with an unauthorized mirror.
  return allowsExternalFrame(response.headers) && new URL(response.url || player).origin === new URL(player).origin
    ? { state: "live", embed: player } : blocked;
}

async function checkSegment(uri: string, source: URL, signal: AbortSignal) {
  const media = new URL(uri, source);
  if (media.origin !== source.origin) return false;
  const response = await fetch(media.href, {
    signal, cache: "no-store", redirect: "error", headers: { Range: "bytes=0-1023" },
  });
  const mime = response.headers.get("content-type") ?? "";
  if (!response.ok || /(?:text\/html|application\/json)/i.test(mime) || !response.body) {
    if (response.body) void response.body.cancel().catch(() => {});
    return false;
  }
  const reader = response.body.getReader();
  try {
    const sample = await reader.read();
    return !sample.done && sample.value.byteLength > 0;
  } finally {
    void reader.cancel().catch(() => {});
  }
}

async function checkLinearFeed(station: Station, signal: AbortSignal): Promise<Result> {
  const manifest = new URL(station.manifest!);
  let mediaPlaylist = manifest;
  let playlist = await read(manifest.href, signal);
  const variant = playlist.match(/#EXT-X-STREAM-INF:[^\n]*\n([^#\s]+)/);
  if (variant) {
    const media = new URL(variant[1], manifest);
    if (media.origin !== manifest.origin) return unknown;
    mediaPlaylist = media;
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
  if (!Number.isFinite(age) || age < -60_000 || age >= 120_000) return unknown;
  const latest = playlist.split(/\r?\n/).map(line => line.trim()).findLast(line => line && !line.startsWith("#"));
  if (!latest) return unknown;
  const init = playlist.match(/^#EXT-X-MAP:URI="([^"]+)"/m)?.[1];
  const [player, segment, initSegment] = await Promise.all([
    checkOfficialPlayer(station.player!, signal),
    checkSegment(latest, mediaPlaylist, signal),
    init ? checkSegment(init, mediaPlaylist, signal) : true,
  ]);
  return player.state === "blocked" ? blocked : segment && initSegment ? player : unknown;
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
