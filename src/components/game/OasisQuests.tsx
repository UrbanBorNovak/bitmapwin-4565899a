/**
 * Biternam quest HUD: talk prompt near a character, the branching call on
 * the wrist-com, a free-question line, and the quest log with BIT claims.
 */
import { useEffect, useState, type MutableRefObject } from "react";
import { Button } from "@/components/ui/button";
import { ScrollText, Volume2, VolumeX, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { TracyCom } from "@/components/game/TracyCom";
import { SealedRelicsPanel } from "@/components/shadow/SealedRelicsPanel";
import { CREW_PIXEL_AVATAR, PICKUP_REACH, QUESTS, heldItems, isComplete, itemSpot, landmarkInReach, indoorRedirectScript, missionScript, missionStepFor, pendingItems, nearestNpc, npcById, questStore, stepKey, useQuestState, type QuestNpc } from "@/lib/biternam-quests";
import { askNpcFn, claimQuestRewardFn, recordQuestStepFn } from "@/lib/biternam-npc.functions";
import { questChime, voice } from "@/lib/synth-voice";
import { tracyCue } from "@/lib/tracy-com";
import { WORLD_CELL } from "@/lib/player-state";
import { LANDMARKS } from "@/lib/world-landmarks";
import { useWalletSession } from "@/lib/wallet-session";
import { useNavigate } from "@tanstack/react-router";
import { saveLastPose } from "@/lib/map-identity";

import { INTERIOR_DOORS as INTERIORS, doorInReach, doorSpot } from "@/lib/biternam-doors";

type Pose = { x: number; z: number; yaw?: number };

const typing = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
};

