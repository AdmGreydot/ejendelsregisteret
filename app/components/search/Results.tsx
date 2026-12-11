"use client";
import { ArrowLeft, SearchX, TriangleAlert } from "lucide-react";
import MatchCardMini from "./MatchCardMini";
import { Match } from "./match";
import MatchCard from "./MatchCard";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

export default function Results({matches, imageUrls, isSearching = false, hasSearched = true, error = false, query, searchCategory, searchType = "text"}: {
    matches: Match[];
    imageUrls: Record<string, string[]>;
    isSearching?: boolean;
    hasSearched?: boolean;
    error?: boolean;
    query?:string;
    searchCategory?:string;
    searchType?: "text" | "image";
  }){
    
    if (isSearching) {
      return <p className="mt-6 text-sm text-muted">Søger...</p>;
    }
  
    if (!hasSearched) return null;
    if (error) {
      return (
        <div className="rounded-sm border border-line bg-white p-8 text-center mt-6">
            <TriangleAlert
            className="mx-auto size-8 text-orange"
            strokeWidth={1.5}
            />
            <p className="mt-4 font-display text-[21px] text-navy">
            Vi kunne ikke slå op lige nu
            </p>
            <p className="mx-auto mt-2 max-w-sm text-[14.5px] leading-relaxed text-body">
            Der opstod en fejl under søgningen. Prøv igen om et øjeblik.
            </p>
        </div>
      );
    }
    const searchParams = useSearchParams();
    const selectedItemId = searchParams.get("item") ?? undefined;
    const selectedItem = matches.find(
      (m) => m.item_id === selectedItemId
    );
    if (selectedItem) {
      const backUrl =
        searchType === "image"
          ? "/find-ejendele?mode=image"
          : `/find-ejendele?q=${encodeURIComponent(query ?? "")}&category=${searchCategory ?? ""}`;
    
      return (
        <>
          <Link
            href={backUrl}
            className="mb-5 mt-6 inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-orange"
          >
            <ArrowLeft className="size-4" />
            Tilbage til alle resultater
          </Link>
    
          <MatchCard
            match={selectedItem}
            imageUrls={imageUrls[selectedItem.item_id] ?? []}
            query=""
          />
        </>
      );
    }
    if (matches.length === 0) {
      return (
        <div className="rounded-sm border border-line bg-white p-8 text-center mt-6">
                <SearchX
                className="mx-auto size-8 text-muted"
                strokeWidth={1.5}
                />
                <p className="mt-4 font-display text-[21px] text-navy">
                Ingen registreret ejendel
                </p>
                <p className="mx-auto mt-2 max-w-sm text-[14.5px] leading-relaxed text-body">
                  {searchType === "image" ?"Der blev ikke fundet nogen genstande, der ligner billedet. Prøv med et andet billede, eller søg efter genstanden med den almindelige søgefunktion.":" Der blev ikke fundet nogen genstande, der matcher dine søgekriterier. Prøv at ændre din søgning."}
                </p>
          </div>
      );
    }
    return (<>
        {matches.length > 1 && (
            <p className="mt-6 rounded-sm border border-line bg-white px-5 py-4 text-[14px] leading-relaxed text-body">
              <span className="font-semibold text-navy ">
                {matches.length} genstande
              </span>{" "}
              matcher din søgning. Se billederne og oplysningerne nedenfor
              for at finde den genstand, du leder efter.
            </p>
        )}
        <div className="grid grid-cols-2 gap-4 mt-6">
           {matches.map((m) => (
             <MatchCardMini
               key={m.item_id}
               match={m}
               imageUrls={imageUrls[m.item_id] ?? []}
             />
           ))}
         </div>
    </>);

}