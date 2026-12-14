"use client";

import { useRef, useState } from "react";
import { ImagePlus, Search, X } from "lucide-react";
import Results from "./Results";
import type { Match } from "./match";
import { useRouter, usePathname } from "next/navigation";

type ImageSearchResponse = {
  success: boolean;
  count: number;
  results: (Match & {
    similarity: number;
  })[];
  imageUrls: Record<string, string[]>;
};

type EmbeddingResponse = {
  embedding: number[];
};

export default function ImageSearch() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [embedding, setEmbedding] = useState<number[] | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [results, setResults] = useState<Match[] | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");

  const router = useRouter();
  const pathname = usePathname();

  const handleImageSelect = async (file: File) => {
    router.replace(`${pathname}?mode=image`, {
      scroll: false,
    });

    const objectUrl = URL.createObjectURL(file);

    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setEmbedding(null);

    setResults(null);
    setImageUrls({});
    setError("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      setIsProcessing(true);

      const response = await fetch("/api/generate-image-embedding", {
        method: "POST",
        body: formData,
      });

      const data: EmbeddingResponse & { error?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Image processing failed");
      }

      if (
        !Array.isArray(data.embedding) ||
        data.embedding.length !== 768
      ) {
        throw new Error("Invalid embedding received");
      }

      setEmbedding(data.embedding);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Something went wrong",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSearch = async () => {
    if (!embedding || isSearching) return;

    try {
      setIsSearching(true);
      setError("");
      setResults([]);
      setImageUrls({});

      const response = await fetch("/api/image-search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embedding }),
      });

      const data: ImageSearchResponse & { error?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Image search failed");
      }

      setResults(data.results);
      setImageUrls(data.imageUrls);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Something went wrong",
      );
    } finally {
      setIsSearching(false);
    }
  };

  const clearImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(null);
    setPreviewUrl(null);
    setEmbedding(null);
    setResults(null);
    setImageUrls({});
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="mt-6">
      <div className="my-8 flex items-center gap-6">
        <div className="h-px flex-1 bg-gray-300" />
        <span className="text-sm font-medium tracking-widest text-gray-600">
          ELLER
        </span>
        <div className="h-px flex-1 bg-gray-300" />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];

          if (file) {
            void handleImageSelect(file);
          }

          e.target.value = "";
        }}
      />

      
    <div className="flex w-full items-center gap-6 max-[400px]:flex-col">
      {!selectedFile ? (
        <>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-md border border-line bg-white px-5 text-sm font-medium text-navy shadow-sm transition-colors hover:border-orange hover:text-orange"
          >
            <ImagePlus className="size-4" />
            Søg med billede
          </button>

          <div className="h-8 w-px shrink-0 bg-line" />

          <p className="text-sm text-muted">
            Upload et billede og find lignende genstande.
          </p>
        </>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-4">
            {previewUrl && (
              <div className="relative size-24 shrink-0 overflow-hidden rounded-md border border-line">
                <img
                  src={previewUrl}
                  alt="Valgt billede"
                  className="size-full object-cover"
                />

                {isProcessing && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <div className="size-8 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={clearImage}
                  disabled={isProcessing || isSearching}
                  aria-label="Fjern billede"
                  className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-white text-navy shadow-sm disabled:opacity-50"
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            <div className="flex min-w-0 flex-col gap-2">
              <p className="max-w-48 truncate text-sm text-navy">
                {selectedFile.name}
              </p>

              {isProcessing && (
                <p className="text-sm text-muted">Behandler billede...</p>
              )}

              {embedding && (
                <p className="text-sm text-green-600">Billedet er klar</p>
              )}

              {!isProcessing && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSearching}
                  className="text-left text-sm text-muted underline hover:text-orange"
                >
                  Vælg et andet billede
                </button>
              )}
            </div>
          </div>

          {embedding && (
            <button
              type="button"
              onClick={handleSearch}
              disabled={isSearching}
              className="ml-auto inline-flex h-12 shrink-0 items-center gap-2 rounded-md bg-orange px-8 text-sm font-medium text-white transition-colors hover:bg-orange-dark disabled:opacity-50"
            >
              <Search className="size-4" />
              {isSearching ? "Søger..." : "Søg"}
            </button>
          )}
        </>
      )}
    </div>


      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

      <Results
        matches={results ?? []}
        imageUrls={imageUrls}
        isSearching={isSearching}
        hasSearched={results !== null || !!error}
        error={!!error}
        searchType="image"
      />
    </div>
  );
}
