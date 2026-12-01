# Evidensgrundlag for program og progression

Dette dokument samler de retningslinjer og den forskning, som programgeneratoren (`src/lib/training/generator.ts`) og progressionen (`src/lib/training/progression.ts`) bygger på. Byggeplanen og produktbriefen kræver, at referencerne bevares.

Indholdet vises for brugerne på den offentlige side `/evidens` (`src/app/evidens/page.tsx`). Ret begge steder, hvis noget ændres.

> **Status:** Udkast. Gennemgå referencerne og tallene, før appen markedsføres som evidensbaseret. Tallene i appen er konservative nybegynderværdier og ikke individuel rådgivning.

## Valg i appen og begrundelse

| Valg i appen | Værdi | Begrundelse |
|---|---|---|
| Frekvens | 2–4 pas/uge, hver muskelgruppe 2× om ugen | Mindst 2 dage/uge med styrketræning for alle store muskelgrupper [1]. Ved samme ugentlige volumen giver 2× om ugen mindst lige så god muskelvækst som 1× [4]. |
| Programform | 2–3 pas: fuld krop. 4 pas: over-/underkrop | Anbefales til nybegyndere: fuld krop 2–3 dage/uge, opdelt program ved 4 dage [2]. |
| Volumen | 2–3 sæt pr. øvelse og ca. 8 øvelser pr. pas, så hver muskelgruppe får ~4–10 sæt om ugen | Der er en dosis-respons-sammenhæng mellem ugentlige sæt og muskelvækst/styrke. Nybegyndere opnår markante fremskridt med moderat volumen [3][5]. |
| Rep-intervaller | 8–12 (flerled), 10–15 (isolation/core) | Moderate belastninger i 8–12 gentagelser anbefales til nybegyndere [2]. |
| Progression | Dobbelt progression: +1 rep, derefter +1 vægttrin | Gradvis belastningsøgning, når den nuværende belastning kan gennemføres med 1–2 gentagelser over målet [2]. |
| Maskiner først | Frie vægte kun hvis nødvendigt | Maskiner er lettere at lære og giver en stabil bevægelse. Det er et produktvalg for nybegyndere, ikke et krav i evidensen. |
| Pause | Over 14 dage foreslås en lettere start (~90 %) | Konservativt produktvalg. Tærsklen kan ændres i `PROGRESSION_CONFIG`. |
| Smerte | Øvelsen stoppes. Ingen diagnose, ingen "sikker" erstatning | Generel træningsvejledning, ikke medicinsk rådgivning (produktbrief afsnit 6 og 14). |

## Referencer

1. Bull FC, Al-Ansari SS, Biddle S, et al. *World Health Organization 2020 guidelines on physical activity and sedentary behaviour.* Br J Sports Med. 2020;54(24):1451–1462.
2. American College of Sports Medicine. *Progression models in resistance training for healthy adults.* Med Sci Sports Exerc. 2009;41(3):687–708.
3. Schoenfeld BJ, Ogborn D, Krieger JW. *Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis.* J Sports Sci. 2017;35(11):1073–1082.
4. Schoenfeld BJ, Ogborn D, Krieger JW. *Effects of resistance training frequency on measures of muscle hypertrophy: a systematic review and meta-analysis.* Sports Med. 2016;46(11):1689–1697.
5. Ralston GW, Kilgore L, Wyatt FB, Baker JS. *The effect of weekly set volume on strength gain: a meta-analysis.* Sports Med. 2017;47(12):2585–2601.
