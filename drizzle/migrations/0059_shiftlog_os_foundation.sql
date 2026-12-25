
-- ---------- access list ----------
CREATE TABLE public.shiftlog_members (
  user_id uuid PRIMARY KEY,
  role text NOT NULL DEFAULT 'manager' CHECK (role IN ('owner','manager')),
  display_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.shiftlog_members TO authenticated;
GRANT ALL ON public.shiftlog_members TO service_role;
ALTER TABLE public.shiftlog_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shiftlog members read own row" ON public.shiftlog_members
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.shiftlog_is_member() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.shiftlog_members where user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.shiftlog_is_member() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.shiftlog_is_member() TO authenticated, service_role;

-- ---------- reference data ----------
CREATE TABLE public.shiftlog_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  address text,
  lat double precision,
  lng double precision,
  phone text,
  email text,
  opening_hours text,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.shiftlog_departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort integer NOT NULL DEFAULT 0
);
CREATE TABLE public.shiftlog_work_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL REFERENCES public.shiftlog_locations(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort integer NOT NULL DEFAULT 0,
  UNIQUE (location_id, name)
);

-- ---------- employees ----------
CREATE TABLE public.shiftlog_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  position text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  phone text,
  email text,
  photo_path text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.shiftlog_employee_locations (
  employee_id uuid NOT NULL REFERENCES public.shiftlog_employees(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.shiftlog_locations(id) ON DELETE CASCADE,
  PRIMARY KEY (employee_id, location_id)
);
CREATE INDEX shiftlog_employee_locations_location_idx ON public.shiftlog_employee_locations (location_id);
CREATE TABLE public.shiftlog_employee_departments (
  employee_id uuid NOT NULL REFERENCES public.shiftlog_employees(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.shiftlog_departments(id) ON DELETE CASCADE,
  PRIMARY KEY (employee_id, department_id)
);
CREATE INDEX shiftlog_employee_departments_department_idx ON public.shiftlog_employee_departments (department_id);

-- ---------- shifts ----------
CREATE TABLE public.shiftlog_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.shiftlog_employees(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.shiftlog_locations(id) ON DELETE SET NULL,
  department_id uuid REFERENCES public.shiftlog_departments(id) ON DELETE SET NULL,
  position text,
  shift_date date NOT NULL,
  start_time time,
  end_time time,
  kind text NOT NULL DEFAULT 'work' CHECK (kind IN ('work','day_off','mandatory_off')),
  confirmed_present boolean NOT NULL DEFAULT false,
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'work' OR (start_time IS NOT NULL AND end_time IS NOT NULL))
);
CREATE INDEX shiftlog_shifts_date_location_idx ON public.shiftlog_shifts (shift_date, location_id);
CREATE INDEX shiftlog_shifts_employee_date_idx ON public.shiftlog_shifts (employee_id, shift_date);
CREATE INDEX shiftlog_shifts_department_idx ON public.shiftlog_shifts (department_id);
CREATE INDEX shiftlog_shifts_location_idx ON public.shiftlog_shifts (location_id);

-- ---------- incidents ----------
CREATE TABLE public.shiftlog_incident_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grp text NOT NULL CHECK (grp IN ('operations','team','safety','guest','positive')),
  name text NOT NULL,
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (grp, name)
);
CREATE SEQUENCE public.shiftlog_incident_seq;
CREATE TABLE public.shiftlog_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref text NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  location_id uuid REFERENCES public.shiftlog_locations(id) ON DELETE SET NULL,
  department_id uuid REFERENCES public.shiftlog_departments(id) ON DELETE SET NULL,
  zone_id uuid REFERENCES public.shiftlog_work_zones(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.shiftlog_incident_categories(id) ON DELETE SET NULL,
  description text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'observed' CHECK (source IN ('observed','reported')),
  impact text,
  action_taken text,
  responsible_employee_id uuid REFERENCES public.shiftlog_employees(id) ON DELETE SET NULL,
  follow_up_date date,
  follow_up_done boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','v_obravnavi','caka_na_ukrep','reseno','arhivirano')),
  lat double precision,
  lng double precision,
  gps_accuracy double precision,
  gps_captured_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shiftlog_incidents_occurred_idx ON public.shiftlog_incidents (occurred_at DESC, id);
CREATE INDEX shiftlog_incidents_status_idx ON public.shiftlog_incidents (status);
CREATE INDEX shiftlog_incidents_location_idx ON public.shiftlog_incidents (location_id);
CREATE INDEX shiftlog_incidents_department_idx ON public.shiftlog_incidents (department_id);
CREATE INDEX shiftlog_incidents_zone_idx ON public.shiftlog_incidents (zone_id);
CREATE INDEX shiftlog_incidents_category_idx ON public.shiftlog_incidents (category_id);
CREATE INDEX shiftlog_incidents_responsible_idx ON public.shiftlog_incidents (responsible_employee_id);
CREATE INDEX shiftlog_incidents_follow_up_idx ON public.shiftlog_incidents (follow_up_date) WHERE follow_up_date IS NOT NULL;

CREATE TABLE public.shiftlog_incident_people (
  incident_id uuid NOT NULL REFERENCES public.shiftlog_incidents(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.shiftlog_employees(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'involved' CHECK (role IN ('involved','witness')),
  presence text NOT NULL DEFAULT 'unknown' CHECK (presence IN ('scheduled','confirmed','unknown')),
  shift_id uuid REFERENCES public.shiftlog_shifts(id) ON DELETE SET NULL,
  PRIMARY KEY (incident_id, employee_id)
);
CREATE INDEX shiftlog_incident_people_employee_idx ON public.shiftlog_incident_people (employee_id);
CREATE INDEX shiftlog_incident_people_shift_idx ON public.shiftlog_incident_people (shift_id);

CREATE TABLE public.shiftlog_incident_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.shiftlog_incidents(id) ON DELETE CASCADE,
  path text NOT NULL,
  original_name text,
  description text,
  captured_at timestamptz,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  uploaded_by uuid
);
CREATE INDEX shiftlog_incident_photos_incident_idx ON public.shiftlog_incident_photos (incident_id);

-- ---------- tasks ----------
CREATE TABLE public.shiftlog_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  employee_id uuid REFERENCES public.shiftlog_employees(id) ON DELETE SET NULL,
  location_id uuid REFERENCES public.shiftlog_locations(id) ON DELETE SET NULL,
  department_id uuid REFERENCES public.shiftlog_departments(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
  due_date date,
  status text NOT NULL DEFAULT 'novo' CHECK (status IN ('novo','v_teku','caka','zakljuceno')),
  incident_id uuid REFERENCES public.shiftlog_incidents(id) ON DELETE SET NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX shiftlog_tasks_status_due_idx ON public.shiftlog_tasks (status, due_date);
CREATE INDEX shiftlog_tasks_employee_idx ON public.shiftlog_tasks (employee_id);
CREATE INDEX shiftlog_tasks_location_idx ON public.shiftlog_tasks (location_id);
CREATE INDEX shiftlog_tasks_department_idx ON public.shiftlog_tasks (department_id);
CREATE INDEX shiftlog_tasks_incident_idx ON public.shiftlog_tasks (incident_id);

-- ---------- change history ----------
CREATE TABLE public.shiftlog_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  row_id uuid,
  action text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  user_id uuid,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shiftlog_audit_logs_row_idx ON public.shiftlog_audit_logs (table_name, row_id, at DESC);
CREATE INDEX shiftlog_audit_logs_at_idx ON public.shiftlog_audit_logs (at DESC);

-- ---------- grants + RLS ----------
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.shiftlog_locations, public.shiftlog_departments, public.shiftlog_work_zones,
  public.shiftlog_employee_locations, public.shiftlog_employee_departments,
  public.shiftlog_shifts, public.shiftlog_incident_categories,
  public.shiftlog_incident_people, public.shiftlog_tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON
  public.shiftlog_employees, public.shiftlog_incidents, public.shiftlog_incident_photos TO authenticated;
GRANT SELECT ON public.shiftlog_audit_logs TO authenticated;
GRANT ALL ON
  public.shiftlog_locations, public.shiftlog_departments, public.shiftlog_work_zones,
  public.shiftlog_employees, public.shiftlog_employee_locations, public.shiftlog_employee_departments,
  public.shiftlog_shifts, public.shiftlog_incident_categories, public.shiftlog_incidents,
  public.shiftlog_incident_people, public.shiftlog_incident_photos, public.shiftlog_tasks,
  public.shiftlog_audit_logs TO service_role;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'shiftlog_locations','shiftlog_departments','shiftlog_work_zones','shiftlog_employees',
    'shiftlog_employee_locations','shiftlog_employee_departments','shiftlog_shifts',
    'shiftlog_incident_categories','shiftlog_incidents','shiftlog_incident_people',
    'shiftlog_incident_photos','shiftlog_tasks'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY "shiftlog members manage" ON public.%I FOR ALL TO authenticated USING ((select public.shiftlog_is_member())) WITH CHECK ((select public.shiftlog_is_member()))', t);
  END LOOP;
END $$;
ALTER TABLE public.shiftlog_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shiftlog members read history" ON public.shiftlog_audit_logs
  FOR SELECT TO authenticated USING ((select public.shiftlog_is_member()));

-- ---------- triggers ----------
CREATE FUNCTION public.shiftlog_stamp() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    IF TG_TABLE_NAME = 'shiftlog_incidents' THEN
      NEW.ref := 'INC-' || to_char(now() AT TIME ZONE 'Europe/Ljubljana', 'YYYY') || '-' ||
                 lpad(nextval('public.shiftlog_incident_seq')::text, 5, '0');
    END IF;
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    IF TG_TABLE_NAME = 'shiftlog_incidents' THEN NEW.ref := OLD.ref; END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER shiftlog_incidents_stamp BEFORE INSERT OR UPDATE ON public.shiftlog_incidents
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_stamp();
CREATE TRIGGER shiftlog_shifts_stamp BEFORE INSERT OR UPDATE ON public.shiftlog_shifts
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_stamp();
CREATE TRIGGER shiftlog_tasks_stamp BEFORE INSERT OR UPDATE ON public.shiftlog_tasks
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_stamp();

CREATE FUNCTION public.shiftlog_photo_stamp() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.uploaded_by := auth.uid();
  NEW.uploaded_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER shiftlog_incident_photos_stamp BEFORE INSERT ON public.shiftlog_incident_photos
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_photo_stamp();

CREATE FUNCTION public.shiftlog_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o jsonb; n jsonb; rid uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN o := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN n := to_jsonb(NEW); END IF;
  rid := coalesce(coalesce(n, o)->>'id', coalesce(n, o)->>'incident_id')::uuid;
  INSERT INTO public.shiftlog_audit_logs (table_name, row_id, action, old_data, new_data, user_id)
  VALUES (TG_TABLE_NAME, rid, TG_OP, o, n, auth.uid());
  RETURN NULL;
END $$;
CREATE TRIGGER shiftlog_employees_audit AFTER INSERT OR UPDATE OR DELETE ON public.shiftlog_employees
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_audit();
CREATE TRIGGER shiftlog_shifts_audit AFTER INSERT OR UPDATE OR DELETE ON public.shiftlog_shifts
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_audit();
CREATE TRIGGER shiftlog_incidents_audit AFTER INSERT OR UPDATE OR DELETE ON public.shiftlog_incidents
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_audit();
CREATE TRIGGER shiftlog_incident_people_audit AFTER INSERT OR UPDATE OR DELETE ON public.shiftlog_incident_people
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_audit();
CREATE TRIGGER shiftlog_tasks_audit AFTER INSERT OR UPDATE OR DELETE ON public.shiftlog_tasks
  FOR EACH ROW EXECUTE FUNCTION public.shiftlog_audit();

REVOKE EXECUTE ON FUNCTION public.shiftlog_stamp(), public.shiftlog_photo_stamp(), public.shiftlog_audit() FROM public, anon, authenticated;

-- ---------- private photo storage rules ----------
CREATE POLICY "shiftlog members read photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'shiftlog-photos' AND (select public.shiftlog_is_member()));
CREATE POLICY "shiftlog members add photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'shiftlog-photos' AND (select public.shiftlog_is_member()));

-- ---------- starting rows from the specification ----------
INSERT INTO public.shiftlog_members (user_id, role, display_name)
SELECT id, 'owner', 'Urban' FROM auth.users WHERE email = 'urban.bor.novak@gmail.com';

INSERT INTO public.shiftlog_locations (id, name, sort) VALUES
  ('5a000000-0000-4000-8000-000000000001', 'Aroma', 1),
  ('5a000000-0000-4000-8000-000000000002', 'Meat Point', 2);
INSERT INTO public.shiftlog_departments (id, name, sort) VALUES
  ('5d000000-0000-4000-8000-000000000001', 'Strežba', 1),
  ('5d000000-0000-4000-8000-000000000002', 'Kuhinja', 2),
  ('5d000000-0000-4000-8000-000000000003', 'Pizzerija', 3);

INSERT INTO public.shiftlog_work_zones (location_id, name, sort)
SELECT '5a000000-0000-4000-8000-000000000001', z.name, z.ord
FROM unnest(ARRAY['Glavni šank','Stranski šank','Rajon','Glavna jedilnica','Terasa','Kuhinja','Picerija','Pomivalnica','Skladišče','Vhod']) WITH ORDINALITY AS z(name, ord);
INSERT INTO public.shiftlog_work_zones (location_id, name, sort)
SELECT '5a000000-0000-4000-8000-000000000002', z.name, z.ord
FROM unnest(ARRAY['Glavni šank','Rajon','Glavna jedilnica','Terasa','Kuhinja','Pomivalnica','Skladišče','Vhod']) WITH ORDINALITY AS z(name, ord);

WITH e(full_name, dept) AS (VALUES
  ('Aleks Kozar','Strežba'),('Din Kalabič','Strežba'),('Iana Zablotskaia','Strežba'),('Igor Danylevych','Strežba'),
  ('Marlene Ivancic','Strežba'),('Naja Schottler','Strežba'),('Nik Prašnjak','Strežba'),('Urban Bor Novak','Strežba'),
  ('Žan Celarc','Strežba'),('Diana Kramar','Strežba'),('Jani Rakovec','Strežba'),
  ('Aman Hm','Kuhinja'),('Kuldeep Verma','Kuhinja'),('Md Rakib Hasan','Kuhinja'),('Milan Radonjić','Kuhinja'),
  ('Rabbi Easin','Kuhinja'),('Tadej Bor Bratko','Kuhinja'),('Žan Koražija Jereb','Kuhinja'),('Ajay Ajay','Kuhinja'),
  ('Maja Dimitrijević','Kuhinja'),
  ('Fahim Khan','Pizzerija'),('Plyush Panwar','Pizzerija')
), ins AS (
  INSERT INTO public.shiftlog_employees (full_name) SELECT full_name FROM e RETURNING id, full_name
)
INSERT INTO public.shiftlog_employee_departments (employee_id, department_id)
SELECT ins.id, d.id FROM ins JOIN e USING (full_name) JOIN public.shiftlog_departments d ON d.name = e.dept;

INSERT INTO public.shiftlog_incident_categories (grp, name, sort)
SELECT c.grp, c.name, row_number() OVER ()::int FROM (VALUES
  ('operations','Pogovarjanje med delom'),('operations','Neopravljene zadolžitve'),('operations','Nedokončano delo'),
  ('operations','Neenakomerna porazdelitev dela'),('operations','Neupoštevanje navodil'),('operations','Zamujanje'),
  ('operations','Predčasni odhod'),('operations','Slaba organizacija izmene'),
  ('team','Neprimerna komunikacija'),('team','Govorice in opravljanje'),('team','Napačno posredovane informacije'),
  ('team','Konflikt med sodelavci'),('team','Nespoštljivo vedenje'),('team','Izključevanje sodelavca'),
  ('team','Pomanjkanje sodelovanja'),
  ('safety','Slaba higiena'),('safety','Neurejen delovni prostor'),('safety','Kršitev higienskih postopkov'),
  ('safety','Varnostno tveganje'),('safety','Opaženo vedenje, ki lahko vpliva na varno opravljanje dela'),
  ('guest','Pritožba gosta'),('guest','Neprimeren odnos do gosta'),('guest','Pohvala gosta'),
  ('guest','Napaka pri naročilu'),('guest','Zamuda pri postrežbi'),
  ('positive','Pomoč sodelavcu'),('positive','Prevzem dodatnih nalog'),('positive','Odlična organizacija'),
  ('positive','Samoiniciativnost'),('positive','Profesionalna komunikacija'),('positive','Odličen odnos do gostov'),
  ('positive','Rešitev problema')
) AS c(grp, name);
