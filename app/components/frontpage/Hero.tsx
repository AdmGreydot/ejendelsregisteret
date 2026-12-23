import { ArrowRight, UserRound, Image } from "lucide-react";
import Link from "next/link";

import { vatLabel, type Plan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { SearchBar } from "../SearchBar";



const USPS = [
  "Klar til forsikringen",
  "Findbar hvis den forsvinder",
  "Overdrages ved salg",
];

export async function Hero({ plan }: { plan: Plan }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  return (
    <section className="photo-hero min-h-[60vh] flex flex-col justify-center">
      <div className="mx-auto max-w-3xl px-6 py-8 text-center">
        <h1 className="m-0">
          <span className="block text-[clamp(39px,5vw,59px)] leading-none text-white">
            Ejendelsregisteret
          </span>
        </h1>

        <p className="text-[13px] font-semibold uppercase tracking-[0.25em] text-orange">
          Dækker alt - over alt
        </p>
        {/*           Bevis at dine ting er{" "}
          <em className="font-accent text-orange"> dine</em>  */}

        <p className="mx-auto mt-6 max-w-xl text-[17px] leading-[1.6] text-white/85">
          Serienummer, kvittering og billeder samlet ét sted. Opret dig og dine
          ting, og se dine ejendele på Min side.
        </p>

        <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] text-white/70">
          {USPS.map((usp) => (
            <li key={usp} className="flex items-center gap-2">
              <span className="size-1 rounded-full bg-orange" />
              {usp}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3"> 
          {!signedIn ? <Link
            href="/bliv-medlem"
            className="inline-flex h-12 items-center gap-2 rounded-sm bg-orange px-8 text-[16px] font-bold text-white transition-colors hover:bg-orange-dark"
          >
            Opret konto
          </Link> :
          <Link
            href={`/min-side`}
            className="inline-flex h-12 items-center gap-2 rounded-sm bg-orange px-8 text-[16px] font-bold text-white transition-colors hover:bg-orange-dark"
          >
            <UserRound className="size-4" strokeWidth={1.75} />
            <span>Min side</span>
          </Link>
          }
          <Link
            href="/se-hvordan"
            className="inline-flex h-12 gap-2 items-center rounded-sm border border-white/40 px-8 text-[16px] font-medium text-white transition-colors hover:border-white hover:bg-white/10"
          >
            Se hvordan
            <ArrowRight className="size-4" strokeWidth={1.5} />
          </Link>
        </div>
        <div className="mt-8 mb-8">
          <SearchBar alwaysOpen />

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
        {/*<p className="mt-8  pt-5 text-[14px] text-white/60">
          Har du fundet noget?{" "}
          <Link
            href="/find"
            className="font-semibold text-white underline underline-offset-4 hover:text-orange"
          >
            Søg i registeret
          </Link>
        </p>*/}
      </div>
    </section>
  );
}
