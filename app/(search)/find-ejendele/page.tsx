import type { Metadata } from "next";
import { ArrowLeft, SearchX, TriangleAlert } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import SearchForm from "../../components/search/SearchForm";
import Results from "../../components/search/Results";
import MatchCard from "../../components/search/MatchCard";
import Link from "next/link";
import { Match } from "../../components/search/match";

export const metadata: Metadata = {
    title: "Find ejendele | Ejendelsregisteret",
    description:
      "Søg efter fundne ejendele blandt registrerede genstande. Filtrér efter kategori, søgeord og lokation for at finde det, du leder efter.",
};


export default async function FindEjendelePage({
    searchParams,
  }: PageProps<"/find-ejendele">) {
    const params = await searchParams;

  const query = typeof params.q === "string" ? params.q.trim() : "";
  const search_category = typeof params.category === "string" ? params.category : "";
  const selectedItemId = typeof params.item === "string" ? params.item : "";
  //const location = typeof params.location === "string" ? params.location.trim() : "";
  const supabase = await createClient();

  const { data: categories }= await supabase
    .from("categories")
    .select("id, name")
    .order("name");
  const initialCategory = categories?.find(
      (c) => String(c.id) === search_category,
    )?.name ?? "";

  let matches: Match[] = [];
  let selectedItem: Match | undefined;
  /** Billed-URL'er pr. ejendel. Bucket'en er public, så de kan bygges direkte. */
  let imageUrls: Record<string, string[]> = {};
  // Skal holdes adskilt fra "ingen træffer". Fejler opslaget, må vi ikke
  // svare "ikke registreret" — så ville en finder få at vide at genstanden
  // er fri, fordi vores database var nede.
  let lookupFailed = false;
  const hasSearchCriteria = query.length > 0 || search_category.length > 0;

  if (hasSearchCriteria) {
    const categoryId = search_category
    ? Number(search_category)
    : null;
    const { data, error } = await supabase.rpc("search_found_items", {
      search_query: query,
      search_category: categoryId,
    });

    if (error) {
      console.error("search_found_items:", error);
      lookupFailed = true;
    }

    // Alle træffere, ikke kun den første. Databasen sorterer stjålet og
    // savnet øverst, så det vigtigste står forrest.
    matches = (data as Match[] | null) ?? [];
    selectedItem = matches.find(
      (m) => m.item_id === selectedItemId
    );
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
          <h1 className="font-display text-[32px] font-normal text-navy">
            Find ejendele
          </h1>
          <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-body">
            Find genstande ved at søge efter kategori, søgeord eller lokation.
          </p>

          <SearchForm
            categories={categories ?? []}
            initialQuery={query}
            initialCategory={initialCategory}
          />

          <p className="mt-3 text-[13px] text-muted">
            Søg på navn, beskrivelse eller andre nøgleord for at finde den genstand, du leder efter.
          </p>

          {/*!hasSearchCriteria && (
            <ol className="mt-10 grid gap-px overflow-hidden rounded-sm bg-line sm:grid-cols-3">
              {USES.map((use) => (
                <li key={use.title} className="bg-white px-5 py-5">
                  <h2 className="font-display text-[17px] font-normal text-navy">
                    {use.title}
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-[1.7] text-body">
                    {use.body}
                  </p>
                </li>
              ))}
            </ol>
          )*/}

          {hasSearchCriteria && (
            <div className="mt-8">
              {lookupFailed ? (
                <div className="rounded-sm border border-line bg-white p-8 text-center">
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
              ) : matches.length === 0 || (!!selectedItemId && !selectedItem) ? (
                <div className="rounded-sm border border-line bg-white p-8 text-center">
                  <SearchX
                    className="mx-auto size-8 text-muted"
                    strokeWidth={1.5}
                  />
                  <p className="mt-4 font-display text-[21px] text-navy">
                    Ingen registreret ejendel
                  </p>
                  <p className="mx-auto mt-2 max-w-sm text-[14.5px] leading-relaxed text-body">
                    Der blev ikke fundet nogen genstande, der matcher dine søgekriterier.
                    Prøv at ændre din søgning.
                  </p>
                </div>
              ) 
              : selectedItem ? (
                <>
                  <Link
                    href={`/find-ejendele?q=${encodeURIComponent(query)}&category=${search_category}`}
                    className="mb-5 inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-orange"
                  >
                    <ArrowLeft className="size-4" />
                    Tilbage til alle resultater
                  </Link>
                  <MatchCard 
                  match={selectedItem} 
                  imageUrls={imageUrls[selectedItem.item_id] ?? []}
                  query=''
                  />
                </>
              )
              : (
                <div className="space-y-4">
                  
                  <Results  matches={matches} imageUrls={imageUrls}/>
                </div>
              )}
            </div>
          )}
    </>
  );
}
