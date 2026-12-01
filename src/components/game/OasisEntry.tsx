import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CLASSES, readClass, saveClass, type ClassId } from "@/lib/oasis-classes";
import { CharacterPortrait } from "@/components/game/CharacterPortrait";
import { BITMAP_PIXELS_INSCRIPTION, getBitmapPixelsCollection } from "@/lib/bitmap-pixels.functions";
import { OFFICIAL_RIGS, avatarModelInscription, avatarSkinInscription, setAvatarModelInscription, setAvatarSkinInscription } from "@/lib/map-identity";
import { blankCharacter, readCharacter, saveCharacter } from "@/lib/character";
import { playSfx } from "@/lib/retro-sfx";

/** A single compact setup; completed profiles bypass this screen entirely. */
export function OasisEntry({ onEnter }: { onEnter: () => void }) {
  const [pick, setPick] = useState<ClassId>("miner");
  const [name, setName] = useState("");
  const [skin, setSkin] = useState<string | null>(null);
  const [rigIndex, setRigIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const character = readCharacter();
    setPick(readClass() ?? "miner");
    setName(character?.name ?? "");
    setSkin(character?.avatarSkin ?? avatarSkinInscription());
    const worn = character?.avatarModel ?? avatarModelInscription();
    setRigIndex(Math.max(0, OFFICIAL_RIGS.findIndex((rig) => rig.id === worn)));
  }, []);
  const readSkins = useServerFn(getBitmapPixelsCollection);
  const collection = useQuery({
    queryKey: ["bitmap-pixels-collection", BITMAP_PIXELS_INSCRIPTION],
    queryFn: () => readSkins(), staleTime: Infinity, retry: 1,
  });
  const skins = collection.data?.pixels ?? [];
  const chosen = CLASSES.find((c) => c.id === pick);
  const rig = OFFICIAL_RIGS[rigIndex];
  const skinIndex = Math.max(0, skin ? skins.findIndex((s) => s.inscriptionId === skin) + 1 : 0);
  const stepSkin = (dir: number) => {
    const next = (skinIndex + dir + skins.length + 1) % (skins.length + 1);
    setSkin(next === 0 ? null : skins[next - 1]?.inscriptionId ?? null);
  };
  const enter = () => {
    if (saving || !rig) return;
    setSaving(true);
    const model = rigIndex === 0 ? null : rig.id;
    const existing = readCharacter() ?? blankCharacter();
    saveCharacter({ ...existing, name: name.trim() || "Explorer", calling: pick, avatarSkin: skin, avatarModel: model });
    saveClass(pick);
    setAvatarSkinInscription(skin);
    setAvatarModelInscription(model);
    playSfx("door");
    onEnter();
  };
  return (
    <section className="@container border border-border bg-background px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl text-foreground">YOUR OASIS CHARACTER</h2>
          <span className="label text-signal">NEW EXPLORER</span>
        </header>
        <div className="grid min-w-0 gap-6 @min-[36rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="relative h-64 overflow-hidden border-b border-border sm:h-80" aria-label="Character preview">
              <div className="retro-stage" aria-hidden="true"><div className="floor" /><div className="plinth" /></div>
              <div className="absolute inset-0"><CharacterPortrait model={rig?.id ?? null} skin={skin} className="h-full w-full" /></div>
            </div>
            <div className="mt-3 space-y-2">
              <Stepper label="Model" value={rig?.label ?? "EXPLORER"} onStep={(dir) => setRigIndex((i) => (i + dir + OFFICIAL_RIGS.length) % OFFICIAL_RIGS.length)} />
              <Stepper label="Skin" value={skin ? skins.find((s) => s.inscriptionId === skin)?.name ?? "CUSTOM" : "STOCK EXPLORER"} onStep={stepSkin} />
            </div>
          </div>
          <form className="flex min-w-0 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); enter(); }}>
            <div className="space-y-2">
              <label htmlFor="oasis-name" className="label text-signal">NAME</label>
              <Input id="oasis-name" value={name} maxLength={24} placeholder="Explorer" autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
            </div>
            <fieldset className="min-w-0 space-y-2">
              <legend className="label mb-2 text-signal">CALLING</legend>
              <div role="radiogroup" aria-label="Calling" className="grid gap-1.5">
                {CLASSES.map((c) => (
                  <Button key={c.id} type="button" variant="terminalGhost" role="radio" aria-checked={pick === c.id} onClick={() => setPick(c.id)} className={`h-auto min-h-10 justify-between gap-2 rounded-none border px-3 py-2 text-left ${pick === c.id ? "border-bitcoin bg-bitcoin/10 text-bitcoin" : "border-border text-muted-foreground"}`}>
                    <span className="font-mono text-xs">{c.name}</span><span className="text-[10px] font-normal">{c.role}</span>
                  </Button>
                ))}
              </div>
            </fieldset>
            {chosen ? <details className="text-xs text-muted-foreground"><summary className="cursor-pointer text-signal">{chosen.name} · SKILLS</summary><ul className="mt-2 space-y-1">{chosen.skills.map((skill) => <li key={skill.name}>{skill.name} · {skill.cooldown}s · {skill.note}</li>)}</ul></details> : null}
            <Button type="submit" disabled={saving} className="mt-auto min-h-12 w-full gap-2">{saving ? "ENTERING…" : "ENTER THE OASIS"}<ArrowRight className="size-4" /></Button>
          </form>
        </div>
      </div>
    </section>
  );
}

function Stepper({ label, value, onStep }: { label: string; value: string; onStep: (d: number) => void }) {
  return <div className="flex min-w-0 items-center gap-2">
    <span className="w-12 shrink-0 font-mono text-[10px] text-signal">{label.toUpperCase()}</span>
    <Button variant="terminalGhost" size="icon" type="button" aria-label={`Previous ${label}`} onClick={() => onStep(-1)} className="size-9 shrink-0"><ChevronLeft className="size-4" /></Button>
    <span className="min-w-0 flex-1 truncate text-center font-mono text-[10px] text-foreground">{value}</span>
    <Button variant="terminalGhost" size="icon" type="button" aria-label={`Next ${label}`} onClick={() => onStep(1)} className="size-9 shrink-0"><ChevronRight className="size-4" /></Button>
  </div>;
}
