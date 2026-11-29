export type HiringApplicationStatus =
  | "Applied"
  | "Under Review"
  | "Shortlisted"
  | "Interview Scheduled"
  | "Selected"
  | "Rejected";

const applicationTransitions: Record<HiringApplicationStatus, readonly HiringApplicationStatus[]> = {
  Applied: ["Under Review", "Shortlisted", "Rejected"],
  "Under Review": ["Shortlisted", "Rejected"],
  Shortlisted: ["Interview Scheduled", "Rejected"],
  "Interview Scheduled": ["Selected", "Rejected"],
  Selected: [],
  Rejected: [],
};

export function getAllowedApplicationTransitions(status: string): readonly HiringApplicationStatus[] {
  if (!Object.hasOwn(applicationTransitions, status)) return [];
  return applicationTransitions[status as HiringApplicationStatus];
}

export function canTransitionApplication(
  current: string,
  next: string,
): next is HiringApplicationStatus {
  return getAllowedApplicationTransitions(current).includes(next as HiringApplicationStatus);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function canApplyToJob(
  applicationDeadline: string,
  alreadyApplied: boolean,
  today: string,
): boolean {
  return !alreadyApplied && isIsoDate(applicationDeadline) && isIsoDate(today) && applicationDeadline >= today;
}