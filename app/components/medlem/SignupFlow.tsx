"use client";

import { ArrowRight, Check, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { invokeFunction } from "@/lib/functions";
import { createClient } from "@/lib/supabase/client";
import { FREE_SIGNUP, PLANS, vatLabel, type PlanId } from "@/lib/plans";
import { userMessage } from "@/lib/errors";
import { CAMPAIGN_PRICE, type Campaign } from "@/lib/campaign";
import {
  EMAIL_MISMATCH,
  PASSWORD_HINT,
  PASSWORD_MIN,
  PASSWORD_MISMATCH,
  emailsMatch,
  validatePassword,
} from "@/lib/password";

import { HowToShort } from "../howto/HowToShort";
import { AcceptTerms, TERMS_REQUIRED } from "../legal/AcceptTerms";
import { useAudience, type Audience } from "../AudienceProvider";

const fieldClass =
  "mt-2 h-11 w-full rounded-sm border border-line bg-white px-5 text-[15px] text-navy placeholder:text-muted focus:border-orange focus:outline-none focus:ring-1 focus:ring-orange disabled:opacity-60";
const labelClass = "block text-[14px] font-semibold text-navy";

type Step = "plan" | "konto" | "betaling" | "bekraeft";

const STEP_LABELS: { id: Step; label: string }[] = [
  { id: "plan", label: "Vælg medlemskab" },
  { id: "konto", label: "Opret konto" },
  { id: "betaling", label: "Betaling" },
];

/**
 * Skifter mellem privat og erhverv direkte i brødteksten.
 *
 * Samme kilde som knapperne i navbaren — begge kalder setAudience, så der
 * ikke opstår to steder valget kan stå forskelligt.
 */
function AudienceLink({
  target,
  current,
  onSelect,
  children,
}: {
  target: Audience;
  current: Audience;
  onSelect: (audience: Audience) => void;
  children: React.ReactNode;
}) {
  const active = target === current;

  return (
    <button
      type="button"
      onClick={() => onSelect(target)}
      aria-pressed={active}
      className={
        active
          ? "font-semibold text-orange underline underline-offset-4"
          : "font-semibold text-navy underline underline-offset-4 transition-colors hover:text-orange"
      }
    >
      {children}
    </button>
  );
}

export function SignupFlow({
  signedIn,
  skipPlanStep = false,
  campaign = null,
  free = false,
  waiveSetupFee = false,
}: {
  signedIn: boolean;
  /** Sat når brugeren kommer fra prissiden, hvor planen allerede er valgt. */
  skipPlanStep?: boolean;
  /** TEMPORARY: the student campaign. See lib/campaign.ts. */
  campaign?: Campaign | null;
  /**
   * The free bike offer: create the account and go straight to Min side
   * to register one item. No plan, no payment. See FREE_ITEMS in lib/plans.ts.
   */
  free?: boolean;
  /** Signed in with a free account: upgrading costs the monthly price only. */
  waiveSetupFee?: boolean;
}) {
  // Medlemskabet ER audience-valget. Havde flowet sin egen planId-tilstand,
  // kunne de to nå at pege forskellige steder hen — fx hvis man skiftede i
  // navbaren midt i forløbet.
  const { audience, setAudience } = useAudience();
  const router = useRouter();
  // A free account is always private. Company and CVR belong to the paid
  // business plan, which sets the account type itself at checkout.
  const planId: PlanId = free ? "privat" : audience;
  const plan = PLANS[planId];

  /**
   * The amounts this flow displays. TEMPORARY — see lib/campaign.ts.
   *
   * The campaign is private-only, so switching to business mid-flow puts
   * the normal prices back. Otherwise a business customer would see the
   * student price on screen and be charged something else by Stripe.
   */
  const studentPrice = campaign !== null && planId === "privat";
  const price = studentPrice
    ? CAMPAIGN_PRICE
    : waiveSetupFee
      ? { ...plan, setupFee: 0 }
      : plan;

  /**
   * TEMPORARY: the campaign link lands here instead of on /priser, so the
   * "Se hvordan" guide that sits next to the plan on /priser is shown here
   * too. Otherwise a student picks a plan without ever seeing what the
   * register does. See lib/campaign.ts.
   */
  const showGuide = campaign !== null;

  const [step, setStep] = useState<Step>(
    free || skipPlanStep ? (signedIn ? "betaling" : "konto") : "plan",
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * Fluebenet ved handelsbetingelserne.
   *
   * Ligger på flowet og ikke på det enkelte trin, fordi de to veje til
   * betaling ender samme sted: den nye kunde sætter det på kontotrinnet, den
   * der allerede er logget ind på betalingstrinnet. Ét felt betyder også at
   * ingen af vejene kan glemme det.
   */
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  function choosePlan() {
    // Er man logget ind, er kontotrinnet overflødigt.
    setStep(signedIn ? "betaling" : "konto");
  }

  /**
   * Opretter kontoen og sender brugeren videre til betaling i ét forløb.
   *
   * signUp returnerer kun en session hvis e-mailbekræftelse er slået fra.
   * Er den slået til, forsøges et login — det fejler med `email_not_confirmed`,
   * og så er der ingen vej udenom: create-checkout kræver et gyldigt token,
   * og et token kræver en bekræftet konto. I det tilfælde vises
   * bekræftelsestrinnet i stedet.
   */
  async function createAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("adgangskode"));

    // Kontrolleres før kontoen oprettes. Opretter vi først og validerer
    // bagefter, står brugeren med en konto de ikke bad om, og en anden
    // fejl end den de kan rette.
    if (!emailsMatch(email, String(form.get("gentag-email") ?? ""))) {
      setPending(false);
      setError(EMAIL_MISMATCH);
      return;
    }

    const kodeProblem = validatePassword(password);
    if (kodeProblem) {
      setPending(false);
      setError(kodeProblem);
      return;
    }

    if (password !== String(form.get("gentag-adgangskode") ?? "")) {
      setPending(false);
      setError(PASSWORD_MISMATCH);
      return;
    }

    const supabase = createClient();

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: String(form.get("navn")),
          postal_code: String(form.get("postal_code") ?? ""),
          city: String(form.get("city") ?? ""),
          account_type: planId === "erhverv" ? "business" : "private",
          // Waives the setup fee when they upgrade. See create-checkout.
          ...(free ? { signup: FREE_SIGNUP } : {}),
          ...(planId === "erhverv"
            ? {
                company_name: String(form.get("virksomhed") ?? ""),
                cvr_number: String(form.get("cvr") ?? ""),
              }
            : {}),
        },
      },
    });

    if (signUpError) {
      setPending(false);
      setError(
        userMessage(signUpError, "Kontoen kunne ikke oprettes. Prøv igen."),
      );
      return;
    }

    let session = data.session;

    // Kom der ingen session med oprettelsen, så prøv at logge ind.
    if (!session) {
      const { data: login, error: loginError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (loginError) {
        setPending(false);
        // Kontoen ER oprettet — den skal bare bekræftes først.
        setStep("bekraeft");
        return;
      }
      session = login.session;
    }

    if (!session) {
      setPending(false);
      setStep("bekraeft");
      return;
    }

    // A free account is done here. ?velkommen=gratis opens the item guide.
    // refresh() so Min side renders with the new session, as in AuthDialog.
    if (free) {
      router.push("/min-side?velkommen=gratis");
      router.refresh();
      return;
    }

    // Sessionen er på plads, så tokenet kan bruges med det samme.
    await startCheckout();
  }

  /** Opretter Checkout-sessionen og sender brugeren til Stripe. */
  async function startCheckout() {
    // Sidste spærring før pengene. Kontotrinnets <form> stopper allerede en
    // manglende accept, men betalingstrinnet er en løs knap uden form, og
    // begge veje går herigennem.
    if (!acceptedTerms) {
      setError(TERMS_REQUIRED);
      setPending(false);
      return;
    }

    setPending(true);
    setError(null);

    const { data, error: callError } = await invokeFunction<{ url?: string }>(
      "create-checkout",
      { planId, cancelTo: "bliv-medlem", campaign },
    );

    if (callError || !data?.url) {
      setError(callError ?? "Kunne ikke starte betalingen.");
      setPending(false);
      return;
    }

    window.location.href = data.url;
  }

  const activeIndex = STEP_LABELS.findIndex((s) => s.id === step);

  return (
    // Wider while the guide stands next to the plan card, like on /priser.
    <div
      className={`mx-auto ${showGuide && step === "plan" ? "max-w-4xl" : "max-w-2xl"}`}
    >
      {/* One step is not a sequence — the free signup has no stepper. */}
      {step !== "bekraeft" && !free && (
        <ol className="flex items-center justify-center gap-2 text-[13px]">
          {STEP_LABELS.map((s, i) => {
            const done = i < activeIndex;
            const current = i === activeIndex;
            return (
              <li key={s.id} className="flex items-center gap-2">
                <span
                  className={`flex size-6 items-center justify-center rounded-full text-[12px] font-bold ${
                    done
                      ? "bg-orange text-white"
                      : current
                        ? "bg-navy text-white"
                        : "bg-line text-muted"
                  }`}
                >
                  {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                </span>
                {/*
                  Skjult for øjet på telefon, men ikke for skærmlæsere:
                  sr-only frem for hidden. Prikkerne alene siger "3 af 3"
                  til den der kan se dem, og ingenting til den der ikke kan.
                */}
                <span
                  className={`sr-only sm:not-sr-only ${
                    current ? "text-navy" : "text-muted"
                  }`}
                >
                  {s.label}
                </span>
                {i < STEP_LABELS.length - 1 && (
                  <span className="mx-1 h-px w-6 bg-line" />
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-4">
        {step === "plan" && (
          <>
            <p className="text-center text-[20px] text-body">
              Skift mellem{" "}
              <AudienceLink
                target="privat"
                current={audience}
                onSelect={setAudience}
              >
                Privat
              </AudienceLink>{" "}
              og{" "}
              <AudienceLink
                target="erhverv"
                current={audience}
                onSelect={setAudience}
              >
                Erhverv
              </AudienceLink>
            </p>

            {/* Stretched so the plan card and the guide are the same height. */}
            <div className="mt-4 flex flex-col items-center gap-8 lg:flex-row lg:items-stretch lg:justify-center">
              <div className="w-full max-w-sm rounded-sm border border-line bg-white px-8 pb-8">
                <h2 className="mt-4 font-display text-[16px] font-normal text-navy border-b  border-line">
                  Opret medlemskab, register og dokumenter.
                </h2>

                <p className="mt-3 font-display text-[24px] font-bold text-navy">
                  {plan.name}
                </p>
                <p className="mt-0.5 text-[14px] text-muted">{plan.tagline}</p>

                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-[40px] leading-none font-bold text-navy">
                    {price.monthlyPrice}
                  </span>
                  <span className="text-[15px] font-medium text-navy">
                    kr./md.
                  </span>
                </p>
                <p className="mt-1.5 text-[13px] text-orange">
                  {studentPrice
                    ? "Studiepris · ingen oprettelse"
                    : price.setupFee === 0
                      ? "Intet oprettelsesgebyr"
                      : `+ ${price.setupFee} kr. ved oprettelse (én gang)`}
                </p>
                <p className="mt-1 text-[12px] text-muted">
                  Alle priser {vatLabel(plan)}
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
                  {plan.features.map((f) => (
                    <li
                      key={f}
                      className="flex items-start gap-2.5 text-[14px] text-body"
                    >
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-orange"
                        strokeWidth={3}
                      />
                      {f}
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={choosePlan}
                  className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-orange text-[16px] font-bold text-white transition-colors hover:bg-orange-dark"
                >
                  Vælg {plan.name}
                  <ArrowRight className="size-4" strokeWidth={2.5} />
                </button>
              </div>

              {showGuide && <HowToShort audience={audience} />}
            </div>
          </>
        )}

        {step === "konto" && (
          <form
            onSubmit={createAccount}
            className="rounded-sm border border-line bg-white p-8"
          >
            <h1 className="font-display text-[26px] font-normal text-navy">
              {free ? "Opret din gratis konto" : "Opret din konto"}
            </h1>
            <p className="mt-1 text-[14px] text-muted">
              {free
                ? "Registrér din cykel gratis. Ingen betaling, intet kort."
                : `${plan.name} · ${price.monthlyPrice} kr./md. ${
                    studentPrice
                      ? "· studiepris, ingen oprettelse"
                      : `+ ${price.setupFee} kr. ved oprettelse`
                  }`}
            </p>

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="flow-navn" className={labelClass}>
                  Fulde navn
                </label>
                <input
                  id="flow-navn"
                  name="navn"
                  required
                  disabled={pending}
                  placeholder="Hans Hansen"
                  className={fieldClass}
                />
              </div>

              {planId === "erhverv" && (
                <>
                  <div>
                    <label htmlFor="flow-virksomhed" className={labelClass}>
                      Virksomhed
                    </label>
                    <input
                      id="flow-virksomhed"
                      name="virksomhed"
                      required
                      disabled={pending}
                      autoComplete="organization"
                      placeholder="Virksomhedens navn"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="flow-cvr" className={labelClass}>
                      CVR-nummer
                    </label>
                    <input
                      id="flow-cvr"
                      name="cvr"
                      required
                      disabled={pending}
                      inputMode="numeric"
                      pattern="\d{8}"
                      title="CVR-nummer er 8 cifre"
                      placeholder="12345678"
                      className={fieldClass}
                    />
                  </div>
                </>
              )}
              <div>
                <label htmlFor="flow-postnummer" className={labelClass}>
                  Postnummer
                </label>
                <input
                  id="flow-postnummer"
                  name="postal_code"
                  required
                  disabled={pending}
                  autoComplete="postal-code"
                  inputMode="numeric"
                  placeholder="8000"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="flow-by" className={labelClass}>
                  By
                </label>
                <input
                  id="flow-by"
                  name="city"
                  required
                  disabled={pending}
                  autoComplete="address-level2"
                  placeholder="Aarhus"
                  className={fieldClass}
                />
              </div>
              <div>
                <label htmlFor="flow-email" className={labelClass}>
                  E-mailadresse
                </label>
                <input
                  id="flow-email"
                  name="email"
                  type="email"
                  required
                  disabled={pending}
                  autoComplete="email"
                  placeholder="dig@eksempel.dk"
                  className={fieldClass}
                />
              </div>

              <div>
                <label htmlFor="flow-email-gentag" className={labelClass}>
                  Gentag e-mailadresse
                </label>
                <input
                  id="flow-email-gentag"
                  name="gentag-email"
                  type="email"
                  required
                  disabled={pending}
                  // Ikke "email": autofyld ville udfylde begge felter med
                  // det samme, og så kontrollerer vi ingenting.
                  autoComplete="off"
                  placeholder="dig@eksempel.dk"
                  className={fieldClass}
                />
                <p className="mt-1.5 text-[12.5px] text-muted">
                  En tastefejl her betyder at hverken kvittering eller
                  nulstillingslink kan nå frem.
                </p>
              </div>

              <div>
                <label htmlFor="flow-kode" className={labelClass}>
                  Adgangskode
                </label>
                <input
                  id="flow-kode"
                  name="adgangskode"
                  type="password"
                  required
                  minLength={PASSWORD_MIN}
                  disabled={pending}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className={fieldClass}
                />
                <p className="mt-1.5 text-[12.5px] text-muted">
                  {PASSWORD_HINT}
                </p>
              </div>

              <div>
                <label htmlFor="flow-kode-gentag" className={labelClass}>
                  Gentag adgangskode
                </label>
                <input
                  id="flow-kode-gentag"
                  name="gentag-adgangskode"
                  type="password"
                  required
                  minLength={PASSWORD_MIN}
                  disabled={pending}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  className={fieldClass}
                />
              </div>
            </div>

            <AcceptTerms
              id="flow-betingelser-konto"
              checked={acceptedTerms}
              onChange={setAcceptedTerms}
              disabled={pending}
              className="mt-5"
            />

            {error && (
              <p role="alert" className="mt-4 text-[14px] text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="mt-6 h-11 w-full rounded-sm bg-orange text-[16px] font-bold text-white transition-colors hover:bg-orange-dark disabled:opacity-70"
            >
              {pending
                ? "Opretter konto…"
                : free
                  ? "Opret gratis konto"
                  : "Fortsæt til betaling"}
            </button>

            {!free && (
              <button
                type="button"
                onClick={() => setStep("plan")}
                className="mt-3 w-full text-[14px] text-muted hover:text-navy"
              >
                Tilbage til valg af medlemskab
              </button>
            )}
          </form>
        )}

        {step === "betaling" && (
          <div className="rounded-sm border border-line bg-white p-8 text-center">
            <h1 className="font-display text-[26px] font-normal text-navy">
              Bekræft dit medlemskab
            </h1>

            <dl className="mx-auto mt-6 max-w-xs space-y-2 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-muted">Medlemskab</dt>
                <dd className="font-semibold text-navy">{plan.name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Pr. måned</dt>
                <dd className="font-semibold text-navy">
                  {price.monthlyPrice} kr.
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Oprettelse (én gang)</dt>
                <dd className="font-semibold text-navy">
                  {price.setupFee === 0 ? "Gratis" : `${price.setupFee} kr.`}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2">
                <dt className="font-semibold text-navy">I dag</dt>
                <dd className="font-bold text-navy">
                  {price.monthlyPrice + price.setupFee} kr.
                </dd>
              </div>
              <p className="pt-1 text-right text-[12px] text-muted">
                {vatLabel(plan)}
              </p>
            </dl>

            <AcceptTerms
              id="flow-betingelser-betaling"
              checked={acceptedTerms}
              onChange={setAcceptedTerms}
              disabled={pending}
              className="mx-auto mt-7 max-w-xs"
            />

            {error && (
              <p role="alert" className="mt-5 text-[14px] text-red-600">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={startCheckout}
              disabled={pending}
              className="mt-5 h-11 w-full rounded-sm bg-orange text-[16px] font-bold text-white transition-colors hover:bg-orange-dark disabled:opacity-70"
            >
              {pending ? "Sender dig videre…" : "Gå til betaling"}
            </button>

            <p className="mt-3 text-[13px] text-muted">
              Betaling håndteres sikkert af Stripe. Du kan opsige når som helst.
            </p>
          </div>
        )}

        {step === "bekraeft" && (
          <div className="rounded-sm border border-line bg-white p-8 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-orange/10 text-orange">
              <Mail className="size-6" strokeWidth={1.75} />
            </span>

            <h1 className="mt-5 font-display text-[26px] font-normal text-navy">
              Bekræft din e-mail
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-body">
              Din konto er oprettet. Vi har sendt dig en mail med et link. Åbn
              det for at aktivere kontoen.
            </p>
            <p className="mx-auto mt-3 max-w-sm text-[14px] text-muted">
              {free
                ? "Når du er bekræftet, logger du ind og registrerer din cykel."
                : "Når du er bekræftet, logger du ind og gennemfører betalingen. Der er ikke trukket penge endnu."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
