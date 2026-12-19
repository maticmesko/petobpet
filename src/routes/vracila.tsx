import { createFileRoute } from "@tanstack/react-router";
import { WithdrawalForm } from "@/components/billing/WithdrawalForm";
import { LegalSection } from "@/components/LegalText";
import { PageHeader, PageNav, PageShell } from "@/components/layout/PageShell";
import { OPERATOR, REFUND_DAYS } from "@/lib/legal";
import { DEFAULT_PROMO } from "@/lib/promo-config";
import { getPromoConfig } from "@/lib/promo.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/vracila")({
  loader: () => getPromoConfig().catch(() => DEFAULT_PROMO),
  head: ({ loaderData }) =>
    pageHead({
      path: "/vracila",
      title: "Vračila in odstop od pogodbe — Top5ob5",
      description: `Naročnino Top5ob5 lahko vrneš v ${REFUND_DAYS} dneh brez razloga. Kako odstopiš od pogodbe in kdaj dobiš denar.`,
      noindex: !loaderData?.billing.enabled,
    }),
  component: Page,
});

const A = "underline underline-offset-[3px]";
function Page() {
  const { billing } = Route.useLoaderData();
  return (
    <PageShell>
      <PageNav to="/cenik" label="← Cenik" />
      <PageHeader
        eyebrow="Pravno"
        title="Vračila in odstop"
        subtitle={`V ${REFUND_DAYS} dneh po nakupu ti brez razloga vrnemo celoten znesek.`}
      />
      <LegalSection title="Kako dobiš denar nazaj">
        <p>
          Od pogodbe lahko odstopiš v {REFUND_DAYS} dneh po nakupu. Razloga ni treba navesti, prav
          tako ni pomembno, ali si naročnino že uporabljal. Enako velja {REFUND_DAYS} dni po vsakem
          samodejnem podaljšanju letne naročnine.
        </p>
        <p>
          Pošlji nam spodnji obrazec ali sporočilo na{" "}
          <a href={`mailto:${OPERATOR.email}`} className={A}>
            {OPERATOR.email}
          </a>
          . Vračilo lahko zahtevaš tudi neposredno pri prodajalcu na{" "}
          <a href="https://paddle.net" target="_blank" rel="noreferrer" className={A}>
            paddle.net
          </a>
          .
        </p>
        <p>
          Znesek dobiš nazaj na isto plačilno sredstvo najpozneje v 14 dneh od prejema tvojega
          obvestila. Dostop do naročnine se ob vračilu konča.
        </p>
      </LegalSection>
      <LegalSection title="Po tem roku">
        <p>
          Naročnino lahko še vedno kadarkoli prekličeš, dostop pa imaš do konca plačanega obdobja.
          Če storitev ne deluje, kot bi morala, nam piši: tvoje zakonske pravice veljajo tudi po{" "}
          {REFUND_DAYS} dneh.
        </p>
      </LegalSection>
      <LegalSection title="Odstop od pogodbe" id="odstop">
        {billing.enabled ? (
          <WithdrawalForm />
        ) : (
          <p>Obrazec bo na voljo z začetkom prodaje naročnine.</p>
        )}
      </LegalSection>
      <LegalSection title="Ponudnik">
        <p>
          {OPERATOR.name} ({OPERATOR.brand}), {OPERATOR.address}
        </p>
      </LegalSection>
    </PageShell>
  );
}
