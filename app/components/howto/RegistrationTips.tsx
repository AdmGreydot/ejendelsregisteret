import {
    Lightbulb,
    Image,
    Tag,
    Armchair,
    Crown,
  } from "lucide-react";
  
  const tips = [
    {
      icon: Image,
      title: "Brug en neutral baggrund",
      description:
        "Tag så vidt muligt dine billeder mod en rolig, neutral baggrund, så genstanden og dens detaljer står skarpt.",
    },
    {
      icon: Tag,
      title: "Fang logoer og mærker",
      description:
        "Tag altid nærbilleder af firmamærker, typenummer og logoer. Hvis der er en QR-kode på varen, indeholder den som regel serienummeret.",
    },
    {
      icon: Armchair,
      title: "Møblernes egne “fingeraftryk”",
      description:
        "Billeder af brændemærker og stempler på møbler fungerer som et unikt fingeraftryk. Træets årer, fibre og naturlige brugsspor vil aldrig være helt ens på to møbler.",
    },
    {
      icon: Crown,
      title: "Unikke detaljer i porcelæn og keramik",
      description:
        "Mærkningen i Kongeligt Porcelæn (de tre bølger) er helt unik – på ældre dele er de malet i hånden, og på nyere er de lavet med flydende stempel. Det samme gælder stempler i lertøj og keramik, som aldrig er 100 % ens i struktur og kant.",
    },
  ];
  
  export default function RegistrationTips() {
    return (
      <section className="relative overflow-hidden py-16 md:py-20">

        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[285px_1fr] lg:gap-12">
            {/* Heading */}
            <div className="flex flex-col justify-center border-b border-[#c58b45]/30 pb-8 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-10">
              <Lightbulb
                size={48}
                strokeWidth={1.5}
                className="mb-5 text-orange"
              />
  
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-orange">
                Gode råd
              </p>
  
              <h2 className="font-serif text-3xl leading-tight text-navy md:text-4xl">
                Tips, tricks og
                <br className="hidden lg:block" />
                godt at vide
              </h2>
  
              <p className="mt-4 max-w-xs text-sm leading-6 text-[#596273]">
                Små detaljer kan gøre en stor forskel, når du registrerer dine
                ejendele.
              </p>
            </div>
  
            {/* Tips grid */}
            <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
              {tips.map((tip) => {
                const Icon = tip.icon;
  
                return (
                  <div
                    key={tip.title}
                    className="flex items-start gap-5"
                  >
                   
  
                    <div>
                      <h3 className="mb-3 font-display text-[20px] font-bold text-navy">
                        {tip.title}
                      </h3>
  
                      <p className="mt-3 text-[15.5px] leading-[1.75] text-body">
                        {tip.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  }