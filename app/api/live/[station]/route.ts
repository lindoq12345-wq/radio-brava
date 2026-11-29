import { liveChannels } from "@/public/brava-tv-online/live-catalog";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { station: string } }) {
  const station = liveChannels.find(item => item.id === params.station);
  if (!station?.channel) return new Response(null, { status: 404 });

  // The broadcaster can start a new video without changing its public /live link.
  let video = station.video;
  try {
    const response = await fetch(station.watch, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      headers: { "Accept-Language": "en" },
    });
    if (response.ok) {
      const page = await response.text();
      const current = page.match(/<link\b[^>]*\brel="canonical"[^>]*\bhref="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/i);
      if (current && page.includes('"isLive":true')) video = current[1];
    }
  } catch {
    // Use the last verified broadcast if the channel page cannot be reached.
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: "https://www.youtube-nocookie.com/embed/" + video + "?autoplay=1",
      "Cache-Control": "public, max-age=0, s-maxage=180",
    },
  });
}
