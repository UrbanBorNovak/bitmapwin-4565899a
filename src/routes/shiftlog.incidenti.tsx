import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, MapPin, Plus, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useShiftlog } from "@/components/shiftlog/context";
import { IncidentLogger } from "@/components/shiftlog/IncidentLogger";
import { SixRules } from "@/components/shiftlog/SixRules";
import { Empty, ErrorNote, Loading, Modal, PageHead } from "@/components/shiftlog/ui";
import { auditQuery, employeesQuery, incidentsQuery, photoUrl, refQuery, type Incident, type IncidentPhoto } from "@/lib/shiftlog/data";
import { GROUPS, groupOf, INCIDENT_STATUSES, labelOf } from "@/lib/shiftlog/labels";
import { fmtDate, fmtDateTime, ljDate } from "@/lib/shiftlog/time";

export const Route = createFileRoute("/shiftlog/incidenti")({
  validateSearch: (s: Record<string, unknown>): { nov?: boolean } => (s["nov"] ? { nov: true } : {}),
  component: IncidentsPage,
});

function IncidentsPage() {
  const { locationId } = useShiftlog();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const incidents = useQuery(incidentsQuery);
  const [logging, setLogging] = useState(false);
  const [rules, setRules] = useState(false);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [group, setGroup] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    if (search.nov) {
      setLogging(true);
      void navigate({ to: "/shiftlog/incidenti", search: {}, replace: true });
    }
  }, [search.nov, navigate]);

  const maps = useMemo(
    () => ({
      cats: new Map((ref.data?.categories ?? []).map((c) => [c.id, c])),
      locs: new Map((ref.data?.locations ?? []).map((l) => [l.id, l.name])),
      depts: new Map((ref.data?.departments ?? []).map((l) => [l.id, l.name])),
      zones: new Map((ref.data?.zones ?? []).map((l) => [l.id, l.name])),
      names: new Map((employees.data ?? []).map((e) => [e.id, e.full_name])),
    }),
    [ref.data, employees.data],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (incidents.data ?? []).filter((i) => {
      const c = maps.cats.get(i.category_id ?? "");
      const day = ljDate(new Date(i.occurred_at));
      if (locationId && i.location_id !== locationId) return false;
      if (status ? i.status !== status : i.status === "arhivirano") return false;
      if (group && c?.grp !== group) return false;
      if (employeeId && !i.people.some((p) => p.employee_id === employeeId)) return false;
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (!needle) return true;
      const hay = [i.ref, i.description, c?.name, ...i.people.map((p) => maps.names.get(p.employee_id))].join(" ").toLowerCase();
      return hay.includes(needle);
    });
  }, [incidents.data, maps, q, status, group, employeeId, from, to, locationId]);

  return (
    <div>
      <PageHead
        title="Incidenti"
        sub="Kronološki dnevnik dogodkov. Izvirni zapisi se ne brišejo; vsaka sprememba je zabeležena."
        actions={
          <>
            <button type="button" className="sl-btn" onClick={() => setRules(true)}><ShieldCheck size={16} /> 6 pravil</button>
            <button type="button" className="sl-btn sl-btn--primary" onClick={() => setLogging(true)}><Plus size={16} /> Nov incident</button>
          </>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))]">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 sl-muted" />
          <input className="sl-input pl-9" placeholder="Išči po opisu, osebi ali številki" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Išči" />
        </div>
        <select className="sl-input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Vsi razen arhiviranih</option>
          {INCIDENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <select className="sl-input" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Vrsta">
          <option value="">Vse vrste</option>
          {GROUPS.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
        </select>
        <select className="sl-input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} aria-label="Zaposleni">
          <option value="">Vsi zaposleni</option>
          {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
        </select>
        <input className="sl-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Od datuma" />
        <input className="sl-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Do datuma" />
      </div>

      {incidents.error ? <ErrorNote error={incidents.error} /> : null}
      {incidents.isLoading ? <Loading /> : list.length === 0 ? (
        <Empty
          title={(incidents.data ?? []).length === 0 ? "Še ni zapisov" : "Ni zadetkov"}
          text={(incidents.data ?? []).length === 0 ? "Prvi incident ali pozitiven prispevek zabeležite v nekaj sekundah." : "Spremenite iskanje ali filtre."}
          action={<button type="button" className="sl-btn sl-btn--primary" onClick={() => setLogging(true)}><Plus size={16} /> Nov incident</button>}
        />
      ) : (
        <ul className="space-y-3">
          {list.map((i) => <IncidentCard key={i.id} incident={i} maps={maps} />)}
        </ul>
      )}

      {logging ? <IncidentLogger onClose={() => setLogging(false)} /> : null}
      {rules ? <SixRules onClose={() => setRules(false)} /> : null}
    </div>
  );
}

type Maps = {
  cats: Map<string, { name: string; grp: string }>;
  locs: Map<string, string>;
  depts: Map<string, string>;
  zones: Map<string, string>;
  names: Map<string, string>;
};

const PRESENCE: Record<string, string> = { confirmed: "potrjeno prisoten", scheduled: "razporejen", unknown: "ni v urniku" };

function IncidentCard({ incident: i, maps }: { incident: Incident; maps: Maps }) {
  const qc = useQueryClient();
  const [history, setHistory] = useState(false);
  const c = maps.cats.get(i.category_id ?? "");
  const today = ljDate();

  const update = useMutation({
    mutationFn: async (patch: { status?: string; follow_up_done?: boolean }) => {
      const { error } = await supabase.from("shiftlog_incidents").update(patch).eq("id", i.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["shiftlog", "incidents"] });
      await qc.invalidateQueries({ queryKey: ["shiftlog", "audit", "shiftlog_incidents", i.id] });
    },
    onError: (e) => toast.error("Sprememba ni uspela", { description: e.message }),
  });

  const place = [maps.locs.get(i.location_id ?? ""), maps.depts.get(i.department_id ?? ""), maps.zones.get(i.zone_id ?? "")].filter(Boolean).join(" · ");
  const overdue = !!i.follow_up_date && !i.follow_up_done && i.follow_up_date < today;

  return (
    <li className="sl-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`sl-badge sl-tone-${groupOf(c?.grp)?.tone ?? "orange"}`}>{c?.name ?? "Zapis"}</span>
        <span className="sl-badge">{i.source === "observed" ? "Neposredno opaženo" : "Poročal drug"}</span>
        <span className="text-xs font-semibold tabular-nums sl-muted">{i.ref}</span>
        <span className="ml-auto text-xs tabular-nums sl-muted">{fmtDateTime(i.occurred_at)}</span>
      </div>
      {place ? <div className="mt-2 text-xs sl-muted">{place}</div> : null}
      {i.description ? <p className="mt-2 whitespace-pre-wrap">{i.description}</p> : <p className="mt-2 sl-muted">Brez opisa.</p>}

      {i.people.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {i.people.map((p) => (
            <span key={p.employee_id} className="sl-badge">
              {maps.names.get(p.employee_id) ?? "—"} · {p.role === "witness" ? "priča" : "vpleten"} · {PRESENCE[p.presence] ?? p.presence}
            </span>
          ))}
        </div>
      ) : null}

      {i.impact || i.action_taken ? (
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
          {i.impact ? <div><dt className="inline sl-muted">Vpliv: </dt><dd className="inline">{i.impact}</dd></div> : null}
          {i.action_taken ? <div><dt className="inline sl-muted">Ukrep: </dt><dd className="inline">{i.action_taken}</dd></div> : null}
        </dl>
      ) : null}

      {i.photos.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {i.photos.map((p) => <PhotoThumb key={p.id} photo={p} />)}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-(--sl-line) pt-3">
        <select className="sl-input w-auto" value={i.status} aria-label={`Status: ${i.ref}`} disabled={update.isPending} onChange={(e) => update.mutate({ status: e.target.value })}>
          {INCIDENT_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        {i.follow_up_date ? (
          <label className={`flex items-center gap-2 text-[13px] ${overdue ? "text-red-300" : ""}`}>
            <input type="checkbox" className="size-4 accent-(--sl-orange)" checked={i.follow_up_done} disabled={update.isPending} onChange={(e) => update.mutate({ follow_up_done: e.target.checked })} />
            Nadaljnji ukrep do {fmtDate(i.follow_up_date)}
            {i.responsible_employee_id ? ` · ${maps.names.get(i.responsible_employee_id) ?? ""}` : ""}
            {overdue ? " · zapadlo" : ""}
          </label>
        ) : null}
        {i.lat != null && i.lng != null ? (
          <a className="sl-btn sl-btn--sm" href={`https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lng}#map=19/${i.lat}/${i.lng}`} target="_blank" rel="noreferrer">
            <MapPin size={13} /> GPS ±{Math.round(i.gps_accuracy ?? 0)} m
          </a>
        ) : null}
        <button type="button" className="sl-btn sl-btn--sm ml-auto" aria-expanded={history} onClick={() => setHistory((v) => !v)}>
          <History size={13} /> Zgodovina
        </button>
      </div>
      {history ? <AuditTrail id={i.id} /> : null}
    </li>
  );
}

const FIELD_LABELS: Record<string, string> = {
  status: "Status", follow_up_done: "Nadaljnji ukrep opravljen", description: "Opis", impact: "Vpliv", action_taken: "Ukrep",
  follow_up_date: "Datum ukrepa", occurred_at: "Čas dogodka",
};

function AuditTrail({ id }: { id: string }) {
  const audit = useQuery(auditQuery("shiftlog_incidents", id));
  if (audit.isLoading) return <Loading label="Nalagam zgodovino …" />;
  if (audit.error) return <ErrorNote error={audit.error} />;
  return (
    <ul className="mt-3 space-y-1.5 rounded-lg bg-[#0b1220] p-3 text-xs">
      {(audit.data ?? []).map((a) => {
        const o = (a.old_data ?? {}) as Record<string, unknown>;
        const n = (a.new_data ?? {}) as Record<string, unknown>;
        const changes = Object.keys(FIELD_LABELS).filter((k) => a.action === "UPDATE" && JSON.stringify(o[k]) !== JSON.stringify(n[k]));
        return (
          <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <span className="tabular-nums sl-muted">{fmtDateTime(a.at)}</span>
            <span>
              {a.action === "INSERT" ? "Zapis ustvarjen" : changes.length === 0 ? "Zapis posodobljen" : changes.map((k) => {
                const show = (v: unknown) => (k === "status" ? labelOf(INCIDENT_STATUSES, String(v)) : v === true ? "da" : v === false ? "ne" : String(v ?? "—"));
                return `${FIELD_LABELS[k]}: ${show(o[k])} → ${show(n[k])}`;
              }).join("; ")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function PhotoThumb({ photo }: { photo: IncidentPhoto }) {
  const [open, setOpen] = useState(false);
  const url = useQuery({ queryKey: ["shiftlog", "photo", photo.path], queryFn: () => photoUrl(photo.path), staleTime: 8 * 60_000 });
  return (
    <>
      <button type="button" className="size-20 overflow-hidden rounded-lg border border-(--sl-line) bg-[#0b1220]" onClick={() => setOpen(true)} aria-label={`Odpri fotografijo${photo.description ? `: ${photo.description}` : ""}`}>
        {url.data ? <img src={url.data} alt={photo.description ?? ""} className="size-full object-cover" loading="lazy" /> : null}
      </button>
      {open ? (
        <Modal title={photo.description || photo.original_name || "Fotografija"} onClose={() => setOpen(false)} width={1000}>
          {url.data ? <img src={url.data} alt={photo.description ?? ""} className="mx-auto max-h-[72dvh] w-auto rounded-lg" /> : <Loading />}
          {photo.captured_at ? <p className="mt-2 text-xs sl-muted">Posneto {fmtDateTime(photo.captured_at)}</p> : null}
        </Modal>
      ) : null}
    </>
  );
}
