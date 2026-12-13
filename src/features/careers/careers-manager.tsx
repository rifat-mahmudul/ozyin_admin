"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { KpiRowSkeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import {
  createJobPosting,
  deleteJobPosting,
  fetchAdminApplications,
  fetchAdminJobs,
  updateApplicationStatus,
  updateJobPosting,
} from "@/services/careers.service";
import type {
  ApplicationStatus,
  JobApplicationRecord,
  JobPostingRecord,
  JobStatus,
  JobType,
} from "@/types/api";

const JOB_STATUS_BADGE: Record<
  JobStatus,
  { label: string; variant: "success" | "warning" | "danger" | "neutral" }
> = {
  OPEN: { label: "Open", variant: "success" },
  PAUSED: { label: "Paused", variant: "warning" },
  CLOSED: { label: "Closed", variant: "danger" },
  DRAFT: { label: "Draft", variant: "neutral" },
};

const APP_STATUS_BADGE: Record<
  ApplicationStatus,
  { label: string; variant: "default" | "warning" | "success" | "danger" | "neutral" }
> = {
  NEW: { label: "New", variant: "default" },
  REVIEWING: { label: "Reviewing", variant: "warning" },
  SHORTLISTED: { label: "Shortlisted", variant: "warning" },
  INTERVIEW: { label: "Interview", variant: "default" },
  HIRED: { label: "Hired", variant: "success" },
  REJECTED: { label: "Rejected", variant: "danger" },
};

