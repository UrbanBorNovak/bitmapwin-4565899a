import { useEffect, useState, useSyncExternalStore } from "react";
import { frameSummary, fpsSnapshot, gpuSnapshot } from "./useFps";
import { formatSpeedReport, type SpeedReport } from "./perf-report";
import { useQuality } from "./QualityContext";
import { setSpeedReadout, speedReadoutOn, subscribeSpeedReadout } from "./speed-readout";

/**
 * SPEED READOUT — what the Oasis costs on this device, measured over the last
 * ten seconds, with one button to copy the figures. Switched on from the
 * graphics panel or with ?debug=1 in the address.
 */
export function GraphicsDebug({ place = "" }: { place?: string }) {
  const { quality } = useQuality();
  const enabled = useSyncExternalStore(subscribeSpeedReadout, speedReadoutOn, () => false);
  const [report, setReport] = useState<SpeedReport | null>(null);
  const [copied, setCopied] = useState<"idle" | "done" | "manual">("idle");

  useEffect(() => {
    if (!enabled) return;
    const read = () => {
      const s = fpsSnapshot();
      const host = document.querySelector<HTMLElement>("[data-scene-ready] canvas") ?? document.querySelector<HTMLElement>("canvas");
      setReport({
        ...frameSummary(),
        drawCalls: s.drawCalls,
        triangles: s.triangles,
        pixelRatio: s.pixelRatio,
        renderScale: quality.renderScale,
        mode: quality.mode,
        resolved: quality.resolved,
        width: host?.clientWidth ?? window.innerWidth,
        height: host?.clientHeight ?? window.innerHeight,
        gpu: gpuSnapshot(),
        place,
      });
    };
    read();
    const timer = window.setInterval(read, 500);
    return () => window.clearInterval(timer);
  }, [enabled, quality.renderScale, quality.mode, quality.resolved, place]);

  if (!enabled || !report) return null;
  const line = formatSpeedReport(report);
  // Three seconds of frames before the figures mean anything.
  const settling = report.spanMs < 3000;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(line);
      setCopied("done");
    } catch {
      // Embedded previews may refuse the clipboard: show the line to select by hand.
      setCopied("manual");
    }
  };
  const stat = (label: string, value: string, extra = false, testId?: string, tone = "") => (
    <div className={extra ? "speed-stat speed-extra" : "speed-stat"}>
      <dt>{label}</dt>
      <dd data-testid={testId} className={tone}>{value}</dd>
    </div>
  );
  return (
    <aside data-no-translate data-testid="speed-readout" className="speed-readout hud-panel pointer-events-auto font-mono tabular-nums">
      <span className="speed-title hud-telemetry-title">SPEED · 10 S</span>
      <dl className="speed-stats">
        {stat("FPS", settling ? "…" : String(Math.round(report.avgFps)), false, "speed-fps", report.avgFps >= 55 ? "text-signal" : "text-bitcoin")}
        {stat("SLOWEST", settling ? "…" : String(Math.round(report.lowFps)))}
        {stat("DRAWS", report.drawCalls.toLocaleString("en-US"), false, "speed-draws")}
        {stat("TRIANGLES", report.triangles.toLocaleString("en-US"), true)}
        {stat("SHARPNESS", `${report.pixelRatio.toFixed(2)} · ${Math.round(report.renderScale * 100)}%`, true)}
        {stat("GRAPHICS", report.resolved.toUpperCase(), true)}
      </dl>
      <button type="button" onClick={copy} className="speed-copy border border-bitcoin text-bitcoin hover:bg-bitcoin hover:text-bitcoin-foreground">
        {copied === "done" ? "COPIED" : "COPY"}
      </button>
      <button type="button" aria-label="Hide speed readout" className="speed-close text-muted-foreground hover:text-foreground" onClick={() => setSpeedReadout(false)}>×</button>
      {copied === "manual" ? (
        <textarea readOnly rows={4} value={line} onFocus={(event) => event.currentTarget.select()} aria-label="Speed results" className="speed-manual select-text border border-border bg-background text-foreground" />
      ) : null}
    </aside>
  );
}
