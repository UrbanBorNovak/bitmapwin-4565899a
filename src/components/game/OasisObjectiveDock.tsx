import { useState } from "react";
import { ChevronDown, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HuntPanel } from "@/components/codex/HuntPanel";
import { ExploreTracker } from "./OasisDiscovery";
import { HudSlot } from "./HudSlot";

/** One scrollable rail; existing trackers retain their own claim handlers. */
export function OasisObjectiveDock() {
  const [open, setOpen] = useState(true);
  return (
    <aside className="mmo-objectives mmo-window" aria-label="Objectives">
      <Button variant="ghost" className="mmo-section-heading w-full justify-between" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="flex items-center gap-2"><ScrollText className="size-3.5" /> Objectives</span>
        <ChevronDown className={`size-3.5 ${open ? "" : "-rotate-90"}`} />
      </Button>
      <div className="mmo-objective-content" hidden={!open}>
        <HudSlot name="objectives" className="mmo-objective-slot" />
        {open ? <ExploreTracker inline /> : null}
        {open ? <HuntPanel compact inline /> : null}
      </div>
    </aside>
  );
}