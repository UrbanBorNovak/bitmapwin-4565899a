import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeftRight, Camera, CheckCircle2, ClipboardList, Clock, ListChecks, Plus, Users } from "lucide-react";
import { useShiftlog } from "@/components/shiftlog/context";
import { ErrorNote, Loading } from "@/components/shiftlog/ui";
import { employeesQuery, incidentsQuery, refQuery, shiftsQuery, tasksQuery } from "@/lib/shiftlog/data";
import { groupOf, OPEN_INCIDENT_STATUSES } from "@/lib/shiftlog/labels";
import {
  fmtDate, fmtDateTime, fmtHours, greeting, hhmm, ljDate, ljTime, shiftCovers, shiftHours, weekdayIndex, WEEKDAYS,
} from "@/lib/shiftlog/time";

export const Route = createFileRoute("/shiftlog/")({ component: Dashboard });

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function Kpi({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: string | number; tone?: string }) {
  return (
    <div className="sl-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold sl-muted">{label}</span>
        <Icon size={16} className={tone ?? "text-(--sl-orange)"} />
      </div>
      <div className="mt-2 text-3xl font-bold tabular-nums">{value}</div>
    </div>
  );
}

function Dashboard() {
  const { displayName, locationId } = useShiftlog();
  const now = useNow();
  const today = ljDate(now);
  const time = ljTime(now);

  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);
  const shifts = useQuery(shiftsQuery(today, today));
  const incidents = useQuery(incidentsQuery);
  const tasks = useQuery(tasksQuery);

  const view = useMemo(() => {
    const inLoc = <R extends { location_id: string | null }>(r: R) => !locationId || r.location_id === locationId;
    const names = new Map((employees.data ?? []).map((e) => [e.id, e.full_name]));
    const cats = new Map((ref.data?.categories ?? []).map((c) => [c.id, c]));
    const work = (shifts.data ?? []).filter((s) => s.kind === "work" && inLoc(s));
    const onNow = work.filter((s) => shiftCovers(s.start_time, s.end_time, time));
    const inc = (incidents.data ?? []).filter(inLoc);
    const open = inc.filter(
      (i) => OPEN_INCIDENT_STATUSES.includes(i.status) && cats.get(i.category_id ?? "")?.grp !== "positive",
    );
    const followUps = inc.filter((i) => i.follow_up_date && !i.follow_up_done);
    const openTasks = (tasks.data ?? []).filter((t) => t.status !== "zakljuceno" && inLoc(t));
    const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < today);
    const overdueFollow = followUps.filter((i) => (i.follow_up_date ?? "") < today);
    const safety = open.filter((i) => cats.get(i.category_id ?? "")?.grp === "safety");

    const activity = [
      ...inc.map((i) => ({
        at: i.created_at,
        text: `${cats.get(i.category_id ?? "")?.name ?? "Zapis"} · ${i.ref}`,
        tone: groupOf(cats.get(i.category_id ?? "")?.grp)?.tone ?? "orange",
        kind: cats.get(i.category_id ?? "")?.grp === "positive" ? "Pozitiven prispevek" : "Nov incident",
      })),
      ...inc
        .filter((i) => i.status === "reseno")
        .map((i) => ({ at: i.updated_at, text: `${i.ref} rešen`, tone: "ok", kind: "Rešeno" })),
      ...(tasks.data ?? [])
        .filter((t) => t.completed_at && inLoc(t))
        .map((t) => ({ at: t.completed_at ?? t.updated_at, text: t.title, tone: "ok", kind: "Zaključena naloga" })),
    ]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, 8);

    return { names, cats, work, onNow, open, followUps, openTasks, overdueTasks, overdueFollow, safety, activity };
  }, [employees.data, ref.data, shifts.data, incidents.data, tasks.data, locationId, time, today]);

  const error = ref.error ?? employees.error ?? shifts.error ?? incidents.error ?? tasks.error;
  const loading = ref.isLoading || employees.isLoading || shifts.isLoading || incidents.isLoading || tasks.isLoading;
  const hours = view.work.reduce((sum, s) => sum + shiftHours(s.start_time, s.end_time), 0);
  const locName = ref.data?.locations.find((l) => l.id === locationId)?.name ?? "Vse lokacije";
  const first = displayName.split(" ")[0] ?? displayName;
  const priorityCount = view.overdueFollow.length + view.overdueTasks.length + view.safety.length;

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl">{greeting(Number(time.slice(0, 2)))}, {first}.</h1>
          <p className="mt-1 sl-muted">Pregled vaših gostinskih operacij.</p>
        </div>
        <div className="sl-card flex items-center gap-4 px-4 py-2.5">
          <div>
            <div className="text-xs sl-muted">{WEEKDAYS[weekdayIndex(today)]}, {fmtDate(today)}</div>
            <div className="text-xl font-bold tabular-nums">{ljTime(now, true)}</div>
          </div>
          <div className="border-l border-(--sl-line) pl-4">
            <div className="text-xs sl-muted">{locName}</div>
            <div className="font-semibold">
              {view.onNow.length > 0 ? (
                <span className="text-(--sl-ok)">Izmena poteka · {view.onNow.length}</span>
              ) : (
                <span className="sl-muted">Trenutno ni izmene</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2" aria-label="Hitra dejanja">
        <Link to="/shiftlog/incidenti" search={{ nov: true }} className="sl-btn sl-btn--primary"><Plus size={16} /> NOV INCIDENT</Link>
        <Link to="/shiftlog/naloge" search={{ nov: true }} className="sl-btn"><Plus size={16} /> NOVA NALOGA</Link>
        <Link to="/shiftlog/incidenti" search={{ nov: true }} className="sl-btn"><Camera size={16} /> FOTO ZAPIS</Link>
        <button type="button" className="sl-btn" disabled title="V pripravi"><ArrowLeftRight size={16} /> PREDAJA IZMENE</button>
        <button type="button" className="sl-btn" disabled title="V pripravi"><ClipboardList size={16} /> DNEVNI PREGLED</button>
      </section>

      {error ? <ErrorNote error={error} /> : null}
      {loading ? <Loading /> : (
        <>
          <section className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
            <Kpi icon={Users} label="Razporejeni danes" value={new Set(view.work.map((s) => s.employee_id)).size} />
            <Kpi icon={Clock} label="Trenutno v izmeni" value={view.onNow.length} />
            <Kpi icon={Clock} label="Skupaj ur danes" value={fmtHours(hours)} />
            <Kpi icon={AlertTriangle} label="Odprti incidenti" value={view.open.length} tone={view.open.length ? "text-(--sl-warn)" : "text-(--sl-ok)"} />
            <Kpi icon={CheckCircle2} label="Čakajoči ukrepi" value={view.followUps.length} />
            <Kpi icon={ListChecks} label="Odprte naloge" value={view.openTasks.length} />
          </section>

          <div className="grid gap-4 xl:grid-cols-3">
            <section className="sl-card p-4 xl:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base">Današnje operacije</h2>
                <Link to="/shiftlog/urniki" className="text-xs font-semibold text-(--sl-orange)">Odpri urnik</Link>
              </div>
              {view.work.length === 0 ? (
                <p className="sl-muted">Za danes še ni vpisanih izmen{locationId ? ` za ${locName}` : ""}.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {(ref.data?.departments ?? []).map((d) => {
                    const rows = view.work.filter((s) => s.department_id === d.id);
                    return (
                      <div key={d.id} className="rounded-xl border border-(--sl-line) p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-semibold">{d.name}</span>
                          <span className="sl-badge">{rows.length}</span>
                        </div>
                        {rows.length === 0 ? <p className="text-xs sl-muted">Brez razporejenih.</p> : (
                          <ul className="space-y-1.5 text-[13px]">
                            {rows.map((s) => (
                              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-2">
                                <span>{view.names.get(s.employee_id) ?? "—"}</span>
                                <span className="shrink-0 tabular-nums sl-muted">{hhmm(s.start_time)}–{hhmm(s.end_time)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                  {view.work.some((s) => !s.department_id) ? (
                    <div className="rounded-xl border border-(--sl-line) p-3">
                      <div className="mb-2 font-semibold">Brez oddelka</div>
                      <ul className="space-y-1.5 text-[13px]">
                        {view.work.filter((s) => !s.department_id).map((s) => (
                          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-2">
                            <span>{view.names.get(s.employee_id) ?? "—"}</span>
                            <span className="shrink-0 tabular-nums sl-muted">{hhmm(s.start_time)}–{hhmm(s.end_time)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </section>

            <section className="sl-card p-4">
              <h2 className="mb-3 text-base">Prednostna pozornost</h2>
              {priorityCount === 0 ? (
                <p className="sl-muted">Ni zapadlih ukrepov, nalog ali odprtih varnostnih zapisov.</p>
              ) : (
                <ul className="space-y-2 text-[13px]">
                  {view.safety.map((i) => (
                    <li key={`s${i.id}`} className="flex items-start gap-2">
                      <span className="sl-badge sl-tone-crit">Varnost</span>
                      <span className="min-w-0">{view.cats.get(i.category_id ?? "")?.name} · {i.ref}</span>
                    </li>
                  ))}
                  {view.overdueFollow.map((i) => (
                    <li key={`f${i.id}`} className="flex items-start gap-2">
                      <span className="sl-badge sl-tone-warn">Zapadel ukrep</span>
                      <span className="min-w-0">{i.ref} · rok {fmtDate(i.follow_up_date ?? "")}</span>
                    </li>
                  ))}
                  {view.overdueTasks.map((t) => (
                    <li key={`t${t.id}`} className="flex items-start gap-2">
                      <span className="sl-badge sl-tone-warn">Zapadla naloga</span>
                      <span className="min-w-0">{t.title} · rok {fmtDate(t.due_date ?? "")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="sl-card p-4">
            <h2 className="mb-3 text-base">Nedavna aktivnost</h2>
            {view.activity.length === 0 ? (
              <p className="sl-muted">Še ni zapisov. Prvi incident ali naloga se bo prikazala tukaj.</p>
            ) : (
              <ul className="divide-y divide-(--sl-line)">
                {view.activity.map((a, i) => (
                  <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`sl-badge sl-tone-${a.tone}`}>{a.kind}</span>
                      <span className="truncate">{a.text}</span>
                    </span>
                    <span className="tabular-nums sl-muted">{fmtDateTime(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
