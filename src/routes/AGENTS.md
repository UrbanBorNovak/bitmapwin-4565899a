
- __root.tsx applies page-size zoom via an inline head script before first paint (React only re-applies it); client-only routes reserve height with a pendingComponent; moving overlays animate transform, not top/left. Why: zoom or layout changes after load caused poor CLS sitewide.
