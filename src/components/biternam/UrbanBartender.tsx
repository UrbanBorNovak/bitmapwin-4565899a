import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import urbanPortrait from "@/assets/urban-voxel-bartender.webp.asset.json";
import { playSfx } from "@/lib/retro-sfx";

const TOPICS = [
  { id: "story", question: "Tell me about yourself.", answer: "I'm Urban. Hospitality has been part of my life since childhood, and I work at Aroma and Meat Point. Made Urban by Aroma is my own cinnamon tequila. This voxel portrait brings a little of me into Biternam." },
  { id: "tequila", question: "What is your cinnamon tequila like?", answer: "Sweet, cinnamon-forward and refreshing — that's how I describe my tequila liqueur. Sweet doesn't mean low-alcohol. Ask the staff for its confirmed strength, current price and availability." },
  { id: "recipe", question: "Will you share the recipe?", answer: "The house recipe stays behind the bar. I can tell you the taste and the story, but the ingredients and method are my secret." },
  { id: "visit", question: "How do I discover it at Aroma?", answer: "It's already served off-menu at Aroma. Ask: 'May I order the Made Urban cinnamon tequila?' Cafe Club reveals its menu entry at five stamps, earned through real venue visits and the bar's daily code. Talking here doesn't add stamps or include a free drink." },
  { id: "pairing", question: "What about after a steak?", answer: "A small after-dinner pour following ribeye or Fiorentina is a serving suggestion. Ask your Meat Point server about it — this isn't a confirmed Meat Point menu item." },
] as const;

export function UrbanBartender({ open, onOpenChange, returnFocus }: { open: boolean; onOpenChange: (open: boolean) => void; returnFocus: () => void }) {
  const [topic, setTopic] = useState<(typeof TOPICS)[number] | null>(null);
  const [size, setSize] = useState<{ width: number; maxHeight: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const fit = () => {
      const zoom = Number((document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom) || 1;
      setSize({ width: Math.min(768, window.innerWidth / zoom - 24), maxHeight: (window.visualViewport?.height ?? window.innerHeight) / zoom - 32 });
    };
    fit();
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); window.visualViewport?.removeEventListener("resize", fit); };
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={(e) => { e.preventDefault(); returnFocus(); }} style={size ?? undefined} className="@container w-[calc(100%-1.5rem)] max-w-3xl max-h-[85dvh] overflow-y-auto rounded-lg border-primary/40 p-4 @min-[600px]:p-6">
        <div className="pr-8">
          <div className="mb-2 font-mono text-[10px] tracking-[0.2em] text-primary">MADE URBAN BY AROMA · BITERNAM CAFÉ</div>
          <DialogTitle className="font-display text-2xl">At the bar with Urban</DialogTitle>
          <DialogDescription className="mt-2">Meet the person behind the cinnamon tequila. Choose a question below.</DialogDescription>
        </div>
        <div className="grid min-w-0 gap-4 @min-[540px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <figure className="min-w-0">
            <img src={urbanPortrait.url} alt="Urban smiling in his AI-styled voxel bartender portrait" width={768} height={768} className="mx-auto aspect-square w-full max-w-48 rounded border border-primary/30 object-cover @min-[540px]:max-w-none" />
            <figcaption className="mt-2 text-center font-mono text-[9px] tracking-widest text-muted-foreground">AI-STYLED PORTRAIT · REAL HOSPITALITY</figcaption>
          </figure>
          <div className="flex min-w-0 flex-col gap-3">
            <div role="status" aria-live="polite" aria-atomic="true" className="rounded border border-signal/30 bg-signal/5 p-3">
              <div className="mb-2 font-mono text-[11px] text-signal">URBAN SAYS</div>
              <p className="text-sm leading-relaxed text-foreground">{topic?.answer ?? "Welcome to my corner of Biternam. Curious about the cinnamon tequila? Pull up a stool — the recipe stays secret, but the story doesn't."}</p>
            </div>
            <div aria-label="Questions for Urban" className="grid gap-2">
              {TOPICS.map((t) => <button key={t.id} aria-pressed={topic?.id === t.id} onClick={() => { setTopic(t); playSfx("talk"); }} className={`min-h-11 rounded border px-3 py-2 text-left text-sm leading-normal focus-visible:outline-2 focus-visible:outline-signal ${topic?.id === t.id ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-signal"}`}>{t.question}</button>)}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <span className="max-w-sm text-xs leading-normal text-muted-foreground">Adults of legal drinking age only. Menu access is not a free-drink voucher.</span>
          <Link to="/cafe-club" onClick={() => onOpenChange(false)} className="inline-flex min-h-11 items-center rounded border border-primary bg-primary/10 px-4 py-2 font-mono text-xs text-primary hover:bg-primary/20">OPEN CAFE CLUB →</Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}