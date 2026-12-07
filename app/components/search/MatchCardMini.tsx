'use client';
import { ArrowRight, Camera, CircleCheck, ShieldAlert, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Match } from "./match";
import { useSearchParams } from "next/navigation";


/**
 * Én træffer på et serienummeropslag.
 *
 * Ligger i sin egen komponent, fordi et serienummer kan ramme flere
 * ejendele. Serienumre er ikke globalt unikke — "123456" står på både en
 * cykel og en telefon — så siden viser dem alle og lader finderen
 * sammenligne mærke, kategori og billeder.
 */
export default function MatchCardMini({
  match,
  imageUrls,
}: {
  match: Match;
  imageUrls: string[];
  }) {

    const searchParams = useSearchParams();

    const params = new URLSearchParams(searchParams.toString());
    params.set("item", match.item_id);
  
  return (
    <Link
      href={`/find-ejendele?${params.toString()}`}
      className="group block overflow-hidden rounded-sm border border-line bg-white transition-colors hover:border-orange"
    >
      
        <div className="flex w-full h-64 relative overflow-hidden rounded-sm border-t border-line px-6 py-5">
          
            <span className={`absolute top-2 left-2 px-2 py-1 rounded-sm z-1 flex gap-1
            ${match.status === "registered"?"bg-emerald-50":match.status === "lost"?"bg-red-50":"bg-amber-50"}`}>
            {match.status === "registered" && (<>
              <CircleCheck
                className="size-4 shrink-0 text-emerald-600"
                strokeWidth={1}
              />
              <span className="font-display text-[12px] text-emerald-600">
                Registreret
              </span>
            </>)}
            {match.status !== "registered" && (<>
              {match.status === "stolen" ? (
                <ShieldAlert
                  className="size-4 shrink-0 text-red-600"
                  strokeWidth={1}
                />
              ) : (
                <TriangleAlert
                  className="size-4 shrink-0 text-amber-600"
                  strokeWidth={1}
                />
              )}
              <span className={`font-display text-[12px] ${
                match.status === "stolen" ? "text-red-600" : "text-amber-600"
              }`}>
                {match.status === "stolen" ? "Meldt stjålet" : "Meldt savnet"}
              </span>
            </>)}
            </span>
          
          {imageUrls.length > 0 && (
            <Image
                src={imageUrls[0]}
                alt={`${match.name} billede`}
                fill
                sizes="112px"
                className="object-cover"
              />
          )}
          {imageUrls.length === 0 && (
            <div className="bg-slate-100 absolute h-full w-full flex flex-col items-center justify-center gap-4 top-0 left-0">
              <Camera
                  className="size-15 shrink-0 text-slate-400"
                  strokeWidth={1.25}
              />
              <p className="font-display text-[21px] text-slate-500"> Intet billede</p>
            </div>
          )}
        </div>

      
      <p className="font-display text-[21px] font-semibold text-navy px-4 py-2">{match.name}</p>
      <div className="px-4 pb-5 text-[14px]">
        {match.brand && (
          <div className="flex gap-4 py-1">
            <dt className="w-28 shrink-0 text-muted">Mærke</dt>
            <dd className="text-navy">{match.brand}</dd>
          </div>
        )}
        {match.category && (
          <div className="flex gap-4 py-1">
            <dt className="w-28 shrink-0 text-muted">Kategori</dt>
            <dd className="text-navy">{match.category}</dd>
          </div>
        )}
        <span
          className="inline-flex items-center gap-1.5 text-[14px] font-medium text-orange transition-colors hover:text-orange-dark pt-2"
        >
          Se detaljer
          <ArrowRight className="size-3.5" strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}
