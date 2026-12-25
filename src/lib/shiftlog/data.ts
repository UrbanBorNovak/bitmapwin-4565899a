import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

/** Browser reads for SHIFTLOG OS. Every table is closed to everyone except people on the access list. */

type T = Database["public"]["Tables"];
export type Location = T["shiftlog_locations"]["Row"];
export type Department = T["shiftlog_departments"]["Row"];
export type Zone = T["shiftlog_work_zones"]["Row"];
export type Category = T["shiftlog_incident_categories"]["Row"];
export type Shift = T["shiftlog_shifts"]["Row"];
export type Task = T["shiftlog_tasks"]["Row"];
export type AuditLog = T["shiftlog_audit_logs"]["Row"];
export type Employee = T["shiftlog_employees"]["Row"] & { departmentIds: string[]; locationIds: string[] };
export type IncidentPerson = Pick<T["shiftlog_incident_people"]["Row"], "employee_id" | "role" | "presence">;
export type IncidentPhoto = Pick<
  T["shiftlog_incident_photos"]["Row"],
  "id" | "path" | "description" | "original_name" | "captured_at"
>;
export type Incident = T["shiftlog_incidents"]["Row"] & { people: IncidentPerson[]; photos: IncidentPhoto[] };

export const PHOTO_BUCKET = "shiftlog-photos";

function must<D>(res: { data: D | null; error: { message: string } | null }): D {
  if (res.error) throw new Error(res.error.message);
  return res.data as D;
}

export const memberQuery = (userId: string) =>
  queryOptions({
    queryKey: ["shiftlog", "member", userId],
    queryFn: async (): Promise<{ role: string; display_name: string } | null> => {
      const { data, error } = await supabase
        .from("shiftlog_members")
        .select("role, display_name")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    staleTime: 5 * 60_000,
  });

export const refQuery = queryOptions({
  queryKey: ["shiftlog", "ref"],
  queryFn: async () => {
    const [locations, departments, zones, categories] = await Promise.all([
      supabase.from("shiftlog_locations").select("*").order("sort"),
      supabase.from("shiftlog_departments").select("*").order("sort"),
      supabase.from("shiftlog_work_zones").select("*").order("sort"),
      supabase.from("shiftlog_incident_categories").select("*").eq("active", true).order("sort"),
    ]);
    return {
      locations: must(locations),
      departments: must(departments),
      zones: must(zones),
      categories: must(categories),
    };
  },
  staleTime: 5 * 60_000,
});

export const employeesQuery = queryOptions({
  queryKey: ["shiftlog", "employees"],
  queryFn: async (): Promise<Employee[]> => {
    const rows = must(
      await supabase
        .from("shiftlog_employees")
        .select("*, shiftlog_employee_departments(department_id), shiftlog_employee_locations(location_id)")
        .order("full_name"),
    );
    return rows.map(({ shiftlog_employee_departments: d, shiftlog_employee_locations: l, ...e }) => ({
      ...e,
      departmentIds: d.map((x) => x.department_id),
      locationIds: l.map((x) => x.location_id),
    }));
  },
});

export const shiftsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["shiftlog", "shifts", from, to],
    queryFn: async (): Promise<Shift[]> =>
      must(
        await supabase
          .from("shiftlog_shifts")
          .select("*")
          .gte("shift_date", from)
          .lte("shift_date", to)
          .order("shift_date")
          .order("start_time")
          .order("id"),
      ),
  });

export const incidentsQuery = queryOptions({
  queryKey: ["shiftlog", "incidents"],
  queryFn: async (): Promise<Incident[]> => {
    const rows = must(
      await supabase
        .from("shiftlog_incidents")
        .select(
          "*, shiftlog_incident_people(employee_id, role, presence), shiftlog_incident_photos(id, path, description, original_name, captured_at)",
        )
        .order("occurred_at", { ascending: false })
        .order("id")
        .limit(300),
    );
    return rows.map(({ shiftlog_incident_people: people, shiftlog_incident_photos: photos, ...i }) => ({
      ...i,
      people,
      photos,
    }));
  },
});

export const tasksQuery = queryOptions({
  queryKey: ["shiftlog", "tasks"],
  queryFn: async (): Promise<Task[]> =>
    must(await supabase.from("shiftlog_tasks").select("*").order("created_at", { ascending: false }).order("id").limit(500)),
});

export const auditQuery = (table: string, rowId: string) =>
  queryOptions({
    queryKey: ["shiftlog", "audit", table, rowId],
    queryFn: async (): Promise<AuditLog[]> =>
      must(
        await supabase
          .from("shiftlog_audit_logs")
          .select("*")
          .eq("table_name", table)
          .eq("row_id", rowId)
          .order("at", { ascending: false })
          .limit(50),
      ),
  });

/** Short-lived private link for a stored photo. */
export async function photoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, 600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

/** An employee with no location set can be scheduled at every location. */
export function worksAt(e: Employee, locationId: string | null): boolean {
  return !locationId || e.locationIds.length === 0 || e.locationIds.includes(locationId);
}
