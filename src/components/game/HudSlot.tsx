import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Shared places on the Oasis screen. Passing notices, the pod tracker and the
 * first-steps card render into one of these instead of each picking its own
 * spot, so they line up in order and never land on each other.
 */
export type HudSlotName = "notices" | "objectives" | "hint";

export function HudSlot({ name, className }: { name: HudSlotName; className?: string }) {
  return <div data-hud-slot={name} className={className} />;
}

/** Renders its children inside the named slot; nothing is shown while that slot is off screen. */
export function HudPortal({ slot, children }: { slot: HudSlotName; children: ReactNode }) {
  const [node, setNode] = useState<Element | null>(null);
  useEffect(() => {
    const find = () => setNode(document.querySelector(`[data-hud-slot="${slot}"]`));
    find();
    // Slots come and go with the panels that hold them.
    const timer = window.setInterval(find, 500);
    return () => window.clearInterval(timer);
  }, [slot]);
  return node ? createPortal(children, node) : null;
}
