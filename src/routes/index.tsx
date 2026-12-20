import { createFileRoute } from "@tanstack/react-router";
import { RegalHomepage } from "@/components/home/RegalHomepage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BitmapWin — Bitcoin-Native Worlds" },
      {
        name: "description",
        content:
          "Bitcoin is the foundation. The world is yours. Enter the Oasis — Slovenia mapped as a 3D digital world on its real relief — discover BITMAP land and explore real inscribed community creations — no wallet required to visit.",
      },
      { property: "og:title", content: "BitmapWin — Bitcoin-Native Worlds" },
      {
        property: "og:description",
        content:
          "Bitcoin is the foundation. The world is yours. Enter the Oasis — Slovenia mapped as a 3D digital world on its real relief — discover BITMAP land and explore real inscribed community creations — no wallet required to visit.",
      },
      { property: "og:type", content: "website" }, { property: "og:url", content: "https://bitmapwin.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ], links: [{ rel: "canonical", href: "https://bitmapwin.app/" }],
  }),
  component: Index,
});

function Index() {
  return (
    <RegalHomepage />
  );
}
