/**
 * Tips & tricks (byggeplan skærm 9): korte overskrifter med meget kort tekst.
 * UDKAST – gennemgås før ekstern test. Generel træningsvejledning, ikke medicinsk rådgivning.
 * Struktureret pr. sprog, så flere sprog kan tilføjes senere.
 */
export type TipCategory = "technique" | "training" | "recovery" | "gym" | "motivation";

export type Tip = { id: string; category: TipCategory; title: string; text: string };

export const tipCategoriesDa: Record<TipCategory, string> = {
  technique: "Teknik",
  training: "Træning",
  recovery: "Restitution",
  gym: "I centret",
  motivation: "Motivation",
};

export const tipsDa: Tip[] = [
  // ------------------------------------------------------------------ Teknik
  {
    id: "technique-first",
    category: "technique",
    title: "Teknik før vægt",
    text: "Lær bevægelsen med en let vægt. Vægten skal nok stige, når teknikken sidder – det sørger progressionen for.",
  },
  {
    id: "tempo",
    category: "technique",
    title: "Roligt tempo",
    text: "Sænk vægten på 2–3 sekunder, og løft den kontrolleret. Undgå at svinge eller kaste vægten.",
  },
  {
    id: "mind-muscle",
    category: "technique",
    title: "Mærk musklen",
    text: "Tænk på den muskel, du træner, mens du løfter. Det hjælper dig med at mærke, at det er den, der gør arbejdet.",
  },
  {
    id: "range",
    category: "technique",
    title: "Brug hele bevægelsen",
    text: "Gå så langt i bevægelsen, som du kan kontrollere uden ubehag. Små, hurtige halve gentagelser giver typisk mindre udbytte.",
  },
  {
    id: "breathing",
    category: "technique",
    title: "Pust ud, når det er tungt",
    text: "Pust ud i den tunge del af løftet og ind i den lette. Hold ikke vejret gennem hele sættet.",
  },
  {
    id: "adjust-machine",
    category: "technique",
    title: "Indstil maskinen hver gang",
    text: "Justér sæde og puder, før du starter – også selvom du brugte maskinen sidst. Den rigtige indstilling gør øvelsen både sikrere og mere effektiv. Se vejledningen til maskinen.",
  },
  {
    id: "stable-start",
    category: "technique",
    title: "Find en stabil startposition",
    text: "Sid eller stå stabilt med fødderne i gulvet og ryggen mod ryglænet, før du begynder at løfte.",
  },
  {
    id: "no-lockout",
    category: "technique",
    title: "Lås ikke leddene",
    text: "Stræk arme og ben næsten helt ud, men undgå at låse albuer og knæ i yderstillingen. Så bliver belastningen i musklerne.",
  },
  {
    id: "neutral-back",
    category: "technique",
    title: "Hold ryggen neutral",
    text: "Hold ryggen i sin naturlige stilling – hverken rund eller svajet. Det gælder især i benpres, roning og rygøvelser.",
  },
  {
    id: "control-return",
    category: "technique",
    title: "Kontrollér vejen tilbage",
    text: "Lad ikke vægten falde ned i stakken. Den rolige vej tilbage er en vigtig del af øvelsen – ikke en pause.",
  },
  {
    id: "grip",
    category: "technique",
    title: "Fast, men afslappet greb",
    text: "Hold fast i håndtagene uden at klemme hårdere end nødvendigt. Et krampagtigt greb spænder nakke og skuldre unødigt op.",
  },

  // ------------------------------------------------------------------ Træning
  {
    id: "reps-in-reserve",
    category: "training",
    title: "Stop med lidt i overskud",
    text: "Afslut sættet, når du har cirka 1–2 gode gentagelser tilbage. Du behøver ikke presse dig helt til grænsen for at blive stærkere.",
  },
  {
    id: "rest",
    category: "training",
    title: "Pause mellem sæt",
    text: "Hold 1–2 minutters pause mellem sættene – lidt længere på de store øvelser som benpres og brystpres.",
  },
  {
    id: "warm-up",
    category: "training",
    title: "Varm op",
    text: "Start med et par minutters let kondition og et let sæt af den første øvelse. Du kan slå opvarmningssæt til under Profil.",
  },
  {
    id: "big-first",
    category: "training",
    title: "Store øvelser først",
    text: "Programmet starter med øvelser, der bruger mange muskler på én gang. Hold rækkefølgen, så du laver dem, mens du har mest energi.",
  },
  {
    id: "small-steps",
    category: "training",
    title: "Små skridt er fremgang",
    text: "Én gentagelse mere eller ét vægttrin op er fremgang. Over uger og måneder bliver de små skridt til meget.",
  },
  {
    id: "use-alternatives",
    category: "training",
    title: "Erstat i stedet for at springe over",
    text: "Kan du ikke lide en øvelse, så brug \"Find alternativ\" i stedet for at springe den over. Så bliver musklen stadig trænet.",
  },
  {
    id: "log-honestly",
    category: "training",
    title: "Registrér ærligt",
    text: "Notér de gentagelser, du faktisk lavede med god teknik. Så rammer progressionen rigtigt næste gang.",
  },
  {
    id: "plateau",
    category: "training",
    title: "Når det går tungt",
    text: "Alle har dage, hvor det ikke går fremad. Tryk \"Progression virkede ikke\", så gentager du dit sidste gode niveau næste gang.",
  },
  {
    id: "rest-days",
    category: "training",
    title: "Hviledage mellem pas",
    text: "Musklerne har brug for tid til at komme sig. Hold gerne en hviledag mellem to fuldkropspas – især i starten.",
  },
  {
    id: "after-break",
    category: "training",
    title: "Efter en pause",
    text: "Har du holdt pause, så start lidt lettere og byg op igen. Appen foreslår selv en lettere vægt efter mere end to uger.",
  },
  {
    id: "cardio",
    category: "training",
    title: "Kondition er et godt supplement",
    text: "Gang, cykling eller roning et par gange om ugen supplerer styrketræningen godt – for både hjerte og humør.",
  },

  // ------------------------------------------------------------------ Restitution
  {
    id: "recovery",
    category: "recovery",
    title: "Musklerne bygges, når du hviler",
    text: "Søvn og mad er en del af træningen. Sov godt, og få protein fordelt over dagens måltider.",
  },
  {
    id: "soreness-vs-pain",
    category: "recovery",
    title: "Ømhed er normalt – smerte er ikke",
    text: "Lidt ømhed dagen efter er helt normalt, især i starten. Skarp eller vedvarende smerte er et signal om at stoppe og søge professionel vurdering.",
  },
  {
    id: "water",
    category: "recovery",
    title: "Drik vand",
    text: "Hav en vandflaske med, og tag en tår mellem sættene.",
  },
  {
    id: "eat-before",
    category: "recovery",
    title: "Spis lidt inden",
    text: "Et let måltid 1–3 timer før træning giver energi. Undgå at træne helt sulten, hvis du let bliver svimmel.",
  },
  {
    id: "protein",
    category: "recovery",
    title: "Protein fra flere kilder",
    text: "Mejeriprodukter, æg, fisk, kød, bønner og linser giver alle protein. Fordel det over dagens måltider.",
  },
  {
    id: "sleep",
    category: "recovery",
    title: "Sov nok",
    text: "De fleste voksne har det bedst med 7–9 timers søvn. Det hjælper både restitution, energi og motivation.",
  },
  {
    id: "sick",
    category: "recovery",
    title: "Hold pause, når du er syg",
    text: "Har du feber eller føler dig syg, så bliv hjemme. Kom tilbage, når du er rask – progressionen venter på dig.",
  },

  // ------------------------------------------------------------------ I centret
  {
    id: "wipe",
    category: "gym",
    title: "Tør maskinen af",
    text: "Tør sæde og håndtag af efter brug. Det sætter dine træningskammerater pris på.",
  },
  {
    id: "rack-weights",
    category: "gym",
    title: "Læg vægtene på plads",
    text: "Sæt håndvægte og skiver tilbage efter brug, så næste person kan finde dem – og ingen falder over dem.",
  },
  {
    id: "share-machine",
    category: "gym",
    title: "Del maskinen",
    text: "Er maskinen optaget, så spørg, om I kan skiftes mellem sættene, eller tryk \"Maskinen er optaget\" for at finde et alternativ.",
  },
  {
    id: "ask-staff",
    category: "gym",
    title: "Spørg personalet",
    text: "Er du i tvivl om en maskine, så spørg en instruktør. Det er det, de er der for – og ingen spørgsmål er dumme.",
  },
  {
    id: "quiet-hours",
    category: "gym",
    title: "Undgå myldretiden",
    text: "Er centret fyldt, kan det betale sig at træne uden for de travleste tider, fx tidligt om morgenen eller sidst på aftenen.",
  },
  {
    id: "shoes",
    category: "gym",
    title: "Stabile sko",
    text: "Brug lukkede sko med en fast sål. Meget bløde løbesko kan gøre dig mindre stabil, fx i benpres.",
  },

  // ------------------------------------------------------------------ Motivation
  {
    id: "consistency",
    category: "motivation",
    title: "Regelmæssighed slår alt",
    text: "Det vigtigste er at komme afsted. Én træning holder ugen i gang, og mange almindelige uger giver mere end få hårde. Har du været væk, starter du bare igen, hvor du slap.",
  },
  {
    id: "fixed-time",
    category: "motivation",
    title: "Giv træningen en fast tid",
    text: "Læg træningen i kalenderen som en aftale med dig selv. En fast tid gør det lettere at holde fast i vanen.",
  },
  {
    id: "see-progress",
    category: "motivation",
    title: "Se, hvor langt du er kommet",
    text: "Kig under Fremgang en gang imellem. Det motiverer at se, hvordan vægtene og gentagelserne er steget.",
  },
  {
    id: "short-session",
    category: "motivation",
    title: "Et kort pas tæller også",
    text: "På en travl dag er et kort pas bedre end intet. Tryk \"Kort tid i dag?\" og få 3 øvelser × 2 sæt. Det tæller som en hel træning.",
  },
  {
    id: "compare-yourself",
    category: "motivation",
    title: "Sammenlign dig med dig selv",
    text: "Alle starter et sted. Mål din fremgang mod dig selv for en måned siden – ikke mod andre i centret.",
  },
];

