/** Fixed Slovenian wording from the SHIFTLOG OS specification. */

export type CategoryGroup = "operations" | "team" | "safety" | "guest" | "positive";

export const GROUPS: { key: CategoryGroup; label: string; tone: string }[] = [
  { key: "operations", label: "Operacije", tone: "orange" },
  { key: "team", label: "Ekipa in komunikacija", tone: "blue" },
  { key: "safety", label: "Higiena in varnost", tone: "crit" },
  { key: "guest", label: "Izkušnja gostov", tone: "warn" },
  { key: "positive", label: "Pozitivni prispevki", tone: "ok" },
];

export function groupOf(key: string | null | undefined) {
  return GROUPS.find((g) => g.key === key) ?? null;
}

export const INCIDENT_STATUSES = [
  { key: "novo", label: "Novo" },
  { key: "v_obravnavi", label: "V obravnavi" },
  { key: "caka_na_ukrep", label: "Čaka na ukrep" },
  { key: "reseno", label: "Rešeno" },
  { key: "arhivirano", label: "Arhivirano" },
] as const;

export const OPEN_INCIDENT_STATUSES = ["novo", "v_obravnavi", "caka_na_ukrep"];

export const IMPACTS = [
  "Brez opaznega vpliva",
  "Upočasnitev dela",
  "Dodatna obremenitev sodelavcev",
  "Vpliv na goste",
  "Vpliv na higieno",
  "Varnostno tveganje",
  "Pozitiven vpliv na ekipo",
];

export const ACTIONS = [
  "Brez ukrepanja",
  "Pogovor s sodelavcem",
  "Ustno opozorilo",
  "Takojšnja odprava težave",
  "Obveščen vodja",
  "Potrebno nadaljnje spremljanje",
  "Pozitivna povratna informacija",
];

export const TASK_STATUSES = [
  { key: "novo", label: "Novo" },
  { key: "v_teku", label: "V teku" },
  { key: "caka", label: "Čaka" },
  { key: "zakljuceno", label: "Zaključeno" },
] as const;

export const PRIORITIES = [
  { key: "high", label: "Visoka" },
  { key: "normal", label: "Običajna" },
  { key: "low", label: "Nizka" },
] as const;

export const SHIFT_KINDS = [
  { key: "work", label: "Delo" },
  { key: "day_off", label: "Prost dan" },
  { key: "mandatory_off", label: "Obvezni prosti dan" },
] as const;

export function labelOf(list: readonly { key: string; label: string }[], key: string | null | undefined): string {
  return list.find((x) => x.key === key)?.label ?? "—";
}
