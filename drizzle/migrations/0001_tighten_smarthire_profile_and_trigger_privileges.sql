REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, phone, headline, objective, degree, college, graduation_year, skills, languages, technologies, certifications, projects, experience, preferred_role, preferred_location, expected_salary, linkedin, github, avatar_path) ON public.profiles TO authenticated;

REVOKE EXECUTE ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_application() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_application_status_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_application_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_interview_event() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.confirm_interview(uuid, boolean, text) FROM anon;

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
    UPDATE public.applications
    SET status = 'Interview Scheduled', updated_at = now()
    WHERE id = NEW.application_id AND status = 'Shortlisted';
  ELSIF NEW.candidate_confirmed IS DISTINCT FROM OLD.candidate_confirmed AND NEW.candidate_confirmed THEN
    INSERT INTO public.notifications (user_id, title, detail, kind, related_table, related_id)
    VALUES (NEW.recruiter_id, 'Interview confirmed', 'The candidate confirmed the interview.', 'interview', 'interviews', NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_interview_event() FROM PUBLIC, anon, authenticated;