/** "The 6 Rules" calm-response reference: wording from the owner's poster, with a Slovenian reading. */
export type RulesLang = "sl" | "en";

export type Rule = { title: string; why: string; say: string; short: string };

export type RulesCopy = {
  title: string;
  sub: string;
  sayLabel: string;
  copy: string;
  copied: string;
  copyFailed: string;
  cheatTitle: string;
  quickTitle: string;
  quickSub: string;
  phrasesTitle: string;
  phrasesSub: string;
  closing: string;
  rules: Rule[];
  quick: string[];
  phrases: string[];
};

export const SIX_RULES: Record<RulesLang, RulesCopy> = {
  sl: {
    title: "6 pravil",
    sub: "Ostanite mirni · Postavite meje · Govorite natančno",
    sayLabel: "Recite",
    copy: "Kopiraj",
    copied: "Kopirano",
    copyFailed: "Kopiranje ni uspelo. Besedilo označite ročno.",
    cheatTitle: "Na kratko",
    quickTitle: "Hitri opomnik",
    quickSub: "V trenutku pogovora",
    phrasesTitle: "Ključni stavki",
    phrasesSub: "Uporabite jih z gotovostjo",
    closing: "Obrambe ne dolgujete. Dolgujete jasnost.",
    rules: [
      {
        title: "Pod pritiskom se nikoli ne pojasnjujte.",
        why: "Obrambe ne dolgujete samo zato, ker jo nekdo zahteva.",
        say: "Ne nameravam se upravičevati.",
        short: "Brez pretiranega pojasnjevanja.",
      },
      {
        title: "Nikoli se ne prepirajte o svojih motivih.",
        why: "Opozorite na okvir, ne na osebo.",
        say: "Način, kako ste to zastavili, me postavlja v obrambni položaj.",
        short: "Opozorite na okvir.",
      },
      {
        title: "Nikoli ne branite svojega značaja.",
        why: "Vaš značaj ni predmet razprave.",
        say: "To je vaša oznaka, ne moja.",
        short: "Ne branite svojega značaja.",
      },
      {
        title: "Nikoli se ne opravičujte samo zato, da bi umirili položaj.",
        why: "Opravičite se le, če ste res storili kaj narobe.",
        say: "Nimam se za kaj opravičiti.",
        short: "Ne opravičujte se zaradi miru.",
      },
      {
        title: "Nikoli ne odgovarjajte z enakimi čustvi, da bi dokazali svoje.",
        why: "Ohranite zbranost, ne glede na ton sogovornika.",
        say: "Ostajam pri mirnem tonu.",
        short: "Čustva naj ostanejo stabilna.",
      },
      {
        title: "Nikoli ne sprejmite tujih besed brez natančnosti.",
        why: "Besede nosijo okvire. Uporabite svoje.",
        say: "Bodimo natančni, kaj mislite s tem.",
        short: "Besede naj bodo vaše.",
      },
    ],
    quick: [
      "Ustavite se. Vdihnite.",
      "Preverite okvir.",
      "Ostanite pri dejstvih, ne pri oznakah.",
      "Mirno in natančno.",
      "Vrnite pogovor k resnični zadevi.",
      "Govorite s svojimi besedami.",
    ],
    phrases: [
      "Ne nameravam upravičevati svojega značaja.",
      "Način, kako ste to zastavili, me postavlja v obrambni položaj.",
      "Ostanimo pri zadevi, o kateri govorimo.",
      "To je vaše mnenje, ne moje.",
      "Bodimo natančni, kaj mislite s tem.",
    ],
  },
  en: {
    title: "The 6 Rules",
    sub: "Stay calm · Set boundaries · Speak with precision",
    sayLabel: "Say",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Copying failed. Select the text by hand.",
    cheatTitle: "The cheatsheet",
    quickTitle: "Quick reference",
    quickSub: "In the moment",
    phrasesTitle: "Key phrases",
    phrasesSub: "Use them with confidence",
    closing: "You don't owe a defence. You owe clarity.",
    rules: [
      {
        title: "Never explain yourself under pressure.",
        why: "You don't owe a defence simply because someone demands one.",
        say: "I'm not going to justify myself.",
        short: "No over-explaining.",
      },
      {
        title: "Never argue about your motives.",
        why: "Call out the framing, not the person.",
        say: "The way you framed that puts me on the defensive.",
        short: "Call out the framing.",
      },
      {
        title: "Never defend your character.",
        why: "Your character isn't up for debate.",
        say: "That's your characterization, not mine.",
        short: "Don't defend your character.",
      },
      {
        title: "Never apologize just to de-escalate.",
        why: "Apologize only if you've truly done something wrong.",
        say: "I have nothing to apologize for.",
        short: "Don't apologize to appease.",
      },
      {
        title: "Never match emotion to prove a point.",
        why: "Keep your composure, no matter their tone.",
        say: "I'll stay calm.",
        short: "Keep your emotions steady.",
      },
      {
        title: "Never accept someone else's language without precision.",
        why: "Words carry frames. Use your own.",
        say: "Let's be precise about what you mean.",
        short: "Own the language.",
      },
    ],
    quick: [
      "Pause. Breathe.",
      "Check the frame.",
      "Stay in facts, not labels.",
      "Keep it calm and precise.",
      "Redirect to the real issue.",
      "Speak in your own words.",
    ],
    phrases: [
      "I'm not going to put myself in a position where I have to justify my character.",
      "The way you've framed that puts me on the defensive.",
      "Let's keep this about the matter at hand.",
      "That's your opinion, not mine.",
      "Let's be precise about what you mean.",
    ],
  },
};
