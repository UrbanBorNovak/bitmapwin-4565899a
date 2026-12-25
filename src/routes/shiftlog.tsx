import { createFileRoute, Outlet } from "@tanstack/react-router";
import shiftlogCss from "@/components/shiftlog/shiftlog.css?url";
import { ShiftlogShell } from "@/components/shiftlog/Shell";

export const Route = createFileRoute("/shiftlog")({
  head: () => ({
    meta: [
      { title: "SHIFTLOG OS" },
      { name: "description", content: "Zasebno območje za vodenje izmen, ekipe in dnevnih operacij." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "SHIFTLOG OS" },
      { property: "og:description", content: "Zasebno območje za vodenje izmen, ekipe in dnevnih operacij." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" },
      { rel: "stylesheet", href: shiftlogCss },
    ],
  }),
  component: ShiftlogLayout,
});

function ShiftlogLayout() {
  return (
    <ShiftlogShell>
      <Outlet />
    </ShiftlogShell>
  );
}
