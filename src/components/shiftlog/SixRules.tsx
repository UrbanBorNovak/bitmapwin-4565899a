import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/shiftlog/ui";
import { SIX_RULES, type RulesLang } from "@/lib/shiftlog/six-rules";

/** Calm-response quick reference: six rules, an in-the-moment checklist and copyable phrases. */
export function SixRules({ onClose }: { onClose: () => void }) {
  const [lang, setLang] = useState<RulesLang>("sl");
  const [done, setDone] = useState<string | null>(null);
  const t = SIX_RULES[lang];

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(text);
      toast.success(t.copied);
    } catch {
      toast.error(t.copyFailed);
    }
  };

  const CopyButton = ({ text }: { text: string }) => (
    <button
      type="button"
      className="sl-btn sl-btn--sm shrink-0"
      onClick={() => void copy(text)}
      aria-label={`${t.copy}: ${text}`}
    >
      {done === text ? <Check size={14} /> : <Copy size={14} />}
      {done === text ? t.copied : t.copy}
    </button>
  );

  return (
    <Modal title={t.title} onClose={onClose} side>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm sl-muted">{t.sub}</p>
        <div className="sl-seg" role="group" aria-label="Jezik / Language">
          <button type="button" aria-pressed={lang === "sl"} onClick={() => setLang("sl")}>SL</button>
          <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
        </div>
      </div>

      <ol className="space-y-2.5" lang={lang}>
        {t.rules.map((r, n) => (
          <li key={r.title} className="sl-card p-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span className="sl-rule-num" aria-hidden>{n + 1}</span>
              <div className="min-w-0">
                <p className="font-semibold text-(--sl-orange)">{r.title}</p>
                <p className="mt-1 text-sm sl-muted">{r.why}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-(--sl-line) bg-[#0b1220] px-3 py-2">
              <p className="min-w-0 text-sm">
                <span className="sl-eyebrow mr-2">{t.sayLabel}</span>„{r.say}“
              </p>
              <CopyButton text={r.say} />
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-5" lang={lang}>
        <h3 className="text-sm font-semibold">{t.quickTitle}</h3>
        <p className="sl-eyebrow mt-0.5">{t.quickSub}</p>
        <ul className="mt-2 space-y-1.5">
          {t.quick.map((q) => (
            <li key={q} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm">
              <Check size={16} className="mt-0.5 text-(--sl-orange)" aria-hidden />
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-5" lang={lang}>
        <h3 className="text-sm font-semibold">{t.phrasesTitle}</h3>
        <p className="sl-eyebrow mt-0.5">{t.phrasesSub}</p>
        <ul className="mt-2 space-y-2">
          {t.phrases.map((p) => (
            <li key={p} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-(--sl-line) px-3 py-2">
              <span className="min-w-0 text-sm">„{p}“</span>
              <CopyButton text={p} />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-5" lang={lang}>
        <h3 className="text-sm font-semibold">{t.cheatTitle}</h3>
        <ol className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
          {t.rules.map((r, n) => (
            <li key={r.short} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <span className="font-semibold text-(--sl-orange)">{n + 1}</span>
              <span>{r.short}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-6 border-t border-(--sl-line) pt-4 text-center text-sm font-semibold" lang={lang}>{t.closing}</p>
    </Modal>
  );
}