function isSafeHttpUrl(url: string | null | undefined): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CareersManager() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [tabOverride, setTabOverride] = useState<"JOBS" | "APPLICATIONS" | null>(
    null,
  );
  const tab =
    tabOverride ?? (tabParam === "applications" ? "APPLICATIONS" : "JOBS");
  const [appStatusFilter, setAppStatusFilter] = useState<"" | ApplicationStatus>("");
  const [appJobFilter, setAppJobFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Job create/edit modal state
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPostingRecord | null>(null);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Operations & Logistics");
  const [location, setLocation] = useState("Dhaka, Bangladesh");
  const [jobType, setJobType] = useState<JobType>("FULL_TIME");
  const [workplaceType, setWorkplaceType] = useState<"ON_SITE" | "REMOTE" | "HYBRID">("ON_SITE");
  const [salaryRange, setSalaryRange] = useState("");
  const [openings, setOpenings] = useState("1");
  const [deadline, setDeadline] = useState("");
  const [jobStatus, setJobStatus] = useState<JobStatus>("OPEN");
  const [summary, setSummary] = useState("");
  const [responsibilities, setResponsibilities] = useState("");
  const [requirements, setRequirements] = useState("");
  const [savingJob, setSavingJob] = useState(false);

  // Delete job confirmation
  const [deleteJobId, setDeleteJobId] = useState<string | null>(null);
  const [deletingJob, setDeletingJob] = useState(false);

  // Applicant review modal
  const [selectedApp, setSelectedApp] = useState<JobApplicationRecord | null>(null);
  const [appStatusDraft, setAppStatusDraft] = useState<ApplicationStatus>("NEW");
  const [appNotesDraft, setAppNotesDraft] = useState("");
  const [savingApp, setSavingApp] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const jobsQuery = useQuery({
    queryKey: ["admin-careers-jobs"],
    queryFn: fetchAdminJobs,
  });

  const appsQuery = useQuery({
    queryKey: [
      "admin-careers-applications",
      { status: appStatusFilter, jobId: appJobFilter, search },
    ],
    queryFn: () =>
      fetchAdminApplications({
        limit: 30,
        status: appStatusFilter || undefined,
        jobId: appJobFilter || undefined,
        search: search || undefined,
      }),
  });

  const jobs = jobsQuery.data ?? [];
  const apps = appsQuery.data?.items ?? [];

  const openJobsCount = jobs.filter((j) => j.status === "OPEN").length;
  const totalApplicantsCount = jobs.reduce(
    (sum, j) => sum + (j._count?.applications ?? 0),
    0,
  );
  const newApplicantsCount = apps.filter((a) => a.status === "NEW").length;
  const interviewCount = apps.filter((a) => a.status === "INTERVIEW").length;

  const openCreateJob = () => {
    setEditingJob(null);
    setTitle("");
    setDepartment("Operations & Logistics");
    setLocation("Dhaka, Bangladesh");
    setJobType("FULL_TIME");
    setWorkplaceType("ON_SITE");
    setSalaryRange("");
    setOpenings("1");
    setDeadline("");
    setJobStatus("OPEN");
    setSummary("");
    setResponsibilities("");
    setRequirements("");
    setJobModalOpen(true);
  };

  const openEditJob = (job: JobPostingRecord) => {
    setEditingJob(job);
    setTitle(job.title);
    setDepartment(job.department);
    setLocation(job.location);
    setJobType(job.jobType);
    setWorkplaceType(job.workplaceType);
    setSalaryRange(job.salaryRange ?? "");
    setOpenings(String(job.openings));
    setDeadline(toDatetimeLocalValue(job.deadline));
    setJobStatus(job.status);
    setSummary(job.summary);
    setResponsibilities(job.responsibilities);
    setRequirements(job.requirements);
    setJobModalOpen(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJob(true);
    setFeedback(null);
    try {
      const payload = {
        title: title.trim(),
        department: department.trim(),
        location: location.trim(),
        jobType,
        workplaceType,
        salaryRange: salaryRange.trim() || null,
        openings: Math.max(1, Number(openings) || 1),
        deadline: deadline ? new Date(deadline).toISOString() : null,
        status: jobStatus,
        summary: summary.trim(),
        responsibilities: responsibilities.trim(),
        requirements: requirements.trim(),
      };
      if (editingJob) {
        await updateJobPosting(editingJob.id, payload);
        setFeedback({ type: "success", text: "Job posting updated." });
      } else {
        await createJobPosting(payload);
        setFeedback({ type: "success", text: "Job posting published." });
      }
      await queryClient.invalidateQueries({ queryKey: ["admin-careers-jobs"] });
      setJobModalOpen(false);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiClientError ? err.message : "Unable to save job posting.",
      });
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJob = async (id: string) => {
    setDeletingJob(true);
    setFeedback(null);
    try {
      await deleteJobPosting(id);
      await queryClient.invalidateQueries({ queryKey: ["admin-careers-jobs"] });
      setDeleteJobId(null);
      setFeedback({ type: "success", text: "Job posting removed." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof ApiClientError ? err.message : "Failed to delete job.",
      });
    } finally {
      setDeletingJob(false);
    }
  };

  const handleSaveApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    setSavingApp(true);
    setFeedback(null);
    try {
      await updateApplicationStatus(selectedApp.id, {
        status: appStatusDraft,
        adminNotes: appNotesDraft.trim() || null,
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin-careers-applications"],
      });
      setSelectedApp(null);
      setFeedback({ type: "success", text: "Candidate status updated." });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update candidate.",
      });
    } finally {
      setSavingApp(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Careers &amp; Talent Hiring
          </h1>
          <p className="text-sm text-muted-foreground">
            Publish open Ozyin roles, manage hiring pipelines, and review candidate applications.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void jobsQuery.refetch();
              void appsQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Refresh</span>
          </Button>
          <Button size="sm" onClick={openCreateJob}>
            <Plus className="h-4 w-4" />
            <span>Post New Job</span>
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      {jobsQuery.isLoading ? (
        <KpiRowSkeleton count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="bg-carbon text-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Open Positions</span>
                <Briefcase className="h-4 w-4 text-brand" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold">{openJobsCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total Applicants</span>
                <Users className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-foreground">
                {totalApplicantsCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>New Unreviewed</span>
                <Users className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-foreground">
                {newApplicantsCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>In Interview Stage</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
                {interviewCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        {[
          { key: "JOBS" as const, label: `Job Postings (${jobs.length})` },
          { key: "APPLICATIONS" as const, label: `Applicant Pipeline (${totalApplicantsCount})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTabOverride(item.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === item.key
                ? "bg-carbon text-white shadow-xs"
                : "bg-surface-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "JOBS" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Open &amp; Draft Roles</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {jobsQuery.isLoading ? (
              <TableRowsSkeleton rows={5} cols={6} />
            ) : jobs.length === 0 ? (
              <div className="p-8">
                <TableEmptyState
                  title="No job postings yet"
                  description="Click Post New Job to start accepting applications for Ozyin teams."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role &amp; Department</TableHead>
                    <TableHead>Location / Mode</TableHead>
                    <TableHead>Compensation</TableHead>
                    <TableHead>Applicants</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => {
                    const cfg = JOB_STATUS_BADGE[job.status];
                    return (
                      <TableRow key={job.id}>
                        <TableCell>
                          <p className="font-semibold text-foreground">
                            {job.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {job.department} · {job.openings} opening(s)
                          </p>
                        </TableCell>
                        <TableCell className="text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <MapPin className="h-3 w-3 text-brand" />
                            {job.location}
                          </span>
                          <p className="text-[11px] text-muted-foreground">
                            {job.jobType.replace("_", " ")} · {job.workplaceType}
                          </p>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-foreground">
                          {job.salaryRange ?? "Negotiable"}
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => {
                              setAppJobFilter(job.id);
                              setTabOverride("APPLICATIONS");
                            }}
                            className="rounded-full bg-brand-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-brand hover:underline cursor-pointer"
                          >
                            {job._count?.applications ?? 0} candidate(s)
                          </button>
                        </TableCell>
                        <TableCell>
                          <Badge variant={cfg.variant}>{cfg.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditJob(job)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDeleteJobId(job.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchInput.trim());
                }}
                className="flex flex-1 gap-2 min-w-[220px]"
              >
                <SearchInput
                  value={searchInput}
                  onChange={setSearchInput}
                  onClear={() => setSearch("")}
                  placeholder="Search candidate name, email, phone..."
                  containerClassName="flex-1"
                />
                <Button type="submit" size="sm" variant="outline">
                  Search
                </Button>
              </form>
              <Select
                value={appJobFilter}
                onChange={(e) => setAppJobFilter(e.target.value)}
                className="w-48"
              >
                <option value="">All Roles</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </Select>
              <Select
                value={appStatusFilter}
                onChange={(e) =>
                  setAppStatusFilter(e.target.value as "" | ApplicationStatus)
                }
                className="w-40"
              >
                <option value="">All Stages</option>
                <option value="NEW">New</option>
                <option value="REVIEWING">Reviewing</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="INTERVIEW">Interview</option>
                <option value="HIRED">Hired</option>
                <option value="REJECTED">Rejected</option>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {appsQuery.isLoading ? (
                <TableRowsSkeleton rows={5} cols={6} />
              ) : apps.length === 0 ? (
                <div className="p-8">
                  <TableEmptyState
                    title="No candidate applications"
                    description="Applications submitted to open positions will appear here."
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Candidate</TableHead>
                      <TableHead>Position</TableHead>
                      <TableHead>Experience / Expected</TableHead>
                      <TableHead>Stage</TableHead>
                      <TableHead>Applied</TableHead>
                      <TableHead className="text-right">Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {apps.map((app) => {
                      const cfg = APP_STATUS_BADGE[app.status];
                      return (
                        <TableRow key={app.id}>
                          <TableCell>
                            <p className="font-semibold text-foreground">
                              {app.applicantName}
                            </p>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <span>{app.applicantEmail}</span>
                              <CopyButton
                                value={app.applicantEmail}
                                label="Copy email"
                              />
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-medium text-foreground">
                              {app.job.title}
                            </p>
                            <p className="text-muted-foreground">
                              {app.job.department}
                            </p>
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="font-mono">
                              {app.yearsExperience !== null
                                ? `${app.yearsExperience} yr(s)`
                                : "—"}
                            </p>
                            <p className="text-muted-foreground">
                              {app.expectedSalary ?? "Not specified"}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant={cfg.variant}>{cfg.label}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(app.createdAt)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedApp(app);
                                setAppStatusDraft(app.status);
                                setAppNotesDraft(app.adminNotes ?? "");
                              }}
                            >
                              Inspect
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create/Edit Job Modal */}
      <Dialog
        open={jobModalOpen}
        onClose={() => setJobModalOpen(false)}
        title={editingJob ? "Edit Job Posting" : "Publish New Job Posting"}
        description="Visible on the public Ozyin Careers portal when status is OPEN."
        className="max-w-2xl"
      >
        <form onSubmit={handleSaveJob} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="job-title">Job Title</Label>
              <Input
                id="job-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior E-Commerce Growth Executive"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-dept">Department</Label>
              <Input
                id="job-dept"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-loc">Location</Label>
              <Input
                id="job-loc"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-type">Employment Type</Label>
              <Select
                id="job-type"
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
              >
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERNSHIP">Internship</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-workplace">Workplace Mode</Label>
              <Select
                id="job-workplace"
                value={workplaceType}
                onChange={(e) =>
                  setWorkplaceType(
                    e.target.value as "ON_SITE" | "REMOTE" | "HYBRID",
                  )
                }
              >
                <option value="ON_SITE">On-Site</option>
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-salary">Salary Range (Optional)</Label>
              <Input
                id="job-salary"
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                placeholder="e.g. ৳35,000 – ৳55,000 / mo"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="job-openings">Openings</Label>
                <Input
                  id="job-openings"
                  type="number"
                  min={1}
                  required
                  value={openings}
                  onChange={(e) => setOpenings(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="job-status">Status</Label>
                <Select
                  id="job-status"
                  value={jobStatus}
                  onChange={(e) => setJobStatus(e.target.value as JobStatus)}
                >
                  <option value="OPEN">Open</option>
                  <option value="DRAFT">Draft</option>
                  <option value="PAUSED">Paused</option>
                  <option value="CLOSED">Closed</option>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="job-deadline">
                Application Deadline (Optional)
              </Label>
              <Input
                id="job-deadline"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="job-summary">Role Summary</Label>
            <RichTextEditor
              id="job-summary"
              compact
              outputFormat="text"
              maxLength={1000}
              required
              value={summary}
              onChange={setSummary}
              placeholder="Brief overview of this role and impact at Ozyin..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-resp">Key Responsibilities</Label>
            <RichTextEditor
              id="job-resp"
              required
              value={responsibilities}
              onChange={setResponsibilities}
              placeholder="List day-to-day responsibilities..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="job-req">Requirements</Label>
            <RichTextEditor
              id="job-req"
              required
              value={requirements}
              onChange={setRequirements}
              placeholder="Required skills, experience & qualifications..."
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setJobModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingJob}>
              {editingJob ? "Save Changes" : "Publish Role"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Candidate Review Modal */}
      <Dialog
        open={Boolean(selectedApp)}
        onClose={() => setSelectedApp(null)}
        title={selectedApp ? selectedApp.applicantName : "Candidate Profile"}
        description={
          selectedApp
            ? `${selectedApp.job.title} · ${selectedApp.applicantPhone}`
            : undefined
        }
        className="max-w-xl"
      >
        {selectedApp && (
          <form onSubmit={handleSaveApplication} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {isSafeHttpUrl(selectedApp.resumeUrl) && (
                <a
                  href={selectedApp.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand/40 bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open Resume / CV</span>
                </a>
              )}
              {isSafeHttpUrl(selectedApp.portfolioUrl) && (
                <a
                  href={selectedApp.portfolioUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Portfolio</span>
                </a>
              )}
            </div>

            {selectedApp.coverLetter && (
              <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5 text-xs leading-relaxed text-foreground">
                <p className="mb-1 font-semibold text-muted-foreground">
                  Cover Note
                </p>
                <p className="whitespace-pre-wrap">{selectedApp.coverLetter}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="app-stage">Hiring Pipeline Stage</Label>
              <Select
                id="app-stage"
                value={appStatusDraft}
                onChange={(e) =>
                  setAppStatusDraft(e.target.value as ApplicationStatus)
                }
              >
                <option value="NEW">New</option>
                <option value="REVIEWING">Reviewing</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="INTERVIEW">Interview</option>
                <option value="HIRED">Hired</option>
                <option value="REJECTED">Rejected</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-notes">HR / Interview Notes</Label>
              <RichTextEditor
                id="app-notes"
                compact
                outputFormat="text"
                value={appNotesDraft}
                onChange={setAppNotesDraft}
                placeholder="Add interview feedback, salary discussion, or next steps..."
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedApp(null)}
              >
                Close
              </Button>
              <Button type="submit" loading={savingApp}>
                Update Candidate
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteJobId)}
        onClose={() => setDeleteJobId(null)}
        onConfirm={() => {
          if (deleteJobId) void handleDeleteJob(deleteJobId);
        }}
        title="Delete Job Posting"
        description="Delete this job posting and all linked candidate applications permanently?"
        confirmLabel="Delete Role"
        loading={deletingJob}
      />
    </div>
  );
}
