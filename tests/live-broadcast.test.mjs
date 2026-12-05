import { test } from "node:test";
import assert from "node:assert/strict";
import { allowsExternalFrame, inspectPlayer, checkLive } from "../lib/liveBroadcast.ts";
import { liveChannels } from "../public/brava-tv-online/live-catalog.js";

const id = "PtBR_live01";
const station = { channel: "UC-official" };
const metadata = {
  videoDetails: { channelId: station.channel, videoId: id, isLive: true },
  playabilityStatus: { status: "OK", playableInEmbed: true },
};
test("a transmissão precisa ser ao vivo e pertencer à emissora", () => {
  assert.equal(inspectPlayer(metadata, station, id).state, "live");
  assert.equal(inspectPlayer(metadata, { channel: "UC-other" }, id).state, "unknown");
  assert.equal(inspectPlayer(metadata, station, "AAAAAAAAAAA").state, "unknown");
  assert.equal(inspectPlayer({ ...metadata, videoDetails: { ...metadata.videoDetails, isLive: false } }, station).state, "unknown");
  assert.equal(inspectPlayer({ ...metadata, microformat: { playerMicroformatRenderer: {
    liveBroadcastDetails: { isLiveNow: false, endTimestamp: "2026-12-03T00:00:00Z" },
  } } }, station).state, "offline");
  assert.equal(inspectPlayer({ ...metadata, playabilityStatus: { playableInEmbed: false } }, station).state, "blocked");
  assert.equal(inspectPlayer({ ...metadata, playabilityStatus: { status: "LOGIN_REQUIRED" } }, station).state, "unknown");
});

test("esporte e games não anunciam replay ou transmissão sem imagem como ao vivo", () => {
  function classify(section, title) {
    return inspectPlayer({ ...metadata, videoDetails: { ...metadata.videoDetails, title } },
      { ...station, section }, id).state;
  }
  for (const section of ["esportes", "games"]) {
    assert.notEqual(classify(section, "REPRISE | Final do campeonato"), "live");
    assert.notEqual(classify(section, "Rodada ao vivo (sem imagem)"), "live");
    assert.equal(classify(section, "AO VIVO | Final do campeonato"), "live");
  }
  // A regra de títulos se aplica apenas à cobertura de eventos de esportes e games.
  assert.equal(classify("noticias", "Jornal ao vivo: O replay no esporte"), "live");
});

test("a fonte que proíbe incorporação não abre como transmissão ao vivo", () => {
  assert.equal(allowsExternalFrame(new Headers({ "x-frame-options": "SAMEORIGIN" })), false);
  assert.equal(allowsExternalFrame(new Headers({ "content-security-policy": "default-src https:; frame-ancestors 'none'" })), false);
  assert.equal(allowsExternalFrame(new Headers()), true);
});

test("o selo da aba de transmissões, sozinho, não autoriza reprodução", async () => {
  const fetchOriginal = globalThis.fetch;
  const requestUrls = [];
  globalThis.fetch = async (url) => {
    requestUrls.push(url);
    if (url.endsWith("/live")) return new Response("<html></html>");
    if (url.endsWith("/streams")) return new Response("<script>var ytInitialData = " + JSON.stringify({
      metadata: { channelMetadataRenderer: { externalId: station.channel } },
      contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: {
        selected: true, endpoint: { commandMetadata: { webCommandMetadata: { url: "/streams" } } },
        content: { richGridRenderer: { contents: [{ richItemRenderer: { content: { videoRenderer: {
          videoId: id, thumbnailOverlays: [{ thumbnailOverlayTimeStatusRenderer: { style: "LIVE" } }],
        } } } }] } },
      } }] } },
    }) + ";</script>");
    return new Response("<script>var ytInitialPlayerResponse = " + JSON.stringify({
      ...metadata, playabilityStatus: { status: "OK", playableInEmbed: false },
    }) + ";</script>");
  };
  try {
    assert.equal((await checkLive(station)).state, "blocked");
    assert.equal(requestUrls.at(-1), "https://www.youtube.com/watch?v=" + id);
  } finally { globalThis.fetch = fetchOriginal; }
});

test("a grade mantém IDs únicos e utiliza players divulgados pelas emissoras", () => {
  assert.equal(new Set(liveChannels.map(x => x.id)).size, liveChannels.length);
  for (const id of ["abc-news-live", "nasa-live", "lofi-hip-hop", "synthwave"]) {
    assert.ok(!liveChannels.some(x => x.id === id));
  }
  assert.equal(liveChannels.find(x => x.id === "tv-camara").player, "https://www2.camara.leg.br/camaranoticias/tv/embedAoVivo.html");
  assert.equal(liveChannels.find(x => x.id === "canal-gov").manifest, "https://canalgov-stream.ebc.com.br/index.m3u8");
  assert.match(liveChannels.find(x => x.id === "tv-cultura").player, /\/embed$/);
});

test("o catálogo tem esportes, games e humor sem duplicar o canal oficial", () => {
  const seenProviders = new Set();
  const previousSports = new Set(["canal-goat", "lnf-tv", "volei-brasil"]);
  assert.ok(liveChannels.some(x => x.section === "esportes" && !previousSports.has(x.id)));
  assert.ok(liveChannels.some(x => x.section === "games"));
  assert.ok(liveChannels.some(x => x.section === "humor" && x.id === "porta-tv"));
  for (const entry of liveChannels) {
    assert.ok(["aberta", "noticias", "esportes", "games", "humor", "radio"].includes(entry.section), entry.id);
    const source = entry.channel;
    if (source) {
      assert.match(source, /^UC[A-Za-z0-9_-]{22}$/);
      assert.ok(!seenProviders.has(source), "Emissora repetida: " + entry.title);
      seenProviders.add(source);
    } else {
      assert.equal(new URL(entry.player).protocol, "https:");
    }
  }
});

test("o sinal linear exige segmento recente disponível e player permitido", async () => {
  const fetchOriginal = globalThis.fetch;
  const manifest = "https://signal.example/stream.m3u8";
  const player = "https://player.example/embed";
  let segmentStatus = 200;
  let frameHeader;
  globalThis.fetch = async (url) => {
    if (url === manifest) return new Response(
      "#EXTM3U\n#EXT-X-PROGRAM-DATE-TIME:" + new Date().toISOString() + "\n#EXTINF:4.0,\nsegment.ts\n"
    );
    if (url === player) return new Response("player", { headers: frameHeader ? {"X-Frame-Options": frameHeader} : {} });
    return new Response("media", { status: segmentStatus, headers: {"Content-Type": "video/mp2t"} });
  };
  try {
    assert.equal((await checkLive({ manifest, player })).state, "live");
    segmentStatus = 404;
    assert.equal((await checkLive({ manifest, player })).state, "unknown");
    frameHeader = "SAMEORIGIN";
    assert.equal((await checkLive({ manifest, player })).state, "blocked");
  } finally { globalThis.fetch = fetchOriginal; }
});
