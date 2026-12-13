import { createFileRoute } from "@tanstack/react-router";
import { CreatorLaunchpad } from "@/components/market/CreatorLaunchpad";

export const Route = createFileRoute("/marketplace_/launchpad")({
  head: () => ({
    meta: [
      { title: "BRC-420 Creator Launchpad — BITMAPWIN" },
      { name: "description", content: "Verify original BRC-420 deployments, audit mint supply and creator royalties, mint recursive editions, and trade verified Bitcoin inscriptions." },
      { property: "og:title", content: "BRC-420 Creator Launchpad — BITMAPWIN" },
      { property: "og:description", content: "A Bitcoin-native creator workspace with first-deployment proof, historical ownership checks, audited mint supply and commit-paid creator royalties." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://bitmapwin.app/marketplace/launchpad" },
      { name: "twitter:card", content: "summary_large_image" },
    ], links: [{ rel: "canonical", href: "https://bitmapwin.app/marketplace/launchpad" }],
  }),
  component: CreatorLaunchpad,
});