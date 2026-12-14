import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import SearchForm from "../components/search/SearchForm";
import Results from "../components/search/Results";

import { Match } from "../components/search/match";
import ImageSearch from "@/app/components/search/ImageSearch";
import SearchUses from "@/app/components/search/SearchUses";
import { Navbar } from "@/app/components/Navbar";

export const metadata: Metadata = {
  title: "Søg i registeret | Ejendelsregisteret",
  description:
    "Find registrerede genstande i Ejendelsregisteret. Søg efter navn, mærke, kategori eller serienummer, eller brug et billede til at finde lignende genstande.",
};


export default async function FindEjendelePage({
    searchParams,
  }: PageProps<"/find">) {
    const params = await searchParams;

  const query = typeof params.q === "string" ? params.q.trim() : "";

  const supabase = await createClient();



  let matches: Match[] = [];
  let selectedItem: Match | undefined;
  /** Billed-URL'er pr. ejendel. Bucket'en er public, så de kan bygges direkte. */
  let imageUrls: Record<string, string[]> = {};
  // Skal holdes adskilt fra "ingen træffer". Fejler opslaget, må vi ikke
  // svare "ikke registreret" — så ville en finder få at vide at genstanden
  // er fri, fordi vores database var nede.
  let lookupFailed = false;
  const hasSearchCriteria = query.length > 0 ;

  if (hasSearchCriteria) {
    const { data, error } = await supabase.rpc("search_items", {
      search_query: query,
    });
    

    if (error) {
      console.error("search_items:", error);
      lookupFailed = true;
    }

    // Alle træffere, ikke kun den første. Databasen sorterer stjålet og
    // savnet øverst, så det vigtigste står forrest.
    matches = (data as Match[] | null) ?? [];

    imageUrls = Object.fromEntries(
      matches.map((m) => [
        m.item_id,
        m.image_paths.map(
          (path) =>
            supabase.storage.from("item-images").getPublicUrl(path).data
              .publicUrl,
        ),
      ]),
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-mist">
        <div className="mx-auto max-w-2xl px-6 py-8">
              
          <h1 className="font-display text-[32px] font-normal text-navy">
            Søg i registeret
          </h1>
          <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-body">
            Find registrerede genstande ved at søge på navn, mærke, kategori eller serienummer.
          </p>

          <SearchForm
            initialQuery={query}
          />
          <ImageSearch />

          <Results  
          matches={matches}
          imageUrls={imageUrls}
          hasSearched={hasSearchCriteria}
          query={query}
          error={lookupFailed}/>
          <SearchUses />
        </div>
      </main>
          
    </>
  );
}
