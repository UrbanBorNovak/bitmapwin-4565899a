import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Copy, Download, ExternalLink, Layers, Loader2, Plus, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRC420_DOCS, BRC420_ID, brc420MintBody, btcDecimalToSats, mintAvailability, parseBrc420Deploy, type Brc420Observation } from "@/lib/brc420";
import { inspectBrc420Fn, inspectBrc420SourceFn, listBrc420Fn, registerBrc420Fn } from "@/lib/brc420.functions";
import { useWalletSession } from "@/lib/wallet-session";
import { InscriptionCollectionMarket } from "./InscriptionCollectionMarket";

type Mode = "discover" | "deploy" | "mint" | "trade";
const inputClass = "w-full min-w-0 border border-input bg-background px-3 py-2.5 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-signal";
const short = (id: string) => `${id.slice(0, 8)}…${id.slice(-6)}`;
function download(text: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function SourcePreview({ id, mime }: { id: string; mime: string }) {
  const [failed, setFailed] = useState(false);
  return <div className="grid aspect-[4/3] w-full place-items-center overflow-hidden border-b border-border bg-secondary/40">
    {mime.startsWith("image/") && !failed
      ? <img src={`https://ordinals.com/content/${id}`} alt="Source inscription artwork" loading="lazy" onError={() => setFailed(true)} className="size-full object-contain p-3" />
      : <div className="text-center"><Layers className="mx-auto size-8 text-signal" /><p className="mt-3 font-mono text-[10px] text-muted-foreground">{failed ? "PREVIEW UNAVAILABLE" : mime.split(";")[0]}</p></div>}
  </div>;
}
function Notice({ children }: { children: React.ReactNode }) {
  return <div className="flex items-start gap-3 border-l-2 border-primary bg-primary/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground"><ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" /><div>{children}</div></div>;
}
function Payload({ body, mime, filename }: { body: string; mime: string; filename: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  return <div className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3"><span className="font-mono text-[10px] text-signal">EXACT INSCRIPTION BYTES</span><span className="font-mono text-[10px] text-muted-foreground">{new TextEncoder().encode(body).length.toLocaleString("en-US")} BYTES</span></div>
    <pre className="my-4 max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-xs leading-6" data-no-translate>{body}</pre>
    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(body); setCopied(true); } catch { setError("Clipboard unavailable. Download the file instead."); } }}>{copied ? <Check /> : <Copy />}{copied ? "Copied" : "Copy"}</Button><Button variant="outline" onClick={() => download(body, mime, filename)}><Download />Download file</Button></div>
    {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
  </div>;
}

