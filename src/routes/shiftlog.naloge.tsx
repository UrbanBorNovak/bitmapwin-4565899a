import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useShiftlog } from "@/components/shiftlog/context";
import { Empty, ErrorNote, Field, Loading, Modal, PageHead } from "@/components/shiftlog/ui";
import { employeesQuery, refQuery, tasksQuery, type Task } from "@/lib/shiftlog/data";
import { labelOf, PRIORITIES, TASK_STATUSES } from "@/lib/shiftlog/labels";
import { fmtDate, ljDate } from "@/lib/shiftlog/time";

export const Route = createFileRoute("/shiftlog/naloge")({
  validateSearch: (s: Record<string, unknown>): { nov?: boolean } => (s["nov"] ? { nov: true } : {}),
  component: TasksPage,
});

function TasksPage() {
  const { locationId } = useShiftlog();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const tasks = useQuery(tasksQuery);
  const [show, setShow] = useState("open");
  const [adding, setAdding] = useState(false);
  const today = ljDate();

  useEffect(() => {
    if (search.nov) {
      setAdding(true);
      void navigate({ to: "/shiftlog/naloge", search: {}, replace: true });
    }
  }, [search.nov, navigate]);

  const names = useMemo(() => new Map((employees.data ?? []).map((e) => [e.id, e.full_name])), [employees.data]);
  const locs = useMemo(() => new Map((ref.data?.locations ?? []).map((l) => [l.id, l.name])), [ref.data]);
  const list = useMemo(() => {
    const rows = (tasks.data ?? []).filter(
      (t) => (!locationId || !t.location_id || t.location_id === locationId) && (show === "all" || (show === "done" ? t.status === "zakljuceno" : t.status !== "zakljuceno")),
    );
    const rank = (t: Task) => (t.status !== "zakljuceno" && t.due_date && t.due_date < today ? 0 : 1);
    return [...rows].sort((a, b) => rank(a) - rank(b) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  }, [tasks.data, locationId, show, today]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from("shiftlog_tasks")
        .update({ status, completed_at: status === "zakljuceno" ? new Date().toISOString() : null })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shiftlog", "tasks"] }),
    onError: (e) => toast.error("Sprememba ni uspela", { description: e.message }),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shiftlog_tasks").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["shiftlog", "tasks"] }),
    onError: (e) => toast.error("Brisanje ni uspelo", { description: e.message }),
  });

  return (
    <div>
      <PageHead
        title="Naloge"
        sub="Osebne in ekipne naloge z roki."
        actions={
          <>
            <div className="sl-seg" role="group" aria-label="Prikaz">
              {[["open", "Odprte"], ["done", "Zaključene"], ["all", "Vse"]].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k ?? "open")}>{l}</button>
              ))}
            </div>
            <button type="button" className="sl-btn sl-btn--primary" onClick={() => setAdding(true)}><Plus size={16} /> Nova naloga</button>
          </>
        }
      />
      {tasks.error ? <ErrorNote error={tasks.error} /> : null}
      {tasks.isLoading ? <Loading /> : list.length === 0 ? (
        <Empty title="Ni nalog" text="Dodajte prvo nalogo z rokom in odgovorno osebo." action={<button type="button" className="sl-btn sl-btn--primary" onClick={() => setAdding(true)}><Plus size={16} /> Nova naloga</button>} />
      ) : (
        <ul className="space-y-2">
          {list.map((t) => {
            const overdue = t.status !== "zakljuceno" && !!t.due_date && t.due_date < today;
            return (
              <li key={t.id} className={`sl-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 ${overdue ? "border-(--sl-crit)/60" : ""}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-semibold ${t.status === "zakljuceno" ? "line-through opacity-60" : ""}`}>{t.title}</span>
                    {overdue ? <span className="sl-badge sl-tone-crit">Zapadlo</span> : null}
                    {t.priority === "high" ? <span className="sl-badge sl-tone-warn">Visoka prioriteta</span> : null}
                  </div>
                  {t.description ? <p className="mt-1 whitespace-pre-wrap text-[13px] sl-muted">{t.description}</p> : null}
                  <div className="mt-1 text-xs sl-muted">
                    {[
                      t.employee_id ? names.get(t.employee_id) : null,
                      t.location_id ? locs.get(t.location_id) : null,
                      t.due_date ? `rok ${fmtDate(t.due_date)}` : "brez roka",
                      labelOf(PRIORITIES, t.priority),
                    ].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select className="sl-input w-auto" value={t.status} aria-label={`Status: ${t.title}`} onChange={(e) => setStatus.mutate({ id: t.id, status: e.target.value })}>
                    {TASK_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                  <button type="button" className="sl-btn sl-btn--icon sl-btn--sm sl-btn--danger" aria-label={`Izbriši: ${t.title}`} onClick={() => { if (window.confirm("Izbrišem nalogo?")) remove.mutate(t.id); }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {adding ? <TaskForm onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

function TaskForm({ onClose }: { onClose: () => void }) {
  const { locationId } = useShiftlog();
  const qc = useQueryClient();
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const [f, setF] = useState({ title: "", description: "", employee_id: "", location_id: locationId ?? "", department_id: "", priority: "normal", due_date: "" });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("shiftlog_tasks").insert({
        title: f.title.trim(),
        description: f.description.trim() || null,
        employee_id: f.employee_id || null,
        location_id: f.location_id || null,
        department_id: f.department_id || null,
        priority: f.priority,
        due_date: f.due_date || null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["shiftlog", "tasks"] });
      toast.success("Naloga dodana");
      onClose();
    },
    onError: (e) => toast.error("Shranjevanje ni uspelo", { description: e.message }),
  });

  return (
    <Modal
      title="Nova naloga"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="sl-btn" onClick={onClose}>Prekliči</button>
          <button type="button" className="sl-btn sl-btn--primary" disabled={f.title.trim().length < 2 || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Shranjujem …" : "Shrani nalogo"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Naslov"><input className="sl-input" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={160} autoFocus /></Field></div>
        <div className="sm:col-span-2"><Field label="Opis"><textarea className="sl-input" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} /></Field></div>
        <Field label="Odgovorna oseba">
          <select className="sl-input" value={f.employee_id} onChange={(e) => set("employee_id", e.target.value)}>
            <option value="">—</option>
            {(employees.data ?? []).filter((e) => e.status === "active").map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
          </select>
        </Field>
        <Field label="Rok"><input className="sl-input" type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
        <Field label="Lokacija">
          <select className="sl-input" value={f.location_id} onChange={(e) => set("location_id", e.target.value)}>
            <option value="">Vse lokacije</option>
            {(ref.data?.locations ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <Field label="Oddelek">
          <select className="sl-input" value={f.department_id} onChange={(e) => set("department_id", e.target.value)}>
            <option value="">—</option>
            {(ref.data?.departments ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <Field label="Prioriteta">
          <select className="sl-input" value={f.priority} onChange={(e) => set("priority", e.target.value)}>
            {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
