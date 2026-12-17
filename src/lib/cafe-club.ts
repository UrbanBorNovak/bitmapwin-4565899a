/** Cafe Club: a venue punch card. One stamp per UTC day, proven by the venue's daily code; recipes unlock at fixed stamp counts. */
export const CARD_SIZE = 8;

export type Recipe = {
  id: string; name: string; unlockAt: number; glass: string; ice: string; method: string;
  spec: string[]; garnish: string; note: string;
  pairing?: string; orderPhrase?: string;
};

/** Classics plus the owner's off-menu pour; its private recipe is never included. */
export const RECIPES: Recipe[] = [
  { id: "old-fashioned", name: "Old Fashioned", unlockAt: 0, glass: "Rocks", ice: "One large clear cube", method: "Stirred",
    spec: ["60 ml bourbon or rye", "1 sugar cube or 7.5 ml rich syrup", "2 dashes Angostura bitters"], garnish: "Orange twist, expressed", note: "Stir until the edge softens, about 30 turns." },
  { id: "daiquiri", name: "Daiquiri", unlockAt: 0, glass: "Coupe", ice: "Served up", method: "Shaken",
    spec: ["60 ml light rum", "25 ml fresh lime", "15 ml simple syrup"], garnish: "Lime wheel", note: "Hard short shake, fine strain." },
  { id: "negroni", name: "Negroni", unlockAt: 0, glass: "Rocks", ice: "One large cube", method: "Stirred",
    spec: ["30 ml gin", "30 ml Campari", "30 ml sweet vermouth"], garnish: "Orange peel", note: "Equal parts, build or stir." },
  { id: "martinez", name: "Martinez", unlockAt: 3, glass: "Nick & Nora", ice: "Served up", method: "Stirred",
    spec: ["45 ml Old Tom gin", "45 ml sweet vermouth", "5 ml maraschino", "2 dashes orange bitters"], garnish: "Lemon twist", note: "The Martini's sweeter ancestor." },
  { id: "made-urban", name: "Domača Cimetova Tequila", unlockAt: 5, glass: "Ask your bartender", ice: "House serve", method: "Made Urban by Aroma",
    spec: ["Sweet, cinnamon-forward and refreshing — Urban's description of his tequila liqueur.", "Already served off-menu at Aroma. The house recipe stays behind the bar."], garnish: "Ask your bartender", note: "Created by Urban, who works at Aroma and Meat Point. Sweet does not mean low-alcohol; ask staff for the confirmed strength, availability and current price. Unlocking this entry does not include a free drink.",
    pairing: "Meat Point pairing suggestion: ask your server about a small after-dinner pour following ribeye or Fiorentina. This is a serving idea, not a confirmed Meat Point menu item.",
    orderPhrase: "May I order the Made Urban cinnamon tequila?" },
  { id: "vieux-carre", name: "Vieux Carré", unlockAt: CARD_SIZE, glass: "Rocks", ice: "One large cube", method: "Stirred",
    spec: ["22.5 ml rye", "22.5 ml cognac", "22.5 ml sweet vermouth", "5 ml Bénédictine", "1 dash Peychaud's", "1 dash Angostura"], garnish: "Lemon twist", note: "Black Book pour. Show this card at the bar." },
];

export const isUnlocked = (r: Recipe, stamps: number) => stamps >= r.unlockAt;
export const nextUnlock = (stamps: number) => RECIPES.filter((r) => r.unlockAt > stamps).sort((a, b) => a.unlockAt - b.unlockAt)[0] ?? null;
/** Punches shown on the current card (a full card stays full). */
export const cardPunches = (stamps: number) => Math.min(Math.max(0, Math.floor(stamps)), CARD_SIZE);
export const utcDay = (d: Date) => d.toISOString().slice(0, 10);