export function CreatorLaunchpad() {
  const [mode, setMode] = useState<Mode>("discover");
  const [selected, setSelected] = useState<Brc420Observation | null>(null);
  const [page, setPage] = useState(0); const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const list = useServerFn(listBrc420Fn);
  const catalog = useQuery({ queryKey: ["brc420", "catalog", page], queryFn: () => list({ data: { page } }), staleTime: 30_000 });
  const rows = (catalog.data?.rows ?? []).filter((r) => `${r.name} ${r.source_id} ${r.inscription_id}`.toLowerCase().includes(search.toLowerCase()));
  const openMint = (row: Brc420Observation) => { setSelected(row); setMode("mint"); };
  return <main className="@container/launch mx-auto min-w-0 max-w-[1600px] px-4 py-6 md:px-8 md:py-8">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><Link to="/marketplace" className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground hover:text-primary"><ArrowLeft className="size-3" />BITMAP MARKET</Link><a href={BRC420_DOCS} target="_blank" rel="noreferrer" className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground hover:text-signal">ORIGINAL PROTOCOL<ExternalLink className="size-3" /></a></div>
    <header className="flex flex-wrap items-end justify-between gap-6 py-7">
      <div className="min-w-0"><p className="mb-3 flex items-center gap-2 font-mono text-[10px] text-signal"><Layers className="size-4" />CREATION / BITCOIN L1 / BRC-420</p><h1 className="display text-3xl md:text-5xl">CREATOR LAUNCHPAD</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Original inscriptions. Recursive editions. Wallet-signed markets.</p></div>
      <Button onClick={() => setMode("deploy")}><Plus />Create deployment</Button>
    </header>
    <div className="grid grid-cols-2 border-y border-border @min-[850px]/launch:grid-cols-4">
      {[["PROTOCOL", "BRC-420"], ["SETTLEMENT", "BITCOIN L1"], ["CATALOGUE", "CONFIRMED PAYLOADS"], ["MINT STATUS", "INDEX REQUIRED"]].map(([k, v]) => <div key={k} className="border-r border-border px-3 py-4 last:border-r-0"><p className="font-mono text-[9px] text-muted-foreground">{k}</p><p className={`mt-2 break-words font-mono text-xs ${k === "MINT STATUS" ? "text-primary" : "text-foreground"}`}>{v}</p></div>)}
    </div>
    <nav aria-label="Creator workspace" className="my-5 flex flex-wrap gap-2">
      {([['discover', 'Launches'], ['deploy', 'Deploy'], ['mint', 'Mint'], ['trade', 'Trade']] as const).map(([id, label]) => <Button key={id} variant={mode === id ? "secondary" : "ghost"} aria-pressed={mode === id} onClick={() => setMode(id)} className={mode === id ? "border-signal text-signal" : "text-muted-foreground"}>{label}</Button>)}
    </nav>
    {mode === "discover" && <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><h2 className="display text-xl">DEPLOYMENT DIRECTORY</h2><label className="relative w-full max-w-sm"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><input aria-label="Search loaded deployments" className={`${inputClass} pl-9`} placeholder="Search this page by name or inscription" value={search} onChange={(e) => setSearch(e.target.value)} /></label></div>
      <Notice>Confirmed payloads are listed below. First-deployment validity, ownership at deployment, royalty receivers, and minted supply are not yet indexed.</Notice>
      {catalog.isPending ? <div className="flex items-center gap-3 py-16 font-mono text-xs text-signal"><Loader2 className="size-4 animate-spin" />READING DEPLOYMENTS…</div>
        : catalog.isError || catalog.data?.unavailable ? <div role="alert" className="py-12"><h3 className="display text-xl">CATALOGUE UNAVAILABLE</h3><Button variant="outline" className="mt-4" onClick={() => void catalog.refetch()}>Retry</Button></div>
        : rows.length ? <div className="my-6 grid gap-4 @min-[600px]/launch:grid-cols-2 @min-[1050px]/launch:grid-cols-3">{rows.map((row) => <article key={row.inscription_id} className="min-w-0 overflow-hidden border border-border bg-card/60"><SourcePreview id={row.source_id} mime={row.source_mime} /><div className="p-4"><p className="font-mono text-[9px] text-signal">CONFIRMED PAYLOAD · LICENSE UNVERIFIED</p><h3 className="mt-3 truncate font-display text-lg font-bold">{row.name}</h3><a href={`https://ordinals.com/inscription/${row.inscription_id}`} target="_blank" rel="noreferrer" className="mt-2 block font-mono text-[10px] text-muted-foreground" data-no-translate>{short(row.inscription_id)} ↗</a><dl className="my-4 grid grid-cols-2 gap-3 border-y border-border py-3 font-mono text-[10px]"><div><dt className="text-muted-foreground">DECLARED MAX</dt><dd className="mt-1">{row.max_supply.toLocaleString("en-US")}</dd></div><div><dt className="text-muted-foreground">DECLARED ROYALTY</dt><dd className="mt-1 text-primary">{row.price_sats.toLocaleString("en-US")} SATS</dd></div></dl><Button variant="outline" className="w-full" onClick={() => openMint(row)}>Review mint<ArrowRight /></Button></div></article>)}</div>
        : <div className="my-6 border-y border-border py-12"><Layers className="size-8 text-signal" /><h3 className="display mt-5 text-2xl">{search ? "NO MATCH ON THIS PAGE" : "NO DEPLOYMENTS INDEXED YET"}</h3><p className="mt-3 max-w-lg text-sm text-muted-foreground">{search ? "Try another name or inscription ID." : "Add a confirmed deployment inscription, or prepare the first creator release."}</p><Button variant="outline" className="mt-5" onClick={() => setMode("deploy")}><Plus />Open creator studio</Button></div>}
      <div className="my-4 flex items-center justify-end gap-3 font-mono text-[10px]"><Button variant="ghost" disabled={page === 0} onClick={() => { setPage(page - 1); setSearch(""); }}><ArrowLeft />Previous</Button><span>PAGE {(page + 1).toLocaleString("en-US")}</span><Button variant="ghost" disabled={!catalog.data?.more} onClick={() => { setPage(page + 1); setSearch(""); }}>Next<ArrowRight /></Button></div>
      <ImportDeployment onSaved={() => { setPage(0); void queryClient.invalidateQueries({ queryKey: ["brc420", "catalog"] }); }} onInspect={openMint} />
    </>}
    {mode === "deploy" && <DeployStudio />}
    {mode === "mint" && <MintStudio selected={selected} onSelect={setSelected} />}
    {mode === "trade" && <TradeStudio selected={selected} />}
  </main>;
}

