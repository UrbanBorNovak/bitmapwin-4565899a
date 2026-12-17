/** Eternam-style verb rules for the Bit-Café. Pure: (verb, hotspot, state) → outcome. */
import type { Verb } from "@/lib/museum-verbs";

export type CafeHotspot = "dev9" | "droid" | "jukebox" | "hatch" | "coin" | "door" | "urban";
export const CAFE_HOTSPOT_NAMES: Record<CafeHotspot, string> = {
  dev9: "ELEVATED DABBER", droid: "BARISTA DROID", jukebox: "MEMPOOL JUKEBOX", hatch: "VIP HATCH", coin: "SAT TOKEN", door: "SALOON DOORS", urban: "URBAN · RESIDENT BARTENDER",
};
export type CafeState = { held: string[]; distracted: boolean; item: string | null };
export type CafeEffect = "talk" | "urban-talk" | "exit" | "pickup-coin" | "distract" | "trapdoor" | null;
export type CafeOutcome = { text: string; effect: CafeEffect };

const o = (text: string, effect: CafeEffect = null): CafeOutcome => ({ text, effect });

export function resolveCafeVerb(verb: Verb, h: CafeHotspot, s: CafeState): CafeOutcome {
  if (verb === "use" && s.item === "coin") {
    if (h === "jukebox") return s.distracted ? o("The jukebox is already playing.") : o("Clunk. The jukebox spins up a 1992 chiptune. The droid starts dancing, eyes off the booth.", "distract");
    if (h === "droid") return o("The droid refuses tips. It wants music, not money.");
    return o("The token doesn't fit there.");
  }
  switch (h) {
    case "urban":
      if (verb === "talk") return o("Urban: 'Welcome. Let's talk cinnamon tequila.'", "urban-talk");
      if (verb === "look") return o("Urban, the resident bartender behind Made Urban by Aroma. Talk to him to discover his off-menu cinnamon tequila.");
      return o("Urban: 'Pull up a stool and talk to me. The recipe stays behind the bar.'");
    case "dev9":
      if (verb === "talk") return s.distracted ? o("", "talk") : o("The droid steps in front of the booth: 'MEMBERS ONLY. UNCONFIRMED GUESTS WAIT.'");
      if (verb === "look") return o("Elevated Dabber holds dev9's old booth now, wrapped in summit smoke. dev9 calls in through the table CRT from his cave.");
      if (verb === "pickup") return o("Dabber exhales a slow cloud. 'Gravity is FUD, friend.'");
      return o("Try talking. Carefully.");
    case "droid":
      if (verb === "look") return s.distracted ? o("The droid is dancing. Badly. Gloriously.") : o("A barista droid polishing the same mug for 14 blocks. It watches the booth.");
      if (verb === "talk") return s.distracted ? o("'BEEP BOP. DO NOT INTERRUPT THE GROOVE.'") : o("'ORDER OR LEAVE. DEV9 IS NOT TAKING MEETINGS.'");
      return o("The droid buzzes a warning.");
    case "jukebox":
      if (verb === "look") return o("A mempool jukebox. Takes sat tokens. Every song is a pending transaction.");
      if (verb === "use") return o("It needs a token.");
      return o("It hums, waiting for a token.");
    case "hatch":
      if (verb === "open" || verb === "use") return o("RE-ORG! The floor flips and the mempool chute spits you back out the front door.", "trapdoor");
      if (verb === "look") return o("A hatch marked VIP · UNCONFIRMED. The floor around it looks suspiciously springy.");
      return o("It creaks ominously.");
    case "coin":
      if (verb === "pickup") return s.held.includes("coin") ? o("You already have it.") : o("You pocket a sat token from the counter.", "pickup-coin");
      if (verb === "look") return o("A sat token left on the counter. Finders, keepers.");
      return o("Pick it up first.");
    case "door":
      if (verb === "open" || verb === "use") return o("", "exit");
      if (verb === "look") return o("Swinging saloon doors. The Oasis glows beyond.");
      return o("The doors swing lazily.");
  }
}
