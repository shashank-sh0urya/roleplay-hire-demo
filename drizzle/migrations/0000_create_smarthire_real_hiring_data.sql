CREATE TYPE public.app_role AS ENUM ('candidate', 'recruiter', 'admin');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  headline text,
  objective text,
  degree text,
  college text,
  graduation_year text,
  skills text[] NOT NULL DEFAULT '{}',
  languages text[] NOT NULL DEFAULT '{}',
  technologies text[] NOT NULL DEFAULT '{}',
  certifications text,
  projects text,
  experience text,
  preferred_role text,
  preferred_location text,
  expected_salary text,
  linkedin text,
  github text,
  avatar_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  name text NOT NULL,
  industry text NOT NULL DEFAULT '',
  size text NOT NULL DEFAULT '',
  website text,
  about text NOT NULL DEFAULT '',
  location_address text NOT NULL DEFAULT '',
  latitude numeric(9,6),
  longitude numeric(9,6),
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, name),
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
GRANT SELECT ON public.companies TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.companies TO authenticated;
GRANT ALL ON public.companies TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  employment_type text NOT NULL DEFAULT 'Full-time' CHECK (employment_type IN ('Full-time', 'Internship', 'Contract')),
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  experience_level text NOT NULL DEFAULT '',
  required_skills text[] NOT NULL DEFAULT '{}',
  qualification text NOT NULL DEFAULT '',
  openings integer NOT NULL DEFAULT 1 CHECK (openings > 0),
  application_deadline date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'closed')),
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)
);
GRANT SELECT ON public.jobs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.jobs TO authenticated;
GRANT ALL ON public.jobs TO service_role;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE RESTRICT,
  applicant_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  cover_letter text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Applied' CHECK (status IN ('Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected')),
  recruiter_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, applicant_id)
);
GRANT SELECT, INSERT ON public.applications TO authenticated;
GRANT UPDATE (status, recruiter_note) ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.application_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.application_messages TO authenticated;
GRANT ALL ON public.application_messages TO service_role;
ALTER TABLE public.application_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.shortlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, job_id)
);
GRANT SELECT, INSERT, DELETE ON public.shortlists TO authenticated;
GRANT ALL ON public.shortlists TO service_role;
ALTER TABLE public.shortlists ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE RESTRICT,
  candidate_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  recruiter_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  scheduled_at timestamptz NOT NULL,
  interview_type text NOT NULL CHECK (interview_type IN ('Online', 'Phone', 'In-person')),
  rounds text[] NOT NULL DEFAULT '{}',
  interviewer text NOT NULL DEFAULT '',
  hr_contact text NOT NULL DEFAULT '',
  meeting_link text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Confirmed', 'Completed', 'Cancelled')),
  candidate_confirmed boolean NOT NULL DEFAULT false,
  candidate_response text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.interviews TO authenticated;
GRANT UPDATE (scheduled_at, interview_type, rounds, interviewer, hr_contact, meeting_link, address, instructions, status) ON public.interviews TO authenticated;
GRANT ALL ON public.interviews TO service_role;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  kind text NOT NULL CHECK (kind IN ('job', 'application', 'interview', 'message', 'selection', 'system')),
  related_table text,
  related_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.roadmap_progress (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  day_number integer NOT NULL CHECK (day_number BETWEEN 1 AND 7),
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day_number)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_progress TO authenticated;
GRANT ALL ON public.roadmap_progress TO service_role;
ALTER TABLE public.roadmap_progress ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.chat_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  prompt text NOT NULL CHECK (length(prompt) <= 10000),
  response text NOT NULL CHECK (length(response) <= 20000),
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.chat_history TO authenticated;
GRANT ALL ON public.chat_history TO service_role;
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  original_name text NOT NULL,
  mime_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (storage_path LIKE user_id::text || '/%')
);
GRANT SELECT, INSERT, DELETE ON public.resumes TO authenticated;
GRANT ALL ON public.resumes TO service_role;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = _role
    );
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  assigned_role public.app_role;
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (NEW.id, lower(coalesce(NEW.email, '')), coalesce(NEW.raw_user_meta_data ->> 'full_name', ''))
  ON CONFLICT (user_id) DO NOTHING;

  assigned_role := CASE
    WHEN lower(coalesce(NEW.email, '')) = 'shivakumar10j.20@gmail.com' THEN 'admin'::public.app_role
    WHEN lower(coalesce(NEW.raw_user_meta_data ->> 'requested_role', 'candidate')) = 'recruiter' THEN 'recruiter'::public.app_role
    ELSE 'candidate'::public.app_role
  END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, assigned_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;
