import { createHmac, timingSafeEqual } from "node:crypto";

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Six-character venue code for one UTC day, derived from the server secret. */
export function dailyCode(day: string, secret: string): string {
  const mac = createHmac("sha256", secret).update(`cafe-club:${day}`).digest();
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHA[mac[i]! % ALPHA.length];
  return out;
}

export function codeMatches(input: string, day: string, secret: string): boolean {
  const a = Buffer.from(input.trim().toUpperCase());
  const b = Buffer.from(dailyCode(day, secret));
  return a.length === b.length && timingSafeEqual(a, b);
}
