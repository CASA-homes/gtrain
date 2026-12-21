'use client';
// What the signed-in coach's league plan unlocks, for client components: Premium on/off, and this round's holo players
// (each AFL club's top scorer last round, by full name → AFL club). Set once in the app layout.
import { createContext, useContext } from 'react';

type Ctx = { premium: boolean; holo: Record<string, string> };
const PlanCtx = createContext<Ctx>({ premium: true, holo: {} });

export function PlanProvider({ premium, holo, children }: Ctx & { children: React.ReactNode }) {
  return <PlanCtx.Provider value={{ premium, holo }}>{children}</PlanCtx.Provider>;
}
export const usePremium = () => useContext(PlanCtx).premium;
/** The AFL club of a holo player this round, or null. Takes a full name or "B. Smith" style short name. */
export function useHoloClub(name?: string | null): string | null {
  const { holo } = useContext(PlanCtx);
  if (!name) return null;
  return holo[name] ?? null;
}