export const tipCategoriesEn: Record<TipCategory, string> = {
  technique: "Technique",
  training: "Training",
  recovery: "Recovery",
  gym: "At the gym",
  motivation: "Motivation",
};

/** English titles and texts, keyed by the same id as the Danish tips (same order and categories) */
const EN: Record<string, { title: string; text: string }> = {
  "technique-first": { title: "Technique before weight", text: "Learn the movement with a light weight. The weight will go up once the technique is in place – the progression takes care of that." },
  tempo: { title: "Calm tempo", text: "Lower the weight over 2–3 seconds and lift it under control. Avoid swinging or throwing the weight." },
  "mind-muscle": { title: "Feel the muscle", text: "Think about the muscle you're training while you lift. It helps you feel that it's the one doing the work." },
  range: { title: "Use the full movement", text: "Go as far in the movement as you can control without discomfort. Small, fast half reps usually give less benefit." },
  breathing: { title: "Breathe out when it's heavy", text: "Breathe out during the heavy part of the lift and in during the light part. Don't hold your breath through the whole set." },
  "adjust-machine": { title: "Adjust the machine every time", text: "Adjust the seat and pads before you start – even if you used the machine last time. The right setting makes the exercise both safer and more effective. See the instructions for the machine." },
  "stable-start": { title: "Find a stable starting position", text: "Sit or stand stably with your feet on the floor and your back against the backrest before you start lifting." },
  "no-lockout": { title: "Don't lock your joints", text: "Extend your arms and legs almost fully, but avoid locking your elbows and knees at the end. That keeps the load in the muscles." },
  "neutral-back": { title: "Keep your back neutral", text: "Keep your back in its natural position – neither rounded nor arched. This matters especially in the leg press, rows and back exercises." },
  "control-return": { title: "Control the way back", text: "Don't let the weight drop onto the stack. The calm way back is an important part of the exercise – not a break." },
  grip: { title: "Firm but relaxed grip", text: "Hold the handles without squeezing harder than needed. A tense grip tightens your neck and shoulders unnecessarily." },
  "reps-in-reserve": { title: "Stop with a little in reserve", text: "End the set when you have about 1–2 good reps left. You don't need to push all the way to your limit to get stronger." },
  rest: { title: "Rest between sets", text: "Rest 1–2 minutes between sets – a little longer on the big exercises like the leg press and chest press." },
  "warm-up": { title: "Warm up", text: "Start with a few minutes of light cardio and a light set of the first exercise. You can switch on warm-up sets under Profile." },
  "big-first": { title: "Big exercises first", text: "The programme starts with exercises that use many muscles at once. Keep the order so you do them while you have the most energy." },
  "small-steps": { title: "Small steps are progress", text: "One more rep or one weight step up is progress. Over weeks and months, the small steps add up to a lot." },
  "use-alternatives": { title: "Replace instead of skipping", text: "If you don't like an exercise, use \"Find alternative\" instead of skipping it. That way the muscle still gets trained." },
  "log-honestly": { title: "Log honestly", text: "Record the reps you actually did with good technique. Then the progression will be right next time." },
  plateau: { title: "When it feels heavy", text: "Everyone has days when there's no progress. Tap \"Progression didn't work\" and you'll repeat your last good level next time." },
  "rest-days": { title: "Rest days between sessions", text: "Muscles need time to recover. Ideally take a rest day between two full-body sessions – especially at the start." },
  "after-break": { title: "After a break", text: "If you've taken a break, start a little lighter and build up again. The app suggests a lighter weight itself after more than two weeks." },
  cardio: { title: "Cardio is a good supplement", text: "Walking, cycling or rowing a few times a week complements strength training well – for both heart and mood." },
  recovery: { title: "Muscles are built while you rest", text: "Sleep and food are part of training. Sleep well, and spread protein over the day's meals." },
  "soreness-vs-pain": { title: "Soreness is normal – pain is not", text: "A little soreness the day after is completely normal, especially at the start. Sharp or persistent pain is a signal to stop and seek a professional assessment." },
  water: { title: "Drink water", text: "Bring a water bottle and take a sip between sets." },
  "eat-before": { title: "Eat a little beforehand", text: "A light meal 1–3 hours before training gives you energy. Avoid training completely hungry if you easily get dizzy." },
  protein: { title: "Protein from several sources", text: "Dairy products, eggs, fish, meat, beans and lentils all provide protein. Spread it over the day's meals." },
  sleep: { title: "Get enough sleep", text: "Most adults do best with 7–9 hours of sleep. It helps recovery, energy and motivation." },
  sick: { title: "Take a break when you're ill", text: "If you have a fever or feel ill, stay at home. Come back when you're well – your progression will wait for you." },
  wipe: { title: "Wipe down the machine", text: "Wipe the seat and handles after use. Your fellow gym-goers will appreciate it." },
  "rack-weights": { title: "Put the weights back", text: "Return dumbbells and plates after use so the next person can find them – and nobody trips over them." },
  "share-machine": { title: "Share the machine", text: "If the machine is taken, ask if you can take turns between sets, or tap \"Machine is taken\" to find an alternative." },
  "ask-staff": { title: "Ask the staff", text: "If you're unsure about a machine, ask an instructor. That's what they're there for – and no question is stupid." },
  "quiet-hours": { title: "Avoid the rush hour", text: "If the gym is busy, it can pay off to train outside the busiest times, e.g. early in the morning or late in the evening." },
  shoes: { title: "Stable shoes", text: "Wear closed shoes with a firm sole. Very soft running shoes can make you less stable, e.g. in the leg press." },
  consistency: { title: "Consistency beats everything", text: "The most important thing is to show up. One session keeps the week going, and many ordinary weeks give more than a few hard ones. If you've been away, just pick up where you left off." },
  "fixed-time": { title: "Give training a fixed time", text: "Put training in your calendar as an appointment with yourself. A fixed time makes it easier to stick to the habit." },
  "see-progress": { title: "See how far you've come", text: "Look under Progress now and then. It's motivating to see how your weights and reps have increased." },
  "short-session": { title: "A short session counts too", text: "On a busy day, a short session is better than none. Tap \"Short on time today?\" for 3 exercises × 2 sets. It counts as a full workout." },
  "compare-yourself": { title: "Compare yourself with yourself", text: "Everyone starts somewhere. Measure your progress against yourself a month ago – not against others in the gym." },
};

export const tipsEn: Tip[] = tipsDa.map((tip) => ({ ...tip, ...(EN[tip.id] ?? {}) }));

/** Tips and category names in the given language */
export function tipsFor(locale: "da" | "en"): { tips: Tip[]; categories: Record<TipCategory, string> } {
  return locale === "en" ? { tips: tipsEn, categories: tipCategoriesEn } : { tips: tipsDa, categories: tipCategoriesDa };
}

/** Dagens tip: skifter ved midnat dansk tid og er det samme for alle medlemmer den dag */
export function tipOfTheDay(date: Date, tips: Tip[] = tipsDa, timeZone = "Europe/Copenhagen"): Tip {
  // Kalenderdato i Danmark (YYYY-MM-DD), uanset serverens tidszone
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const day = Math.floor(Date.parse(`${ymd}T00:00:00Z`) / 86_400_000);
  return tips[day % tips.length];
}