function DeployStudio() {
  const wallet = useWalletSession();
  const inspect = useServerFn(inspectBrc420SourceFn);
  const [id, setId] = useState(""); const [name, setName] = useState(""); const [max, setMax] = useState("100"); const [price, setPrice] = useState("0.00001");
  const [source, setSource] = useState<{ id: string; address: string | null; mime: string; satpoint: string } | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [reviewed, setReviewed] = useState(false);
  let body = ""; let validation = "";
  try { body = JSON.stringify(parseBrc420Deploy({ p: "brc-420", op: "deploy", id, name, max, price })); } catch (e) { validation = (e as Error).message; }
  const owns = !!wallet && !!source?.address && wallet.ordinalsAddress === source.address;
  const check = async () => { setBusy(true); setError(""); setSource(null); try { const result = await inspect({ data: { id } }); if (result.ok) setSource(result.source); else setError(result.reason); } catch { setError("Source check unavailable. Retry without paying."); } finally { setBusy(false); } };
  return <section className="grid gap-8 @min-[900px]/launch:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div><p className="font-mono text-[10px] text-signal">01 / CREATOR STUDIO</p><h2 className="display mt-3 text-2xl">DEPLOY AN ORIGINAL</h2><form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); void check(); }}>
      <label className="block text-xs text-muted-foreground">Source inscription ID<input className={`${inputClass} mt-2`} placeholder="64-character transaction ID + i0" value={id} onChange={(e) => { setId(e.target.value.trim()); setSource(null); setReviewed(false); }} /></label>
      <Button type="submit" variant="outline" disabled={!BRC420_ID.test(id) || busy}>{busy ? <Loader2 className="animate-spin" /> : <Search />}Check source on chain</Button>
      {source && <div className="space-y-2 border-l border-signal pl-3 text-xs"><p className="text-signal">Source found · {source.mime}</p><p className="break-all font-mono text-[10px]">CURRENT HOLDER: {source.address ?? "Unavailable"}</p><p className="text-muted-foreground">{owns ? "Connected wallet matches the current holder." : "Connect the wallet holding the source before deploying."}</p></div>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <label className="block text-xs text-muted-foreground">Collection name<input className={`${inputClass} mt-2`} maxLength={128} value={name} placeholder="Name your creator release" onChange={(e) => { setName(e.target.value); setReviewed(false); }} /></label>
      <div className="grid grid-cols-2 gap-4"><label className="block text-xs text-muted-foreground">Maximum editions<input className={`${inputClass} mt-2`} inputMode="numeric" value={max} onChange={(e) => { setMax(e.target.value); setReviewed(false); }} /></label><label className="block text-xs text-muted-foreground">Royalty / mint (BTC)<input className={`${inputClass} mt-2`} inputMode="decimal" value={price} onChange={(e) => { setPrice(e.target.value); setReviewed(false); }} /></label></div>
    </form><div className="mt-6"><Notice>Only the source holder can create a valid deployment. Each source can be deployed once. Current custody is a snapshot, not proof of deployment precedence.</Notice></div></div>
    <div className="min-w-0 border-t border-border pt-5"><p className="font-mono text-[10px] text-signal">02 / RELEASE REVIEW</p>{body ? <><div className="my-4 flex flex-wrap gap-5 font-mono text-xs"><span>{Number(max).toLocaleString("en-US")} EDITIONS</span><span className="text-primary">{btcDecimalToSats(price).toLocaleString("en-US")} SATS / MINT</span></div><Payload body={body} mime="text/plain;charset=utf-8" filename="brc420-deploy.txt" /><label className="my-5 flex items-start gap-3 text-xs leading-relaxed"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-1" /><span>I have reviewed the exact bytes. Inscribing is permanent, costs Bitcoin fees, and does not establish a valid license until indexed.</span></label><Button asChild variant="outline" disabled={!reviewed || !owns}>{reviewed && owns ? <a href="https://unisat.io/inscribe" target="_blank" rel="noreferrer">Open UniSat Inscribe<ExternalLink /></a> : <span>Review & connect holder wallet</span>}</Button><p className="mt-3 text-xs leading-relaxed text-muted-foreground">Download the text file and upload it to your inscription provider. Return with its confirmed inscription ID to add the payload to this directory. BITMAPWIN does not send deployment payments here.</p></> : <p className="py-6 text-sm text-muted-foreground">{validation}</p>}
      <div className="mt-7 border-t border-border pt-5 font-mono text-[10px] leading-6 text-muted-foreground">FORMAT: TEXT/PLAIN<br />PRIVATE KEYS: NEVER REQUESTED<br />CANONICAL LICENSE STATUS: NOT ESTABLISHED</div>
    </div>
  </section>;
}

function ImportDeployment({ onSaved, onInspect }: { onSaved: () => void; onInspect: (row: Brc420Observation) => void }) {
  const [id, setId] = useState(""); const [busy, setBusy] = useState(false); const [message, setMessage] = useState("");
  const register = useServerFn(registerBrc420Fn); const inspect = useServerFn(inspectBrc420Fn);
  const run = async (save: boolean) => { setBusy(true); setMessage(""); try { const result = await (save ? register({ data: { id } }) : inspect({ data: { id } })); if (result.ok) { if (save) { onSaved(); setMessage("Confirmed deployment payload added. License validity remains unverified."); } else onInspect(result.observation); } else setMessage(result.reason); } catch { setMessage(save ? "Sign in to add a deployment, then retry. No payment was sent." : "Inspection unavailable. Retry."); } finally { setBusy(false); } };
  return <section className="border-t border-border py-6"><h3 className="display text-lg">IMPORT A CONFIRMED DEPLOYMENT</h3><div className="mt-4 flex flex-wrap gap-3"><input aria-label="Deployment inscription ID" className={`${inputClass} flex-1 basis-72`} placeholder="Deployment inscription ID" value={id} onChange={(e) => { setId(e.target.value.trim()); setMessage(""); }} /><Button variant="outline" disabled={busy || !BRC420_ID.test(id)} onClick={() => void run(false)}><Search />Inspect</Button><Button disabled={busy || !BRC420_ID.test(id)} onClick={() => void run(true)}><Plus />Add to directory</Button></div><p className="mt-3 text-xs text-muted-foreground">Adding to the public directory requires sign-in. Only confirmed on-chain deploy payloads are accepted.</p>{message && <p role="status" className="mt-3 text-xs text-primary">{message}</p>}</section>;
}

function MintStudio({ selected, onSelect }: { selected: Brc420Observation | null; onSelect: (row: Brc420Observation) => void }) {
  const [id, setId] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const inspect = useServerFn(inspectBrc420Fn); const gate = mintAvailability();
  return <section><p className="font-mono text-[10px] text-signal">MINT / RECURSIVE EDITION</p><h2 className="display mt-3 text-2xl">REVIEW A MINT</h2><div className="mt-6"><ImportDeployment onSaved={() => {}} onInspect={onSelect} /></div>
    {selected ? <div className="mt-5 grid gap-8 @min-[850px]/launch:grid-cols-2"><div><SourcePreview key={selected.source_id} id={selected.source_id} mime={selected.source_mime} /><h3 className="display mt-4 text-xl">{selected.name}</h3><dl className="mt-4 space-y-3 text-xs"><div><dt className="text-muted-foreground">Source</dt><dd className="mt-1 break-all font-mono" data-no-translate>{selected.source_id}</dd></div><div><dt className="text-muted-foreground">Original MIME type</dt><dd className="mt-1 break-all font-mono">{selected.source_mime}</dd></div><div><dt className="text-muted-foreground">Declared royalty</dt><dd className="mt-1 font-mono text-primary">{selected.price_sats.toLocaleString("en-US")} sats · commit transaction</dd></div><div><dt className="text-muted-foreground">Minted / remaining</dt><dd className="mt-1 text-primary">Unknown — not a supply count</dd></div></dl></div><div><Payload body={brc420MintBody(selected.source_id)} mime={selected.source_mime} filename="brc420-mint-payload.txt" /><div className="my-5"><Notice>{gate.reason} The royalty recipient cannot be inferred from today’s holder. Never pay royalties in a separate transfer or the reveal transaction.</Notice></div><Button disabled className="w-full"><ShieldAlert />Paid mint unavailable</Button><p className="mt-4 text-xs leading-relaxed text-muted-foreground">This download is the original recursive payload only, not a minted edition. Its inscription must use the source MIME type and the correct royalty output in the same commit transaction.</p></div></div>
      : <p className="py-8 text-sm text-muted-foreground">Choose a directory release or inspect its deployment inscription above.</p>}
  </section>;
}

function TradeStudio({ selected }: { selected: Brc420Observation | null }) {
  const [id, setId] = useState(""); const [asset, setAsset] = useState<{ id: string; address: string | null; mime: string; satpoint: string } | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const inspect = useServerFn(inspectBrc420SourceFn);
  return <section><p className="font-mono text-[10px] text-signal">TRADE / SECONDARY MARKET</p><h2 className="display mt-3 text-2xl">INSCRIPTION TRADING DESK</h2><div className="my-5"><Notice>Trade actual inscription UTXOs, not license claims. A recursive reference alone does not prove a valid BRC-420 mint. Existing Bitcoin checkout reservations and wallet signing apply.</Notice></div><form className="flex flex-wrap gap-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); setAsset(null); try { const result = await inspect({ data: { id } }); if (result.ok) setAsset(result.source); else setError(result.reason); } catch { setError("Inscription check unavailable. Retry."); } finally { setBusy(false); } }}><input aria-label="Trade inscription ID" className={`${inputClass} flex-1 basis-72`} placeholder="Inscription ID to buy or list" value={id} onChange={(e) => { setId(e.target.value.trim()); setAsset(null); }} /><Button disabled={!BRC420_ID.test(id) || busy}>{busy ? <Loader2 className="animate-spin" /> : <Search />}Open trading desk</Button></form>{error && <p role="alert" className="mt-4 text-xs text-destructive">{error}</p>}{asset && <InscriptionCollectionMarket key={asset.id} pool={`BRC420 ${asset.id.slice(0, 16).toUpperCase()}`} title="INSCRIPTION ORDER BOOK" blurb="Actual inscription sale · BRC-420 license validity unverified" items={[{ id: asset.id, label: short(asset.id), sub: "LICENSE UNVERIFIED" }]} preview={() => <SourcePreview id={asset.id} mime={asset.mime} />} />}</section>;
}