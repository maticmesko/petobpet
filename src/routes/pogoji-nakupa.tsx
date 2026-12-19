import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalSection } from "@/components/LegalText";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { OPERATOR, REFUND_DAYS } from "@/lib/legal";
import { DEFAULT_PROMO } from "@/lib/promo-config";
import { getPromoConfig } from "@/lib/promo.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/pogoji-nakupa")({
  loader: () => getPromoConfig().catch(() => DEFAULT_PROMO),
  head: ({ loaderData }) =>
    pageHead({
      path: "/pogoji-nakupa",
      title: "Pogoji nakupa naročnine — Top5ob5",
      description:
        "Pogoji za naročnino Top5ob5: cena, podaljšanje, preklic, odstop od pogodbe in vloga prodajalca Paddle.",
      noindex: !loaderData?.billing.enabled,
    }),
  component: Page,
});

const A = "underline underline-offset-[3px]";
function Page() {
  const { offers, billing } = Route.useLoaderData();
  const mail = (
    <a href={`mailto:${OPERATOR.email}`} className={A}>
      {OPERATOR.email}
    </a>
  );
  return (
    <PageShell>
      <PageNav to="/cenik" label="← Cenik" />
      <PageHeader
        eyebrow="Pravno"
        title="Pogoji nakupa"
        subtitle="Veljajo za naročnino. Za vse igralce veljajo še splošni pogoji uporabe."
      />
      {!billing.enabled && (
        <p
          role="note"
          className="mt-6 rounded-[12px] border border-border bg-card px-4 py-3 text-[15px] leading-[1.45]"
        >
          Naročnina še ni v prodaji. Pogoji začnejo veljati z začetkom prodaje.
        </p>
      )}

      <LegalSection title="Kdo je ponudnik">
        <p>
          Top5ob5 ponuja {OPERATOR.name} ({OPERATOR.brand}), {OPERATOR.address}. Pišeš nam na {mail}
          .
        </p>
        <p>
          Nakup izvede naš spletni prodajalec Paddle.com. Paddle je pri vseh naročilih uradni
          prodajalec (Merchant of Record): sprejme plačilo, obračuna davek, izda račun in pomaga pri
          vprašanjih o plačilu. Ob nakupu sprejmeš tudi Paddlove pogoje za kupce.
        </p>
        <p>Z nakupom in uporabo naročnine sprejemaš te pogoje.</p>
      </LegalSection>
      <LegalSection title="Kaj dobiš">
        <p>
          Naročnina je dostop do digitalne storitve v brskalniku. Kaj vključuje, piše na strani{" "}
          <Link to="/cenik" className={A}>
            Cenik
          </Link>
          . Vezana je na tvoj račun Top5ob5 in je ne moreš prenesti na drugega.
        </p>
        <p>
          Dostop se odpre takoj po potrjenem plačilu. Potrebuješ posodobljen brskalnik in povezavo z
          internetom.
        </p>
      </LegalSection>
      <LegalSection title="Cena in podaljšanje">
        <p>
          Letna naročnina stane {offers.osnovno.yearPrice}, mesečna {offers.osnovno.monthPrice}.
          Plačaš jo vnaprej za celo obdobje. Če velja posebna ponudba, sta cena in trajanje ponudbe
          napisana ob nakupu. Končni znesek z davkom vidiš pred potrditvijo plačila.
        </p>
        <p>
          Naročnina se po izteku samodejno podaljša za enako obdobje po redni ceni, dokler je ne
          prekličeš. Če se cena spremeni, te o tem po e-pošti obvestimo vsaj 30 dni prej. Nova cena
          velja od naslednjega podaljšanja.
        </p>
        <p>
          Če podaljšanje ni plačano, Paddle plačilo poskusi ponoviti. Če ne uspe, se dostop konča.
        </p>
      </LegalSection>
      <LegalSection title="Preklic">
        <p>
          Naročnino prekličeš kadarkoli: odpri Nastavitve računa, Naročnina in izberi »Upravljaj ali
          prekliči«. Dostop imaš do konca plačanega obdobja, nato se naročnina ne podaljša.
        </p>
      </LegalSection>
      <LegalSection title="Odstop od pogodbe in vračilo">
        <p>
          V {REFUND_DAYS} dneh po nakupu lahko odstopiš od pogodbe brez razloga. Vrnemo ti celoten
          znesek, tudi če si naročnino že uporabljal. Kako to storiš, piše na strani{" "}
          <Link to="/vracila" className={A}>
            Vračila in odstop
          </Link>
          .
        </p>
      </LegalSection>
      <LegalSection title="Pravila uporabe">
        <p>
          Uganke, besedila, programska koda in oblikovanje so last ponudnika ali njegovih
          partnerjev. Naročnina ti daje pravico do osebne, nekomercialne uporabe.
        </p>
        <p>
          Ni dovoljeno: kršiti predpisov ali pravic drugih, goljufati ali pošiljati neželenih
          sporočil, samodejno prenašati vsebine, posegati v delovanje ali varnost strani in deliti
          računa z javnostjo.
        </p>
        <p>
          Ob hujši ali ponavljajoči se kršitvi, neplačilu ali sumu zlorabe lahko dostop ustavimo. Če
          ga ustavimo brez tvoje krivde, ti vrnemo sorazmerni del plačila.
        </p>
      </LegalSection>
      <LegalSection title="Delovanje in spremembe">
        <p>
          Trudimo se, da storitev deluje ves čas in da nova izdaja izide vsak dan ob 5.00. Ne moremo
          pa zagotoviti, da bo delovala povsem brez prekinitev ali napak. Za skladnost digitalne
          storitve velja zakonsko jamstvo.
        </p>
        <p>
          Igre lahko dodajamo, spreminjamo ali umaknemo. Če s spremembo naročnina izgubi bistven del
          vrednosti, jo lahko prekineš in dobiš vrnjen sorazmerni del plačila.
        </p>
      </LegalSection>
      <LegalSection title="Pritožbe">
        <p>
          Piši nam na {mail}. Odgovorimo najpozneje v osmih dneh. Za pogodbo velja slovensko pravo,
          pri čemer ohraniš varstvo, ki ti ga kot potrošniku daje država, v kateri živiš.
        </p>
      </LegalSection>
    </PageShell>
  );
}
