import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Modal({
  title,
  onClose,
  children,
  footer,
  width,
  side,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  /** Slide-over panel on the right edge on larger screens. */
  side?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className={side ? "sl-modal-back sl-modal-back--side" : "sl-modal-back"} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={side ? "sl-modal sl-modal--side" : "sl-modal"}
        style={width ? ({ "--sl-modal-w": `${width}px` } as React.CSSProperties) : undefined}
      >
        <div className="flex items-center justify-between gap-3 border-b border-(--sl-line) px-4 py-3">
          <h2 id={id} className="truncate text-base">{title}</h2>
          <button type="button" className="sl-btn sl-btn--icon sl-btn--sm" onClick={onClose} aria-label="Zapri">
            <X size={16} />
          </button>
        </div>
        <div className="sl-modal-body">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-(--sl-line) px-4 py-3">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="sl-label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs sl-muted">{hint}</span> : null}
    </label>
  );
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl">{title}</h1>
        {sub ? <p className="mt-1 sl-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="sl-card flex flex-col items-center gap-2 px-6 py-10 text-center">
      <p className="text-base font-semibold">{title}</p>
      {text ? <p className="max-w-md sl-muted">{text}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Loading({ label = "Nalaganje …" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 sl-muted" role="status">
      <span className="inline-block size-4 animate-spin rounded-full border-2 border-(--sl-line) border-t-(--sl-orange)" />
      {label}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  return (
    <div className="sl-card border-(--sl-crit)/50 p-4 text-sm" role="alert">
      <p className="font-semibold text-red-300">Podatkov ni bilo mogoče naložiti.</p>
      <p className="mt-1 sl-muted">{error instanceof Error ? error.message : "Poskusite znova."}</p>
    </div>
  );
}

export function initials(name: string): string {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? (p[p.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-(--sl-line) bg-[#0b1220] font-semibold text-(--sl-orange)"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  );
}
