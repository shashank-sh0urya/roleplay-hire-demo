import { describe, expect, it } from "vitest";

import { demoJobs, demoProfile, getMatchResult, isApplicationChatOpen } from "@/lib/smart-hire-data";
import { canApplyToJob, canTransitionApplication, getAllowedApplicationTransitions } from "@/lib/hiring-rules";

describe("job skill matching", () => {
  it("scores the exact required-skill overlap instead of a random percentage", () => {
    const job = demoJobs[0];
    if (!job) throw new Error("Expected the first demo job to be available");

    const result = getMatchResult(job, {
      ...demoProfile,
      skills: ["python", "Django", "Git"],
    });

    expect(result.matchedSkills).toEqual(["Python", "Django"]);
    expect(result.missingSkills).toEqual(["PostgreSQL", "REST APIs"]);
    expect(result.percentage).toBe(50);
  });

  it("returns zero when a job has no required skills", () => {
    const job = demoJobs[0];
    if (!job) throw new Error("Expected the first demo job to be available");
    const result = getMatchResult({ ...job, skills: [] }, demoProfile);

    expect(result.percentage).toBe(0);
    expect(result.matchedSkills).toEqual([]);
    expect(result.missingSkills).toEqual([]);
  });
});

describe("application conversations", () => {
  it("opens only after shortlisting and stays open through later stages", () => {
    expect(isApplicationChatOpen("Applied")).toBe(false);
    expect(isApplicationChatOpen("Under Review")).toBe(false);
    expect(isApplicationChatOpen("Rejected")).toBe(false);
    expect(isApplicationChatOpen("Shortlisted")).toBe(true);
    expect(isApplicationChatOpen("Interview Scheduled")).toBe(true);
    expect(isApplicationChatOpen("Selected")).toBe(true);
  });
});

describe("real application rules", () => {
  it("blocks duplicate applications", () => {
    expect(canApplyToJob("2026-12-10", true, "2026-12-01")).toBe(false);
  });

  it("accepts applications through the deadline and blocks past deadlines", () => {
    expect(canApplyToJob("2026-12-01", false, "2026-12-01")).toBe(true);
    expect(canApplyToJob("2026-11-30", false, "2026-12-01")).toBe(false);
  });

  it("allows recruiter review steps but never skips to selection", () => {
    expect(canTransitionApplication("Applied", "Under Review")).toBe(true);
    expect(canTransitionApplication("Applied", "Selected")).toBe(false);
    expect(getAllowedApplicationTransitions("Selected")).toEqual([]);
  });
});