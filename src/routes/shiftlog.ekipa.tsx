import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useShiftlog } from "@/components/shiftlog/context";
import { Avatar, Empty, ErrorNote, Field, Loading, Modal, PageHead } from "@/components/shiftlog/ui";
import { employeesQuery, incidentsQuery, refQuery, shiftsQuery, worksAt, type Employee } from "@/lib/shiftlog/data";
import { groupOf, labelOf, INCIDENT_STATUSES, SHIFT_KINDS } from "@/lib/shiftlog/labels";
import { addDays, fmtDate, fmtDateTime, hhmm, ljDate } from "@/lib/shiftlog/time";

export const Route = createFileRoute("/shiftlog/ekipa")({ component: TeamPage });

type Draft = {
  id: string | null;
  full_name: string;
  position: string;
  phone: string;
  email: string;
  notes: string;
  status: string;
  departmentIds: string[];
  locationIds: string[];
};

const blank: Draft = {
  id: null, full_name: "", position: "", phone: "", email: "", notes: "", status: "active", departmentIds: [], locationIds: [],
};

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function TeamPage() {
  const { locationId } = useShiftlog();
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("");
  const [status, setStatus] = useState("active");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [profile, setProfile] = useState<Employee | null>(null);

  const deptName = useMemo(() => new Map((ref.data?.departments ?? []).map((d) => [d.id, d.name])), [ref.data]);
  const list = useMemo(
    () =>
      (employees.data ?? []).filter(
        (e) =>
          (status === "all" || e.status === status) &&
          (!dept || e.departmentIds.includes(dept)) &&
          worksAt(e, locationId) &&
          (!q.trim() || e.full_name.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [employees.data, status, dept, locationId, q],
  );

  const edit = (e: Employee) =>
    setDraft({
      id: e.id, full_name: e.full_name, position: e.position ?? "", phone: e.phone ?? "", email: e.email ?? "",
      notes: e.notes ?? "", status: e.status, departmentIds: e.departmentIds, locationIds: e.locationIds,
    });

  return (
    <div>
      <PageHead
        title="Ekipa"
        sub="Imenik zaposlenih. Zapisi so dejstveni in kronološki, brez ocen ali točkovanja."
        actions={<button type="button" className="sl-btn sl-btn--primary" onClick={() => setDraft(blank)}><Plus size={16} /> Dodaj zaposlenega</button>}
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_160px]">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 sl-muted" />
          <input className="sl-input pl-9" placeholder="Išči po imenu" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Išči po imenu" />
        </div>
        <select className="sl-input" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Oddelek">
          <option value="">Vsi oddelki</option>
          {(ref.data?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className="sl-input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="active">Aktivni</option>
          <option value="inactive">Neaktivni</option>
          <option value="all">Vsi</option>
        </select>
      </div>

      {employees.error ? <ErrorNote error={employees.error} /> : null}
      {employees.isLoading ? <Loading /> : list.length === 0 ? (
        <Empty title="Ni zadetkov" text="Spremenite iskanje ali filtre." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => (
            <li key={e.id} className="sl-card grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3">
              <Avatar name={e.full_name} size={42} />
              <button type="button" className="min-w-0 text-left" onClick={() => setProfile(e)}>
                <span className="block truncate font-semibold">{e.full_name}</span>
                <span className="block truncate text-xs sl-muted">
                  {[e.position, e.departmentIds.map((d) => deptName.get(d)).filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "Brez oddelka"}
                </span>
                {e.status === "inactive" ? <span className="sl-badge mt-1">Neaktiven</span> : null}
              </button>
              <button type="button" className="sl-btn sl-btn--icon sl-btn--sm" onClick={() => edit(e)} aria-label={`Uredi: ${e.full_name}`}>
                <Pencil size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {draft ? <EmployeeForm draft={draft} onClose={() => setDraft(null)} /> : null}
      {profile ? <Profile employee={profile} onClose={() => setProfile(null)} onEdit={() => { edit(profile); setProfile(null); }} /> : null}
    </div>
  );
}

function EmployeeForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const qc = useQueryClient();
  const ref = useQuery(refQuery);
  const [d, setD] = useState(draft);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        full_name: d.full_name.trim(),
        position: d.position.trim() || null,
        phone: d.phone.trim() || null,
        email: d.email.trim() || null,
        notes: d.notes.trim() || null,
        status: d.status,
      };
      let id = d.id;
      if (id) {
        const { error } = await supabase.from("shiftlog_employees").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase.from("shiftlog_employees").insert(row).select("id").single();
        if (error) throw new Error(error.message);
        id = data.id;
      }
      const employeeId = id;
      const steps = [
        await supabase.from("shiftlog_employee_departments").delete().eq("employee_id", employeeId),
        await supabase.from("shiftlog_employee_locations").delete().eq("employee_id", employeeId),
        d.departmentIds.length
          ? await supabase.from("shiftlog_employee_departments").insert(d.departmentIds.map((department_id) => ({ employee_id: employeeId, department_id })))
          : { error: null },
        d.locationIds.length
          ? await supabase.from("shiftlog_employee_locations").insert(d.locationIds.map((location_id) => ({ employee_id: employeeId, location_id })))
          : { error: null },
      ];
      const failed = steps.find((s) => s.error);
      if (failed?.error) throw new Error(failed.error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["shiftlog", "employees"] });
      toast.success("Zaposleni shranjen");
      onClose();
    },
    onError: (e) => toast.error("Shranjevanje ni uspelo", { description: e.message }),
  });

  const valid = d.full_name.trim().length >= 2;

  return (
    <Modal
      title={d.id ? "Uredi zaposlenega" : "Nov zaposleni"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sl-btn" onClick={onClose}>Prekliči</button>
          <button type="button" className="sl-btn sl-btn--primary" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Shranjujem …" : "Shrani"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ime in priimek"><input className="sl-input" value={d.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={120} autoFocus /></Field>
        <Field label="Delovno mesto"><input className="sl-input" value={d.position} onChange={(e) => set("position", e.target.value)} maxLength={80} /></Field>
        <Field label="Telefon" hint="Vidno samo pooblaščenim vodjem."><input className="sl-input" type="tel" value={d.phone} onChange={(e) => set("phone", e.target.value)} maxLength={40} /></Field>
        <Field label="E-pošta"><input className="sl-input" type="email" value={d.email} onChange={(e) => set("email", e.target.value)} maxLength={160} /></Field>
        <div>
          <span className="sl-label">Oddelki</span>
          <div className="flex flex-wrap gap-2">
            {(ref.data?.departments ?? []).map((x) => (
              <button key={x.id} type="button" className="sl-chip" aria-pressed={d.departmentIds.includes(x.id)} onClick={() => set("departmentIds", toggle(d.departmentIds, x.id))}>{x.name}</button>
            ))}
          </div>
        </div>
        <div>
          <span className="sl-label">Lokacije</span>
          <div className="flex flex-wrap gap-2">
            {(ref.data?.locations ?? []).map((x) => (
              <button key={x.id} type="button" className="sl-chip" aria-pressed={d.locationIds.includes(x.id)} onClick={() => set("locationIds", toggle(d.locationIds, x.id))}>{x.name}</button>
            ))}
          </div>
          <span className="mt-1 block text-xs sl-muted">Brez izbire: na voljo na vseh lokacijah.</span>
        </div>
        <div className="sm:col-span-2">
          <Field label="Opombe"><textarea className="sl-input" value={d.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} /></Field>
        </div>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" className="size-4 accent-(--sl-orange)" checked={d.status === "active"} onChange={(e) => set("status", e.target.checked ? "active" : "inactive")} />
          Aktiven zaposleni
        </label>
      </div>
    </Modal>
  );
}

function Profile({ employee, onClose, onEdit }: { employee: Employee; onClose: () => void; onEdit: () => void }) {
  const today = ljDate();
  const ref = useQuery(refQuery);
  const shifts = useQuery(shiftsQuery(today, addDays(today, 13)));
  const incidents = useQuery(incidentsQuery);
  const cats = new Map((ref.data?.categories ?? []).map((c) => [c.id, c]));
  const locs = new Map((ref.data?.locations ?? []).map((l) => [l.id, l.name]));
  const depts = new Map((ref.data?.departments ?? []).map((l) => [l.id, l.name]));
  const mine = (shifts.data ?? []).filter((s) => s.employee_id === employee.id);
  const records = (incidents.data ?? []).filter((i) => i.people.some((p) => p.employee_id === employee.id));

  return (
    <Modal title={employee.full_name} onClose={onClose} width={720} footer={<button type="button" className="sl-btn" onClick={onEdit}><Pencil size={14} /> Uredi</button>}>
      <div className="flex items-center gap-3">
        <Avatar name={employee.full_name} size={52} />
        <div className="min-w-0">
          <div className="font-semibold">{employee.position || "Delovno mesto ni vpisano"}</div>
          <div className="text-xs sl-muted">
            {employee.departmentIds.map((d) => depts.get(d)).filter(Boolean).join(", ") || "Brez oddelka"} ·{" "}
            {employee.locationIds.map((l) => locs.get(l)).filter(Boolean).join(", ") || "Vse lokacije"} ·{" "}
            {employee.status === "active" ? "Aktiven" : "Neaktiven"}
          </div>
          {employee.phone || employee.email ? <div className="mt-1 text-xs sl-muted">{[employee.phone, employee.email].filter(Boolean).join(" · ")}</div> : null}
        </div>
      </div>
      {employee.notes ? <p className="mt-3 whitespace-pre-wrap text-[13px]">{employee.notes}</p> : null}

      <h3 className="sl-eyebrow mt-6 mb-2">Urnik · naslednjih 14 dni</h3>
      {shifts.isLoading ? <Loading /> : mine.length === 0 ? <p className="sl-muted">Ni vpisanih izmen.</p> : (
        <ul className="grid gap-1.5 text-[13px] sm:grid-cols-2">
          {mine.map((s) => (
            <li key={s.id} className="flex justify-between gap-2 rounded-lg border border-(--sl-line) px-3 py-1.5">
              <span>{fmtDate(s.shift_date)}</span>
              <span className="tabular-nums sl-muted">
                {s.kind === "work" ? `${hhmm(s.start_time)}–${hhmm(s.end_time)} · ${locs.get(s.location_id ?? "") ?? "—"}` : labelOf(SHIFT_KINDS, s.kind)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="sl-eyebrow mt-6 mb-2">Dokumentirani zapisi · kronološko</h3>
      {incidents.isLoading ? <Loading /> : records.length === 0 ? <p className="sl-muted">Ni dokumentiranih zapisov.</p> : (
        <ul className="space-y-2">
          {records.map((i) => {
            const c = cats.get(i.category_id ?? "");
            const me = i.people.find((p) => p.employee_id === employee.id);
            return (
              <li key={i.id} className="rounded-xl border border-(--sl-line) p-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`sl-badge sl-tone-${groupOf(c?.grp)?.tone ?? "orange"}`}>{c?.name ?? "Zapis"}</span>
                  <span className="sl-badge">{me?.role === "witness" ? "Priča" : "Vpleten"}</span>
                  <span className="sl-badge">{i.source === "observed" ? "Neposredno opaženo" : "Poročal drug"}</span>
                  <span className="ml-auto tabular-nums sl-muted">{fmtDateTime(i.occurred_at)}</span>
                </div>
                {i.description ? <p className="mt-2 whitespace-pre-wrap">{i.description}</p> : null}
                <div className="mt-1 text-xs sl-muted">{i.ref} · {labelOf(INCIDENT_STATUSES, i.status)}</div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
