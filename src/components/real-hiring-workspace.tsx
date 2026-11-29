import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Bell, Building2, CalendarDays, Check, ExternalLink, FileText, MapPin, MessageSquareText, Search, Send, ShieldCheck, Upload, Users } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { canApplyToJob, canTransitionApplication, getAllowedApplicationTransitions } from "@/lib/hiring-rules";
import { useSmartHireAuth } from "@/components/smart-hire-auth-provider";

type TableName = keyof Database["public"]["Tables"];
type Row<T extends TableName> = Database["public"]["Tables"][T]["Row"];
type JobRow = Row<"jobs">;
type CompanyRow = Row<"companies">;
type ApplicationRow = Row<"applications">;
type InterviewRow = Row<"interviews">;
type ProfileRow = Row<"profiles">;
type NotificationRow = Row<"notifications">;
type ResumeRow = Row<"resumes">;

interface ProfileForm {
  full_name: string;
  phone: string;
  headline: string;
  objective: string;
  degree: string;
  college: string;
  graduation_year: string;
  preferred_role: string;
  preferred_location: string;
  expected_salary: string;
  skills: string;
  linkedin: string;
  github: string;
}

const emptyProfile: ProfileForm = {
  full_name: "",
  phone: "",
  headline: "",
  objective: "",
  degree: "",
  college: "",
  graduation_year: "",
  preferred_role: "",
  preferred_location: "",
  expected_salary: "",
  skills: "",
  linkedin: "",
  github: "",
};

const applicationStatuses = ["Applied", "Under Review", "Shortlisted", "Interview Scheduled", "Selected", "Rejected"] as const;

