// One shared list of secondary pages, used by the left rail MORE drawer,
// the homepage directory and the footer so nothing is listed in only one place.
export type DirLink = { to: string; label: string; tag?: string };
export type DirGroup = { id: string; title: string; items: DirLink[] };

export const MORE_GROUPS: DirGroup[] = [
  { id: "play", title: "PLAY & EXPLORE", items: [
    { to: "/slab", label: "Land Slabs" }, { to: "/biternam", label: "Biternam quests" }, { to: "/cities", label: "Cities" },
    { to: "/explore", label: "Trending" }, { to: "/ranks", label: "Ranks" }, { to: "/church", label: "Church of BITMAP" },
    { to: "/milestone", label: "Milestone block" }, { to: "/drive", label: "Block drive" }, { to: "/bitchat", label: "BITMAP rooms" },
    { to: "/puzzle", label: "Puzzle hunt" }, { to: "/stand", label: "Grandstand" }, { to: "/xmas", label: "Advent pixels" },
  ] },
  { id: "trade", title: "TRADE & LAND", items: [
    { to: "/collections", label: "Land clubs" }, { to: "/history", label: "Sales history" },
    { to: "/leases", label: "Leases" }, { to: "/barter", label: "Barter" }, { to: "/bulk", label: "Bulk terminal" },
    { to: "/valuation", label: "Land valuation" }, { to: "/bot", label: "Listing watch bot" },
  ] },
  { id: "create", title: "CREATE & BUILD", items: [
    { to: "/studio", label: "Studio" }, { to: "/builds", label: "Community builds" }, { to: "/builders", label: "Builders" },
    { to: "/tiny-studio", label: "Tiny Studio" }, { to: "/co-forge", label: "Co-Forge" }, { to: "/shipyard", label: "Ordinal Shipyard" },
    { to: "/toon", label: "Toon Studio" }, { to: "/clips", label: "BITMAP Clips" }, { to: "/guardian-studio", label: "Guardian Studio" },
    { to: "/mint", label: "Mint Guardian" }, { to: "/breed", label: "Breeding lab" }, { to: "/command", label: "Command centre" },
    { to: "/tools", label: "All tools" },
  ] },
  { id: "guides", title: "ABOUT & GUIDES", items: [
    { to: "/about", label: "About" }, { to: "/land-101", label: "Land 101" }, { to: "/guardians-guide", label: "Guardians guide" },
    { to: "/play-guide", label: "Player guide" }, { to: "/download", label: "Windows app" },
  ] },
];

export const LABS: DirLink[] = [
  { to: "/labs/l2-bridge", label: "L2 Client Bridge", tag: "LOCAL" },
  { to: "/shord", label: "SHORD shielded vault", tag: "PRIVACY" },
  { to: "/soft-stake", label: "Soft-stake pilot", tag: "TESTNET" },
  { to: "/bounties", label: "Builder Bounties", tag: "TESTNET" },
  { to: "/docs/agents", label: "MCP agent protocol", tag: "AGENTS" },
  { to: "/matter", label: "Matter engine", tag: "BW-MATTER-1" },
  { to: "/ownership", label: "Verify ownership" }, { to: "/traits", label: "Traits" }, { to: "/archaeology", label: "Archaeology" },
  { to: "/world-stats", label: "World stats" }, { to: "/extenders", label: "Extenders" }, { to: "/registry", label: "3D model registry" },
  { to: "/avatars", label: "Avatar studio" }, { to: "/play", label: "Living cards" }, { to: "/codex", label: "Codex" },
  { to: "/stream", label: "World stream" }, { to: "/watch", label: "Toon cinema" },
  { to: "/docs", label: "Docs & SDK" }, { to: "/sdk-playground", label: "SDK playground" }, { to: "/dev-tools", label: "Developer tools" },
];
