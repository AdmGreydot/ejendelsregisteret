
'use client';

import {
  ArrowRight,
  Camera,
  CircleCheck,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Match } from "./match";
import { useSearchParams } from "next/navigation";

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
      href={`/find?${params.toString()}`}
      className="group block overflow-hidden rounded-sm border border-line bg-white transition-colors hover:border-orange"
    >
      {/* Billede */}
      <div className="relative flex h-48 w-full overflow-hidden border-b border-line sm:h-56 lg:h-64">
        {/* Status */}
        <span
          className={`absolute left-2 top-2 z-10 flex items-center gap-1 rounded-sm px-2 py-1 ${
            match.status === "registered"
              ? "bg-emerald-50"
              : match.status === "lost"
                ? "bg-amber-50"
                : "bg-red-50"
          }`}
        >
          {match.status === "registered" && (
            <>
              <CircleCheck className="size-4 shrink-0 text-emerald-600" strokeWidth={1} />
              <span className="font-display text-[11px] text-emerald-600 sm:text-[12px]">
                Registreret
              </span>
            </>
          )}

          {match.status !== "registered" && (
            <>
              {match.status === "stolen" ? (
                <ShieldAlert className="size-4 shrink-0 text-red-600" strokeWidth={1} />
              ) : (
                <TriangleAlert className="size-4 shrink-0 text-amber-600" strokeWidth={1} />
              )}

              <span
                className={`font-display text-[11px] sm:text-[12px] ${
                  match.status === "stolen" ? "text-red-600" : "text-amber-600"
                }`}
              >
                {match.status === "stolen" ? "Meldt stjålet" : "Meldt savnet"}
              </span>
            </>
          )}
        </span>

        {imageUrls.length > 0 ? (
          <Image
            src={imageUrls[0]}
            alt={`${match.name} billede`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 312px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-100">
            <Camera
              className="size-10 text-slate-400 sm:size-12"
              strokeWidth={1.25}
            />
            <p className="font-display text-base text-slate-500 sm:text-lg">
              Intet billede
            </p>
          </div>
        )}
      </div>

      {/* Information */}
      <div className="px-3 py-3 sm:px-4 sm:py-4">
        <p className="mb-2 line-clamp-2 font-display text-lg font-semibold leading-snug text-navy sm:text-xl">
          {match.name}
        </p>

        <div className="space-y-1 text-[13px] sm:text-[14px]">
          {match.brand && (
            <div className="flex gap-2 sm:gap-4">
              <dt className="w-20 shrink-0 text-muted sm:w-28">
                Mærke
              </dt>
              <dd className="min-w-0 break-words text-navy">
                {match.brand}
              </dd>
            </div>
          )}

          {match.category && (
            <div className="flex gap-2 sm:gap-4">
              <dt className="w-20 shrink-0 text-muted sm:w-28">
                Kategori
              </dt>
              <dd className="min-w-0 break-words text-navy">
                {match.category}
              </dd>
            </div>
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 pt-3 text-[13px] font-medium text-orange transition-colors group-hover:text-orange-dark sm:text-[14px]">
          Se detaljer
          <ArrowRight className="size-3.5" strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}