export function RealHiringWorkspace({ view }: { view: string }) {
  const { user, role, loading } = useSmartHireAuth();
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profileForm, setProfileForm] = useState<ProfileForm>(emptyProfile);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [interviews, setInterviews] = useState<InterviewRow[]>([]);
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [resumeUrls, setResumeUrls] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loadingData, setLoadingData] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeThread, setActiveThread] = useState("");
  const [threadRows, setThreadRows] = useState<Row<"application_messages">[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [scheduleApplicationId, setScheduleApplicationId] = useState("");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleType, setScheduleType] = useState<"Online" | "Phone" | "In-person">("Online");
  const [scheduleLink, setScheduleLink] = useState("");
  const [scheduleAddress, setScheduleAddress] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyIndustry, setCompanyIndustry] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [jobCompanyId, setJobCompanyId] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobDeadline, setJobDeadline] = useState("");
  const [jobSkills, setJobSkills] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    if (!user) {
      setLoadingData(false);
      return;
    }

    let active = true;
    setLoadingData(true);
    setError("");

    void Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("profiles").select("*").order("full_name"),
      supabase.from("jobs").select("*").order("created_at", { ascending: false }),
      supabase.from("companies").select("*").order("name"),
      supabase.from("applications").select("*").order("created_at", { ascending: false }),
      supabase.from("interviews").select("*").order("scheduled_at", { ascending: true }),
      supabase.from("shortlists").select("job_id").eq("user_id", user.id),
      supabase.from("notifications").select("*").order("created_at", { ascending: false }),
      supabase.from("resumes").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]).then(([profileResult, profilesResult, jobsResult, companiesResult, applicationsResult, interviewsResult, shortlistsResult, notificationsResult, resumesResult]) => {
      if (!active) return;
      const failed = [profileResult, profilesResult, jobsResult, companiesResult, applicationsResult, interviewsResult, shortlistsResult, notificationsResult, resumesResult].find((item) => item.error);
      if (failed?.error) {
        setError(failed.error.message);
        setLoadingData(false);
        return;
      }

      setProfile(profileResult.data);
      setProfileForm(profileResult.data ? {
        full_name: profileResult.data.full_name,
        phone: profileResult.data.phone ?? "",
        headline: profileResult.data.headline ?? "",
        objective: profileResult.data.objective ?? "",
        degree: profileResult.data.degree ?? "",
        college: profileResult.data.college ?? "",
        graduation_year: profileResult.data.graduation_year ?? "",
        preferred_role: profileResult.data.preferred_role ?? "",
        preferred_location: profileResult.data.preferred_location ?? "",
        expected_salary: profileResult.data.expected_salary ?? "",
        skills: profileResult.data.skills.join(", "),
        linkedin: profileResult.data.linkedin ?? "",
        github: profileResult.data.github ?? "",
      } : emptyProfile);
      setProfiles(profilesResult.data ?? []);
      setJobs(jobsResult.data ?? []);
      setCompanies(companiesResult.data ?? []);
      setApplications(applicationsResult.data ?? []);
      setInterviews(interviewsResult.data ?? []);
      setShortlistIds((shortlistsResult.data ?? []).map((item) => item.job_id));
      setNotifications(notificationsResult.data ?? []);
      setResumes(resumesResult.data ?? []);
      setLoadingData(false);
    }).catch((loadError: unknown) => {
      if (!active) return;
      setError(loadError instanceof Error ? loadError.message : "Unable to load account data.");
      setLoadingData(false);
    });

    return () => {
      active = false;
    };
  }, [refreshKey, user?.id]);

  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const updateData = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(refresh, 180);
    };
    const channel = supabase
      .channel(`smarthire-notifications-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, updateData)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, updateData)
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [refresh, user?.id]);

  useEffect(() => {
    const path = profile?.avatar_path;
    if (!path) {
      setAvatarUrl("");
      return;
    }
    let active = true;
    void supabase.storage.from("candidate-files").createSignedUrl(path, 300).then(({ data }) => {
      if (active) setAvatarUrl(data?.signedUrl ?? "");
    });
    return () => {
      active = false;
    };
  }, [profile?.avatar_path]);

  useEffect(() => {
    let active = true;
    void Promise.all(resumes.map(async (resume) => {
      const { data } = await supabase.storage.from("candidate-files").createSignedUrl(resume.storage_path, 300);
      return [resume.id, data?.signedUrl ?? ""] as const;
    })).then((entries) => {
      if (active) setResumeUrls(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [resumes]);

  const companyById = useMemo(() => new Map(companies.map((company) => [company.id, company])), [companies]);
  const jobById = useMemo(() => new Map(jobs.map((job) => [job.id, job])), [jobs]);
  const profileById = useMemo(() => new Map(profiles.map((item) => [item.user_id, item])), [profiles]);
  const ownCompanies = useMemo(() => companies.filter((company) => company.owner_id === user?.id), [companies, user?.id]);
  const visibleJobs = useMemo(() => jobs.filter((job) => {
    const company = companyById.get(job.company_id);
    const matchesText = `${job.title} ${job.location} ${company?.name ?? ""} ${job.required_skills.join(" ")}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && job.status === "active" && job.published && job.application_deadline >= new Date().toISOString().slice(0, 10);
  }), [companyById, jobs, search]);

  async function runAction(action: () => Promise<void>, successMessage?: string) {
    setBusy(true);
    try {
      await action();
      if (successMessage) toast.success(successMessage);
      refresh();
    } catch (actionError) {
      toast.error(actionError instanceof Error ? actionError.message : "The change could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    await runAction(async () => {
      const { error: saveError } = await supabase.from("profiles").update({
        full_name: profileForm.full_name.trim(),
        phone: profileForm.phone.trim(),
        headline: profileForm.headline.trim(),
        objective: profileForm.objective.trim(),
        degree: profileForm.degree.trim(),
        college: profileForm.college.trim(),
        graduation_year: profileForm.graduation_year.trim(),
        preferred_role: profileForm.preferred_role.trim(),
        preferred_location: profileForm.preferred_location.trim(),
        expected_salary: profileForm.expected_salary.trim(),
        skills: profileForm.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
        linkedin: profileForm.linkedin.trim(),
        github: profileForm.github.trim(),
      }).eq("user_id", user.id);
      if (saveError) throw saveError;
    }, "Profile saved to your account.");
  }

  async function uploadAvatar(file: File | undefined) {
    if (!user || !file) return;
    await runAction(async () => {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "png";
      const path = `${user.id}/avatar-${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("candidate-files").upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { error: profileError } = await supabase.from("profiles").update({ avatar_path: path }).eq("user_id", user.id);
      if (profileError) throw profileError;
    }, "Profile photo saved privately.");
  }

  async function uploadResume(file: File | undefined) {
    if (!user || !file) return;
    await runAction(async () => {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120);
      const path = `${user.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("candidate-files").upload(path, file, { upsert: false });
      if (uploadError) throw uploadError;
      const { error: recordError } = await supabase.from("resumes").insert({
        user_id: user.id,
        storage_path: path,
        original_name: file.name,
        mime_type: file.type,
      });
      if (recordError) {
        await supabase.storage.from("candidate-files").remove([path]);
        throw recordError;
      }
    }, "Resume saved privately.");
  }

  async function applyToJob(jobId: string) {
    if (!user || role !== "candidate") return;
    const job = jobById.get(jobId);
    if (!job) return;
    const alreadyApplied = applications.some((application) => application.job_id === jobId);
    if (!canApplyToJob(job.application_deadline, alreadyApplied, new Date().toISOString().slice(0, 10))) {
      toast.error(alreadyApplied ? "You already applied for this role." : "This role is past its application deadline.");
      return;
    }
    await runAction(async () => {
      const { error: applyError } = await supabase.from("applications").insert({ job_id: jobId, applicant_id: user.id });
      if (applyError) throw applyError;
    }, "Application submitted.");
  }

  async function toggleShortlist(jobId: string) {
    if (!user || role !== "candidate") return;
    await runAction(async () => {
      const isSaved = shortlistIds.includes(jobId);
      const result = isSaved
        ? await supabase.from("shortlists").delete().eq("user_id", user.id).eq("job_id", jobId)
        : await supabase.from("shortlists").insert({ user_id: user.id, job_id: jobId });
      if (result.error) throw result.error;
    }, shortlistIds.includes(jobId) ? "Removed from shortlist." : "Added to shortlist.");
  }

  async function changeApplicationStatus(application: ApplicationRow, nextStatus: string) {
    if (!canTransitionApplication(application.status, nextStatus)) {
      toast.error("That status change is not available.");
      return;
    }
    await runAction(async () => {
      const { error: updateError } = await supabase.from("applications").update({ status: nextStatus }).eq("id", application.id);
      if (updateError) throw updateError;
    }, "Application status updated.");
  }

  async function openConversation(applicationId: string) {
    const { data, error: loadError } = await supabase.from("application_messages").select("*").eq("application_id", applicationId).order("created_at");
    if (loadError) {
      toast.error(loadError.message);
      return;
    }
    setActiveThread(applicationId);
    setThreadRows(data ?? []);
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !activeThread || !messageDraft.trim()) return;
    const body = messageDraft.trim();
    await runAction(async () => {
      const { error: sendError } = await supabase.from("application_messages").insert({
        application_id: activeThread,
        sender_id: user.id,
        body,
      });
      if (sendError) throw sendError;
      const { data, error: loadError } = await supabase.from("application_messages").select("*").eq("application_id", activeThread).order("created_at");
      if (loadError) throw loadError;
      setThreadRows(data ?? []);
      setMessageDraft("");
    }, "Message sent.");
  }

  async function scheduleInterview(application: ApplicationRow) {
    if (!user || !scheduleDate) {
      toast.error("Choose an interview date and time first.");
      return;
    }
    const job = jobById.get(application.job_id);
    if (!job) return;
    await runAction(async () => {
      const { error: scheduleError } = await supabase.from("interviews").insert({
        application_id: application.id,
        job_id: job.id,
        candidate_id: application.applicant_id,
        recruiter_id: user.id,
        scheduled_at: new Date(scheduleDate).toISOString(),
        interview_type: scheduleType,
        meeting_link: scheduleLink.trim(),
        address: scheduleAddress.trim(),
      });
      if (scheduleError) throw scheduleError;
      setScheduleApplicationId("");
      setScheduleDate("");
      setScheduleLink("");
      setScheduleAddress("");
    }, "Interview scheduled and candidate notified.");
  }

  async function confirmInterview(interviewId: string) {
    await runAction(async () => {
      const { error: confirmError } = await supabase.rpc("confirm_interview", {
        _interview_id: interviewId,
        _confirmed: true,
        _response: "",
      });
      if (confirmError) throw confirmError;
    }, "Interview confirmed.");
  }

  async function markNotificationRead(notificationId: string) {
    await runAction(async () => {
      const { error: updateError } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", notificationId);
      if (updateError) throw updateError;
    });
  }

  async function createCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !companyName.trim()) return;
    await runAction(async () => {
      const { error: createError } = await supabase.from("companies").insert({
        owner_id: user.id,
        name: companyName.trim(),
        industry: companyIndustry.trim(),
        location_address: companyAddress.trim(),
      });
      if (createError) throw createError;
      setCompanyName("");
      setCompanyIndustry("");
      setCompanyAddress("");
    }, "Company profile created.");
  }

  async function createJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !jobCompanyId || !jobTitle.trim() || !jobDeadline) return;
    await runAction(async () => {
      const { error: createError } = await supabase.from("jobs").insert({
        owner_id: user.id,
        company_id: jobCompanyId,
        title: jobTitle.trim(),
        description: jobDescription.trim(),
        location: jobLocation.trim(),
        required_skills: jobSkills.split(",").map((skill) => skill.trim()).filter(Boolean),
        application_deadline: jobDeadline,
        status: "active",
        published: true,
      });
      if (createError) throw createError;
      setJobTitle("");
      setJobLocation("");
      setJobSkills("");
      setJobDescription("");
    }, "Opening published.");
  }

  if (loading) return <p className="real-empty-state">Checking your account…</p>;
  if (!user) {
    return <AccessPrompt title="Sign in to use real hiring data" detail="Your sample workspace remains available separately. Sign in to manage account-linked profiles, openings, applications, and interviews." />;
  }
  if (loading || loadingData) return <p className="real-empty-state">Loading your account records…</p>;
  if (error) return <div className="real-error" role="alert"><strong>Your account data could not be loaded.</strong><p>{error}</p><Button variant="outline" onClick={refresh}>Try again</Button></div>;
  if (view === "admin" && role !== "admin") return <AccessPrompt title="Administrator access required" detail="This area is available only to the initial authorized administrator." />;
  if (view === "recruiter" && role !== "recruiter" && role !== "admin") return <AccessPrompt title="Recruiter account required" detail="Create or sign in with a recruiter account to manage real companies, openings, and applicants." />;

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const unreadCount = notifications.filter((item) => !item.read_at).length;

  return (
    <div className="real-workspace">
      <div className="real-toolbar">
        <div>
          <p className="eyebrow">CONNECTED ACCOUNT · {today}</p>
          <h2>{profile?.full_name ? `Welcome, ${profile.full_name.split(" ")[0]}` : "Your SmartHire account"}</h2>
        </div>
        <div className="real-toolbar-actions">
          <Badge variant="outline" className="real-status-badge">{role === "admin" ? "ADMIN" : role === "recruiter" ? "RECRUITER" : "CANDIDATE"}</Badge>
          {unreadCount > 0 && <span className="real-unread-count"><Bell size={14} />{unreadCount} new</span>}
        </div>
      </div>

      {view === "dashboard" && <DashboardRealView role={role} profile={profile} applications={applications} interviews={interviews} jobs={jobs} />}
      {view === "discover" && <JobsRealView jobs={visibleJobs} companies={companyById} role={role} applications={applications} shortlistIds={shortlistIds} search={search} setSearch={setSearch} onApply={applyToJob} onShortlist={toggleShortlist} busy={busy} />}
      {view === "shortlist" && <JobsRealView jobs={jobs.filter((job) => shortlistIds.includes(job.id))} companies={companyById} role={role} applications={applications} shortlistIds={shortlistIds} search={search} setSearch={setSearch} onApply={applyToJob} onShortlist={toggleShortlist} busy={busy} />}
      {view === "applications" && <ApplicationsRealView
        role={role}
        applications={applications}
        jobs={jobById}
        companies={companyById}
        profiles={profileById}
        activeThread={activeThread}
        threadRows={threadRows}
        messageDraft={messageDraft}
        setMessageDraft={setMessageDraft}
        onOpenThread={openConversation}
        onSendMessage={sendMessage}
        onChangeStatus={changeApplicationStatus}
        scheduleApplicationId={scheduleApplicationId}
        setScheduleApplicationId={setScheduleApplicationId}
        scheduleDate={scheduleDate}
        setScheduleDate={setScheduleDate}
        scheduleType={scheduleType}
        setScheduleType={setScheduleType}
        scheduleLink={scheduleLink}
        setScheduleLink={setScheduleLink}
        scheduleAddress={scheduleAddress}
        setScheduleAddress={setScheduleAddress}
        onSchedule={scheduleInterview}
        busy={busy}
      />}
      {view === "recruiter" && <RecruiterRealView
        userId={user.id}
        companies={companies}
        jobs={jobs}
        applications={applications}
        jobById={jobById}
        companyById={companyById}
        profiles={profileById}
        busy={busy}
        onCreateCompany={createCompany}
        onCreateJob={createJob}
        companyName={companyName}
        setCompanyName={setCompanyName}
        companyIndustry={companyIndustry}
        setCompanyIndustry={setCompanyIndustry}
        companyAddress={companyAddress}
        setCompanyAddress={setCompanyAddress}
        jobTitle={jobTitle}
        setJobTitle={setJobTitle}
        jobCompanyId={jobCompanyId}
        setJobCompanyId={setJobCompanyId}
        jobLocation={jobLocation}
        setJobLocation={setJobLocation}
        jobDeadline={jobDeadline}
        setJobDeadline={setJobDeadline}
        jobSkills={jobSkills}
        setJobSkills={setJobSkills}
        jobDescription={jobDescription}
        setJobDescription={setJobDescription}
      />}
      {view === "interviews" && <InterviewsRealView interviews={interviews} jobs={jobById} companies={companyById} role={role} userId={user.id} onConfirm={confirmInterview} busy={busy} />}
      {view === "companies" && <CompaniesRealView companies={companies} />}
      {view === "notifications" && <NotificationsRealView notifications={notifications} onRead={markNotificationRead} busy={busy} />}
      {view === "profile" && <ProfileRealView profile={profile} form={profileForm} setForm={setProfileForm} resumes={resumes} resumeUrls={resumeUrls} avatarUrl={avatarUrl} onSave={saveProfile} onAvatar={(file) => void uploadAvatar(file)} onResume={(file) => void uploadResume(file)} busy={busy} />}
      {view === "admin" && <AdminRealView profiles={profiles} role={role} />}
      {["preparation", "hiremate", "mock-interview", "resume-assistant"].includes(view) && <DemoModuleNotice view={view} />}
      {view !== "dashboard" && view !== "discover" && view !== "shortlist" && view !== "applications" && view !== "recruiter" && view !== "interviews" && view !== "companies" && view !== "notifications" && view !== "profile" && view !== "admin" && !["preparation", "hiremate", "mock-interview", "resume-assistant"].includes(view) && <AccessPrompt title="This workspace page is not available" detail="Choose a SmartHire page from the navigation." />}
    </div>
  );
}

