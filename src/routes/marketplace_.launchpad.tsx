import { createFileRoute } from "@tanstack/react-router";
import { CreatorLaunchpad } from "@/components/market/CreatorLaunchpad";

export const Route = createFileRoute("/marketplace_/launchpad")({
  head: () => ({
    meta: [
      { title: "BRC-420 Creator Launchpad — BITMAPWIN" },
      { name: "description", content: "Prepare original BRC-420 deployments, inspect confirmed inscription payloads, review recursive mint rules, and trade Bitcoin inscriptions with wallet-signed checkout." },
      { property: "og:title", content: "BRC-420 Creator Launchpad — BITMAPWIN" },
      { property: "og:description", content: "A Bitcoin-native creator workspace for deployment payloads, recursive edition review, and inscription trading. Canonical license and mint supply checks remain required." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://bitmapwin.app/marketplace/launchpad" },
      { name: "twitter:card", content: "summary_large_image" },
    ], links: [{ rel: "canonical", href: "https://bitmapwin.app/marketplace/launchpad" }],
  }),
  component: CreatorLaunchpad,
});