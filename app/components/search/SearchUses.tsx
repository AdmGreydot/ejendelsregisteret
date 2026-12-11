"use client";

import { useSearchParams } from "next/navigation";

const USES = [
  {
    title: "Ungå hælervarer",
    body: "Tjek altid serienummeret, inden du køber brugt.",
  },
  {
    title: "Når du har fundet noget",
    body: "Tjek serienummeret, så kan du se ejeren. Er nummeret ikke registeret opret det fundne på hittegodscentralen.dk",
  },
  {
    title: "For politiet",
    body: "Tjek serienummeret og se hvem ejeren er.",
  },
];

export default function SearchUses() {
  const searchParams = useSearchParams();

  const hasSearchParams =
  !!searchParams.get("q") ||
  searchParams.has("item") ||
  (searchParams.get("category") !== null &&
    searchParams.get("category") !== "");

    const isImageSearch = searchParams.get("mode") === "image";

    if (hasSearchParams || isImageSearch) return null;

  return (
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
  );
}