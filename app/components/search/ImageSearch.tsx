"use client";
import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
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

export default function ImageSearch() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<Match[] | null>(null);
  const [imageUrls, setImageUrls] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");
  const router = useRouter();
  const pathname = usePathname();



  const handleImageSearch = async (file: File) => {
    router.replace(`${pathname}?mode=image`, {
        scroll: false,
      });
    const formData = new FormData();
    formData.append("file", file);

    try {
      setIsSearching(true);
      setError("");
      setResults([]);
      setImageUrls({});

      const response = await fetch("/api/image-search", {
        method: "POST",
        body: formData,
      });

      const data: ImageSearchResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          (data as unknown as { error?: string }).error || "Image search failed"
        );
      }

      setResults(data.results);
      setImageUrls(data.imageUrls);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Something went wrong"
      );
      console.log(error);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="mt-6">
        <div className="flex items-center gap-6 my-8">
            <div className="h-px flex-1 bg-gray-300" />
            <span className="text-sm font-medium tracking-widest text-gray-600">
                ELLER
            </span>
            <div className="h-px flex-1 bg-gray-300" />
        </div>
        <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];

          if (file) handleImageSearch(file);

          e.target.value = "";
        }}
        />

        <div className="mt-2 flex items-center gap-6">
            <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSearching}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-md border border-line bg-white px-5 text-sm font-medium text-navy shadow-sm transition-colors hover:border-orange hover:text-orange disabled:opacity-50"
            >
            <ImagePlus className="size-4" />
            {isSearching ? "Søger..." : "Søg med billede"}
            </button>

            <div className="h-8 w-px bg-line" />

            <p className="text-sm text-muted">
                Upload et billede og find lignende genstande.
            </p>
        </div>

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
