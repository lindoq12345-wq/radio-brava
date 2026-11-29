"use client";

import { Headphones, Play, X } from "lucide-react";
import { useRef, useState } from "react";
import { liveChannels } from "@/public/brava-tv-online/live-catalog";
import { usePlayer } from "@/lib/usePlayer";

const stations = liveChannels.filter((station) => station.section === "radio");
type LiveRadio = (typeof stations)[number];

export default function YouTubeRadio() {
  const [selected, setSelected] = useState<LiveRadio | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  function tuneIn(station: LiveRadio) {
    const audio = usePlayer.getState();
    if (audio.current && audio.playing) audio.pause();
    setSelected(station);
    dialog.current?.showModal();
  }

  return (
    <section id="youtube-radio" aria-labelledby="youtube-title" className="mb-6 scroll-mt-4">
      <h2 id="youtube-title" className="mb-2 flex items-center gap-2 font-bold">
        <Headphones size={18} aria-hidden="true" /> Rádios no YouTube
      </h2>
      <div className="grid gap-2 sm:grid-cols-3">
        {stations.map((station) => (
          <button type="button" key={station.id} onClick={() => tuneIn(station)}
            aria-haspopup="dialog" aria-label={`Ouvir ${station.title} no YouTube`}
            className="flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 text-left text-white hover:brightness-110"
            style={{ background: `linear-gradient(110deg, ${station.color}, #161927)` }}>
            <Play size={17} aria-hidden="true" />
            <span><strong className="block text-sm">{station.title}</strong>
              <span className="block text-xs text-white/85">{station.genre} · {station.schedule}</span>
            </span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} onClose={() => setSelected(null)} aria-labelledby="youtube-now"
        className="w-[min(44rem,94vw)] rounded-2xl bg-zinc-950 p-0 text-white backdrop:bg-black/75">
        {selected && (<>
          <div className="flex items-center justify-between px-4 py-2">
            <h3 id="youtube-now" className="font-bold">{selected.title}</h3>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Fechar player"
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X size={19} /></button>
          </div>
          <iframe key={selected.id} title={selected.title} src={selected.embed}
            className="aspect-video min-h-[200px] w-full border-0" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
          <a href={selected.watch} target="_blank" rel="noopener noreferrer"
            className="inline-flex p-4 text-sm text-cyan-200 underline">Abrir no YouTube ↗</a>
        </>)}
      </dialog>
    </section>
  );
}
