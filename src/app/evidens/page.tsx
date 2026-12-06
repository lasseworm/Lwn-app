import type { Metadata } from "next";
import Link from "next/link";
import type { Locale } from "@/i18n";
import { getLocale } from "@/i18n/server";

/**
 * Offentlig side: de anbefalinger og den forskning, programmerne og progressionen bygger på.
 * Holdes i sync med docs/evidens.md (src/lib/training/generator.ts og progression.ts).
 */
type Choice = { what: string; value: string; why: string };

const META: Record<Locale, Metadata> = {
  da: {
    title: "Anbefalinger og forskning",
    description: "De retningslinjer og den forskning, som LWN's træningsprogrammer bygger på.",
  },
  en: {
    title: "Guidelines and research",
    description: "The guidelines and research that LWN's training programmes are based on.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return META[await getLocale()];
}

const CHOICES_DA: Choice[] = [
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

const CHOICES_EN: Choice[] = [
  {
    what: "How often",
    value: "2–4 sessions a week. Each muscle group is trained twice a week.",
    why: "The WHO recommends strength training for all major muscle groups at least 2 days a week [1]. For the same amount of training, twice a week gives at least as much muscle growth as once [4].",
  },
  {
    what: "Programme type",
    value: "2–3 sessions: full body every time. 4 sessions: upper and lower body separately.",
    why: "Recommended for beginners by the American College of Sports Medicine [2].",
  },
  {
    what: "Volume",
    value: "2–3 sets per exercise and about 8 exercises per session.",
    why: "More weekly sets give more muscle growth and strength, but beginners make clear progress with a moderate volume [3][5].",
  },
  {
    what: "Repetitions",
    value: "8–12 for the big exercises, 10–15 for smaller exercises and abs.",
    why: "A moderate load with 8–12 repetitions is recommended for beginners [2].",
  },
  {
    what: "Progress",
    value: "First one more repetition, then one weight step up.",
    why: "The load is increased gradually once you can handle the current one with a little to spare [2].",
  },
  {
    what: "Machines first",
    value: "Free weights are only used if the gym has no suitable machine.",
    why: "Machines are easier to learn and give a stable movement. That is our choice for beginners – not a requirement from the research.",
  },
  {
    what: "After a break",
    value: "After more than 14 days, a slightly lighter start is suggested.",
    why: "A cautious choice on our part, so you get going again safely.",
  },
  {
    what: "Pain",
    value: "The exercise is stopped and does not count towards your progress.",
    why: "The app gives general training guidance and makes no diagnoses.",
  },
];

const TEXT: Record<Locale, { choices: Choice[]; title: string; intro: string; built: string; sources: string; note: string; home: string; privacy: string }> = {
  da: {
    choices: CHOICES_DA,
    title: "Anbefalinger og forskning",
    intro: "LWN laver dit program ud fra internationale anbefalinger og forskning i styrketræning. Her kan du se, hvilke valg appen træffer, og hvad de bygger på.",
    built: "Sådan er programmet bygget op",
    sources: "Kilder",
    note: "Tallene er forsigtige værdier for nybegyndere og ikke personlig rådgivning. Har du sygdom, skader eller smerter, så tal med din læge eller en fysioterapeut, før du starter.",
    home: "Til forsiden",
    privacy: "Privatlivspolitik",
  },
  en: {
    choices: CHOICES_EN,
    title: "Guidelines and research",
    intro: "LWN builds your programme from international guidelines and research on strength training. Here you can see which choices the app makes and what they are based on.",
    built: "How the programme is built",
    sources: "Sources",
    note: "The numbers are cautious values for beginners, not personal advice. If you have an illness, injury or pain, talk to your doctor or a physiotherapist before you start.",
    home: "Back to the front page",
    privacy: "Privacy policy",
  },
};

const REFERENCES = [
  "Bull FC, Al-Ansari SS, Biddle S, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med. 2020;54(24):1451–1462.",
  "American College of Sports Medicine. Progression models in resistance training for healthy adults. Med Sci Sports Exerc. 2009;41(3):687–708.",
  "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci. 2017;35(11):1073–1082.",
  "Schoenfeld BJ, Ogborn D, Krieger JW. Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis. Sports Med. 2016;46(11):1689–1697.",
  "Ralston GW, Kilgore L, Wyatt FB, Baker JS. The effect of weekly set volume on strength gain: a meta-analysis. Sports Med. 2017;47(12):2585–2601.",
];

export default async function EvidencePage() {
  const x = TEXT[await getLocale()];
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-5 py-12 leading-relaxed">
      <header className="space-y-3">
        <h1 className="text-3xl font-black tracking-tight">{x.title}</h1>
        <p className="text-base text-muted">{x.intro}</p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">{x.built}</h2>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
          {x.choices.map((c) => (
            <li key={c.what} className="space-y-1 p-4">
              <p className="text-sm font-semibold uppercase tracking-widest text-muted">{c.what}</p>
              <p className="text-base font-semibold">{c.value}</p>
              <p className="text-sm text-muted">{c.why}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{x.sources}</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {REFERENCES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>

      <p className="text-sm text-muted">{x.note}</p>

      <p className="text-sm">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {x.home}
        </Link>{" "}
        ·{" "}
        <Link href="/privatliv" className="inline-flex min-h-11 items-center underline underline-offset-2">
          {x.privacy}
        </Link>
      </p>
    </main>
  );
}