function DashboardRealView({ role, profile, applications, interviews, jobs }: { role: string | null; profile: ProfileRow | null; applications: ApplicationRow[]; interviews: InterviewRow[]; jobs: JobRow[] }) {
  const userJobs = jobs.filter((job) => job.owner_id === profile?.user_id && job.published && job.status === "active");
  const activeApplications = applications.filter((application) => !["Selected", "Rejected"].includes(application.status));
  return <section className="real-page-section">
    <div className="real-stats-grid">
      <Stat label={role === "recruiter" ? "Active openings" : "Open applications"} value={role === "recruiter" ? userJobs.length : activeApplications.length} icon={role === "recruiter" ? Building2 : Users} />
      <Stat label="Interviews" value={interviews.length} icon={CalendarDays} />
      <Stat label="Profile" value={profile?.full_name ? "Saved" : "Needs details"} icon={ShieldCheck} />
    </div>
    <div className="real-section-heading"><div><h3>Recent account activity</h3><p>Only records linked to your signed-in account appear here.</p></div><Button asChild variant="outline"><Link to="/applications">Open applications <ArrowRight size={15} /></Link></Button></div>
    {applications.length === 0 && interviews.length === 0 ? <p className="real-empty-state">No hiring activity yet.</p> : <div className="real-record-list">
      {applications.slice(0, 4).map((application) => <Card key={application.id} className="real-record"><CardContent><div><strong>{application.status}</strong><p>Application updated {formatDate(application.updated_at)}</p></div><Badge variant="secondary">Application</Badge></CardContent></Card>)}
      {interviews.slice(0, 3).map((interview) => <Card key={interview.id} className="real-record"><CardContent><div><strong>Interview {interview.status.toLowerCase()}</strong><p>{formatDate(interview.scheduled_at)}</p></div><Badge variant="secondary">Interview</Badge></CardContent></Card>)}
    </div>}
  </section>;
}

