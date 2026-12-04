import { liveChannels } from "@/public/brava-tv-online/live-catalog";
import { checkLive } from "@/lib/liveBroadcast";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function GET(request: Request, { params }: { params: { station: string } }) {
  if (params.station === "status") {
    const stations = [...liveChannels];
    const states: Record<string, string> = {};
    async function worker() {
      let item;
      while ((item = stations.shift())) states[item.id] = (await checkLive(item)).state;
    }
    await Promise.all(Array.from({ length: 8 }, worker));
    return Response.json({ states, checkedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=30" },
    });
  }
  const station = liveChannels.find(item => item.id === params.station);
  if (!station) return new Response(null, { status: 404 });

  const result = await checkLive(station);
  if (new URL(request.url).searchParams.get("format") === "json") {
    const data = result.state === "live" && station.manifest && station.section !== "radio"
      ? { ...result, manifest: station.manifest } : result;
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  }
  if (result.state === "live") {
    return new Response(null, { status: 302, headers: { Location: result.embed, "Cache-Control": "no-store" } });
  }
  const message = result.state === "offline"
    ? "A emissora está fora do ar agora."
    : result.state === "blocked"
      ? "A emissora não permite incorporar esta transmissão."
      : "Não foi possível confirmar uma transmissão ao vivo desta emissora.";
  return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Brava TV</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#101412;color:white;font:16px system-ui;text-align:center"><p>${message}</p></body></html>`, {
    status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