CREATE TRIGGER on_auth_user_created_smarthire
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.validate_application_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status AND NOT (
    (OLD.status = 'Applied' AND NEW.status IN ('Under Review', 'Shortlisted', 'Rejected')) OR
    (OLD.status = 'Under Review' AND NEW.status IN ('Shortlisted', 'Rejected')) OR
    (OLD.status = 'Shortlisted' AND NEW.status IN ('Interview Scheduled', 'Rejected')) OR
    (OLD.status = 'Interview Scheduled' AND NEW.status IN ('Selected', 'Rejected'))
  ) THEN
    RAISE EXCEPTION 'This application status change is not allowed';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  recruiter_id uuid;
  job_title text;
BEGIN
  SELECT j.owner_id, j.title INTO recruiter_id, job_title
  FROM public.jobs AS j WHERE j.id = NEW.job_id;
  INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
  VALUES (recruiter_id, 'New application received', 'A candidate applied for ' || job_title || '.', 'application', 'applications', NEW.id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_application_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  notice_title text;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    notice_title := CASE WHEN NEW.status = 'Selected' THEN 'You have been selected' ELSE 'Application update' END;
    INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
    VALUES (NEW.applicant_id, notice_title, 'Your application status changed to ' || NEW.status || '.', CASE WHEN NEW.status = 'Selected' THEN 'selection' ELSE 'application' END, 'applications', NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_application_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  recipient_id uuid;
BEGIN
  SELECT CASE WHEN NEW.sender_id = a.applicant_id THEN j.owner_id ELSE a.applicant_id END
    INTO recipient_id
  FROM public.applications AS a
  JOIN public.jobs AS j ON j.id = a.job_id
  WHERE a.id = NEW.application_id;
  INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
  VALUES (recipient_id, 'New hiring message', 'You received a new message about an application.', 'message', 'applications', NEW.application_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_interview_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
    VALUES (NEW.candidate_id, 'Interview scheduled', 'A recruiter scheduled an interview. Open your interview hub for details.', 'interview', 'interviews', NEW.id);
  ELSIF NEW.candidate_confirmed IS DISTINCT FROM OLD.candidate_confirmed AND NEW.candidate_confirmed THEN
    INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
    VALUES (NEW.recruiter_id, 'Interview confirmed', 'The candidate confirmed the interview.', 'interview', 'interviews', NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_interview(_interview_id uuid, _confirmed boolean, _response text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.interviews
  SET candidate_confirmed = _confirmed,
      candidate_response = nullif(trim(coalesce(_response, '')), ''),
      status = CASE WHEN _confirmed THEN 'Confirmed' ELSE 'Scheduled' END,
      updated_at = now()
  WHERE id = _interview_id AND candidate_id = (SELECT auth.uid());
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Interview not found for this account';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_interview(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_interview(uuid, boolean, text) TO authenticated;

CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER companies_set_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER jobs_set_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER applications_set_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER applications_validate_status BEFORE UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION public.validate_application_status_transition();
CREATE TRIGGER applications_notify_recruiter AFTER INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.notify_new_application();
CREATE TRIGGER applications_notify_candidate AFTER UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION public.notify_application_status_change();
CREATE TRIGGER messages_notify_participant AFTER INSERT ON public.application_messages FOR EACH ROW EXECUTE FUNCTION public.notify_application_message();
CREATE TRIGGER interviews_notify_participants AFTER INSERT OR UPDATE OF candidate_confirmed ON public.interviews FOR EACH ROW EXECUTE FUNCTION public.notify_interview_event();
CREATE TRIGGER interviews_set_updated_at BEFORE UPDATE ON public.interviews FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER roadmap_set_updated_at BEFORE UPDATE ON public.roadmap_progress FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "User roles readable by self or admins" ON public.user_roles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Profiles readable by owner, involved recruiter, or admin" ON public.profiles FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid()) OR
  public.has_role((SELECT auth.uid()), 'admin') OR
  EXISTS (
    SELECT 1 FROM public.applications AS a
    JOIN public.jobs AS j ON j.id = a.job_id
    WHERE a.applicant_id = profiles.user_id AND j.owner_id = (SELECT auth.uid())
  )
);
CREATE POLICY "Profiles editable by owner" ON public.profiles FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Public companies and owner companies readable" ON public.companies FOR SELECT TO anon, authenticated
USING (is_public OR owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Recruiters create owned companies" ON public.companies FOR INSERT TO authenticated
WITH CHECK (owner_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'recruiter'));
CREATE POLICY "Owners update companies" ON public.companies FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Owners delete companies without active job references" ON public.companies FOR DELETE TO authenticated
USING ((owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin')) AND NOT EXISTS (SELECT 1 FROM public.jobs WHERE company_id = companies.id));

CREATE POLICY "Published active jobs are public" ON public.jobs FOR SELECT TO anon, authenticated
USING ((status = 'active' AND published AND application_deadline >= current_date AND EXISTS (SELECT 1 FROM public.companies AS c WHERE c.id = jobs.company_id AND c.is_public)) OR owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Recruiters create jobs for their companies" ON public.jobs FOR INSERT TO authenticated
WITH CHECK (
  owner_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'recruiter') AND
  EXISTS (SELECT 1 FROM public.companies AS c WHERE c.id = jobs.company_id AND c.owner_id = (SELECT auth.uid()))
);
CREATE POLICY "Owners update jobs" ON public.jobs FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (
  (owner_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'recruiter') AND EXISTS (SELECT 1 FROM public.companies AS c WHERE c.id = jobs.company_id AND c.owner_id = (SELECT auth.uid()))) OR public.has_role((SELECT auth.uid()), 'admin')
);
CREATE POLICY "Owners delete jobs without applications" ON public.jobs FOR DELETE TO authenticated
USING ((owner_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin')) AND NOT EXISTS (SELECT 1 FROM public.applications WHERE job_id = jobs.id));

CREATE POLICY "Applicants and owning recruiters read applications" ON public.applications FOR SELECT TO authenticated
USING (
  applicant_id = (SELECT auth.uid()) OR
  public.has_role((SELECT auth.uid()), 'admin') OR
  EXISTS (SELECT 1 FROM public.jobs AS j WHERE j.id = applications.job_id AND j.owner_id = (SELECT auth.uid()))
);
CREATE POLICY "Candidates apply to currently open jobs" ON public.applications FOR INSERT TO authenticated
WITH CHECK (
  applicant_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'candidate') AND status = 'Applied' AND
  EXISTS (SELECT 1 FROM public.jobs AS j WHERE j.id = applications.job_id AND j.status = 'active' AND j.published AND j.application_deadline >= current_date)
);
CREATE POLICY "Owning recruiters update application decisions" ON public.applications FOR UPDATE TO authenticated
USING (public.has_role((SELECT auth.uid()), 'admin') OR EXISTS (SELECT 1 FROM public.jobs AS j WHERE j.id = applications.job_id AND j.owner_id = (SELECT auth.uid())))
WITH CHECK (public.has_role((SELECT auth.uid()), 'admin') OR EXISTS (SELECT 1 FROM public.jobs AS j WHERE j.id = applications.job_id AND j.owner_id = (SELECT auth.uid())));

CREATE POLICY "Application participants read messages" ON public.application_messages FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.applications AS a JOIN public.jobs AS j ON j.id = a.job_id
    WHERE a.id = application_messages.application_id AND (a.applicant_id = (SELECT auth.uid()) OR j.owner_id = (SELECT auth.uid()))
  ) OR public.has_role((SELECT auth.uid()), 'admin')
);
CREATE POLICY "Application participants send messages" ON public.application_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.applications AS a JOIN public.jobs AS j ON j.id = a.job_id
    WHERE a.id = application_messages.application_id AND a.status NOT IN ('Selected', 'Rejected')
      AND (a.applicant_id = (SELECT auth.uid()) OR j.owner_id = (SELECT auth.uid()))
  )
);

CREATE POLICY "Users manage their own shortlists" ON public.shortlists FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Candidates save open jobs" ON public.shortlists FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'candidate') AND EXISTS (SELECT 1 FROM public.jobs AS j WHERE j.id = shortlists.job_id AND j.status = 'active' AND j.published AND j.application_deadline >= current_date));
CREATE POLICY "Users remove their own shortlists" ON public.shortlists FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Interview participants read interviews" ON public.interviews FOR SELECT TO authenticated
USING (candidate_id = (SELECT auth.uid()) OR recruiter_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Owning recruiters schedule interviews" ON public.interviews FOR INSERT TO authenticated
WITH CHECK (
  recruiter_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'recruiter') AND
  EXISTS (SELECT 1 FROM public.applications AS a JOIN public.jobs AS j ON j.id = a.job_id WHERE a.id = interviews.application_id AND a.job_id = interviews.job_id AND a.applicant_id = interviews.candidate_id AND j.owner_id = (SELECT auth.uid()) AND a.status = 'Shortlisted')
);
CREATE POLICY "Owning recruiters update interviews" ON public.interviews FOR UPDATE TO authenticated
USING (recruiter_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'))
WITH CHECK (recruiter_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));

CREATE POLICY "Users read their own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Users mark their own notifications read" ON public.notifications FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users manage their own roadmap progress" ON public.roadmap_progress FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users manage their own chat history" ON public.chat_history FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Users manage their own resumes" ON public.resumes FOR ALL TO authenticated USING (user_id = (SELECT auth.uid()) AND storage_path LIKE user_id::text || '/%') WITH CHECK (user_id = (SELECT auth.uid()) AND storage_path LIKE user_id::text || '/%');

CREATE POLICY "Users access only their candidate files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'candidate-files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users upload only to their candidate folder" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'candidate-files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users update only their candidate files" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'candidate-files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)
WITH CHECK (bucket_id = 'candidate-files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Users delete only their candidate files" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'candidate-files' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role FROM auth.users WHERE lower(email) = 'shivakumar10j.20@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

ALTER PUBLICATION supabase_realtime ADD TABLE public.applications, public.application_messages, public.interviews, public.notifications;