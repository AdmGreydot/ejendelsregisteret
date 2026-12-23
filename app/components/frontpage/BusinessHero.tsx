import { createClient } from "@/lib/supabase/server";
import { ArrowRight, Image, UserRound } from "lucide-react";
import Link from "next/link";
import { SearchBar } from "../SearchBar";

/**
 * Tallene stammer fra DI Byggeris analyse (2026) og er verificeret mod
 * artiklen. Kildeangivelsen står under blokken — påstande om en hel branche
 * skal kunne dokumenteres, ikke bare lyde rigtige.
 *
 * "1 ud af 3" gælder DI Byggeris medlemsvirksomheder, ikke håndværks-
 * virksomheder generelt. Derfor står kilden med, så udsagnet ikke bliver
 * bredere end grundlaget.
 */
const stats = [
  { value: "278 mio. kr.", label: "Taber byggebranchen årligt på tyveri" },
  { value: "1 ud af 3", label: "Virksomheder rammes direkte af tyveri" },
  {
    value: "15 om dagen",
    label: "Indbrud i varebiler og på byggepladser",
  },
];

const SOURCE_URL =
  "https://www.danskindustri.dk/brancher/di-byggeri/nyheder/arkiv/nyheder/2026/2/det-skal-vare-svarere-at-vare-tyv--og-lettere-at-vare-handvarker/";

/**
 * Erhverv frontpage hero: the brand lockup from the private Hero on the
 * left, the business pitch mirrored to the right.
 */
export async function BusinessHero() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  return (
    <section className="photo-tools min-h-[60vh] flex flex-col align-center justify-center">
      <div className="mx-auto max-w-6xl px-6 py-8">
        {/*
          Lockup first in the DOM so the h1 comes before the h2, and so it
          sits on top on a phone.
        */}
        <div className="grid gap-8 lg:grid-cols-[auto_1fr] lg:gap-12">
          <div className="flex flex-col lg:items-start">
            <h1 className="m-0 w-fit">
              <span className="block text-[46px] leading-none text-white">
                Ejendelsregisteret
              </span>
            </h1>
            <p className="mt-3 text-[13px] font-semibold uppercase tracking-[0.25em] text-orange">
              For håndværkere &amp; entreprenører
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              {!signedIn ? <Link
                href="/bliv-medlem"
                className="inline-flex h-11 items-center gap-2 rounded-sm bg-orange px-8 text-[16px] font-medium text-white transition-colors hover:bg-orange-dark"
              >
                Opret konto
              </Link> :
              <Link
                href={`/min-side`}
                className="inline-flex h-11 items-center gap-2 rounded-sm bg-orange px-8 text-[16px] font-medium text-white transition-colors hover:bg-orange-dark"
              >
                <UserRound className="size-4" strokeWidth={1.75} />
                <span>Min side</span>
              </Link>
              }
              <Link
                href="/priser"
                className="inline-flex h-11 items-center rounded-sm border border-white/40 bg-navy/70 px-7 text-[16px] font-medium text-white transition-colors hover:bg-navy"
              >
                Se hvordan
                <ArrowRight className="size-4" strokeWidth={2.5} />
              </Link>
            </div>
          </div>
          
          <div className="lg:text-right">
            <h2 className="font-display text-[46px] leading-[1.1] font-normal text-white">
              Værktøj &amp; udstyr
              <br />
              <em className="font-accent text-orange">samlet ét sted</em>
            </h2>
          </div>
        </div>
        <div className="mt-8">
            <SearchBar alwaysOpen/>
            <div className="mt-5 flex flex-col items-center gap-3">
            <span className="text-xs font-medium tracking-[0.15em] text-white/60">
              ELLER
            </span>

            <Link
              href="/find"
              className="inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-orange"
            >
              <Image className="size-4" />
              Søg med billede
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          </div>
        <dl className="mt-14 ml-auto flex flex-col gap-6 sm:flex-row sm:gap-8 sm:justify-between">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="font-display text-[26px] font-bold text-white">
                {stat.value}
              </dt>
              <dd className="mt-1 text-[13px] leading-snug text-white/60 truncate">
                {stat.label}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-5 text-[12px] text-white/45 lg:text-right">
          Kilde:{" "}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-white/70"
          >
            DI Byggeri, 2026
          </a>
        </p>
      </div>
    </section>
  );
}
