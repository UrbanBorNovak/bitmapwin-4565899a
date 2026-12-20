/** Cafe Club on the phone. Mirrors the website's public card rules; stamps themselves live in the guest's account. */
export const SITE = "https://bitmapwin.app";
export const CARD_SIZE = 8;

/** What each marked punch opens, as the website's card states it. */
export const MILESTONES = [
  { at: 3, name: "The Vault", detail: "The first sealed pour" },
  { at: 5, name: "Made Urban", detail: "Urban's cinnamon tequila entry" },
  { at: 8, name: "Black Book", detail: "A full card" },
] as const;

export const isMilestone = (n: number) => MILESTONES.some((m) => m.at === n);

/** The house list is open to everyone; sealed pours are not carried in the app. */
export const HOUSE_LIST = [
  { id: "old-fashioned", name: "Old Fashioned", serve: "Stirred, rocks glass, one large clear cube", spec: ["60 ml bourbon or rye", "1 sugar cube or 7.5 ml rich syrup", "2 dashes Angostura bitters"], garnish: "Orange twist, expressed" },
  { id: "daiquiri", name: "Daiquiri", serve: "Shaken, coupe, served up", spec: ["60 ml light rum", "25 ml fresh lime", "15 ml simple syrup"], garnish: "Lime wheel" },
  { id: "negroni", name: "Negroni", serve: "Stirred, rocks glass, one large cube", spec: ["30 ml gin", "30 ml Campari", "30 ml sweet vermouth"], garnish: "Orange peel" },
] as const;

/** Urban's own words, as approved for the website's conversation. The recipe is never included. */
export const URBAN_WELCOME = "Welcome to my corner of Biternam. Curious about the cinnamon tequila? Pull up a stool — the recipe stays secret, but the story doesn't.";
export const URBAN_TOPICS = [
  { id: "story", question: "Tell me about yourself.", answer: "I'm Urban. Hospitality has been part of my life since childhood, and I work at Aroma and Meat Point. Made Urban by Aroma is my own cinnamon tequila." },
  { id: "tequila", question: "What is your cinnamon tequila like?", answer: "Sweet, cinnamon-forward and refreshing — that's how I describe my tequila liqueur. Sweet doesn't mean low-alcohol. Ask the staff for its confirmed strength, current price and availability." },
  { id: "recipe", question: "Will you share the recipe?", answer: "The house recipe stays behind the bar. I can tell you the taste and the story, but the ingredients and method are my secret." },
  { id: "visit", question: "How do I discover it at Aroma?", answer: "It's already served off-menu at Aroma. Ask: 'May I order the Made Urban cinnamon tequila?' Cafe Club reveals its menu entry at five stamps, earned through real venue visits and the bar's daily code. Talking here doesn't add stamps or include a free drink." },
  { id: "pairing", question: "What about after a steak?", answer: "A small after-dinner pour following ribeye or Fiorentina is a serving suggestion. Ask your Meat Point server about it — this isn't a confirmed Meat Point menu item." },
] as const;

export const PLACES = [
  { id: "cafe", name: "Biternam Café", detail: "Urban's bar, drawn sharp and zoomable", path: "/biternam/cafe" },
  { id: "oasis", name: "The Oasis", detail: "The shared world of every BITMAP", path: "/oasis" },
  { id: "passport", name: "Passport", detail: "Your identity across the worlds", path: "/passport" },
  { id: "club", name: "Cafe Club on the web", detail: "Your card, the Vault and the Black Book", path: "/cafe-club" },
] as const;
