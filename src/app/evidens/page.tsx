import type { Metadata } from "next";
import Link from "next/link";

/**
 * Offentlig side: de anbefalinger og den forskning, programmerne og progressionen bygger på.
 * Holdes i sync med docs/evidens.md (src/lib/training/generator.ts og progression.ts).
 */
export const metadata: Metadata = {
  title: "Anbefalinger og forskning | LWN",
  description: "De retningslinjer og den forskning, som LWN's træningsprogrammer bygger på.",
};

const CHOICES: { what: string; value: string; why: string }[] = [
  {
    what: "Hvor ofte",
    value: "2–4 pas om ugen. Hver muskelgruppe trænes 2 gange om ugen.",
    why: "WHO anbefaler styrketræning af alle store muskelgrupper mindst 2 dage om ugen [1]. Ved samme mængde træning giver 2 gange om ugen mindst lige så god muskelvækst som 1 gang [4].",
  },
  {
    what: "Programform",
    value: "2–3 pas: hele kroppen hver gang. 4 pas: overkrop og underkrop hver for sig.",
    why: "Anbefales til nybegyndere af American College of Sports Medicine [2].",
  },
  {
    what: "Mængde",
    value: "2–3 sæt pr. øvelse og omkring 8 øvelser pr. pas.",
    why: "Flere ugentlige sæt giver mere muskelvækst og styrke, men nybegyndere får markante fremskridt allerede med en moderat mængde [3][5].",
  },
  {
    what: "Gentagelser",
    value: "8–12 i de store øvelser, 10–15 i mindre øvelser og mave.",
    why: "Moderat belastning med 8–12 gentagelser anbefales til nybegyndere [2].",
  },
  {
    what: "Fremgang",
    value: "Først én gentagelse mere, derefter ét vægttrin op.",
    why: "Belastningen øges gradvist, når du kan klare den nuværende med lidt overskud [2].",
  },
  {
    what: "Maskiner først",
    value: "Frie vægte bruges kun, hvis centret ikke har en passende maskine.",
    why: "Maskiner er lettere at lære og giver en stabil bevægelse. Det er vores valg for begyndere – ikke et krav i forskningen.",
  },
  {
    what: "Efter en pause",
    value: "Efter mere end 14 dage foreslås en lidt lettere start.",
    why: "Et forsigtigt valg fra vores side, så du kommer godt i gang igen.",
  },
  {
    what: "Smerte",
    value: "Øvelsen stoppes og tæller ikke med i din fremgang.",
    why: "Appen giver generel træningsvejledning og stiller ingen diagnoser.",
  },
];

const REFERENCES = [
  "Bull FC, Al-Ansari SS, Biddle S, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med. 2020;54(24):1451–1462.",
  "American College of Sports Medicine. Progression models in resistance training for healthy adults. Med Sci Sports Exerc. 2009;41(3):687–708.",
  "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci. 2017;35(11):1073–1082.",
  "Schoenfeld BJ, Ogborn D, Krieger JW. Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. Sports Med. 2016;46(11):1689–1697.",
  "Ralston GW, Kilgore L, Wyatt FB, Baker JS. The effect of weekly set volume on strength gain: a meta-analysis. Sports Med. 2017;47(12):2585–2601.",
];

export default function EvidencePage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-5 py-12 leading-relaxed">
      <header className="space-y-3">
        <h1 className="text-3xl font-black tracking-tight">Anbefalinger og forskning</h1>
        <p className="text-base text-muted">
          LWN laver dit program ud fra internationale anbefalinger og forskning i styrketræning. Her kan du se, hvilke valg
          appen træffer, og hvad de bygger på.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Sådan er programmet bygget op</h2>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {CHOICES.map((c) => (
            <li key={c.what} className="space-y-1 p-4">
              <p className="text-sm font-semibold uppercase tracking-widest text-muted">{c.what}</p>
              <p className="text-base font-semibold">{c.value}</p>
              <p className="text-sm text-muted">{c.why}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Kilder</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {REFERENCES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>

      <p className="text-sm text-muted">
        Tallene er forsigtige værdier for nybegyndere og ikke personlig rådgivning. Har du sygdom, skader eller smerter, så
        tal med din læge eller en fysioterapeut, før du starter.
      </p>

      <p className="text-sm">
        <Link href="/" className="underline underline-offset-2">
          Til forsiden
        </Link>{" "}
        ·{" "}
        <Link href="/privatliv" className="underline underline-offset-2">
          Privatlivspolitik
        </Link>
      </p>
    </main>
  );
}
