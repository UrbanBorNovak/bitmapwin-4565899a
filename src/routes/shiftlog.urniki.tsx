import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Copy, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useShiftlog } from "@/components/shiftlog/context";
import { Empty, ErrorNote, Field, Loading, Modal, PageHead } from "@/components/shiftlog/ui";
import { employeesQuery, refQuery, shiftsQuery, worksAt, type Employee, type Shift } from "@/lib/shiftlog/data";
import { labelOf, SHIFT_KINDS } from "@/lib/shiftlog/labels";
import {
  addDays, fmtDate, fmtHours, hhmm, ljDate, shiftHours, weekDays, weekdayIndex, weekStart, WEEKDAYS, WEEKDAYS_SHORT,
} from "@/lib/shiftlog/time";

export const Route = createFileRoute("/shiftlog/urniki")({ component: SchedulePage });

type Editing = { shift: Shift | null; employeeId: string; date: string };

function SchedulePage() {
  const { locationId } = useShiftlog();
  const qc = useQueryClient();
  const today = ljDate();
  const [start, setStart] = useState(() => weekStart(today));
  const [view, setView] = useState<"week" | "day">("week");
  const [day, setDay] = useState(today);
  const [dept, setDept] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "dept">("name");
  const [editing, setEditing] = useState<Editing | null>(null);

  useEffect(() => {
    if (window.innerWidth < 900) setView("day");
  }, []);

  const days = useMemo(() => weekDays(start), [start]);
  const end = days[6] ?? start;
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const shifts = useQuery(shiftsQuery(start, end));

  const deptName = useMemo(() => new Map((ref.data?.departments ?? []).map((d) => [d.id, d.name])), [ref.data]);
  const locName = useMemo(() => new Map((ref.data?.locations ?? []).map((l) => [l.id, l.name])), [ref.data]);
  const visibleShifts = useMemo(
    () => (shifts.data ?? []).filter((s) => !locationId || !s.location_id || s.location_id === locationId),
    [shifts.data, locationId],
  );

  const rows = useMemo(() => {
    const list = (employees.data ?? []).filter(
      (e) =>
        e.status === "active" &&
        worksAt(e, locationId) &&
        (!dept || e.departmentIds.includes(dept)) &&
        (!q.trim() || e.full_name.toLowerCase().includes(q.trim().toLowerCase())),
    );
    const key = (e: Employee) => (sort === "dept" ? `${deptName.get(e.departmentIds[0] ?? "") ?? "~"} ${e.full_name}` : e.full_name);
    return [...list].sort((a, b) => key(a).localeCompare(key(b), "sl"));
  }, [employees.data, locationId, dept, q, sort, deptName]);

  const cell = (employeeId: string, date: string) => visibleShifts.filter((s) => s.employee_id === employeeId && s.shift_date === date);
  const hoursOf = (list: Shift[]) => list.reduce((sum, s) => sum + (s.kind === "work" ? shiftHours(s.start_time, s.end_time) : 0), 0);
  const rowIds = new Set(rows.map((r) => r.id));

  const move = (n: number) => {
    const next = addDays(start, n * 7);
    setStart(next);
    setDay(addDays(day, n * 7));
  };

  const copyWeek = useMutation({
    mutationFn: async () => {
      const prevStart = addDays(start, -7);
      const prev = await qc.fetchQuery(shiftsQuery(prevStart, addDays(prevStart, 6)));
      const taken = new Set((shifts.data ?? []).map((s) => `${s.employee_id}|${s.shift_date}`));
      const copies = prev
        .filter((s) => !locationId || s.location_id === locationId)
        .map((s) => ({ ...s, shift_date: addDays(s.shift_date, 7) }))
        .filter((s) => !taken.has(`${s.employee_id}|${s.shift_date}`))
        .map((s) => ({
          employee_id: s.employee_id, location_id: s.location_id, department_id: s.department_id, position: s.position,
          shift_date: s.shift_date, start_time: s.start_time, end_time: s.end_time, kind: s.kind, note: s.note,
        }));
      if (copies.length === 0) return 0;
      const { error } = await supabase.from("shiftlog_shifts").insert(copies);
      if (error) throw new Error(error.message);
      return copies.length;
    },
    onSuccess: async (n) => {
      await qc.invalidateQueries({ queryKey: ["shiftlog", "shifts"] });
      if (n === 0) toast("Ni izmen za kopiranje", { description: "Prejšnji teden je prazen ali so dnevi že zasedeni." });
      else toast.success(`Kopiranih izmen: ${n}`);
    },
    onError: (e) => toast.error("Kopiranje ni uspelo", { description: e.message }),
  });

  const ShiftCard = ({ s }: { s: Shift }) => (
    <button
      type="button"
      className="sl-shift"
      data-kind={s.kind}
      data-present={s.confirmed_present}
      onClick={() => setEditing({ shift: s, employeeId: s.employee_id, date: s.shift_date })}
    >
      {s.kind === "work" ? (
        <>
          <span className="block font-semibold tabular-nums">{hhmm(s.start_time)}–{hhmm(s.end_time)} · {fmtHours(shiftHours(s.start_time, s.end_time))}</span>
          <span className="block truncate text-[11px] opacity-80">
            {[locName.get(s.location_id ?? ""), deptName.get(s.department_id ?? ""), s.position].filter(Boolean).join(" · ") || "Brez lokacije"}
          </span>
          {s.confirmed_present ? <span className="block text-[11px] text-(--sl-ok)">Potrjeno prisoten</span> : null}
        </>
      ) : (
        <span className="block font-semibold">{labelOf(SHIFT_KINDS, s.kind)}</span>
      )}
    </button>
  );

  return (
    <div>
      <PageHead
        title="Urniki"
        sub={`Teden ${fmtDate(start)} – ${fmtDate(end)}`}
        actions={
          <>
            <div className="sl-seg" role="group" aria-label="Pogled">
              <button type="button" aria-pressed={view === "week"} onClick={() => setView("week")}>Teden</button>
              <button type="button" aria-pressed={view === "day"} onClick={() => setView("day")}>Dan</button>
            </div>
            <button type="button" className="sl-btn sl-btn--icon" onClick={() => move(-1)} aria-label="Prejšnji teden"><ChevronLeft size={16} /></button>
            <button type="button" className="sl-btn" onClick={() => { setStart(weekStart(today)); setDay(today); }}>Danes</button>
            <button type="button" className="sl-btn sl-btn--icon" onClick={() => move(1)} aria-label="Naslednji teden"><ChevronRight size={16} /></button>
            <button
              type="button"
              className="sl-btn"
              disabled={copyWeek.isPending}
              onClick={() => { if (window.confirm("Kopiram izmene prejšnjega tedna v ta teden? Že vpisani dnevi ostanejo nespremenjeni.")) copyWeek.mutate(); }}
            >
              <Copy size={15} /> Kopiraj prejšnji teden
            </button>
          </>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_180px]">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 sl-muted" />
          <input className="sl-input pl-9" placeholder="Išči zaposlenega" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Išči zaposlenega" />
        </div>
        <select className="sl-input" value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Oddelek">
          <option value="">Vsi oddelki</option>
          {(ref.data?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className="sl-input" value={sort} onChange={(e) => setSort(e.target.value === "dept" ? "dept" : "name")} aria-label="Razvrsti">
          <option value="name">Razvrsti po imenu</option>
          <option value="dept">Razvrsti po oddelku</option>
        </select>
      </div>

      {shifts.error ?? employees.error ? <ErrorNote error={shifts.error ?? employees.error} /> : null}
      {shifts.isLoading || employees.isLoading ? <Loading /> : rows.length === 0 ? (
        <Empty title="Ni zaposlenih za prikaz" text="Spremenite filtre ali lokacijo." />
      ) : view === "week" ? (
        <div className="sl-card overflow-x-auto">
          <div className="sl-grid-week" role="table" aria-label="Tedenski urnik">
            <div className="p-3 text-xs font-semibold sl-muted">Zaposleni</div>
            {days.map((d, i) => (
              <div key={d} className={`border-l border-(--sl-line) p-3 text-xs font-semibold ${d === today ? "text-(--sl-orange)" : "sl-muted"}`}>
                {WEEKDAYS_SHORT[i]} <span className="tabular-nums">{fmtDate(d).slice(0, 6)}</span>
              </div>
            ))}
            <div className="border-l border-(--sl-line) p-3 text-right text-xs font-semibold sl-muted">Ure</div>
            {rows.map((e) => (
              <div key={e.id} className="contents" role="row">
                <div className="min-w-0 border-t border-(--sl-line) p-3">
                  <div className="truncate font-semibold">{e.full_name}</div>
                  <div className="truncate text-[11px] sl-muted">{e.departmentIds.map((d) => deptName.get(d)).filter(Boolean).join(", ")}</div>
                </div>
                {days.map((d) => {
                  const list = cell(e.id, d);
                  return (
                    <div key={d} className="sl-cell space-y-1.5">
                      {list.map((s) => <ShiftCard key={s.id} s={s} />)}
                      {list.length === 0 ? (
                        <button type="button" className="sl-add-cell" aria-label={`Dodaj izmeno: ${e.full_name}, ${fmtDate(d)}`} onClick={() => setEditing({ shift: null, employeeId: e.id, date: d })}>+</button>
                      ) : null}
                    </div>
                  );
                })}
                <div className="sl-cell text-right font-semibold tabular-nums">
                  {fmtHours(hoursOf(visibleShifts.filter((s) => s.employee_id === e.id)))}
                </div>
              </div>
            ))}
            <div className="border-t border-(--sl-line) p-3 text-xs font-semibold sl-muted">Skupaj</div>
            {days.map((d) => (
              <div key={d} className="sl-cell text-xs font-semibold tabular-nums">
                {fmtHours(hoursOf(visibleShifts.filter((s) => s.shift_date === d && rowIds.has(s.employee_id))))}
              </div>
            ))}
            <div className="sl-cell text-right font-bold tabular-nums text-(--sl-orange)">
              {fmtHours(hoursOf(visibleShifts.filter((s) => rowIds.has(s.employee_id))))}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-3 grid grid-cols-7 gap-1">
            {days.map((d, i) => (
              <button key={d} type="button" className="sl-chip justify-center px-0" aria-pressed={d === day} onClick={() => setDay(d)}>
                <span className="text-center leading-tight">
                  <span className="block text-[11px]">{WEEKDAYS_SHORT[i]}</span>
                  <span className="block text-xs font-bold tabular-nums">{d.slice(8)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base">{WEEKDAYS[weekdayIndex(day)]}, {fmtDate(day)}</h2>
            <span className="text-xs sl-muted">Skupaj {fmtHours(hoursOf(visibleShifts.filter((s) => s.shift_date === day && rowIds.has(s.employee_id))))}</span>
          </div>
          <ul className="space-y-2">
            {rows.map((e) => {
              const list = cell(e.id, day);
              return (
                <li key={e.id} className="sl-card grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-3 p-3">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{e.full_name}</div>
                    <div className="truncate text-[11px] sl-muted">{e.departmentIds.map((d) => deptName.get(d)).filter(Boolean).join(", ")}</div>
                  </div>
                  <div className="space-y-1.5">
                    {list.map((s) => <ShiftCard key={s.id} s={s} />)}
                    {list.length === 0 ? (
                      <button type="button" className="sl-btn sl-btn--sm w-full" onClick={() => setEditing({ shift: null, employeeId: e.id, date: day })}>
                        <Plus size={14} /> Dodaj izmeno
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {editing ? (
        <ShiftForm
          editing={editing}
          employee={(employees.data ?? []).find((e) => e.id === editing.employeeId) ?? null}
          weekDates={days}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}

function ShiftForm({ editing, employee, weekDates, onClose }: { editing: Editing; employee: Employee | null; weekDates: string[]; onClose: () => void }) {
  const { locationId } = useShiftlog();
  const qc = useQueryClient();
  const ref = useQuery(refQuery);
  const s = editing.shift;
  const [f, setF] = useState({
    kind: s?.kind ?? "work",
    location_id: s?.location_id ?? locationId ?? employee?.locationIds[0] ?? "",
    department_id: s?.department_id ?? employee?.departmentIds[0] ?? "",
    position: s?.position ?? employee?.position ?? "",
    start_time: hhmm(s?.start_time) || "08:00",
    end_time: hhmm(s?.end_time) || "16:00",
    confirmed_present: s?.confirmed_present ?? false,
    note: s?.note ?? "",
  });
  const [extra, setExtra] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const work = f.kind === "work";

  const done = async (msg: string) => {
    await qc.invalidateQueries({ queryKey: ["shiftlog", "shifts"] });
    toast.success(msg);
    onClose();
  };

  const save = useMutation({
    mutationFn: async () => {
      const row = {
        employee_id: editing.employeeId,
        kind: f.kind,
        location_id: f.location_id || null,
        department_id: f.department_id || null,
        position: f.position.trim() || null,
        start_time: work ? f.start_time : null,
        end_time: work ? f.end_time : null,
        confirmed_present: work ? f.confirmed_present : false,
        note: f.note.trim() || null,
      };
      if (s) {
        const { error } = await supabase.from("shiftlog_shifts").update(row).eq("id", s.id);
        if (error) throw new Error(error.message);
      }
      const dates = [...(s ? [] : [editing.date]), ...extra];
      if (dates.length) {
        const { error } = await supabase
          .from("shiftlog_shifts")
          .insert(dates.map((shift_date) => ({ ...row, shift_date, confirmed_present: shift_date === editing.date ? row.confirmed_present : false })));
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: () => done("Izmena shranjena"),
    onError: (e) => toast.error("Shranjevanje ni uspelo", { description: e.message }),
  });
  const remove = useMutation({
    mutationFn: async () => {
      if (!s) return;
      const { error } = await supabase.from("shiftlog_shifts").delete().eq("id", s.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => done("Izmena izbrisana"),
    onError: (e) => toast.error("Brisanje ni uspelo", { description: e.message }),
  });

  const valid = !work || (!!f.start_time && !!f.end_time && f.start_time !== f.end_time);

  return (
    <Modal
      title={`${employee?.full_name ?? "Izmena"} · ${fmtDate(editing.date)}`}
      onClose={onClose}
      footer={
        <>
          {s ? (
            <button type="button" className="sl-btn sl-btn--danger mr-auto" disabled={remove.isPending} onClick={() => { if (window.confirm("Izbrišem izmeno?")) remove.mutate(); }}>
              <Trash2 size={14} /> Izbriši
            </button>
          ) : null}
          <button type="button" className="sl-btn" onClick={onClose}>Prekliči</button>
          <button type="button" className="sl-btn sl-btn--primary" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Shranjujem …" : "Shrani"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="sl-seg" role="group" aria-label="Vrsta">
          {SHIFT_KINDS.map((k) => (
            <button key={k.key} type="button" aria-pressed={f.kind === k.key} onClick={() => set("kind", k.key)}>{k.label}</button>
          ))}
        </div>
        {work ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Začetek"><input className="sl-input" type="time" value={f.start_time} onChange={(e) => set("start_time", e.target.value)} /></Field>
            <Field label="Konec" hint={`Skupaj ${fmtHours(shiftHours(f.start_time, f.end_time))}${f.end_time <= f.start_time ? " · čez polnoč" : ""}`}>
              <input className="sl-input" type="time" value={f.end_time} onChange={(e) => set("end_time", e.target.value)} />
            </Field>
            <Field label="Lokacija">
              <select className="sl-input" value={f.location_id} onChange={(e) => set("location_id", e.target.value)}>
                <option value="">—</option>
                {(ref.data?.locations ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            <Field label="Oddelek">
              <select className="sl-input" value={f.department_id} onChange={(e) => set("department_id", e.target.value)}>
                <option value="">—</option>
                {(ref.data?.departments ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            <Field label="Delovno mesto"><input className="sl-input" value={f.position} onChange={(e) => set("position", e.target.value)} maxLength={80} /></Field>
            <label className="flex items-center gap-2 self-end pb-2">
              <input type="checkbox" className="size-4 accent-(--sl-orange)" checked={f.confirmed_present} onChange={(e) => set("confirmed_present", e.target.checked)} />
              Potrjeno prisoten
            </label>
          </div>
        ) : null}
        <Field label="Opomba"><input className="sl-input" value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={300} /></Field>
        <div>
          <span className="sl-label">{s ? "Podvoji tudi na" : "Ponovi tudi na"}</span>
          <div className="flex flex-wrap gap-2">
            {weekDates.filter((d) => d !== editing.date).map((d) => (
              <button key={d} type="button" className="sl-chip" aria-pressed={extra.includes(d)} onClick={() => setExtra((p) => (p.includes(d) ? p.filter((x) => x !== d) : [...p, d]))}>
                {WEEKDAYS_SHORT[weekdayIndex(d)]} {d.slice(8)}.
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
