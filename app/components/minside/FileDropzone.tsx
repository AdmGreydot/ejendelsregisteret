"use client";

import { FileText, ImageIcon, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { HEIC_ACCEPT, toUploadable } from "@/lib/heic";

/** Samme flise som MediaGrid, så oprettelse og redigering ser ens ud. */
const TILE =
  "relative size-36 overflow-hidden rounded-sm border border-line bg-mist";

const isImageFile = (name: string) =>
  /\.(png|jpe?g|webp|gif)$/i.test(name.trim());

/**
 * Miniature af en fil der endnu ikke er lagt op.
 *
 * Filen findes kun i browseren, så der er ingen URL at hente fra. src sættes
 * derfor direkte på elementet inde i effekten frem for gennem state.
 *
 * Grunden er levetiden: en object-URL skal frigives igen, ellers holder
 * browseren på hele filen indtil siden genindlæses. Bliver URL'en lagt i
 * state eller useMemo, peger den stadig på en frigivet URL næste gang
 * effekten kører — og i udvikling kører React netop hver effekt to gange.
 * Ved at oprette og frigive i samme effekt følges de altid ad.
 */
function ImagePreview({ file }: { file: File }) {
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (imgRef.current) imgRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    // next/image kan ikke bruges her: kilden er en object-URL der først
    // findes efter mount, og den skal ikke gennem billedoptimeringen.
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={imgRef} alt={file.name} className="size-full object-cover" />
  );
}

/** Fliser for filer uden miniature — typisk en PDF-kvittering. */
function DocumentPreview({ file }: { file: File }) {
  return (
    <span className="flex size-full flex-col items-center justify-center gap-1.5 px-2 text-center">
      <FileText className="size-6 shrink-0 text-muted" strokeWidth={1.5} />
      <span className="line-clamp-2 text-[11px] leading-tight break-all text-body">
        {file.name}
      </span>
    </span>
  );
}

export function FileDropzone({
  id,
  accept,
  maxFiles,
  maxBytes,
  formats,
  hint,
  label,
  icon,
  files,
  onChange,
  disabled,
  processingFiles
}: {
  id: string;
  accept: string;
  maxFiles: number;
  maxBytes: number;
  /** Menneskeligt læsbar liste, fx "PNG, JPG og WEBP". */
  formats: string;
  hint: string;
  label: string;
  icon: "image" | "document";
  files: File[];
  onChange: (files: File[]) => void;
  disabled: boolean;
  processingFiles?:File[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const busy = disabled || converting;
  

  // HEIC is converted here rather than at upload, so the preview tile can
  // show it — browsers other than Safari cannot render HEIC.
  async function add(incoming: FileList | null) {
    if (!incoming) return;
    setError(null);
    setConverting(true);

    const next = [...files];
    try {
      for (const original of Array.from(incoming)) {
        if (next.length >= maxFiles) {
          setError(`Højst ${maxFiles} filer.`);
          break;
        }
        let file: File;
        try {
          file = await toUploadable(original);
        } catch {
          setError(
            `"${original.name}" kunne ikke læses. Vi tager imod ${formats}.`,
          );
          continue;
        }
        if (file.size > maxBytes) {
          setError(
            `"${file.name}" er større end ${maxBytes / 1024 / 1024} MB.`,
          );
          continue;
        }
        next.push(file);
      }
    } finally {
      setConverting(false);
    }
    onChange(next);
  }

  const Icon = icon === "image" ? ImageIcon : FileText;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!busy) add(e.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={`${accept},${HEIC_ACCEPT}`}
        multiple
        disabled={busy}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
        className="sr-only"
      />

      {files.length === 0 && (
        <div
          className={`rounded-sm border border-dashed px-6 py-8 text-center transition-colors ${
            over ? "border-orange bg-orange/5" : "border-line bg-mist/40"
          } ${busy ? "opacity-60" : ""}`}
        >
          <Icon className="mx-auto size-6 text-muted" strokeWidth={1.5} />
          <p className="mt-3 text-[15px] text-body">
            {label}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="font-semibold text-orange hover:text-orange-dark hover:underline disabled:opacity-60"
            >
              klik for at vælge eller tage et foto
            </button>
          </p>
          <p className="mt-1 text-[13px] text-muted">
            {converting ? "Konverterer billede…" : hint}
          </p>
        </div>
      )}

      {error && <p className="mt-2 text-[13px] text-red-600">{error}</p>}

      {files.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              title={`${file.name} · ${(file.size / 1024).toFixed(0)} kB`}
              className={TILE}
            >
              {isImageFile(file.name) ? (
                <div className="relative size-36 overflow-hidden rounded-sm">
                <ImagePreview file={file} />
              
                {processingFiles?.includes(file) && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <div className="size-9 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
                  </div>
                )}
              </div>
                
              ) : (
                <DocumentPreview file={file} />
              )}

              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                aria-label={`Fjern ${file.name}`}
                className="absolute top-1 right-1 z-10 flex size-5 items-center justify-center rounded-full bg-white/90 text-navy shadow-sm transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50"
              >
                <X className="size-3" strokeWidth={2.5} />
              </button>
            </li>
          ))}

          {files.length < maxFiles && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className={`${TILE} flex flex-col items-center justify-center gap-1 border-dashed text-muted transition-colors hover:border-orange hover:text-orange disabled:opacity-50 ${
                  over ? "border-orange bg-orange/5" : ""
                }`}
              >
                <Plus className="size-5" strokeWidth={2} />
                <span className="px-1 text-center text-[12px]">
                  {converting ? "Konverterer…" : "Tilføj flere"}
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
