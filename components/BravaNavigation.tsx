"use client";

import { ChevronDown, Copy, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const academy = "https://bravacode-academy.vercel.app";
const radioUrl = "https://radio-brava.vercel.app/";
const shareText = "Ouça a Rádio Brava: estações do Brasil e do mundo, grátis.";
const encodedUrl = encodeURIComponent(radioUrl);

const destinations = [
  { label: "Cursos grátis", href: academy + "/#cursos", tone: "border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-100 dark:hover:bg-sky-900" },
  { label: "Radar de notícias", href: academy + "/noticias.html", tone: "border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100 dark:hover:bg-rose-900" },
  { label: "Radar do Esporte", href: academy + "/radar-esporte.html", tone: "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100 dark:hover:bg-emerald-900" },
];

const shares = [
  { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(shareText + " " + radioUrl)}` },
  { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
  { label: "X", href: `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodedUrl}` },
];

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
const shareButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-center text-sm font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 ${focus}`;

export default function BravaNavigation() {
  const [status, setStatus] = useState("");
  const [nativeShare, setNativeShare] = useState(false);
  const [showCopyField, setShowCopyField] = useState(false);
  const copyField = useRef<HTMLInputElement>(null);

  useEffect(() => setNativeShare(typeof navigator.share === "function"), []);
  useEffect(() => {
    if (showCopyField) {
      copyField.current?.focus();
      copyField.current?.select();
    }
  }, [showCopyField]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(radioUrl);
      setShowCopyField(false);
      setStatus("Link da Rádio Brava copiado.");
    } catch {
      setShowCopyField(true);
      setStatus("Copie o endereço selecionado abaixo.");
    }
  }

  async function shareOnDevice() {
    try {
      await navigator.share({ title: "Rádio Brava", text: shareText, url: radioUrl });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("Use um atalho acima ou copie o link.");
    }
  }

  return (
    <div className="mb-5 space-y-2">
      <nav aria-label="Menu Brava" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <a href="#ouvir" className={`flex min-h-11 items-center justify-center rounded-xl border border-orange-300 bg-orange-50 px-2 py-2 text-center text-sm font-semibold text-orange-900 hover:bg-orange-100 dark:border-orange-800 dark:bg-orange-950 dark:text-orange-100 dark:hover:bg-orange-900 ${focus}`}>
          Ouvir rádio
        </a>
        {destinations.map(({ label, href, tone }) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer"
            className={`flex min-h-11 items-center justify-center rounded-xl border px-2 py-2 text-center text-sm font-semibold ${tone} ${focus}`}>
            {label}<span className="sr-only"> (abre em nova aba)</span>
          </a>
        ))}
      </nav>
      <details className="group rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
        <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden ${focus}`}>
          <Share2 aria-hidden="true" className="h-4 w-4 text-brand-500" />
          Compartilhar Rádio Brava
          <ChevronDown aria-hidden="true" className="ml-auto h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="space-y-2 px-3 pb-3">
          <div className="flex flex-wrap gap-2">
            {shares.map(({ label, href }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={shareButton}>
                {label}<span className="sr-only"> (abre em nova aba)</span>
              </a>
            ))}
            <button className={shareButton} type="button" onClick={copyLink}>
              <Copy aria-hidden="true" className="h-4 w-4" /> Copiar link
            </button>
            {nativeShare && <button className={shareButton} type="button" onClick={shareOnDevice}>Mais opções</button>}
          </div>
          {status && <p role="status" className="text-sm text-zinc-600 dark:text-zinc-300">{status}</p>}
          {showCopyField && <input ref={copyField} value={radioUrl} readOnly aria-label="Link da Rádio Brava"
            className={`w-full rounded-lg border border-zinc-400 bg-transparent p-2 text-sm ${focus}`} />}
        </div>
      </details>
    </div>
  );
}