function JobsRealView({ jobs, companies, role, applications, shortlistIds, search, setSearch, onApply, onShortlist, busy }: {
  jobs: JobRow[];
  companies: Map<string, CompanyRow>;
  role: string | null;
  applications: ApplicationRow[];
  shortlistIds: string[];
  search: string;
  setSearch: (value: string) => void;
  onApply: (jobId: string) => Promise<void>;
  onShortlist: (jobId: string) => Promise<void>;
  busy: boolean;
}) {
  const [query, setQuery] = useState(search);
  const shown = jobs.filter((job) => `${job.title} ${job.location} ${companies.get(job.company_id)?.name ?? ""} ${job.required_skills.join(" ")}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="real-page-section">
    {jobs.length > 0 && <div className="real-search"><Search size={17} /><Input aria-label="Search real openings" placeholder="Search title, company, location, or skill" value={query} onChange={(event) => { setQuery(event.target.value); setSearch(event.target.value); }} /></div>}
    {shown.length === 0 ? <p className="real-empty-state">{jobs.length === 0 ? "No real openings are available yet." : "No openings match that search."}</p> : <div className="real-job-grid">
      {shown.map((job) => {
        const company = companies.get(job.company_id);
        const applied = applications.some((application) => application.job_id === job.id);
        const saved = shortlistIds.includes(job.id);
        return <Card key={job.id} className="real-job-card"><CardContent>
          <div className="real-job-card-top"><div><p className="eyebrow">{company?.name ?? "Company profile"}</p><h3>{job.title}</h3></div><Badge variant="outline">{job.employment_type}</Badge></div>
          <p className="real-job-location"><MapPin size={15} />{job.location || company?.location_address || "Location not provided"}</p>
          <p className="real-job-description">{job.description || "No additional description provided."}</p>
          <div className="real-skill-list">{job.required_skills.map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>)}</div>
          <p className="real-deadline">Applications close {formatDate(job.application_deadline)}</p>
          {company?.location_address && <MapLink address={company.location_address} />}
          <div className="real-card-actions">
            {role === "candidate" && <Button disabled={busy || applied} onClick={() => void onApply(job.id)}>{applied ? <><Check size={15} /> Applied</> : "Apply"}</Button>}
            {role === "candidate" && <Button variant="outline" disabled={busy} onClick={() => void onShortlist(job.id)}>{saved ? "Remove saved role" : "Save role"}</Button>}
            {role !== "candidate" && <span className="real-muted">Candidate account required to apply</span>}
          </div>
        </CardContent></Card>;
      })}
    </div>}
  </section>;
}

function ApplicationsRealView({ role, applications, jobs, companies, profiles, activeThread, threadRows, messageDraft, setMessageDraft, onOpenThread, onSendMessage, onChangeStatus, scheduleApplicationId, setScheduleApplicationId, scheduleDate, setScheduleDate, scheduleType, setScheduleType, scheduleLink, setScheduleLink, scheduleAddress, setScheduleAddress, onSchedule, busy }: {
  role: string | null;
  applications: ApplicationRow[];
  jobs: Map<string, JobRow>;
  companies: Map<string, CompanyRow>;
  profiles: Map<string, ProfileRow>;
  activeThread: string;
  threadRows: Row<"application_messages">[];
  messageDraft: string;
  setMessageDraft: (value: string) => void;
  onOpenThread: (applicationId: string) => Promise<void>;
  onSendMessage: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onChangeStatus: (application: ApplicationRow, status: string) => Promise<void>;
  scheduleApplicationId: string;
  setScheduleApplicationId: (value: string) => void;
  scheduleDate: string;
  setScheduleDate: (value: string) => void;
  scheduleType: "Online" | "Phone" | "In-person";
  setScheduleType: (value: "Online" | "Phone" | "In-person") => void;
  scheduleLink: string;
  setScheduleLink: (value: string) => void;
  scheduleAddress: string;
  setScheduleAddress: (value: string) => void;
  onSchedule: (application: ApplicationRow) => Promise<void>;
  busy: boolean;
}) {
  return <section className="real-page-section">
    {applications.length === 0 ? <p className="real-empty-state">No real applications yet.</p> : <div className="real-record-list">
      {applications.map((application) => {
        const job = jobs.get(application.job_id);
        const company = job ? companies.get(job.company_id) : undefined;
        const candidate = profiles.get(application.applicant_id);
        const allowed = getAllowedApplicationTransitions(application.status);
        const terminal = application.status === "Selected" || application.status === "Rejected";
        return <Card key={application.id} className="real-record-card"><CardContent>
          <div className="real-application-heading"><div><p className="eyebrow">{company?.name ?? "Company"}</p><h3>{job?.title ?? "Opening"}</h3>{role !== "candidate" && <p className="real-muted">{candidate?.full_name || "Candidate"} · {candidate?.headline || "Profile"}</p>}</div><Badge variant={application.status === "Rejected" ? "destructive" : "secondary"}>{application.status}</Badge></div>
          <p className="real-muted">Submitted {formatDate(application.created_at)}</p>
          {application.cover_letter && <p className="real-cover-letter">{application.cover_letter}</p>}
          {role !== "candidate" && allowed.length > 0 && <div className="real-inline-control"><Label htmlFor={`status-${application.id}`}>Update status</Label><select id={`status-${application.id}`} className="real-select" value={application.status} disabled={busy} onChange={(event) => void onChangeStatus(application, event.target.value)}><option value={application.status}>{application.status}</option>{allowed.map((status) => <option key={status} value={status}>{status}</option>)}</select></div>}
          <div className="real-card-actions">
            <Button variant="outline" disabled={terminal} onClick={() => void onOpenThread(application.id)}><MessageSquareText size={15} /> Conversation</Button>
            {role === "recruiter" && application.status === "Shortlisted" && <Button variant="outline" onClick={() => setScheduleApplicationId(scheduleApplicationId === application.id ? "" : application.id)}><CalendarDays size={15} /> Schedule interview</Button>}
          </div>
          {scheduleApplicationId === application.id && <form className="real-form-grid real-schedule-form" onSubmit={(event) => { event.preventDefault(); void onSchedule(application); }}>
            <Field label="Date and time"><Input type="datetime-local" required value={scheduleDate} onChange={(event) => setScheduleDate(event.target.value)} /></Field>
            <Field label="Interview type"><select className="real-select" value={scheduleType} onChange={(event) => setScheduleType(event.target.value as "Online" | "Phone" | "In-person")}><option>Online</option><option>Phone</option><option>In-person</option></select></Field>
            <Field label="Meeting link"><Input value={scheduleLink} onChange={(event) => setScheduleLink(event.target.value)} placeholder="https://…" /></Field>
            <Field label="Interview address"><Input value={scheduleAddress} onChange={(event) => setScheduleAddress(event.target.value)} placeholder="Recruiter-entered address" /></Field>
            <Button type="submit" disabled={busy}>Confirm schedule</Button>
          </form>}
          {activeThread === application.id && <div className="real-message-thread">
            <div className="real-message-list">{threadRows.length === 0 ? <p className="real-muted">No messages yet.</p> : threadRows.map((message) => <div key={message.id} className={message.sender_id === profiles.get(application.applicant_id)?.user_id ? "real-message own" : "real-message"}><p>{message.body}</p><small>{formatDate(message.created_at)}</small></div>)}</div>
            <form className="real-message-form" onSubmit={(event) => void onSendMessage(event)}><Textarea aria-label="Write a hiring message" value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} maxLength={5000} placeholder="Write a message" /><Button type="submit" disabled={busy || !messageDraft.trim()} aria-label="Send message"><Send size={15} /></Button></form>
          </div>}
        </CardContent></Card>;
      })}
    </div>}
  </section>;
}

function InterviewsRealView({ interviews, jobs, companies, role, userId, onConfirm, busy }: { interviews: InterviewRow[]; jobs: Map<string, JobRow>; companies: Map<string, CompanyRow>; role: string | null; userId: string; onConfirm: (id: string) => Promise<void>; busy: boolean }) {
  if (interviews.length === 0) return <p className="real-empty-state">No real interviews scheduled yet.</p>;
  return <section className="real-record-list">{interviews.map((interview) => {
    const job = jobs.get(interview.job_id);
    const company = job ? companies.get(job.company_id) : undefined;
    return <Card key={interview.id} className="real-record-card"><CardContent>
      <div className="real-application-heading"><div><p className="eyebrow">{company?.name ?? "Company"}</p><h3>{job?.title ?? "Interview"}</h3></div><Badge variant="secondary">{interview.status}</Badge></div>
      <p className="real-job-location"><CalendarDays size={15} />{formatDate(interview.scheduled_at)} · {interview.interview_type}</p>
      {interview.interviewer && <p className="real-muted">Interviewer: {interview.interviewer}</p>}
      {interview.instructions && <p className="real-cover-letter">{interview.instructions}</p>}
      {interview.meeting_link && <Button asChild variant="outline"><a href={interview.meeting_link} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open meeting</a></Button>}
      {interview.interview_type === "In-person" && company?.location_address && <MapLink address={company.location_address} />}
      {role === "candidate" && interview.candidate_id === userId && !interview.candidate_confirmed && <Button disabled={busy} onClick={() => void onConfirm(interview.id)}><Check size={15} /> Confirm interview</Button>}
      {interview.candidate_confirmed && <p className="real-muted">Candidate confirmed.</p>}
    </CardContent></Card>;
  })}</section>;
}

function CompaniesRealView({ companies }: { companies: CompanyRow[] }) {
  if (companies.length === 0) return <p className="real-empty-state">No real company profiles have been published yet.</p>;
  return <section className="real-company-grid">{companies.filter((company) => company.is_public).map((company) => <Card key={company.id} className="real-job-card"><CardContent>
    <div className="real-application-heading"><div><p className="eyebrow">{company.industry || "Company"}</p><h3>{company.name}</h3></div><Building2 size={20} /></div>
    {company.about && <p className="real-job-description">{company.about}</p>}
    {company.location_address && <p className="real-job-location"><MapPin size={15} />{company.location_address}</p>}
    {company.location_address && <MapLink address={company.location_address} />}
    {company.website && <Button asChild variant="outline"><a href={company.website} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Company website</a></Button>}
  </CardContent></Card>)}</section>;
}

function NotificationsRealView({ notifications, onRead, busy }: { notifications: NotificationRow[]; onRead: (id: string) => Promise<void>; busy: boolean }) {
  if (notifications.length === 0) return <p className="real-empty-state">No notifications yet.</p>;
  return <section className="real-record-list">{notifications.map((notice) => <Card key={notice.id} className="real-record"><CardContent>
    <div><p className="eyebrow">{notice.kind}</p><strong>{notice.title}</strong><p>{notice.detail}</p><small>{formatDate(notice.created_at)}</small></div>
    {!notice.read_at && <Button variant="outline" disabled={busy} onClick={() => void onRead(notice.id)}>Mark read</Button>}
  </CardContent></Card>)}</section>;
}

function ProfileRealView({ profile, form, setForm, resumes, resumeUrls, avatarUrl, onSave, onAvatar, onResume, busy }: { profile: ProfileRow | null; form: ProfileForm; setForm: (value: ProfileForm) => void; resumes: ResumeRow[]; resumeUrls: Record<string, string>; avatarUrl: string; onSave: (event: FormEvent<HTMLFormElement>) => Promise<void>; onAvatar: (file: File | undefined) => void; onResume: (file: File | undefined) => void; busy: boolean }) {
  const update = (key: keyof ProfileForm, value: string) => setForm({ ...form, [key]: value });
  return <section className="real-profile-layout">
    <div className="real-profile-summary"><div className="real-avatar">{avatarUrl ? <img src={avatarUrl} alt="Your private profile photo" /> : <span>{profile?.full_name.charAt(0) || "S"}</span>}</div><div><h3>{profile?.full_name || "Your profile"}</h3><p>{profile?.email}</p></div>
      <Field label="Profile photo"><Input type="file" accept="image/png,image/jpeg" onChange={(event) => onAvatar(event.target.files?.[0])} /></Field>
      <Field label="Resume file"><Input type="file" accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => onResume(event.target.files?.[0])} /></Field>
      {resumes.length > 0 && <div className="real-resume-list"><strong>Private resumes</strong>{resumes.map((resume) => <a key={resume.id} href={resumeUrls[resume.id] || undefined} target="_blank" rel="noreferrer"><FileText size={15} />{resume.original_name}</a>)}</div>}
    </div>
    <form className="real-profile-form" onSubmit={(event) => void onSave(event)}>
      <div className="real-section-heading"><div><h3>Account profile</h3><p>Changes are saved to your signed-in account.</p></div></div>
      <div className="real-form-grid">
        <Field label="Full name"><Input required value={form.full_name} onChange={(event) => update("full_name", event.target.value)} /></Field>
        <Field label="Phone"><Input value={form.phone} onChange={(event) => update("phone", event.target.value)} /></Field>
        <Field label="Headline"><Input value={form.headline} onChange={(event) => update("headline", event.target.value)} /></Field>
        <Field label="Degree"><Input value={form.degree} onChange={(event) => update("degree", event.target.value)} /></Field>
        <Field label="College"><Input value={form.college} onChange={(event) => update("college", event.target.value)} /></Field>
        <Field label="Graduation year"><Input value={form.graduation_year} onChange={(event) => update("graduation_year", event.target.value)} /></Field>
        <Field label="Preferred role"><Input value={form.preferred_role} onChange={(event) => update("preferred_role", event.target.value)} /></Field>
        <Field label="Preferred location"><Input value={form.preferred_location} onChange={(event) => update("preferred_location", event.target.value)} /></Field>
        <Field label="Expected salary"><Input value={form.expected_salary} onChange={(event) => update("expected_salary", event.target.value)} /></Field>
        <Field label="Skills, separated by commas"><Input value={form.skills} onChange={(event) => update("skills", event.target.value)} /></Field>
        <Field label="LinkedIn"><Input value={form.linkedin} onChange={(event) => update("linkedin", event.target.value)} /></Field>
        <Field label="GitHub"><Input value={form.github} onChange={(event) => update("github", event.target.value)} /></Field>
        <Field label="Career objective"><Textarea className="real-textarea" value={form.objective} onChange={(event) => update("objective", event.target.value)} /></Field>
      </div>
      <Button type="submit" disabled={busy}>Save profile</Button>
    </form>
  </section>;
}

function RecruiterRealView({ userId, companies, jobs, applications, jobById, companyById, profiles, busy, onCreateCompany, onCreateJob, companyName, setCompanyName, companyIndustry, setCompanyIndustry, companyAddress, setCompanyAddress, jobTitle, setJobTitle, jobCompanyId, setJobCompanyId, jobLocation, setJobLocation, jobDeadline, setJobDeadline, jobSkills, setJobSkills, jobDescription, setJobDescription }: {
  userId: string;
  companies: CompanyRow[];
  jobs: JobRow[];
  applications: ApplicationRow[];
  jobById: Map<string, JobRow>;
  companyById: Map<string, CompanyRow>;
  profiles: Map<string, ProfileRow>;
  busy: boolean;
  onCreateCompany: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onCreateJob: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  companyName: string;
  setCompanyName: (value: string) => void;
  companyIndustry: string;
  setCompanyIndustry: (value: string) => void;
  companyAddress: string;
  setCompanyAddress: (value: string) => void;
  jobTitle: string;
  setJobTitle: (value: string) => void;
  jobCompanyId: string;
  setJobCompanyId: (value: string) => void;
  jobLocation: string;
  setJobLocation: (value: string) => void;
  jobDeadline: string;
  setJobDeadline: (value: string) => void;
  jobSkills: string;
  setJobSkills: (value: string) => void;
  jobDescription: string;
  setJobDescription: (value: string) => void;
}) {
  const ownCompanies = companies.filter((company) => company.owner_id === userId);
  const ownJobs = jobs.filter((job) => job.owner_id === userId);
  const ownApplications = applications.filter((application) => ownJobs.some((job) => job.id === application.job_id));
  return <section className="real-page-section">
    <div className="real-section-heading"><div><h3>Company profile</h3><p>Company details and location are entered by the recruiter.</p></div></div>
    <form className="real-form-grid real-editor-form" onSubmit={(event) => void onCreateCompany(event)}>
      <Field label="Company name"><Input required value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></Field>
      <Field label="Industry"><Input value={companyIndustry} onChange={(event) => setCompanyIndustry(event.target.value)} /></Field>
      <Field label="Company address"><Input value={companyAddress} onChange={(event) => setCompanyAddress(event.target.value)} /></Field>
      <Button type="submit" disabled={busy}><Building2 size={15} />Save company</Button>
    </form>
    <div className="real-section-heading"><div><h3>Publish an opening</h3><p>New openings become visible after you publish them.</p></div></div>
    {ownCompanies.length === 0 ? <p className="real-empty-state">Save a company profile before publishing an opening.</p> : <form className="real-form-grid real-editor-form" onSubmit={(event) => void onCreateJob(event)}>
      <Field label="Company"><select className="real-select" required value={jobCompanyId} onChange={(event) => setJobCompanyId(event.target.value)}><option value="">Choose a company</option>{ownCompanies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></Field>
      <Field label="Role title"><Input required value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} /></Field>
      <Field label="Location"><Input value={jobLocation} onChange={(event) => setJobLocation(event.target.value)} /></Field>
      <Field label="Application deadline"><Input type="date" min={new Date().toISOString().slice(0, 10)} required value={jobDeadline} onChange={(event) => setJobDeadline(event.target.value)} /></Field>
      <Field label="Required skills, separated by commas"><Input value={jobSkills} onChange={(event) => setJobSkills(event.target.value)} /></Field>
      <Field label="Description"><Textarea className="real-textarea" value={jobDescription} onChange={(event) => setJobDescription(event.target.value)} /></Field>
      <Button type="submit" disabled={busy}><Upload size={15} />Publish opening</Button>
    </form>}
    <div className="real-section-heading"><div><h3>Your active openings</h3><p>{ownJobs.filter((job) => job.status === "active").length} active</p></div></div>
    {ownJobs.length === 0 ? <p className="real-empty-state">No real openings yet.</p> : <div className="real-record-list">{ownJobs.map((job) => <Card key={job.id} className="real-record"><CardContent><div><strong>{job.title}</strong><p>{companyById.get(job.company_id)?.name ?? "Company"} · {job.location}</p></div><Badge variant="secondary">{job.status}</Badge></CardContent></Card>)}</div>}
    <div className="real-section-heading"><div><h3>Applicants</h3><p>Candidate details appear only for applications to your openings.</p></div></div>
    {ownApplications.length === 0 ? <p className="real-empty-state">No candidates have applied to your openings yet.</p> : <div className="real-record-list">{ownApplications.map((application) => <Card key={application.id} className="real-record"><CardContent><div><strong>{profiles.get(application.applicant_id)?.full_name || "Candidate"}</strong><p>{jobById.get(application.job_id)?.title} · {application.status}</p></div><Badge variant="outline">{formatDate(application.created_at)}</Badge></CardContent></Card>)}</div>}
  </section>;
}

function AdminRealView({ profiles, role }: { profiles: ProfileRow[]; role: string | null }) {
  if (role !== "admin") return null;
  return <section className="real-page-section"><div className="real-section-heading"><div><h3>Registered profiles</h3><p>Account records visible to the authorized administrator.</p></div><Badge variant="outline">{profiles.length} accounts</Badge></div>
    {profiles.length === 0 ? <p className="real-empty-state">No registered profiles yet.</p> : <div className="real-record-list">{profiles.map((profile) => <Card key={profile.user_id} className="real-record"><CardContent><div><strong>{profile.full_name || "New account"}</strong><p>{profile.email}</p></div><Badge variant="secondary">Account profile</Badge></CardContent></Card>)}</div>}
  </section>;
}

function DemoModuleNotice({ view }: { view: string }) {
  const label = view === "hiremate" ? "HireMate" : view === "mock-interview" ? "Mock interview" : view === "resume-assistant" ? "Resume assistant" : "Preparation plan";
  return <section className="real-demo-notice"><div className="real-demo-icon"><ShieldCheck size={19} /></div><div><h3>{label} remains a sample tool</h3><p>Its current responses and practice content are local examples, not account-backed hiring records.</p></div></section>;
}

function AccessPrompt({ title, detail }: { title: string; detail: string }) {
  return <div className="real-access-prompt"><ShieldCheck size={20} /><div><h3>{title}</h3><p>{detail}</p><Button asChild><Link to="/auth">Open account sign-in <ArrowRight size={15} /></Link></Button></div></div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="real-field"><Label>{label}</Label>{children}</div>;
}

function Stat({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof Users }) {
  return <Card className="real-stat"><CardContent><Icon size={18} /><span>{label}</span><strong>{value}</strong></CardContent></Card>;
}

function MapLink({ address }: { address: string }) {
  const link = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
  return <Button asChild variant="outline" className="real-map-link"><a href={link} target="_blank" rel="noreferrer"><MapPin size={15} />Directions</a></Button>;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const options: Intl.DateTimeFormatOptions = value.includes("T")
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" };
  return date.toLocaleString(undefined, options);
}