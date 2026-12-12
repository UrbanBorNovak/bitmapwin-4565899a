<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Port only PlayCanvas maths from src/lib/onchain-engine.ts; the world runs on Three.js.
- Use MemberRibbon with verified badges; never trust browser-held ownership claims.
- Count only confirmed BITMAPWIN JIGGLYPUFF sales matching inscription input and exact seller payout.
- Use Bitmap.Community trait definitions, but expose only locally proven on-chain traits.
- Trait badges require a live unspent-BITMAP wallet scan, expire after 30 days, and expose only proof.
- Paginate official traits without full-index counts to protect the 900k+ BITMAP index.
- Archaeology separates chain facts from attributed notes; publish reviewed records and feature at most three per trait.
- Block traits require stored block_facts or the published Patoshi list; missing records never match.
- Run one active Extender viewer with exact code; otherwise show its BITMAP preview/payload.
- BITMAP pages order identity/market, live territory, facts, history, then community.
- Chronicles use persisted public provenance and aggregate visits; never expose identities or invent history.
- Community Builds joins public BITMAPs to active Extenders and mounts one live viewer.
- Return expected Oasis permission denials as recoverable results, never thrown errors.
- Oasis maps share Atlas/Hilbert/fog; block-fee props lock to the prior 10-block median.
- Oasis progress is device-local; BIT pays fixed EXPLORE_MILESTONES once per account ledger ref.
- Guardians are one-per-block after exact payment; procedural species visuals share GuardianBody. Ordinals use public DNA/summon proof and device-local keys without identity.
- Shadow Assets store only device-derived commitment/nullifier hashes; shadow_commitments has no RLS policy and is reached only through security-definer routines.
- Guardian collection visuals come from morphFromDna (src/lib/creature-morph.ts) via GuardianBody height prop; species only sets ability/lore line. Why: one block-derived design per BITMAP everywhere.
- Marketplace buys take a 90s server-side checkout hold (reserve_offer RPC, service-role only) before building the PSBT; submit requires the live hold. Why: snipe protection without exposing seller PSBTs.
- BITMAPs ≥942,000 resolve via the vendored on-chain LiveOCI block parser (src/lib/vendor/ord-block-parser.js) in resolveBitmapFromChain, then cache in bitmap_index. Why: OCI pages stop at 941,999.
- Holding time resets on every on-chain move of the inscription (satpoint tx block via bitmap-custody.server.ts), not only traced sales. Why: transfers and swaps outside recorded sales must not overcount custody.
- Guardian command routes (guardian_dispatches) are waypoint lists between server timestamps; every client derives position from positionAt in src/lib/guardian-dispatch.ts. Why: all players see the same Guardian position without per-frame networking; only the summoning account may deploy.
- Guardian raids settle lazily in settleRaids (guardian-walker.server.ts): each march lap reaching a guarded BITMAP fights via resolveRaid seeded by dispatch id + lap; spoils go to bitmap_spoils. Why: deterministic, public outcomes with no cron.
- Server-managed secret tables use explicit deny-all browser policies plus revoked anon/authenticated grants; only trusted server routines receive table access. Why: player tokens, commitments, wallet proofs, and withdrawal details must never be readable through the Data API.
- Host & Earn = extender_deployments with config.hostAndEarn=true via hostExtender (live ownership); runDailyRewards splits visitor BIT by HOST_SPLIT. Why: holders earn without coding.
- Oasis touch input is sampled and damped in the camera frame loop, with immediate movement release; touch pads are world-relative and navigation reserves their space. Why: smooth, frame-rate-independent controls without drifting or overlapping thumbs.
- Public game/chain tables (dispatches, spoils, forge modules/builds, kits, custody, genesis minters, spawn points, oasis voxels, kennels) stay world-readable via RLS but expose only non-account columns through column-level GRANTs; internal user uuids are read only by server code. Why: shared world state is public, account linkage is not.
- Subdirectories have their own AGENTS.md; read it before changing files there.
- Homepage presentation lives in RegalHomepage with scoped regal tokens; service indicators reuse public query responses and never imply player counts or world-server uptime. Why: the editorial theme stays isolated and availability labels remain evidence-based.
- Guardian draft copied prompts describe loaded pets from their own inscription palette, shape metadata and baked geometry, retained beside rendered IDs; never infer a baby's design from its parent or fetch extra prompt data. Why: self-contained prompts preserve on-chain appearance and stay current after late loads.
- Marketplace Bitmon pattern filter (BitmonPatternFilter + block-stats patternHeightsQuery) matches only verified block_stats.pattern records, separate from Guardian species; groups above PATTERN_GROUP_MAX are refused, never truncated. Why: Bitmons are block shapes, not creatures.
- Clips: @bitlodo studio vendored unmodified in public/tools/clips. Why: full fidelity.
- Marketplace ALL-tab filters use fetchRegistryScope (finite candidate sets × height ranges, checked in bitmap_index). Why: exact totals without loading the full index.
- Every R3F canvas goes through SafeCanvas (offsetSize measuring, WebGL probe, renderer created in its own gl factory with a static fallback panel). Why: page-size CSS zoom on <html> makes rect measuring grow canvases until WebGL fails, and R3F's async renderer creation otherwise lets a failed context escape every error boundary.
- Dense layouts (homepage hero, header brand/ticker, marketplace columns, My Land rows, filter widgets) use container queries; fixed overlays (pillar dock labels) divide getBoundingClientRect/innerWidth by the <html> zoom; touch-opened previews use centred dialogs, not anchored popovers. Why: viewport breakpoints, visual rects and Radix popper placement ignore the page-size zoom, cramping columns and pushing popups off-screen.
- Server lookups that filter by inscription ids use `in` lists of at most 60 ids. Why: longer request URLs make fetch fail outright, which silently hid every BITMAP in large wallets.
- Shared dialogs layer above floating navigation; the Guardian popup measures visible height divided by page zoom and preserves paid inscription jobs on retries. Why: enlarged page settings must not clip the final controls or trigger a second payment.
- Sovereign Grandstand (BW-STAND-1, src/lib/sovereign-stand.ts): a stand is an inscribed JSON config whose inscription id is its identity; seats in stand_seats keep the BIP-322 signature and are written only by claimStandSeatFn after signature + live BITMAP-in-range checks; Convention Badge tiers count distinct stands. Why: inscription viewers block network access, so the inscription carries identity/rules and any site can re-verify public seat proofs.
- Found puzzle keys persist only as ECDH-sealed backups in src/lib/key-vault.ts (passphrase-wrapped private half, never stored passphrase); backups are deleted only by explicit typed user action, never on sweep. Why: unattended finds must survive crashes without readable keys at rest or on the server.
- BW-MATTER-1 (src/lib/bw-matter.ts, /matter): block element = era × 8 + stratum from height alone (eras open-ended; eras past the table are "undiscovered"), phase from tx per whole KB, integer-only maths; it is a separate reading and never changes Guardian visuals. The /matter BITMAP comes from LiveOCI, falling back to the site index with a visible label. Why: any client re-derives the same element, and inscribed Guardians stay byte-identical.
- Numbers rendered in pages use toLocaleString("en-US") (never the visitor default locale). Why: SSR formats in en-US, so a visitor locale like sl-SI hydration-mismatches (React #418).
- Desktop app (src-tauri/, .github/workflows/desktop-release.yml): a Tauri v2 window that loads the live https://bitmapwin.app with no native permissions; built on desktop-v* tags as a draft GitHub release; /download enables its button only when the browser finds a published release with an .exe asset (src/lib/desktop-release.ts). Why: the site needs its server functions, so a static offline bundle would break, and a dead download link must never show as ready.
- Browser-only wallet SDKs (@stacks/connect and its Reown/Lit UI) are stubbed out of the server bundle in vite.config.ts and only dynamic-imported in the browser; shared constant files never import @stacks/*. Why: if they reach the server bundle, shared polyfills get co-located with them and every published page 500s on HTMLElement.
- Soft-stake boost tiers (src/lib/stake-tiers.ts + .server.ts) multiply hold-time weight ×1/×2/×3 from server-read chain proofs only (sat reinscriptions, Patoshi list, milestone heights, inscribed Guardian); unreadable proofs count as absent and the result is capped at the contract MAX-WEIGHT. Why: boosts reward real on-chain activity and the browser can never raise its own weight.
- Wallet-signed Stacks testnet transactions render through TxStatusLink (src/components/bounty/TxStatusLink.tsx), which polls src/lib/stacks-tx-outcome.ts until confirmed/failed and explains refusals with that contract's own error map. Why: users must see whether a signature landed and why it failed, and codes mean different things per contract.
- L2 Bridge (/labs/l2-bridge, src/lib/l2/ue2-package.ts): Lineage II packages are read only from the visitor's local files in the browser; the site never hosts or uploads game assets. Why: client assets are proprietary. Character materials come only from the mesh's own list (slot N = entry N); unmatched sections show the reason and a manual texture pick, never a name guess.
- L2 local login (src/lib/l2/l2-session.ts + L2LoginPanel): Interlude-style login/game handshake runs in the browser and connects only to localhost raw-TCP WebSocket bridges (websockify) in front of the user's own server; the password lives in page memory and leaves only RSA-encrypted per the protocol. Why: the site never relays, stores or sees game credentials or traffic.
- L2 world view (src/lib/l2/l2-world.ts + l2-world-loader.ts, L2WorldScene): terrain and props come only from the visitor's own maps/TX_TY.unr (TerrainInfo G16 heightmap, StaticMeshActor placements) and the .usx/.utx they import, read on demand from the opened folder; the SVG map stays beside it. Why: proprietary client assets never leave the browser, and the map works without a folder.
- L2 character models (src/lib/l2/l2-actor-models.ts): players use the race+gender(+mystic) base body from the visitor's .ukx files; NPCs match only by whole name or a device-local pick per NPC id (npcgrp.dat is not read); no match keeps the marker and shows why. Why: never guess a model.
- L2 registration uses authenticated server functions and an HTTPS-only loopback account bridge; the browser sends a legacy verifier, never plaintext. Bridge-issued challenges bind login, wallet, verifier commitment and account; wallet proof is checked twice and MySQL atomically consumes the nonce with account/link creation. No existing account is relinked and no land or rewards are granted. Why: local L2 remains authoritative without exposing MySQL or trusting browser ownership.
- Advent pixels (/xmas) inscribe the exact PNG bytes with only the BITMAPWIN master as Tag 3 parent (ShadowInscriber collectionParentOnly, platform co-signs and gets it back). Why: every door joins the collection without needing a BITMAP.
- Tools directory JSON-LD derives its ItemList from the rendered TOOLS catalogue; canonical and og:url self-reference /tools. Why: crawlers see the same utilities as visitors without a second maintained catalogue.
- Oasis character, calling and appearance preferences are device-local and wallet-scoped via oasis-profile-storage; completed profiles bypass setup, legacy preferences migrate once. Why: returning wallets resume without mixing characters or granting ownership.
- Oasis prioritizes entry and streams detail in cancellable worker chunks. Why: geometry uploads and requests must not block movement.

- Oasis MMO HUD uses scoped mmo tokens and container-sized edge zones; ClassSkillBar mounts once in the world, trackers inline in one objective rail, and global transit/lottery chrome yields to in-world navigation (found keys remain visible). Why: page zoom and independent absolute widgets must never collide with vitals, action shortcuts or touch pads.
- Page-size zoom is applied by an inline head script in __root.tsx before first paint (React only re-applies it); client-only routes reserve height with a pendingComponent; moving overlays animate transform, not top/left. Why: zoom or layout changes after load caused poor CLS sitewide.
