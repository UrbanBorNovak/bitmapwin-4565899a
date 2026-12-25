import { createContext, useContext } from "react";

export type ShiftlogCtx = {
  userId: string;
  displayName: string;
  role: string;
  /** null = all locations */
  locationId: string | null;
  setLocationId: (id: string | null) => void;
};

export const ShiftlogContext = createContext<ShiftlogCtx | null>(null);

export function useShiftlog(): ShiftlogCtx {
  const ctx = useContext(ShiftlogContext);
  if (!ctx) throw new Error("SHIFTLOG OS context is missing");
  return ctx;
}