export function OasisQuests({ pose, hidden }: { pose: MutableRefObject<Pose>; hidden?: boolean }) {
  const { progress, nearId } = useQuestState();
  const [talking, setTalkingRaw] = useState<{ npc: QuestNpc; n: number; mission: ReturnType<typeof missionStepFor>; held: ReturnType<typeof heldItems> } | null>(null);
  const setTalking = (t: { npc: QuestNpc; n: number } | null) => {
    if (!t) return setTalkingRaw(null);
    const p = questStore.get();
    setTalkingRaw({ ...t, mission: missionStepFor(t.npc.id, p), held: heldItems(p) });
  };
  const [reply, setReply] = useState<{ n: number; npc: QuestNpc; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [unverified, setUnverified] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [atLandmark, setAtLandmark] = useState<string | null>(null);
  const [atDoor, setAtDoor] = useState<string | null>(null);
  const navigate = useNavigate();
  // Remember the exact spot so leaving the interior drops you back here.
  const enterInterior = (id: string) => { const { x, z, yaw } = pose.current; saveLastPose({ x, z, yaw: yaw ?? 0 }); navigate({ to: INTERIORS[id]!.to }); };
  const ask = useServerFn(askNpcFn);
  const claim = useServerFn(claimQuestRewardFn);
  const recordStep = useServerFn(recordQuestStepFn);
  const wallet = useWalletSession();
  const address = wallet?.ordinalsAddress || wallet?.paymentAddress || null;

  // Dev-only hook for browser play-tests (never shipped: stripped from production builds).
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __biternamTest?: unknown }).__biternamTest = { doorSpot, doors: INTERIORS, questStore, heldItems, landmarks: LANDMARKS, pose, cell: WORLD_CELL, nearestNpc };
  }, [pose]);

  // Proximity: who you can talk to, and which landmark you're standing at.
  useEffect(() => {
    const id = setInterval(() => {
      const { x, z } = pose.current;
      questStore.setNear(nearestNpc(x, z)?.id ?? null);
      const lm = landmarkInReach(x, z);
      if (lm) questStore.record("visit", lm);
      setAtLandmark(lm);
      setAtDoor(doorInReach(x, z) ?? (lm && INTERIORS[lm] ? lm : null));
      for (const it of pendingItems(questStore.get())) {
        const sp = itemSpot(it);
        if (sp && Math.hypot(sp.x - x, sp.z - z) <= PICKUP_REACH * WORLD_CELL) questStore.record("pickup", it.id);
      }
    }, 250);
    return () => clearInterval(id);
  }, [pose]);

  useEffect(() => questStore.onAdvance((quest, done, step) => {
    // The server keeps its own ordered copy of progress; rewards are paid only from that copy.
    const index = (questStore.get().step[quest.id] ?? 1) - 1;
    const data = { quest: quest.id, index, key: stepKey(step) };
    // Retry the 2s pacing rule and a predecessor still in flight; "already"/"invalid" are final.
    const send = (left: number) => recordStep({ data })
      .then((r) => { if (!r.ok && (r.status === "too_fast" || r.status === "out_of_order" || r.status === "error") && left > 0) setTimeout(() => send(left - 1), 2500); })
      .catch(() => { if (left > 0) setTimeout(() => send(left - 1), 2500); });
    void send(3);
    questChime(done);
    if (step.cindy) tracyCue({ kind: "mission", id: `${quest.id}:${step.target}:${step.kind}`, title: quest.title, line: step.cindy });
    setNote(done ? `QUEST COMPLETE · ${quest.title} · +${quest.bit} BIT READY` : `QUEST UPDATED · ${quest.title}`);
    setTimeout(() => setNote(null), 4500);
  }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === "q" && !talking && nearId) { const npc = npcById(nearId); if (npc) setTalking({ npc, n: Date.now() }); }
      if (k === "b") setLogOpen((o) => !o);
      if (k === "escape") setLogOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nearId, talking]);

  // Walking away hangs up.
  useEffect(() => { if (talking && nearId !== talking.npc.id) { setTalking(null); setReply(null); } }, [nearId, talking]);

  // Hang up when the call ends, so finishing a step never restarts the conversation with idle chat.
  const endCall = () => { if (talking) { if (!talking.mission?.step.indoors) questStore.record("talk", talking.npc.id); setTalking(null); setReply(null); } };
  // A hero waiting on a mission step speaks their own lines; give steps offer your wrist inventory.
  // Frozen when the call opens: the step advancing mid-call must not swap the script under you.
  const mission = talking?.mission ?? null;
  const onMissionNode = (id: string) => {
    if (talking && mission?.step.kind === "give" && id === "ok") questStore.record("give", `${talking.npc.id}>${mission.step.item}`);
  };

  const sendQuestion = async () => {
    if (!talking || !q.trim() || busy) return;
    setBusy(true);
    const r = await ask({ data: { npc: talking.npc.id, question: q } }).catch(() => ({ ok: false as const, text: "", error: "SIGNAL LOST" }));
    setBusy(false);
    setQ("");
    setReply({ n: Date.now(), npc: talking.npc, text: r.ok ? r.text : `[${r.error}]` });
  };

  const claimQuest = async (id: string) => {
    if (!address) return setNote("CONNECT A VERIFIED WALLET TO CLAIM BIT");
    const r: { ok: boolean; already: boolean; error: string | null; unverified?: boolean } = await claim({ data: { address, quest: id } }).catch(() => ({ ok: false, already: false, error: "PAYOUT FAILED — TRY AGAIN" }));
    if (r.ok) { setUnverified(null); questStore.markClaimed(id); setNote(r.already ? "ALREADY CLAIMED ON THIS ACCOUNT" : "BIT PAID"); }
    else if (r.unverified) { setUnverified(id); setLogOpen(true); return; }
    else setNote(r.error ?? "PAYOUT FAILED");
    setTimeout(() => setNote(null), 4000);
  };
  const replay = (id: string) => {
    questStore.replay(id);
    setUnverified(null);
    setNote("CHAPTER RESTARTED · PLAY IT THROUGH WHILE SIGNED IN");
    setTimeout(() => setNote(null), 4500);
  };

  if (hidden) return null;
  const nearNpc = nearId ? npcById(nearId) : null;
  const held = heldItems(progress);

  return (
    <>
      {nearNpc && !talking ? (
        <button type="button" onClick={() => setTalking({ npc: nearNpc, n: Date.now() })} className="glass-panel pointer-events-auto absolute bottom-40 left-1/2 z-[86] -translate-x-1/2 rounded-full border border-primary/50 px-4 py-2 font-mono text-[12px] tracking-widest text-primary">
          [Q] TALK · {nearNpc.name}
        </button>
      ) : null}

      {atDoor && !talking ? (
        <button type="button" data-testid="enter-interior" onClick={() => enterInterior(atDoor)} className="glass-panel pointer-events-auto absolute bottom-52 left-1/2 z-[86] -translate-x-1/2 rounded-full border border-signal/60 px-4 py-2 font-mono text-[12px] tracking-widest text-signal">
          ⌂ {INTERIORS[atDoor]!.label}
        </button>
      ) : null}

      {talking ? (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-[87] w-[min(440px,94vw)] -translate-x-1/2 space-y-2">
          {reply ? (
            <TracyCom key={reply.n} script={{ id: "reply", title: "OPEN CHANNEL", start: "a", nodes: [{ id: "a", speaker: reply.npc.name, mood: "idle", text: reply.text, next: null }] }} voice={reply.npc.voice} avatar={CREW_PIXEL_AVATAR[reply.npc.id]} onEnd={() => setReply(null)} />
          ) : (
            <TracyCom key={talking.n} script={mission?.step.indoors ? indoorRedirectScript(talking.npc) : mission ? missionScript(talking.npc, mission.step, talking.held) : talking.npc.script} voice={talking.npc.voice} avatar={CREW_PIXEL_AVATAR[talking.npc.id]} onEnd={endCall} onNode={onMissionNode} />
          )}
          <form className="glass-panel flex gap-2 rounded-[14px] border border-border p-2 font-mono text-[12px]" onSubmit={(e) => { e.preventDefault(); void sendQuestion(); }}>
            <span className="min-w-0 flex-1 px-2 py-1 text-muted-foreground">FREE QUESTIONS ARE OFF</span>
            <button type="button" onClick={() => { setTalking(null); setReply(null); }} className="rounded border border-border px-2 text-muted-foreground">BYE</button>
          </form>
        </div>
      ) : null}

      {note ? <div className="glass-panel pointer-events-none absolute left-1/2 top-24 z-[88] -translate-x-1/2 rounded-full border border-primary/50 px-4 py-1.5 font-mono text-[11px] tracking-widest text-primary">{note}</div> : null}

      <div className="mmo-quest-launch pointer-events-auto absolute right-3 top-16 z-[84] font-mono">
        <div className="mmo-window flex items-center gap-1 p-1">
          <Button variant="ghost" size="sm" aria-expanded={logOpen} onClick={() => setLogOpen((o) => !o)} className="h-7 gap-2 text-[10px] text-signal"><ScrollText className="size-3.5" /> Journal <span className="text-muted-foreground">B</span></Button>
          <Button variant="ghost" size="icon" title={muted ? "Unmute voices" : "Mute voices"} aria-label={muted ? "Unmute voices" : "Mute voices"} onClick={() => { voice.setMuted(!muted); setMuted(!muted); }} className="size-7 text-muted-foreground">{muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}</Button>
        </div>
        {logOpen ? (
          <div role="region" aria-label="Quest journal" data-testid="quest-log" className="mmo-journal mmo-window mt-2 max-h-[min(60vh,560px)] w-[min(300px,80vw)] space-y-3 overflow-y-auto overscroll-contain p-3">
            <div className="flex items-center justify-between"><span className="text-signal">QUEST JOURNAL</span><Button variant="ghost" size="icon" className="size-6" aria-label="Close quest journal" onClick={() => setLogOpen(false)}><X className="size-3.5" /></Button></div>
            <div>
              <div className="text-[11px] tracking-widest text-signal">WRIST INVENTORY</div>
              {held.length ? (
                <ul className="mt-1 space-y-1">
                  {held.map((it) => <li key={it.id} className="text-[11px]" title={it.blurb}><span className="mr-1 text-primary">{it.icon}</span>{it.name}</li>)}
                </ul>
              ) : <p className="text-[11px] text-muted-foreground">Empty. Items glow orange in the world.</p>}
            </div>
            <SealedRelicsPanel compact />
            {QUESTS.map((quest) => {
              const at = progress.step[quest.id] ?? 0;
              const done = isComplete(quest, progress);
              const claimed = progress.claimed.includes(quest.id);
              return (
                <div key={quest.id}>
                  <div className="text-[11px] tracking-widest text-primary">{quest.title}</div>
                  <p className="text-[11px] text-muted-foreground">{quest.blurb}</p>
                  <ol className="mt-1 space-y-0.5 text-[11px]">
                    {quest.steps.map((s, i) => (
                      <li key={i} className={i < at ? "text-muted-foreground line-through" : i === at ? "text-signal" : "text-muted-foreground/60"}>{i < at ? "✓" : i === at ? "▸" : "·"} {s.label}</li>
                    ))}
                  </ol>
                  {done ? (
                    <button type="button" disabled={claimed} onClick={() => void claimQuest(quest.id)} className="mt-1 rounded border border-primary/50 px-2 py-0.5 text-[11px] text-primary disabled:opacity-50">
                      {claimed ? `BADGE · ${quest.badge}` : `CLAIM ${quest.bit} BIT`}
                    </button>
                  ) : null}
                  {unverified === quest.id ? (
                    <div role="alert" className="mt-2 rounded-[10px] border border-signal/50 bg-signal/10 p-2 text-[11px] leading-relaxed">
                      <div className="tracking-widest text-signal">CHAPTER NOT VERIFIED</div>
                      <p className="mt-1 text-foreground/85">This device shows the chapter finished, but your account didn't see every step. That happens if you played it signed out or before step checks existed.</p>
                      <p className="mt-1 text-foreground/85">Sign in, then replay it. Steps your account already saw are kept, and BIT you already earned is never lost.</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => replay(quest.id)} className="rounded border border-primary/60 px-2 py-0.5 text-primary">REPLAY CHAPTER</button>
                        <button type="button" onClick={() => setUnverified(null)} className="rounded border border-border px-2 py-0.5 text-muted-foreground">LATER</button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}
