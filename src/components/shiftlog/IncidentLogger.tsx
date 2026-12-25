import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ChevronDown, Images, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { employeesQuery, PHOTO_BUCKET, refQuery, shiftsQuery, worksAt } from "@/lib/shiftlog/data";
import { ACTIONS, GROUPS, IMPACTS, type CategoryGroup } from "@/lib/shiftlog/labels";
import { hhmm, ljDate, ljTime, ljToUtc, shiftCovers } from "@/lib/shiftlog/time";
import { useShiftlog } from "./context";
import { Field, Modal } from "./ui";

type Picked = { role: "involved" | "witness"; presence: "scheduled" | "confirmed" | "unknown"; shiftId: string | null };
type Photo = { file: File; url: string; description: string };
type Gps = { lat: number; lng: number; accuracy: number; at: string };

/** Quick entry: time and location are filled in, so a basic record needs a category, people and one sentence. */
export function IncidentLogger({ onClose }: { onClose: () => void }) {
  const { locationId: activeLocation } = useShiftlog();
  const qc = useQueryClient();
  const ref = useQuery(refQuery);
  const employees = useQuery(employeesQuery);

  const [date, setDate] = useState(() => ljDate());
  const [time, setTime] = useState(() => ljTime());
  const [locationId, setLocationId] = useState(activeLocation ?? "");
  const [group, setGroup] = useState<CategoryGroup>("operations");
  const [categoryId, setCategoryId] = useState("");
  const [picked, setPicked] = useState<Record<string, Picked>>({});
  const [showAll, setShowAll] = useState(false);
  const [source, setSource] = useState<"observed" | "reported">("observed");
  const [description, setDescription] = useState("");
  const [more, setMore] = useState(false);
  const [departmentId, setDepartmentId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [impact, setImpact] = useState("");
  const [action, setAction] = useState("");
  const [responsibleId, setResponsibleId] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [gps, setGps] = useState<Gps | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const shifts = useQuery(shiftsQuery(date, date));

  useEffect(() => {
    if (!locationId && ref.data?.locations[0]) setLocationId(ref.data.locations[0].id);
  }, [locationId, ref.data]);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const onShift = useMemo(() => {
    const map = new Map<string, { shiftId: string; confirmed: boolean; label: string }>();
    for (const s of shifts.data ?? []) {
      if (s.kind !== "work" || (s.location_id && s.location_id !== locationId)) continue;
      if (!shiftCovers(s.start_time, s.end_time, time)) continue;
      map.set(s.employee_id, { shiftId: s.id, confirmed: s.confirmed_present, label: `${hhmm(s.start_time)}–${hhmm(s.end_time)}` });
    }
    return map;
  }, [shifts.data, locationId, time]);

  const active = (employees.data ?? []).filter((e) => e.status === "active");
  const suggested = active.filter((e) => onShift.has(e.id));
  const others = active.filter((e) => !onShift.has(e.id) && worksAt(e, locationId || null));
  const names = new Map(active.map((e) => [e.id, e.full_name]));

  const togglePerson = (id: string) =>
    setPicked((p) => {
      if (p[id]) {
        const { [id]: _gone, ...rest } = p;
        return rest;
      }
      const s = onShift.get(id);
      return { ...p, [id]: { role: "involved", presence: s ? (s.confirmed ? "confirmed" : "scheduled") : "unknown", shiftId: s?.shiftId ?? null } };
    });
  const patchPerson = (id: string, patch: Partial<Picked>) =>
    setPicked((p) => (p[id] ? { ...p, [id]: { ...p[id], ...patch } } : p));

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files)
      .filter((f) => f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024)
      .map((file) => ({ file, url: URL.createObjectURL(file), description: "" }));
    if (next.length < files.length) toast("Nekatere datoteke niso bile dodane", { description: "Dovoljene so slike do 10 MB." });
    setPhotos((p) => [...p, ...next]);
  };

  const captureGps = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Ta naprava ne podpira lokacije");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy, at: new Date().toISOString() });
        setGpsBusy(false);
      },
      () => {
        toast.error("Lokacije ni bilo mogoče pridobiti", { description: "Preverite dovoljenje za lokacijo v brskalniku." });
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  const save = useMutation({
    mutationFn: async () => {
      const { data: inc, error } = await supabase
        .from("shiftlog_incidents")
        .insert({
          ref: "",
          occurred_at: ljToUtc(date, time).toISOString(),
          location_id: locationId || null,
          department_id: departmentId || null,
          zone_id: zoneId || null,
          category_id: categoryId,
          description: description.trim(),
          source,
          impact: impact || null,
          action_taken: action || null,
          responsible_employee_id: responsibleId || null,
          follow_up_date: followUp || null,
          lat: gps?.lat ?? null,
          lng: gps?.lng ?? null,
          gps_accuracy: gps?.accuracy ?? null,
          gps_captured_at: gps?.at ?? null,
        })
        .select("id, ref")
        .single();
      if (error) throw new Error(error.message);

      const people = Object.entries(picked).map(([employee_id, p]) => ({
        incident_id: inc.id, employee_id, role: p.role, presence: p.presence, shift_id: p.shiftId,
      }));
      if (people.length) {
        const res = await supabase.from("shiftlog_incident_people").insert(people);
        if (res.error) throw new Error(res.error.message);
      }

      let failedPhotos = 0;
      for (const p of photos) {
        const ext = (p.file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `incidents/${inc.id}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from(PHOTO_BUCKET).upload(path, p.file, { contentType: p.file.type });
        if (up.error) { failedPhotos++; continue; }
        const row = await supabase.from("shiftlog_incident_photos").insert({
          incident_id: inc.id,
          path,
          original_name: p.file.name,
          description: p.description.trim() || null,
          captured_at: p.file.lastModified ? new Date(p.file.lastModified).toISOString() : null,
        });
        if (row.error) failedPhotos++;
      }
      return { ref: inc.ref, failedPhotos };
    },
    onSuccess: async ({ ref: incRef, failedPhotos }) => {
      await qc.invalidateQueries({ queryKey: ["shiftlog", "incidents"] });
      if (failedPhotos) toast.error(`Zapis ${incRef} shranjen, fotografij ni bilo mogoče naložiti: ${failedPhotos}`);
      else toast.success(`Zapis ${incRef} shranjen`);
      onClose();
    },
    onError: (e) => toast.error("Shranjevanje ni uspelo", { description: e.message }),
  });

  const cats = (ref.data?.categories ?? []).filter((c) => c.grp === group);
  const zones = (ref.data?.zones ?? []).filter((z) => z.location_id === locationId);
  const pickedIds = Object.keys(picked);

  return (
    <Modal
      title="Nov incident"
      onClose={onClose}
      width={760}
      footer={
        <>
          <span className="mr-auto text-xs sl-muted">{categoryId ? "" : "Izberite kategorijo."}</span>
          <button type="button" className="sl-btn" onClick={onClose}>Prekliči</button>
          <button type="button" className="sl-btn sl-btn--primary" disabled={!categoryId || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? "Shranjujem …" : "Shrani zapis"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[150px_120px_minmax(0,1fr)]">
          <Field label="Datum"><input className="sl-input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
          <Field label="Ura"><input className="sl-input" type="time" value={time} onChange={(e) => e.target.value && setTime(e.target.value)} /></Field>
          <div className="col-span-2 sm:col-span-1">
            <span className="sl-label">Lokacija</span>
            <div className="flex flex-wrap gap-2">
              {(ref.data?.locations ?? []).map((l) => (
                <button key={l.id} type="button" className="sl-chip" aria-pressed={locationId === l.id} onClick={() => { setLocationId(l.id); setZoneId(""); }}>{l.name}</button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <span className="sl-label">Kategorija</span>
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {GROUPS.map((g) => (
              <button key={g.key} type="button" className={`sl-badge cursor-pointer py-1.5 ${group === g.key ? `sl-tone-${g.tone}` : ""}`} aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <button key={c.id} type="button" className="sl-chip" aria-pressed={categoryId === c.id} onClick={() => setCategoryId(c.id)}>{c.name}</button>
            ))}
          </div>
        </div>

        <div>
          <span className="sl-label">Zaposleni {suggested.length ? `· v izmeni ob ${time}` : ""}</span>
          {suggested.length === 0 ? <p className="mb-2 text-xs sl-muted">Ob tem času na tej lokaciji ni vpisanih izmen.</p> : null}
          <div className="flex flex-wrap gap-2">
            {suggested.map((e) => (
              <button key={e.id} type="button" className="sl-chip" aria-pressed={!!picked[e.id]} onClick={() => togglePerson(e.id)}>
                {e.full_name}
                <span className={`sl-badge ${onShift.get(e.id)?.confirmed ? "sl-tone-ok" : ""}`}>{onShift.get(e.id)?.confirmed ? "prisoten" : "razporejen"}</span>
              </button>
            ))}
            {(showAll || suggested.length === 0 ? others : others.filter((e) => picked[e.id])).map((e) => (
              <button key={e.id} type="button" className="sl-chip" aria-pressed={!!picked[e.id]} onClick={() => togglePerson(e.id)}>{e.full_name}</button>
            ))}
            {suggested.length > 0 ? (
              <button type="button" className="sl-chip border-dashed" onClick={() => setShowAll((v) => !v)}>{showAll ? "Skrij ostale" : "Ostali zaposleni"}</button>
            ) : null}
          </div>
          {pickedIds.length ? (
            <ul className="mt-3 space-y-1.5">
              {pickedIds.map((id) => (
                <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg border border-(--sl-line) px-3 py-1.5 text-[13px]">
                  <span className="truncate font-medium">{names.get(id)}</span>
                  <select className="sl-input min-h-8 w-auto py-1 text-xs" aria-label={`Vloga: ${names.get(id)}`} value={picked[id]?.role} onChange={(e) => patchPerson(id, { role: e.target.value === "witness" ? "witness" : "involved" })}>
                    <option value="involved">Vpleten</option>
                    <option value="witness">Priča</option>
                  </select>
                  <select className="sl-input min-h-8 w-auto py-1 text-xs" aria-label={`Prisotnost: ${names.get(id)}`} value={picked[id]?.presence} onChange={(e) => patchPerson(id, { presence: e.target.value as Picked["presence"] })}>
                    <option value="confirmed">Potrjeno prisoten</option>
                    <option value="scheduled">Razporejen</option>
                    <option value="unknown">Ni v urniku</option>
                  </select>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <div className="sl-seg mb-3" role="group" aria-label="Vir">
            <button type="button" aria-pressed={source === "observed"} onClick={() => setSource("observed")}>Neposredno opaženo</button>
            <button type="button" aria-pressed={source === "reported"} onClick={() => setSource("reported")}>Poročal drug</button>
          </div>
          <Field label="Kaj se je dejansko zgodilo?" hint="Samo dejstva: kaj, kdaj, kje. Brez sklepov o osebah.">
            <textarea className="sl-input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
          </Field>
        </div>

        <div>
          <span className="sl-label">Fotografije</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="sl-btn" onClick={() => cameraRef.current?.click()}><Camera size={15} /> FOTOGRAFIRAJ</button>
            <button type="button" className="sl-btn" onClick={() => galleryRef.current?.click()}><Images size={15} /> IZBERI IZ GALERIJE</button>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </div>
          {photos.length ? (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {photos.map((p, i) => (
                <li key={p.url} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-(--sl-line) p-2">
                  <img src={p.url} alt="" className="size-[72px] rounded-md object-cover" />
                  <input className="sl-input" placeholder="Opis fotografije" value={p.description} maxLength={300} onChange={(e) => setPhotos((list) => list.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                  <button type="button" className="sl-btn sl-btn--icon sl-btn--sm sl-btn--danger" aria-label="Odstrani fotografijo" onClick={() => { URL.revokeObjectURL(p.url); setPhotos((list) => list.filter((_, j) => j !== i)); }}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs sl-muted">Neobvezno. Izogibajte se fotografiranju prepoznavnih zaposlenih in gostov.</p>
          )}
        </div>

        <div className="rounded-xl border border-(--sl-line)">
          <button type="button" className="flex w-full items-center justify-between px-3 py-2.5 font-semibold" aria-expanded={more} onClick={() => setMore((v) => !v)}>
            Več podrobnosti <ChevronDown size={16} className={more ? "rotate-180" : ""} />
          </button>
          {more ? (
            <div className="grid gap-4 border-t border-(--sl-line) p-3 sm:grid-cols-2">
              <Field label="Oddelek">
                <select className="sl-input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                  <option value="">—</option>
                  {(ref.data?.departments ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>
              <Field label="Notranja cona">
                <select className="sl-input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                  <option value="">—</option>
                  {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </Field>
              <Field label="Vpliv">
                <select className="sl-input" value={impact} onChange={(e) => setImpact(e.target.value)}>
                  <option value="">—</option>
                  {IMPACTS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
              <Field label="Ukrep">
                <select className="sl-input" value={action} onChange={(e) => setAction(e.target.value)}>
                  <option value="">—</option>
                  {ACTIONS.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </Field>
              <Field label="Odgovorna oseba">
                <select className="sl-input" value={responsibleId} onChange={(e) => setResponsibleId(e.target.value)}>
                  <option value="">—</option>
                  {active.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                </select>
              </Field>
              <Field label="Datum nadaljnjega ukrepa"><input className="sl-input" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></Field>
              <div className="sm:col-span-2">
                <span className="sl-label">GPS točka (neobvezno)</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="sl-btn" disabled={gpsBusy} onClick={captureGps}><MapPin size={15} /> {gpsBusy ? "Iščem lokacijo …" : gps ? "Zajemi znova" : "Zajemi GPS"}</button>
                  {gps ? (
                    <>
                      <span className="text-xs tabular-nums sl-muted">{gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} · ±{Math.round(gps.accuracy)} m</span>
                      <button type="button" className="sl-btn sl-btn--sm" onClick={() => setGps(null)}>Odstrani</button>
                    </>
                  ) : <span className="text-xs sl-muted">Zajame se enkrat, samo ob pritisku na gumb.</span>}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
