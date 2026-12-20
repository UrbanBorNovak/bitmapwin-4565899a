import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import { palette } from "./theme";

type Tab = { name: string; title: string; sf: { default: SFSymbol; selected: SFSymbol }; md: AndroidSymbol; web: AndroidSymbol };

/** The app's places, shared by the phone and Quick view tab layouts. */
export const tabs: Tab[] = [
  { name: "index", title: "Card", sf: { default: "ticket", selected: "ticket.fill" }, md: "confirmation_number", web: "confirmation_number" },
  { name: "urban", title: "Urban", sf: { default: "person", selected: "person.fill" }, md: "person", web: "person" },
  { name: "worlds", title: "Worlds", sf: { default: "globe", selected: "globe" }, md: "public", web: "public" },
];

export const accent = palette.dark.primary;
export const accentTint = "#4a3210";
